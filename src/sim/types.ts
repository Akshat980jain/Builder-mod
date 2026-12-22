export type Direction = 'N' | 'E' | 'S' | 'W';

export type BlueprintCategory = 'Housing' | 'Farms' | 'Utility';

export type BlueprintTier = 'Small' | 'Medium' | 'Large';

export type GameMode = 'survival' | 'creative';

export type CommandMode = 'solo' | 'group';

export type MaterialId =
  | 'oak_planks'
  | 'oak_log'
  | 'cobblestone'
  | 'stone_bricks'
  | 'glass_pane'
  | 'oak_door'
  | 'dark_oak_stairs'
  | 'farmland'
  | 'water_bucket'
  | 'wheat_seeds'
  | 'torch'
  | 'hay_block'
  | 'fence'
  | 'spruce_planks'
  | 'iron_bars'
  | 'dirt'; // Non-required distractor item for testing rejection rule

export interface MaterialMeta {
  id: MaterialId;
  name: string;
  color: string;
  accentColor?: string;
  kind: 'block' | 'liquid' | 'crop' | 'light' | 'trim';
}

export interface BlueprintBlock {
  /** Local unrotated offsets from footprint min corner (0..width-1, 0..height-1, 0..length-1) */
  x: number;
  y: number;
  z: number;
  material: MaterialId;
  /** Optional crop growth stage for farm blueprints (0 = freshly planted, 7 = mature) */
  growthStage?: number;
  /** Whether a farmland block is hydrated */
  hydrated?: boolean;
}

export interface MaterialCost {
  material: MaterialId;
  required: number;
}

export interface Blueprint {
  id: string;
  displayName: string;
  category: BlueprintCategory;
  tier: BlueprintTier;
  /** Unrotated dimensions */
  width: number;
  length: number;
  height: number;
  /** Facing of template front in unrotated space */
  frontFacing: Direction;
  description: string;
  isFarm: boolean;
  blocks: BlueprintBlock[];
  materials: MaterialCost[];
}

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface BoundingBox {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
}

export type WorkerBuildState =
  | 'Idle'
  | 'Traveling'
  | 'Building'
  | 'Blocked'
  | 'Retrying'
  | 'Abandoned'
  | 'Complete';

export interface BuilderEntity {
  uuid: string;
  name: string;
  position: Vec3;
  rotationY: number;
  alive: boolean;
  /** Two-way link to a Leader entity UUID (null if unlinked / ownerless) */
  linkedLeaderId: string | null;
  /** Current player assignment UUID (solo or group contract holder) */
  assignedPlayerName: string | null;
  /** Simulated chunk loaded state for testing report-to-site skipping */
  chunkLoaded: boolean;
  /** Personal inventory for solo builds */
  inventory: Partial<Record<MaterialId, number>>;
  /** Reserved materials held for solo job */
  reservedPool: Partial<Record<MaterialId, number>>;
  /** Runtime build AI state */
  buildState: WorkerBuildState;
  activeOrderId: string | null;
  assignedZoneIndex: number | null;
  targetPos: Vec3 | null;
  blockedTicks: number;
  retryCount: number;
  maxRetries: number;
  /** Current speed multiplier during simulation */
  homePos: Vec3;
  /** Busy flag (e.g. working for another player on a solo order) */
  busyLabel: string | null;
}

export interface LeaderEntity {
  uuid: string;
  name: string;
  position: Vec3;
  rotationY: number;
  alive: boolean;
  /** Two-way persistent roster of linked Builder UUIDs (capped at ROSTER_CAP) */
  roster: string[];
  /** Currently assigned player UUID/name */
  assignedPlayerName: string | null;
  /** Centralized reserved material stock for the active group build */
  inventory: Partial<Record<MaterialId, number>>;
  reservedPool: Partial<Record<MaterialId, number>>;
  deskPos: Vec3;
}

export interface BuildZone {
  index: number;
  box: BoundingBox;
  color: string;
  assignedWorkerId: string | null;
  assignedWorkerName: string | null;
  workerAlive: boolean;
  /** Indices of placed blocks within this zone (indices into order.placedBlocks) */
  blockIndices: number[];
  placedCount: number;
  complete: boolean;
  abandoned: boolean;
}

export interface PlacedWorldBlock {
  x: number;
  y: number;
  z: number;
  material: MaterialId;
  placed: boolean;
  zoneIndex: number;
  growthStage?: number;
  hydrated?: boolean;
  /** Set by farm post-placement validator */
  validated?: boolean;
}

export interface ReservationEntry {
  orderId: string;
  ownerName: string;
  ownerUuid: string;
  blueprintName: string;
  box: BoundingBox;
  createdAt: number;
  state: 'active' | 'paused';
}

export interface DroppedItemStack {
  id: string;
  material: MaterialId;
  count: number;
  position: Vec3;
  reason: string;
  createdAt: number;
}

export interface LocationValidationResult {
  valid: boolean;
  reason: string | null;
  checkFailed: 'range' | 'footprint' | 'overlap' | null;
  rotatedWidth: number;
  rotatedLength: number;
  box: BoundingBox;
  distanceFromAnchor: number;
}

export interface ChecklistRow {
  material: MaterialId;
  name: string;
  required: number;
  depositedRaw: number;
  /** Display capped at required (Flaw 6 fix) */
  depositedCapped: number;
  surplus: number;
  satisfied: boolean;
}

export interface FarmValidationReport {
  ran: boolean;
  farmlandChecked: number;
  hydratedCount: number;
  repairedHydration: number;
  cropsNormalized: number;
  summary: string;
}

export interface ActiveBuildOrder {
  id: string;
  mode: CommandMode;
  gameMode: GameMode;
  ownerUuid: string;
  ownerName: string;
  playerName: string;
  blueprintId: string;
  blueprintName: string;
  tier: BlueprintTier;
  isFarm: boolean;
  origin: Vec3;
  direction: Direction;
  box: BoundingBox;
  zones: BuildZone[];
  blocks: PlacedWorldBlock[];
  /** Number of workers recommended by tier lookup vs actually dispatched */
  recommendedWorkers: number;
  dispatchedWorkers: string[];
  skippedWorkers: Array<{ name: string; reason: string }>;
  status: 'Active' | 'Paused' | 'Complete' | 'Cancelled' | 'Failed';
  reservedMaterials: Partial<Record<MaterialId, number>>;
  farmValidation: FarmValidationReport | null;
  startedAt: number;
  completedAt: number | null;
  tickProgress: number;
}

export interface SimLogEntry {
  id: string;
  timestamp: string;
  kind: 'info' | 'success' | 'warning' | 'error';
  message: string;
}

export interface SimulationState {
  leaders: LeaderEntity[];
  builders: BuilderEntity[];
  activeOrders: ActiveBuildOrder[];
  completedOrders: ActiveBuildOrder[];
  reservations: ReservationEntry[];
  droppedItems: DroppedItemStack[];
  logs: SimLogEntry[];
  /** Progression gating flag for Guide Book Category 6 */
  hasCompletedSoloBuild: boolean;
  /** Selected command target */
  selectedLeaderId: string;
  selectedBuilderId: string;
  /** Viewing player identity (for testing multiplayer read-only lock) */
  activePlayerName: string;
  /** Player simulated position for "Use My Position" */
  playerPosition: Vec3;
  /** World tick counter */
  tick: number;
}
