import {
  BLUEPRINT_REGISTRY,
  MATERIAL_CATALOG,
  MAX_BUILD_RETRIES,
  MAX_ORDER_RANGE,
  MAX_WORKER_TRAVEL_RANGE,
  ROSTER_CAP,
  TIER_RECOMMENDED_WORKERS,
  WORLD_HALF_EXTENT,
  ZONE_COLORS,
  computeBoundingBox,
  getBlueprintById,
  getRotatedDimensions,
  rotateLocalOffset,
  runFarmPostPlacementValidator,
} from './blueprints';
import {
  ActiveBuildOrder,
  Blueprint,
  BoundingBox,
  BuilderEntity,
  BuildZone,
  ChecklistRow,
  CommandMode,
  Direction,
  DroppedItemStack,
  GameMode,
  LeaderEntity,
  LocationValidationResult,
  MaterialId,
  PlacedWorldBlock,
  ReservationEntry,
  SimLogEntry,
  SimulationState,
  Vec3,
} from './types';

let logCounter = 1;
function makeLog(kind: SimLogEntry['kind'], message: string): SimLogEntry {
  const now = new Date();
  const ts = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}:${String(now.getSeconds()).padStart(2, '0')}`;
  return { id: `log-${logCounter++}`, timestamp: ts, kind, message };
}

export function pushLog(state: SimulationState, kind: SimLogEntry['kind'], message: string): SimulationState {
  return {
    ...state,
    logs: [makeLog(kind, message), ...state.logs].slice(0, 60),
  };
}

export function boxesOverlap(a: BoundingBox, b: BoundingBox): boolean {
  return (
    a.minX <= b.maxX &&
    a.maxX >= b.minX &&
    a.minY <= b.maxY &&
    a.maxY >= b.minY &&
    a.minZ <= b.maxZ &&
    a.maxZ >= b.minZ
  );
}

export function distanceXZ(a: Vec3, b: Vec3): number {
  const dx = a.x - b.x;
  const dz = a.z - b.z;
  return Math.sqrt(dx * dx + dz * dz);
}

export function boxCenter(box: BoundingBox): Vec3 {
  return {
    x: (box.minX + box.maxX + 1) / 2,
    y: box.minY,
    z: (box.minZ + box.maxZ + 1) / 2,
  };
}

/**
 * Location validation executed in strict order (Section 6):
 * 1. Range check (from anchor entity to target)
 * 2. Footprint / terrain bounds check (using shared rotation helper)
 * 3. Reservation overlap check against active orders
 */
export function validateLocation(params: {
  blueprint: Blueprint;
  origin: Vec3;
  direction: Direction;
  anchorPosition: Vec3;
  reservations: ReservationEntry[];
  maxRange?: number;
  excludeOrderId?: string;
}): LocationValidationResult {
  const {
    blueprint,
    origin,
    direction,
    anchorPosition,
    reservations,
    maxRange = MAX_ORDER_RANGE,
    excludeOrderId,
  } = params;

  const { rotatedWidth, rotatedLength } = getRotatedDimensions(
    blueprint.width,
    blueprint.length,
    direction
  );
  const box = computeBoundingBox(
    origin.x,
    origin.y,
    origin.z,
    blueprint.width,
    blueprint.length,
    blueprint.height,
    direction
  );
  const center = boxCenter(box);
  const dist = Number(distanceXZ(anchorPosition, center).toFixed(1));

  // 1. Range Check
  if (dist > maxRange) {
    return {
      valid: false,
      reason: `Too far from ${maxRange === MAX_ORDER_RANGE ? 'entity' : 'site'} (${dist}m > ${maxRange}m limit)`,
      checkFailed: 'range',
      rotatedWidth,
      rotatedLength,
      box,
      distanceFromAnchor: dist,
    };
  }

  // 2. Footprint / Terrain Check (keep clear of world edge and Foreman's Desk pad)
  if (
    box.minX < -WORLD_HALF_EXTENT + 2 ||
    box.maxX > WORLD_HALF_EXTENT - 2 ||
    box.minZ < -WORLD_HALF_EXTENT + 2 ||
    box.maxZ > WORLD_HALF_EXTENT - 2
  ) {
    return {
      valid: false,
      reason: 'Not enough flat space inside the village buildable boundary.',
      checkFailed: 'footprint',
      rotatedWidth,
      rotatedLength,
      box,
      distanceFromAnchor: dist,
    };
  }

  // Keep the village plaza (Foreman's Desk area around -11..-7, -11..-7) clear
  const deskObstacle: BoundingBox = { minX: -14, maxX: -7, minY: 0, maxY: 6, minZ: -14, maxZ: -7 };
  if (boxesOverlap(box, deskObstacle)) {
    return {
      valid: false,
      reason: 'Obstructed terrain: overlaps the Foreman Desk plaza.',
      checkFailed: 'footprint',
      rotatedWidth,
      rotatedLength,
      box,
      distanceFromAnchor: dist,
    };
  }

  // 3. Reservation Overlap Check
  for (const res of reservations) {
    if (excludeOrderId && res.orderId === excludeOrderId) continue;
    if (boxesOverlap(box, res.box)) {
      return {
        valid: false,
        reason: `Location already claimed by another build (${res.blueprintName} — ${res.ownerName}).`,
        checkFailed: 'overlap',
        rotatedWidth,
        rotatedLength,
        box,
        distanceFromAnchor: dist,
      };
    }
  }

  return {
    valid: true,
    reason: null,
    checkFailed: null,
    rotatedWidth,
    rotatedLength,
    box,
    distanceFromAnchor: dist,
  };
}

/**
 * Live material checklist (Section 3 + Flaw 6 fix).
 * Always displays deposited count CAPPED at the required amount.
 * Surplus sits in inventory for future builds.
 */
export function computeChecklist(
  blueprint: Blueprint,
  inventory: Partial<Record<MaterialId, number>>
): { rows: ChecklistRow[]; complete: boolean; totalRequired: number; totalDepositedCapped: number } {
  let totalRequired = 0;
  let totalDepositedCapped = 0;
  const rows: ChecklistRow[] = blueprint.materials.map((cost) => {
    const raw = Math.max(0, inventory[cost.material] ?? 0);
    const capped = Math.min(raw, cost.required);
    const surplus = Math.max(0, raw - cost.required);
    totalRequired += cost.required;
    totalDepositedCapped += capped;
    return {
      material: cost.material,
      name: MATERIAL_CATALOG[cost.material].name,
      required: cost.required,
      depositedRaw: raw,
      depositedCapped: capped,
      surplus,
      satisfied: raw >= cost.required,
    };
  });

  return {
    rows,
    complete: rows.every((r) => r.satisfied),
    totalRequired,
    totalDepositedCapped,
  };
}

/**
 * Attempts to deposit an item into the target entity's inventory via the GUI deposit slot (Section 3).
 * Rejects materials not required by the selected blueprint.
 * Accepts excess of required materials (stored as surplus).
 */
export function depositMaterial(
  inventory: Partial<Record<MaterialId, number>>,
  blueprint: Blueprint,
  material: MaterialId,
  amount: number
): { accepted: boolean; reason: string | null; inventory: Partial<Record<MaterialId, number>> } {
  const isNeeded = blueprint.materials.some((m) => m.material === material);
  if (!isNeeded) {
    return {
      accepted: false,
      reason: `Rejected: ${MATERIAL_CATALOG[material].name} is not required by ${blueprint.displayName}.`,
      inventory,
    };
  }
  const safeAmount = Math.max(1, Math.round(amount));
  const next = { ...inventory };
  next[material] = (next[material] ?? 0) + safeAmount;
  return {
    accepted: true,
    reason: null,
    inventory: next,
  };
}

/**
 * Recruit a Builder onto a Leader's persistent roster (Section 13.3).
 * Enforces two-way UUID links, ROSTER_CAP (8), and exclusivity.
 */
export function recruitBuilder(
  state: SimulationState,
  leaderId: string,
  builderId: string
): { state: SimulationState; ok: boolean; error: string | null } {
  const leader = state.leaders.find((l) => l.uuid === leaderId);
  const builder = state.builders.find((b) => b.uuid === builderId);
  if (!leader || !leader.alive) {
    return { state, ok: false, error: 'Leader is unavailable or destroyed.' };
  }
  if (!builder || !builder.alive) {
    return { state, ok: false, error: 'Builder is unavailable or destroyed.' };
  }
  if (builder.linkedLeaderId === leader.uuid) {
    return { state, ok: false, error: `${builder.name} is already on ${leader.name}'s roster.` };
  }
  if (builder.linkedLeaderId !== null) {
    const other = state.leaders.find((l) => l.uuid === builder.linkedLeaderId);
    return {
      state,
      ok: false,
      error: `Already working for another foreman (${other ? other.name : 'unknown'}). Unlink first.`,
    };
  }
  if (leader.roster.length >= ROSTER_CAP) {
    return {
      state,
      ok: false,
      error: `${leader.name}'s roster is full (${ROSTER_CAP}/${ROSTER_CAP} builders).`,
    };
  }

  const nextLeaders = state.leaders.map((l) =>
    l.uuid === leaderId ? { ...l, roster: [...l.roster, builderId] } : l
  );
  const nextBuilders = state.builders.map((b) =>
    b.uuid === builderId ? { ...b, linkedLeaderId: leaderId } : b
  );

  return {
    ok: true,
    error: null,
    state: pushLog(
      { ...state, leaders: nextLeaders, builders: nextBuilders },
      'success',
      `${leader.name} recruited ${builder.name} (${leader.roster.length + 1}/${ROSTER_CAP} on roster).`
    ),
  };
}

/**
 * Dismiss a linked Builder from a Leader's roster cleanly (Section 13.3 / 9).
 */
export function dismissBuilder(
  state: SimulationState,
  leaderId: string,
  builderId: string
): SimulationState {
  const leader = state.leaders.find((l) => l.uuid === leaderId);
  const builder = state.builders.find((b) => b.uuid === builderId);
  if (!leader || !builder) return state;

  const nextLeaders = state.leaders.map((l) =>
    l.uuid === leaderId ? { ...l, roster: l.roster.filter((id) => id !== builderId) } : l
  );
  const nextBuilders = state.builders.map((b) =>
    b.uuid === builderId ? { ...b, linkedLeaderId: null } : b
  );

  return pushLog(
    { ...state, leaders: nextLeaders, builders: nextBuilders },
    'info',
    `Dismissed ${builder.name} from ${leader.name}'s roster. Now independently commandable.`
  );
}

/**
 * Selects responding linked Builders on Start (Section 13.5):
 * - Only idle, living, linked Builders
 * - Must be in loaded chunk and within per-worker travel distance of build site
 * - Sorted closest-first to build site center
 * - Caps at recommendedWorkerCount (from static tier lookup)
 */
export function selectRespondingWorkers(params: {
  leader: LeaderEntity;
  builders: BuilderEntity[];
  siteCenter: Vec3;
  recommendedCount: number;
  maxTravelRange?: number;
}): {
  selected: BuilderEntity[];
  skipped: Array<{ name: string; reason: string }>;
} {
  const {
    leader,
    builders,
    siteCenter,
    recommendedCount,
    maxTravelRange = MAX_WORKER_TRAVEL_RANGE,
  } = params;

  const linked = leader.roster
    .map((id) => builders.find((b) => b.uuid === id))
    .filter((b): b is BuilderEntity => Boolean(b));

  const eligible: Array<{ builder: BuilderEntity; dist: number }> = [];
  const skipped: Array<{ name: string; reason: string }> = [];

  for (const b of linked) {
    if (!b.alive) {
      skipped.push({ name: b.name, reason: 'destroyed' });
      continue;
    }
    if (b.buildState !== 'Idle' || b.activeOrderId !== null || b.busyLabel !== null) {
      skipped.push({ name: b.name, reason: b.busyLabel ? `busy (${b.busyLabel})` : 'busy on another build' });
      continue;
    }
    if (!b.chunkLoaded) {
      skipped.push({ name: b.name, reason: 'chunk unloaded' });
      continue;
    }
    const dist = distanceXZ(b.position, siteCenter);
    if (dist > maxTravelRange) {
      skipped.push({ name: b.name, reason: `out of range (${dist.toFixed(0)}m > ${maxTravelRange}m)` });
      continue;
    }
    eligible.push({ builder: b, dist });
  }

  eligible.sort((a, b) => a.dist - b.dist);

  const selected = eligible.slice(0, recommendedCount).map((e) => e.builder);
  for (const overflow of eligible.slice(recommendedCount)) {
    skipped.push({ name: overflow.builder.name, reason: `reserve (${overflow.dist.toFixed(0)}m away)` });
  }

  return { selected, skipped };
}

/**
 * Splits a rotation-adjusted BoundingBox along its longest horizontal axis
 * into N roughly equal axis-aligned strips (Section 5 / 13.6).
 */
export function splitBoundingBoxIntoZones(
  box: BoundingBox,
  workerCount: number
): BuildZone[] {
  const count = Math.max(1, workerCount);
  const sizeX = box.maxX - box.minX + 1;
  const sizeZ = box.maxZ - box.minZ + 1;
  const splitAlongX = sizeX >= sizeZ;
  const span = splitAlongX ? sizeX : sizeZ;

  const actualZones = Math.min(count, span);
  const zones: BuildZone[] = [];

  for (let i = 0; i < actualZones; i++) {
    const startOffset = Math.floor((i * span) / actualZones);
    const endOffset = Math.floor(((i + 1) * span) / actualZones) - 1;
    const zBox: BoundingBox = splitAlongX
      ? {
          minX: box.minX + startOffset,
          maxX: box.minX + endOffset,
          minY: box.minY,
          maxY: box.maxY,
          minZ: box.minZ,
          maxZ: box.maxZ,
        }
      : {
          minX: box.minX,
          maxX: box.maxX,
          minY: box.minY,
          maxY: box.maxY,
          minZ: box.minZ + startOffset,
          maxZ: box.minZ + endOffset,
        };

    zones.push({
      index: i,
      box: zBox,
      color: ZONE_COLORS[i % ZONE_COLORS.length],
      assignedWorkerId: null,
      assignedWorkerName: null,
      workerAlive: true,
      blockIndices: [],
      placedCount: 0,
      complete: false,
      abandoned: false,
    });
  }

  return zones;
}

function buildPlacedBlockList(
  blueprint: Blueprint,
  origin: Vec3,
  direction: Direction,
  zones: BuildZone[]
): PlacedWorldBlock[] {
  const blocks: PlacedWorldBlock[] = blueprint.blocks.map((b) => {
    const { rx, rz } = rotateLocalOffset(b.x, b.z, blueprint.width, blueprint.length, direction);
    const wx = origin.x + rx;
    const wy = origin.y + b.y;
    const wz = origin.z + rz;

    let zoneIndex = 0;
    for (const z of zones) {
      if (wx >= z.box.minX && wx <= z.box.maxX && wz >= z.box.minZ && wz <= z.box.maxZ) {
        zoneIndex = z.index;
        break;
      }
    }

    return {
      x: wx,
      y: wy,
      z: wz,
      material: b.material,
      placed: false,
      zoneIndex,
      growthStage: b.growthStage,
      hydrated: b.hydrated,
    };
  });

  // Sort bottom-up (y asc) so structures build realistically layer by layer
  blocks.sort((a, b) => (a.y !== b.y ? a.y - b.y : a.zoneIndex !== b.zoneIndex ? a.zoneIndex - b.zoneIndex : a.x - b.x || a.z - b.z));

  for (const z of zones) {
    z.blockIndices = [];
  }
  blocks.forEach((b, idx) => {
    zones[b.zoneIndex]?.blockIndices.push(idx);
  });

  return blocks;
}

/**
 * Starts a Solo or Leader Group build order (Sections 5, 7, 13.5–13.7).
 */
export function startBuildOrder(
  state: SimulationState,
  params: {
    mode: CommandMode;
    gameMode: GameMode;
    blueprintId: string;
    origin: Vec3;
    direction: Direction;
    leaderId?: string;
    builderId?: string;
  }
): { state: SimulationState; ok: boolean; error: string | null; orderId: string | null } {
  const blueprint = getBlueprintById(params.blueprintId);
  if (!blueprint) {
    return { state, ok: false, error: 'Blueprint not found.', orderId: null };
  }

  const orderId = `order-${Date.now()}-${Math.floor(Math.random() * 1000)}`;

  if (params.mode === 'solo') {
    const builder = state.builders.find((b) => b.uuid === (params.builderId ?? state.selectedBuilderId));
    if (!builder || !builder.alive) {
      return { state, ok: false, error: 'Selected Builder is unavailable or destroyed.', orderId: null };
    }
    if (builder.assignedPlayerName && builder.assignedPlayerName !== state.activePlayerName) {
      return { state, ok: false, error: `Currently working for ${builder.assignedPlayerName}.`, orderId: null };
    }
    if (builder.buildState !== 'Idle') {
      return { state, ok: false, error: `${builder.name} is busy (${builder.buildState}).`, orderId: null };
    }

    const validation = validateLocation({
      blueprint,
      origin: params.origin,
      direction: params.direction,
      anchorPosition: builder.position,
      reservations: state.reservations,
      maxRange: MAX_ORDER_RANGE,
    });
    if (!validation.valid) {
      return { state, ok: false, error: validation.reason, orderId: null };
    }

    if (params.gameMode === 'survival') {
      const checklist = computeChecklist(blueprint, builder.inventory);
      if (!checklist.complete) {
        return { state, ok: false, error: 'Material checklist is incomplete (Survival mode).', orderId: null };
      }
    }

    // Reserve materials (do NOT deduct all upfront — consume incrementally per block!)
    const reserved: Partial<Record<MaterialId, number>> = {};
    const remainingInv = { ...builder.inventory };
    if (params.gameMode === 'survival') {
      for (const m of blueprint.materials) {
        reserved[m.material] = m.required;
        remainingInv[m.material] = Math.max(0, (remainingInv[m.material] ?? 0) - m.required);
      }
    }

    const zones = splitBoundingBoxIntoZones(validation.box, 1);
    zones[0].assignedWorkerId = builder.uuid;
    zones[0].assignedWorkerName = builder.name;

    const blocks = buildPlacedBlockList(blueprint, params.origin, params.direction, zones);
    const center = boxCenter(zones[0].box);

    const order: ActiveBuildOrder = {
      id: orderId,
      mode: 'solo',
      gameMode: params.gameMode,
      ownerUuid: builder.uuid,
      ownerName: builder.name,
      playerName: state.activePlayerName,
      blueprintId: blueprint.id,
      blueprintName: blueprint.displayName,
      tier: blueprint.tier,
      isFarm: blueprint.isFarm,
      origin: { ...params.origin },
      direction: params.direction,
      box: validation.box,
      zones,
      blocks,
      recommendedWorkers: 1,
      dispatchedWorkers: [builder.name],
      skippedWorkers: [],
      status: 'Active',
      reservedMaterials: reserved,
      farmValidation: null,
      startedAt: state.tick,
      completedAt: null,
      tickProgress: 0,
    };

    const nextBuilders = state.builders.map((b) =>
      b.uuid === builder.uuid
        ? {
            ...b,
            inventory: remainingInv,
            reservedPool: reserved,
            assignedPlayerName: state.activePlayerName,
            buildState: 'Traveling' as const,
            activeOrderId: orderId,
            assignedZoneIndex: 0,
            targetPos: center,
            blockedTicks: 0,
            retryCount: 0,
          }
        : b
    );

    const reservation: ReservationEntry = {
      orderId,
      ownerName: builder.name,
      ownerUuid: builder.uuid,
      blueprintName: blueprint.displayName,
      box: validation.box,
      createdAt: state.tick,
      state: 'active',
    };

    return {
      ok: true,
      error: null,
      orderId,
      state: pushLog(
        {
          ...state,
          builders: nextBuilders,
          activeOrders: [...state.activeOrders, order],
          reservations: [...state.reservations, reservation],
        },
        'success',
        `Solo build started: ${builder.name} traveling to build ${blueprint.displayName} (${params.gameMode}).`
      ),
    };
  }

  // GROUP BUILD (Leader & Crew)
  const leader = state.leaders.find((l) => l.uuid === (params.leaderId ?? state.selectedLeaderId));
  if (!leader || !leader.alive) {
    return { state, ok: false, error: 'Selected Leader is unavailable or destroyed.', orderId: null };
  }
  if (leader.assignedPlayerName && leader.assignedPlayerName !== state.activePlayerName) {
    return { state, ok: false, error: `Currently working for ${leader.assignedPlayerName}.`, orderId: null };
  }
  if (state.activeOrders.some((o) => o.ownerUuid === leader.uuid && o.status === 'Active')) {
    return { state, ok: false, error: `${leader.name} is already supervising an active build.`, orderId: null };
  }

  const validation = validateLocation({
    blueprint,
    origin: params.origin,
    direction: params.direction,
    anchorPosition: leader.position,
    reservations: state.reservations,
    maxRange: MAX_ORDER_RANGE,
  });
  if (!validation.valid) {
    return { state, ok: false, error: validation.reason, orderId: null };
  }

  if (params.gameMode === 'survival') {
    const checklist = computeChecklist(blueprint, leader.inventory);
    if (!checklist.complete) {
      return { state, ok: false, error: 'Material checklist is incomplete (Survival mode).', orderId: null };
    }
  }

  const recommended = TIER_RECOMMENDED_WORKERS[blueprint.tier];
  const centerSite = boxCenter(validation.box);
  const { selected, skipped } = selectRespondingWorkers({
    leader,
    builders: state.builders,
    siteCenter: centerSite,
    recommendedCount: recommended,
  });

  if (selected.length === 0) {
    return {
      state,
      ok: false,
      error: `No idle linked Builders in range on ${leader.name}'s roster. Recruit or wait for idle workers.`,
      orderId: null,
    };
  }

  // Reserve materials at the LEADER (single site office pool, Section 13.7)
  const reserved: Partial<Record<MaterialId, number>> = {};
  const remainingInv = { ...leader.inventory };
  if (params.gameMode === 'survival') {
    for (const m of blueprint.materials) {
      reserved[m.material] = m.required;
      remainingInv[m.material] = Math.max(0, (remainingInv[m.material] ?? 0) - m.required);
    }
  }

  const zones = splitBoundingBoxIntoZones(validation.box, selected.length);
  const assignedWorkers = selected.slice(0, zones.length);

  zones.forEach((zone, idx) => {
    const w = assignedWorkers[idx];
    zone.assignedWorkerId = w.uuid;
    zone.assignedWorkerName = w.name;
  });

  const blocks = buildPlacedBlockList(blueprint, params.origin, params.direction, zones);

  const order: ActiveBuildOrder = {
    id: orderId,
    mode: 'group',
    gameMode: params.gameMode,
    ownerUuid: leader.uuid,
    ownerName: leader.name,
    playerName: state.activePlayerName,
    blueprintId: blueprint.id,
    blueprintName: blueprint.displayName,
    tier: blueprint.tier,
    isFarm: blueprint.isFarm,
    origin: { ...params.origin },
    direction: params.direction,
    box: validation.box,
    zones,
    blocks,
    recommendedWorkers: recommended,
    dispatchedWorkers: assignedWorkers.map((w) => w.name),
    skippedWorkers: skipped,
    status: 'Active',
    reservedMaterials: reserved,
    farmValidation: null,
    startedAt: state.tick,
    completedAt: null,
    tickProgress: 0,
  };

  const assignedMap = new Map<string, BuildZone>();
  zones.forEach((z) => {
    if (z.assignedWorkerId) assignedMap.set(z.assignedWorkerId, z);
  });

  const nextLeaders = state.leaders.map((l) =>
    l.uuid === leader.uuid
      ? {
          ...l,
          inventory: remainingInv,
          reservedPool: { ...reserved },
          assignedPlayerName: state.activePlayerName,
        }
      : l
  );

  const nextBuilders = state.builders.map((b) => {
    const z = assignedMap.get(b.uuid);
    if (!z) return b;
    return {
      ...b,
      assignedPlayerName: state.activePlayerName,
      buildState: 'Traveling' as const,
      activeOrderId: orderId,
      assignedZoneIndex: z.index,
      targetPos: boxCenter(z.box),
      blockedTicks: 0,
      retryCount: 0,
    };
  });

  const reservation: ReservationEntry = {
    orderId,
    ownerName: leader.name,
    ownerUuid: leader.uuid,
    blueprintName: blueprint.displayName,
    box: validation.box,
    createdAt: state.tick,
    state: 'active',
  };

  const shortCrewNote =
    assignedWorkers.length < recommended
      ? ` (proceeding with ${assignedWorkers.length}/${recommended} recommended)`
      : '';
  const skipNote = skipped.length > 0 ? ` Skipped: ${skipped.map((s) => `${s.name} [${s.reason}]`).join(', ')}.` : '';

  return {
    ok: true,
    error: null,
    orderId,
    state: pushLog(
      {
        ...state,
        leaders: nextLeaders,
        builders: nextBuilders,
        activeOrders: [...state.activeOrders, order],
        reservations: [...state.reservations, reservation],
      },
      'success',
      `Group build dispatched: ${leader.name} called ${assignedWorkers.length} linked Builders to ${blueprint.displayName}${shortCrewNote}.${skipNote}`
    ),
  };
}

/**
 * Cancels pre-start deposits and refunds them cleanly (Sections 5, 11, 13.8).
 */
export function cancelPreStart(
  state: SimulationState,
  mode: CommandMode,
  entityId: string
): SimulationState {
  if (mode === 'solo') {
    const builder = state.builders.find((b) => b.uuid === entityId);
    if (!builder) return state;
    const refundedItems = Object.entries(builder.inventory).filter(([, c]) => (c ?? 0) > 0);
    const totalRefunded = refundedItems.reduce((sum, [, c]) => sum + (c ?? 0), 0);
    return pushLog(
      {
        ...state,
        builders: state.builders.map((b) =>
          b.uuid === entityId ? { ...b, inventory: {}, assignedPlayerName: null } : b
        ),
      },
      'info',
      `Cancelled solo order on ${builder.name}. Refunded ${totalRefunded} deposited items and cleared player assignment.`
    );
  }
  const leader = state.leaders.find((l) => l.uuid === entityId);
  if (!leader) return state;
  const totalRefunded = Object.values(leader.inventory).reduce((sum, c) => sum + (c ?? 0), 0);
  return pushLog(
    {
      ...state,
      leaders: state.leaders.map((l) =>
        l.uuid === entityId ? { ...l, inventory: {}, assignedPlayerName: null } : l
      ),
    },
    'info',
    `Cancelled group order on ${leader.name}. Refunded ${totalRefunded} deposited items and cleared assignment.`
  );
}

/**
 * Simulates a worker dying mid-build (Sections 11 & 13.8):
 * - Partial structure stays as-is
 * - Solo: unconsumed reserved materials drop at death location, reservation released
 * - Group: zone left unfinished (no reassignment in v1), link removed from roster,
 *          overall completion does NOT block on this dead worker's zone!
 */
export function handleWorkerDeath(state: SimulationState, builderId: string): SimulationState {
  const builder = state.builders.find((b) => b.uuid === builderId);
  if (!builder || !builder.alive) return state;

  const drops: DroppedItemStack[] = [];
  let nextReservations = state.reservations;
  let nextActiveOrders = state.activeOrders.map((o) => ({ ...o, zones: o.zones.map((z) => ({ ...z })) }));

  // Remove link from any Leader's roster
  const nextLeaders = state.leaders.map((l) => ({
    ...l,
    roster: l.roster.filter((id) => id !== builderId),
  }));

  if (builder.activeOrderId) {
    const order = nextActiveOrders.find((o) => o.id === builder.activeOrderId);
    if (order) {
      if (order.mode === 'solo') {
        // Drop unconsumed reserved materials at death site & release reservation
        for (const [mat, qty] of Object.entries(order.reservedMaterials)) {
          if ((qty ?? 0) > 0) {
            drops.push({
              id: `drop-${Date.now()}-${mat}`,
              material: mat as MaterialId,
              count: qty as number,
              position: { ...builder.position },
              reason: `${builder.name} died mid-build`,
              createdAt: state.tick,
            });
          }
        }
        order.reservedMaterials = {};
        order.status = 'Failed';
        nextReservations = nextReservations.filter((r) => r.orderId !== order.id);
      } else {
        // Group build: mark this worker's zone dead/partial — NO reassignment in v1
        const zone = order.zones.find((z) => z.assignedWorkerId === builderId);
        if (zone) {
          zone.workerAlive = false;
        }
      }
    }
  }

  const nextBuilders = state.builders.map((b) =>
    b.uuid === builderId
      ? {
          ...b,
          alive: false,
          linkedLeaderId: null,
          activeOrderId: null,
          assignedPlayerName: null,
          buildState: 'Abandoned' as const,
          reservedPool: {},
        }
      : b
  );

  // Check if any active group orders now qualify as Complete (all living workers finished)
  const { activeOrders, completedOrders, reservations, hasSoloDone, logs } = finalizeEligibleOrders(
    nextActiveOrders,
    state.completedOrders,
    nextReservations,
    state.hasCompletedSoloBuild
  );

  let nextState: SimulationState = {
    ...state,
    builders: nextBuilders,
    leaders: nextLeaders,
    activeOrders,
    completedOrders,
    reservations,
    droppedItems: [...drops, ...state.droppedItems].slice(0, 24),
    hasCompletedSoloBuild: hasSoloDone,
  };

  for (const msg of logs) {
    nextState = pushLog(nextState, 'success', msg);
  }

  const dropText = drops.length > 0 ? ` Refunded ${drops.reduce((s, d) => s + d.count, 0)} unconsumed items at death spot.` : ' Assigned zone left partial; link removed from roster.';
  return pushLog(nextState, 'error', `${builder.name} was destroyed mid-build.${dropText}`);
}

/**
 * Simulates the Leader dying mid-build (Section 13.8):
 * - Group build pauses/freezes in place (workers lose supply line)
 * - Unconsumed reserved materials drop at Leader's death location
 * - ALL linked Builders become unlinked (ownerless) simultaneously!
 */
export function handleLeaderDeath(state: SimulationState, leaderId: string): SimulationState {
  const leader = state.leaders.find((l) => l.uuid === leaderId);
  if (!leader || !leader.alive) return state;

  const drops: DroppedItemStack[] = [];
  const nextActiveOrders = state.activeOrders.map((o) => {
    if (o.mode === 'group' && o.ownerUuid === leaderId && o.status === 'Active') {
      for (const [mat, qty] of Object.entries(o.reservedMaterials)) {
        if ((qty ?? 0) > 0) {
          drops.push({
            id: `drop-${Date.now()}-${mat}-${Math.random()}`,
            material: mat as MaterialId,
            count: qty as number,
            position: { ...leader.position },
            reason: `${leader.name} died (group contract ended)`,
            createdAt: state.tick,
          });
        }
      }
      return { ...o, status: 'Paused' as const, reservedMaterials: {} };
    }
    return o;
  });

  // Pause workers on this leader's order & clear ALL roster links simultaneously
  const nextBuilders = state.builders.map((b) => {
    const wasLinked = b.linkedLeaderId === leaderId;
    const onOrder = nextActiveOrders.some((o) => o.ownerUuid === leaderId && o.id === b.activeOrderId);
    if (!wasLinked && !onOrder) return b;
    return {
      ...b,
      linkedLeaderId: wasLinked ? null : b.linkedLeaderId,
      buildState: onOrder ? ('Idle' as const) : b.buildState,
      activeOrderId: onOrder ? null : b.activeOrderId,
      assignedZoneIndex: onOrder ? null : b.assignedZoneIndex,
      assignedPlayerName: onOrder ? null : b.assignedPlayerName,
      targetPos: onOrder ? null : b.targetPos,
    };
  });

  const nextReservations = state.reservations.filter((r) => r.ownerUuid !== leaderId);
  const nextLeaders = state.leaders.map((l) =>
    l.uuid === leaderId
      ? { ...l, alive: false, roster: [], reservedPool: {}, assignedPlayerName: null }
      : l
  );

  const droppedTotal = drops.reduce((s, d) => s + d.count, 0);
  const freedCount = leader.roster.length;

  return pushLog(
    {
      ...state,
      leaders: nextLeaders,
      builders: nextBuilders,
      activeOrders: nextActiveOrders,
      reservations: nextReservations,
      droppedItems: [...drops, ...state.droppedItems].slice(0, 24),
    },
    'error',
    `${leader.name} died mid-build. Group job frozen in place, ${droppedTotal} reserved items dropped at desk, and ${freedCount} linked Builders returned to independent status.`
  );
}

/**
 * Triggers a simulated obstruction on an active worker (tests Blocked -> Retrying state machine).
 */
export function triggerObstruction(state: SimulationState, builderId?: string): SimulationState {
  const target =
    (builderId && state.builders.find((b) => b.uuid === builderId)) ||
    state.builders.find((b) => b.alive && (b.buildState === 'Building' || b.buildState === 'Traveling'));
  if (!target) {
    return pushLog(state, 'warning', 'No active Builder available to obstruct.');
  }
  return pushLog(
    {
      ...state,
      builders: state.builders.map((b) =>
        b.uuid === target.uuid ? { ...b, buildState: 'Blocked' as const, blockedTicks: 0 } : b
      ),
    },
    'warning',
    `Obstruction placed in front of ${target.name} — state changed to Blocked (will Retry).`
  );
}

export function clearObstruction(state: SimulationState, builderId: string): SimulationState {
  return pushLog(
    {
      ...state,
      builders: state.builders.map((b) =>
        b.uuid === builderId && (b.buildState === 'Blocked' || b.buildState === 'Retrying')
          ? { ...b, buildState: 'Building' as const, blockedTicks: 0, retryCount: 0 }
          : b
      ),
    },
    'info',
    `Obstruction cleared. Builder resumed Building.`
  );
}

/**
 * Completion rule (Section 13.8):
 * A group build is considered complete when every zone whose assigned worker
 * is still alive has finished; a zone left behind by a dead worker does NOT block completion.
 */
function finalizeEligibleOrders(
  activeOrders: ActiveBuildOrder[],
  completedOrders: ActiveBuildOrder[],
  reservations: ReservationEntry[],
  hasSoloDone: boolean
): {
  activeOrders: ActiveBuildOrder[];
  completedOrders: ActiveBuildOrder[];
  reservations: ReservationEntry[];
  hasSoloDone: boolean;
  logs: string[];
} {
  const stillActive: ActiveBuildOrder[] = [];
  const nextCompleted = [...completedOrders];
  let nextRes = [...reservations];
  let nextSoloDone = hasSoloDone;
  const logs: string[] = [];

  for (const order of activeOrders) {
    if (order.status !== 'Active') {
      stillActive.push(order);
      continue;
    }
    const livingZones = order.zones.filter((z) => z.workerAlive && !z.abandoned);
    if (livingZones.length === 0) {
      order.status = 'Failed';
      nextRes = nextRes.filter((r) => r.orderId !== order.id);
      logs.push(`${order.blueprintName} marked Failed (no living/active workers remaining); reservation released.`);
      stillActive.push(order);
      continue;
    }
    const allDone = livingZones.every((z) => z.complete);
    if (allDone) {
      const doneOrder: ActiveBuildOrder = { ...order, status: 'Complete' };
      if (doneOrder.isFarm && !doneOrder.farmValidation) {
        doneOrder.farmValidation = runFarmPostPlacementValidator(doneOrder.blocks);
        logs.push(`Farm validator ran for ${doneOrder.blueprintName}: ${doneOrder.farmValidation.summary}`);
      }
      const hadDeadWorker = order.zones.some((z) => !z.workerAlive);
      logs.push(
        hadDeadWorker
          ? `${order.blueprintName} marked Complete (all living-worker zones finished; dead worker's zone left partial).`
          : `${order.blueprintName} build Complete! Reservation released.`
      );
      if (order.mode === 'solo') {
        nextSoloDone = true;
      }
      nextCompleted.unshift(doneOrder);
      nextRes = nextRes.filter((r) => r.orderId !== order.id);
    } else {
      stillActive.push(order);
    }
  }

  return {
    activeOrders: stillActive,
    completedOrders: nextCompleted,
    reservations: nextRes,
    hasSoloDone: nextSoloDone,
    logs,
  };
}

/**
 * Pure tick function (advances movement, state machine, and tick-batched block placement).
 */
export function tickSimulation(
  state: SimulationState,
  deltaSeconds: number,
  blocksPerStep = 2
): SimulationState {
  if (state.activeOrders.length === 0) {
    return state;
  }

  const builders = state.builders.map((b) => ({ ...b, position: { ...b.position } }));
  const leaders = state.leaders.map((l) => ({ ...l, reservedPool: { ...l.reservedPool } }));
  const activeOrders = state.activeOrders.map((o) => ({
    ...o,
    zones: o.zones.map((z) => ({ ...z })),
    blocks: o.blocks.map((blk) => ({ ...blk })),
    reservedMaterials: { ...o.reservedMaterials },
  }));
  const newLogs: Array<{ kind: SimLogEntry['kind']; msg: string }> = [];

  for (const builder of builders) {
    if (!builder.alive || !builder.activeOrderId) continue;
    const order = activeOrders.find((o) => o.id === builder.activeOrderId);
    if (!order || order.status !== 'Active') continue;
    const zone = builder.assignedZoneIndex !== null ? order.zones[builder.assignedZoneIndex] : undefined;
    if (!zone) continue;

    // Handle Blocked / Retrying state machine
    if (builder.buildState === 'Blocked') {
      builder.blockedTicks += 1;
      if (builder.blockedTicks >= 3) {
        builder.buildState = 'Retrying';
        builder.blockedTicks = 0;
        builder.retryCount += 1;
        if (builder.retryCount > MAX_BUILD_RETRIES) {
          builder.buildState = 'Abandoned';
          zone.abandoned = true;
          newLogs.push({ kind: 'error', msg: `${builder.name} exceeded retry limit (${MAX_BUILD_RETRIES}) — zone marked Abandoned.` });
          builder.activeOrderId = null;
          builder.assignedZoneIndex = null;
          builder.assignedPlayerName = null;
        }
      }
      continue;
    }

    if (builder.buildState === 'Retrying') {
      builder.blockedTicks += 1;
      if (builder.blockedTicks >= 3) {
        // Automatically clears obstruction after brief retry unless still stuck
        builder.buildState = 'Building';
        builder.blockedTicks = 0;
        newLogs.push({ kind: 'info', msg: `${builder.name} cleared obstruction on retry #${builder.retryCount}.` });
      }
      continue;
    }

    if (builder.buildState === 'Traveling' && builder.targetPos) {
      const dx = builder.targetPos.x - builder.position.x;
      const dz = builder.targetPos.z - builder.position.z;
      const dist = Math.sqrt(dx * dx + dz * dz);
      const speed = 5.2 * deltaSeconds;
      if (dist <= 1.8) {
        builder.buildState = 'Building';
        newLogs.push({ kind: 'info', msg: `${builder.name} arrived at Zone ${zone.index + 1} — Building.` });
      } else {
        builder.position.x += (dx / dist) * Math.min(speed, dist);
        builder.position.z += (dz / dist) * Math.min(speed, dist);
        builder.rotationY = Math.atan2(dx, dz);
      }
      continue;
    }

    if (builder.buildState === 'Building') {
      let placedNow = 0;
      for (const blkIdx of zone.blockIndices) {
        if (placedNow >= blocksPerStep) break;
        const blk = order.blocks[blkIdx];
        if (!blk || blk.placed) continue;

        blk.placed = true;
        zone.placedCount += 1;
        placedNow += 1;

        // Incremental material consumption from reserved stock (Section 7 / 13.7)
        if (order.gameMode === 'survival') {
          const cur = order.reservedMaterials[blk.material] ?? 0;
          order.reservedMaterials[blk.material] = Math.max(0, cur - 1);
          if (order.mode === 'group') {
            const leader = leaders.find((l) => l.uuid === order.ownerUuid);
            if (leader) {
              leader.reservedPool = { ...order.reservedMaterials };
            }
          } else {
            builder.reservedPool = { ...order.reservedMaterials };
          }
        }

        // Face toward the block being placed
        const bdx = blk.x + 0.5 - builder.position.x;
        const bdz = blk.z + 0.5 - builder.position.z;
        if (bdx * bdx + bdz * bdz > 0.01) {
          builder.rotationY = Math.atan2(bdx, bdz);
        }
      }

      if (zone.placedCount >= zone.blockIndices.length) {
        zone.complete = true;
        builder.buildState = 'Idle';
        builder.activeOrderId = null;
        builder.assignedZoneIndex = null;
        builder.assignedPlayerName = null;
        builder.targetPos = null;
        newLogs.push({ kind: 'info', msg: `${builder.name} completed Zone ${zone.index + 1} for ${order.blueprintName}.` });
      }
    }
  }

  // Clear leader assignment when order finishes
  const finalized = finalizeEligibleOrders(
    activeOrders,
    state.completedOrders,
    state.reservations,
    state.hasCompletedSoloBuild
  );

  for (const done of finalized.completedOrders) {
    if (!state.completedOrders.some((c) => c.id === done.id)) {
      const l = leaders.find((ld) => ld.uuid === done.ownerUuid);
      if (l) {
        l.assignedPlayerName = null;
        l.reservedPool = {};
      }
    }
  }

  let nextState: SimulationState = {
    ...state,
    builders,
    leaders,
    activeOrders: finalized.activeOrders,
    completedOrders: finalized.completedOrders,
    reservations: finalized.reservations,
    hasCompletedSoloBuild: finalized.hasSoloDone,
    tick: state.tick + 1,
  };

  for (const l of newLogs) {
    nextState = pushLog(nextState, l.kind, l.msg);
  }
  for (const msg of finalized.logs) {
    nextState = pushLog(nextState, 'success', msg);
  }

  return nextState;
}

/**
 * Deterministic initial village state with 2 Foremen (for exclusivity testing)
 * and 7 Builders (wearing Bob the Builder skin) positioned across the village.
 */
export function createInitialSimulationState(): SimulationState {
  const foreman1: LeaderEntity = {
    uuid: 'ldr-01-foreman-aldric',
    name: 'Foreman Aldric',
    position: { x: -10.5, y: 0, z: -10.5 },
    rotationY: Math.PI / 4,
    alive: true,
    roster: ['bld-01-bob', 'bld-02-ben', 'bld-03-clara', 'bld-04-derek'],
    assignedPlayerName: null,
    inventory: {},
    reservedPool: {},
    deskPos: { x: -10.5, y: 0, z: -12 },
  };

  const foreman2: LeaderEntity = {
    uuid: 'ldr-02-foreman-marta',
    name: 'Foreman Marta',
    position: { x: 14, y: 0, z: -11 },
    rotationY: -Math.PI / 4,
    alive: true,
    roster: ['bld-07-gwen'],
    assignedPlayerName: null,
    inventory: {},
    reservedPool: {},
    deskPos: { x: 14, y: 0, z: -12.5 },
  };

  const builders: BuilderEntity[] = [
    {
      uuid: 'bld-01-bob',
      name: 'Bob',
      position: { x: -6.2, y: 0, z: -5.2 },
      rotationY: 0,
      alive: true,
      linkedLeaderId: foreman1.uuid,
      assignedPlayerName: null,
      chunkLoaded: true,
      inventory: {},
      reservedPool: {},
      buildState: 'Idle',
      activeOrderId: null,
      assignedZoneIndex: null,
      targetPos: null,
      blockedTicks: 0,
      retryCount: 0,
      maxRetries: MAX_BUILD_RETRIES,
      homePos: { x: -6.2, y: 0, z: -5.2 },
      busyLabel: null,
    },
    {
      uuid: 'bld-02-ben',
      name: 'Ben',
      position: { x: -4.5, y: 0, z: -9.5 },
      rotationY: 0.4,
      alive: true,
      linkedLeaderId: foreman1.uuid,
      assignedPlayerName: null,
      chunkLoaded: true,
      inventory: {},
      reservedPool: {},
      buildState: 'Idle',
      activeOrderId: null,
      assignedZoneIndex: null,
      targetPos: null,
      blockedTicks: 0,
      retryCount: 0,
      maxRetries: MAX_BUILD_RETRIES,
      homePos: { x: -4.5, y: 0, z: -9.5 },
      busyLabel: null,
    },
    {
      uuid: 'bld-03-clara',
      name: 'Clara',
      position: { x: 3.5, y: 0, z: -10 },
      rotationY: -0.3,
      alive: true,
      linkedLeaderId: foreman1.uuid,
      assignedPlayerName: null,
      chunkLoaded: true,
      inventory: {},
      reservedPool: {},
      buildState: 'Idle',
      activeOrderId: null,
      assignedZoneIndex: null,
      targetPos: null,
      blockedTicks: 0,
      retryCount: 0,
      maxRetries: MAX_BUILD_RETRIES,
      homePos: { x: 3.5, y: 0, z: -10 },
      busyLabel: null,
    },
    {
      uuid: 'bld-04-derek',
      name: 'Derek',
      position: { x: -13, y: 0, z: 6 },
      rotationY: 1.2,
      alive: true,
      linkedLeaderId: foreman1.uuid,
      assignedPlayerName: null,
      chunkLoaded: true,
      inventory: {},
      reservedPool: {},
      buildState: 'Idle',
      activeOrderId: null,
      assignedZoneIndex: null,
      targetPos: null,
      blockedTicks: 0,
      retryCount: 0,
      maxRetries: MAX_BUILD_RETRIES,
      homePos: { x: -13, y: 0, z: 6 },
      busyLabel: null,
    },
    {
      uuid: 'bld-05-eli',
      name: 'Eli',
      position: { x: 10.5, y: 0, z: 5.5 },
      rotationY: -1.1,
      alive: true,
      linkedLeaderId: null, // Unlinked — ready to recruit!
      assignedPlayerName: null,
      chunkLoaded: true,
      inventory: {},
      reservedPool: {},
      buildState: 'Idle',
      activeOrderId: null,
      assignedZoneIndex: null,
      targetPos: null,
      blockedTicks: 0,
      retryCount: 0,
      maxRetries: MAX_BUILD_RETRIES,
      homePos: { x: 10.5, y: 0, z: 5.5 },
      busyLabel: null,
    },
    {
      uuid: 'bld-06-finn',
      name: 'Finn',
      position: { x: 11.5, y: 0, z: -2.5 },
      rotationY: -0.9,
      alive: true,
      linkedLeaderId: null, // Unlinked — ready to recruit!
      assignedPlayerName: null,
      chunkLoaded: true,
      inventory: {},
      reservedPool: {},
      buildState: 'Idle',
      activeOrderId: null,
      assignedZoneIndex: null,
      targetPos: null,
      blockedTicks: 0,
      retryCount: 0,
      maxRetries: MAX_BUILD_RETRIES,
      homePos: { x: 11.5, y: 0, z: -2.5 },
      busyLabel: null,
    },
    {
      uuid: 'bld-07-gwen',
      name: 'Gwen',
      position: { x: 12.5, y: 0, z: -8.5 },
      rotationY: -2.0,
      alive: true,
      linkedLeaderId: foreman2.uuid, // Linked to Foreman Marta for exclusivity check!
      assignedPlayerName: null,
      chunkLoaded: true,
      inventory: {},
      reservedPool: {},
      buildState: 'Idle',
      activeOrderId: null,
      assignedZoneIndex: null,
      targetPos: null,
      blockedTicks: 0,
      retryCount: 0,
      maxRetries: MAX_BUILD_RETRIES,
      homePos: { x: 12.5, y: 0, z: -8.5 },
      busyLabel: null,
    },
  ];

  return {
    leaders: [foreman1, foreman2],
    builders,
    activeOrders: [],
    completedOrders: [],
    reservations: [],
    droppedItems: [],
    logs: [
      makeLog('info', 'Village initialized with Foreman Aldric (4 linked Builders), Foreman Marta (1 linked Builder), and 2 free Builders ready to recruit.'),
    ],
    hasCompletedSoloBuild: false,
    selectedLeaderId: foreman1.uuid,
    selectedBuilderId: 'bld-05-eli',
    activePlayerName: 'Alex',
    playerPosition: { x: -4, y: 0, z: 0 },
    tick: 0,
  };
}

export function getSuggestedOrigin(blueprint: Blueprint): Vec3 {
  return {
    x: -Math.floor(blueprint.width / 2),
    y: 0,
    z: -Math.floor(blueprint.length / 2) + 2,
  };
}

export { BLUEPRINT_REGISTRY };
