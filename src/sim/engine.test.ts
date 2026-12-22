import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ROSTER_CAP,
  TIER_RECOMMENDED_WORKERS,
  getBlueprintById,
  getRotatedDimensions,
  runFarmPostPlacementValidator,
} from './blueprints';
import {
  computeChecklist,
  createInitialSimulationState,
  depositMaterial,
  dismissBuilder,
  handleLeaderDeath,
  handleWorkerDeath,
  recruitBuilder,
  selectRespondingWorkers,
  splitBoundingBoxIntoZones,
  startBuildOrder,
  tickSimulation,
  validateLocation,
} from './engine';

test('tier lookup table maps Small/Medium/Large to 1/3/6 workers', () => {
  assert.equal(TIER_RECOMMENDED_WORKERS.Small, 1);
  assert.equal(TIER_RECOMMENDED_WORKERS.Medium, 3);
  assert.equal(TIER_RECOMMENDED_WORKERS.Large, 6);
});

test('shared rotation helper swaps width and length for E and W', () => {
  assert.deepEqual(getRotatedDimensions(9, 6, 'N'), { rotatedWidth: 9, rotatedLength: 6 });
  assert.deepEqual(getRotatedDimensions(9, 6, 'S'), { rotatedWidth: 9, rotatedLength: 6 });
  assert.deepEqual(getRotatedDimensions(9, 6, 'E'), { rotatedWidth: 6, rotatedLength: 9 });
  assert.deepEqual(getRotatedDimensions(9, 6, 'W'), { rotatedWidth: 6, rotatedLength: 9 });
});

test('deposit rejects unneeded items and caps checklist display at 100% with surplus kept', () => {
  const smallHouse = getBlueprintById('builder:small_house')!;
  const bad = depositMaterial({}, smallHouse, 'dirt', 10);
  assert.equal(bad.accepted, false);
  assert.match(bad.reason ?? '', /not required/i);

  const req = smallHouse.materials[0];
  const over = depositMaterial({}, smallHouse, req.material, req.required + 12);
  assert.equal(over.accepted, true);

  const checklist = computeChecklist(smallHouse, over.inventory);
  const row = checklist.rows.find((r) => r.material === req.material)!;
  assert.equal(row.depositedCapped, req.required);
  assert.equal(row.surplus, 12);
  assert.equal(row.satisfied, true);
});

test('recruit enforces exclusivity and two-way UUID links, and dismiss clears both sides', () => {
  let state = createInitialSimulationState();
  const foreman1 = state.leaders[0];
  const gwenLinkedToMarta = state.builders.find((b) => b.uuid === 'bld-07-gwen')!;

  const conflict = recruitBuilder(state, foreman1.uuid, gwenLinkedToMarta.uuid);
  assert.equal(conflict.ok, false);
  assert.match(conflict.error ?? '', /already working for another foreman/i);

  const eliFree = state.builders.find((b) => b.uuid === 'bld-05-eli')!;
  const okRes = recruitBuilder(state, foreman1.uuid, eliFree.uuid);
  assert.equal(okRes.ok, true);
  state = okRes.state;
  assert.equal(state.builders.find((b) => b.uuid === eliFree.uuid)!.linkedLeaderId, foreman1.uuid);
  assert.ok(state.leaders[0].roster.includes(eliFree.uuid));

  state = dismissBuilder(state, foreman1.uuid, eliFree.uuid);
  assert.equal(state.builders.find((b) => b.uuid === eliFree.uuid)!.linkedLeaderId, null);
  assert.ok(!state.leaders[0].roster.includes(eliFree.uuid));
});

test('roster cap rejects recruiting beyond ROSTER_CAP (8)', () => {
  const state = createInitialSimulationState();
  state.leaders[0].roster = Array.from({ length: ROSTER_CAP }, (_, i) => `fake-${i}`);
  const res = recruitBuilder(state, state.leaders[0].uuid, 'bld-05-eli');
  assert.equal(res.ok, false);
  assert.match(res.error ?? '', /full/i);
});

test('closest-first selection skips unloaded/out-of-range/busy workers without blocking', () => {
  const state = createInitialSimulationState();
  // Mark Derek (farther) unloaded and Bob busy
  state.builders = state.builders.map((b) => {
    if (b.uuid === 'bld-04-derek') return { ...b, chunkLoaded: false };
    if (b.uuid === 'bld-01-bob') return { ...b, busyLabel: 'solo job' };
    return b;
  });

  const { selected, skipped } = selectRespondingWorkers({
    leader: state.leaders[0],
    builders: state.builders,
    siteCenter: { x: 0, y: 0, z: 0 },
    recommendedCount: 3,
  });

  assert.equal(selected.length, 2); // Only Ben and Clara eligible
  assert.ok(skipped.some((s) => s.name === 'Derek' && /unloaded/i.test(s.reason)));
  assert.ok(skipped.some((s) => s.name === 'Bob' && /busy/i.test(s.reason)));
});

test('splitBoundingBoxIntoZones cuts along longest horizontal axis', () => {
  const wideBox = { minX: 0, maxX: 8, minY: 0, maxY: 4, minZ: 0, maxZ: 5 };
  const zonesX = splitBoundingBoxIntoZones(wideBox, 3);
  assert.equal(zonesX.length, 3);
  assert.deepEqual(
    zonesX.map((z) => [z.box.minX, z.box.maxX]),
    [
      [0, 2],
      [3, 5],
      [6, 8],
    ]
  );

  const tallZBox = { minX: 0, maxX: 3, minY: 0, maxY: 4, minZ: 0, maxZ: 11 };
  const zonesZ = splitBoundingBoxIntoZones(tallZBox, 3);
  assert.deepEqual(
    zonesZ.map((z) => [z.box.minZ, z.box.maxZ]),
    [
      [0, 3],
      [4, 7],
      [8, 11],
    ]
  );
});

test('location validation rejects range overflow and overlapping reservations', () => {
  const bp = getBlueprintById('builder:oak_cottage')!;
  const tooFar = validateLocation({
    blueprint: bp,
    origin: { x: 50, y: 0, z: 50 },
    direction: 'N',
    anchorPosition: { x: 0, y: 0, z: 0 },
    reservations: [],
  });
  assert.equal(tooFar.valid, false);
  assert.equal(tooFar.checkFailed, 'range');

  const overlap = validateLocation({
    blueprint: bp,
    origin: { x: 0, y: 0, z: 0 },
    direction: 'N',
    anchorPosition: { x: -4, y: 0, z: 0 },
    reservations: [
      {
        orderId: 'res-1',
        ownerName: 'Foreman Aldric',
        ownerUuid: 'ldr-1',
        blueprintName: 'Existing',
        box: { minX: 2, maxX: 6, minY: 0, maxY: 4, minZ: 1, maxZ: 4 },
        createdAt: 0,
        state: 'active',
      },
    ],
  });
  assert.equal(overlap.valid, false);
  assert.equal(overlap.checkFailed, 'overlap');
});

test('leader death freezes group build, drops reserved materials, and unlinks all builders', () => {
  let state = createInitialSimulationState();
  const bp = getBlueprintById('builder:oak_cottage')!;
  // Fill leader inventory with exact materials
  const inv: Record<string, number> = {};
  for (const m of bp.materials) inv[m.material] = m.required;
  state.leaders[0].inventory = inv;

  const started = startBuildOrder(state, {
    mode: 'group',
    gameMode: 'survival',
    blueprintId: bp.id,
    origin: { x: -4, y: 0, z: 2 },
    direction: 'N',
  });
  assert.equal(started.ok, true);
  state = started.state;

  const linkedBefore = state.builders.filter((b) => b.linkedLeaderId === state.leaders[0].uuid).length;
  assert.equal(linkedBefore, 4);

  state = handleLeaderDeath(state, state.leaders[0].uuid);
  assert.equal(state.leaders[0].alive, false);
  assert.equal(state.activeOrders[0].status, 'Paused');
  assert.ok(state.droppedItems.length > 0);
  assert.equal(state.builders.filter((b) => b.linkedLeaderId === state.leaders[0].uuid).length, 0);
  assert.equal(state.reservations.length, 0);
});

test('worker death in group build leaves zone partial and does not block completion', () => {
  let state = createInitialSimulationState();
  const bp = getBlueprintById('builder:oak_cottage')!;
  const started = startBuildOrder(state, {
    mode: 'group',
    gameMode: 'creative',
    blueprintId: bp.id,
    origin: { x: -4, y: 0, z: 2 },
    direction: 'N',
  });
  assert.equal(started.ok, true);
  state = started.state;

  const victimId = state.activeOrders[0].zones[0].assignedWorkerId!;
  state = handleWorkerDeath(state, victimId);

  // Advance ticks until remaining 2 workers finish
  for (let i = 0; i < 200; i++) {
    state = tickSimulation(state, 0.5, 4);
    if (state.activeOrders.length === 0) break;
  }

  assert.equal(state.activeOrders.length, 0);
  assert.equal(state.completedOrders.length, 1);
  assert.equal(state.completedOrders[0].zones[0].workerAlive, false);
  assert.equal(state.completedOrders[0].status, 'Complete');
});

test('farm post-placement validator repairs hydration and normalizes wheat stages', () => {
  const report = runFarmPostPlacementValidator([
    { x: 2, y: 0, z: 2, material: 'water_bucket', placed: true, zoneIndex: 0 },
    { x: 3, y: 0, z: 2, material: 'farmland', placed: true, zoneIndex: 0, hydrated: false },
    { x: 3, y: 1, z: 2, material: 'wheat_seeds', placed: true, zoneIndex: 0, growthStage: 6 },
  ]);
  assert.equal(report.ran, true);
  assert.equal(report.repairedHydration, 1);
  assert.equal(report.cropsNormalized, 1);
});

test('leader cannot start a second concurrent group build while supervising an active one', () => {
  const state = createInitialSimulationState();
  const bp = getBlueprintById('builder:small_house')!;
  const first = startBuildOrder(state, {
    mode: 'group',
    gameMode: 'creative',
    blueprintId: bp.id,
    origin: { x: -4, y: 0, z: 2 },
    direction: 'N',
  });
  assert.equal(first.ok, true);

  const second = startBuildOrder(first.state, {
    mode: 'group',
    gameMode: 'creative',
    blueprintId: bp.id,
    origin: { x: 4, y: 0, z: 2 },
    direction: 'N',
  });
  assert.equal(second.ok, false);
  assert.match(second.error ?? '', /already supervising an active build/i);
});

test('group order transitions to Failed and releases reservation if all assigned workers die', () => {
  let state = createInitialSimulationState();
  const bp = getBlueprintById('builder:oak_cottage')!;
  const started = startBuildOrder(state, {
    mode: 'group',
    gameMode: 'creative',
    blueprintId: bp.id,
    origin: { x: -4, y: 0, z: 2 },
    direction: 'N',
  });
  assert.equal(started.ok, true);
  state = started.state;

  const assignedIds = state.activeOrders[0].zones
    .map((z) => z.assignedWorkerId)
    .filter((id): id is string => Boolean(id));
  for (const id of assignedIds) {
    state = handleWorkerDeath(state, id);
  }

  assert.equal(state.activeOrders[0].status, 'Failed');
  assert.equal(state.reservations.length, 0);
});
