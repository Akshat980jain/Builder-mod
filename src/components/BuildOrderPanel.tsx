import { useState } from 'react';
import {
  AlertTriangle,
  Check,
  ChevronRight,
  Compass,
  Crosshair,
  Lock,
  Package,
  Play,
  RotateCcw,
  ShieldAlert,
  UserPlus,
  X,
} from 'lucide-react';
import {
  BLUEPRINT_REGISTRY,
  MATERIAL_CATALOG,
  ROSTER_CAP,
  TIER_RECOMMENDED_WORKERS,
  getBlueprintById,
  getRotatedDimensions,
} from '../sim/blueprints';
import { computeChecklist, selectRespondingWorkers } from '../sim/engine';
import {
  CommandMode,
  Direction,
  GameMode,
  LocationValidationResult,
  MaterialId,
  SimulationState,
  Vec3,
} from '../sim/types';

interface BuildOrderPanelProps {
  simState: SimulationState;
  commandMode: CommandMode;
  setCommandMode: (m: CommandMode) => void;
  gameMode: GameMode;
  setGameMode: (g: GameMode) => void;
  selectedBlueprintId: string;
  setSelectedBlueprintId: (id: string) => void;
  origin: Vec3;
  setOrigin: (v: Vec3) => void;
  direction: Direction;
  setDirection: (d: Direction) => void;
  locationCheck: LocationValidationResult | null;
  onCheckLocation: () => void;
  onUseMyPosition: () => void;
  onDeposit: (mat: MaterialId, qty: number) => void;
  onDepositAllMissing: () => void;
  depositFeedback: string | null;
  onStart: () => void;
  onCancel: () => void;
  recruitMode: boolean;
  setRecruitMode: (v: boolean) => void;
  onSelectLeader: (uuid: string) => void;
  onSelectBuilder: (uuid: string) => void;
  onTogglePlayerView: () => void;
  onSimulateObstruction: () => void;
  onSimulateWorkerDeath: () => void;
  onSimulateLeaderDeath: () => void;
  onCloseDrawer: () => void;
  startError: string | null;
}

const DIRECTIONS: Direction[] = ['N', 'E', 'S', 'W'];

export function BuildOrderPanel({
  simState,
  commandMode,
  setCommandMode,
  gameMode,
  setGameMode,
  selectedBlueprintId,
  setSelectedBlueprintId,
  origin,
  setOrigin,
  direction,
  setDirection,
  locationCheck,
  onCheckLocation,
  onUseMyPosition,
  onDeposit,
  onDepositAllMissing,
  depositFeedback,
  onStart,
  onCancel,
  recruitMode,
  setRecruitMode,
  onSelectLeader,
  onSelectBuilder,
  onTogglePlayerView,
  onSimulateObstruction,
  onSimulateWorkerDeath,
  onSimulateLeaderDeath,
  onCloseDrawer,
  startError,
}: BuildOrderPanelProps) {
  const [slotMaterial, setSlotMaterial] = useState<MaterialId>('oak_planks');
  const [slotQty, setSlotQty] = useState<number>(8);

  const blueprint = getBlueprintById(selectedBlueprintId) ?? BLUEPRINT_REGISTRY[0];
  const leader = simState.leaders.find((l) => l.uuid === simState.selectedLeaderId) ?? simState.leaders[0];
  const builder = simState.builders.find((b) => b.uuid === simState.selectedBuilderId) ?? simState.builders[0];

  const targetOwner = commandMode === 'group' ? leader : builder;
  const isLockedByOtherPlayer =
    Boolean(targetOwner?.assignedPlayerName) &&
    targetOwner?.assignedPlayerName !== simState.activePlayerName;

  const isTargetDead = !targetOwner?.alive;

  const inventory = commandMode === 'group' ? leader.inventory : builder.inventory;
  const checklist = computeChecklist(blueprint, inventory);
  const { rotatedWidth, rotatedLength } = getRotatedDimensions(
    blueprint.width,
    blueprint.length,
    direction
  );
  const recommendedCount = TIER_RECOMMENDED_WORKERS[blueprint.tier];

  const previewDispatch =
    commandMode === 'group' && leader.alive
      ? selectRespondingWorkers({
          leader,
          builders: simState.builders,
          siteCenter: {
            x: origin.x + rotatedWidth / 2,
            y: origin.y,
            z: origin.z + rotatedLength / 2,
          },
          recommendedCount,
        })
      : null;

  const canStart =
    !isLockedByOtherPlayer &&
    !isTargetDead &&
    Boolean(locationCheck?.valid) &&
    (gameMode === 'creative' || checklist.complete) &&
    (commandMode === 'solo' || (previewDispatch?.selected.length ?? 0) > 0);

  const activeOrder = simState.activeOrders[0];

  const categories = ['Housing', 'Farms', 'Utility'] as const;

  return (
    <aside
      aria-label="Build Order Panel"
      className="w-full lg:w-[390px] xl:w-[410px] shrink-0 bg-white border-l border-[#DDD6C8] flex flex-col min-h-0 lg:h-full overflow-hidden"
    >
      {/* Panel Header */}
      <div className="px-5 py-3.5 border-b border-[#DDD6C8] flex items-center justify-between gap-2 bg-[#FAF8F4]">
        <div className="min-w-0">
          <h2 className="font-display font-semibold text-base text-[#1F2421] truncate">
            {commandMode === 'group' ? leader.name : builder.name}
          </h2>
          <p className="text-xs text-[#59615C] truncate">
            {commandMode === 'group'
              ? `Foreman · Roster ${leader.roster.length}/${ROSTER_CAP}`
              : `Builder · ${builder.linkedLeaderId ? 'Linked to Foreman' : 'Independent'}`}
          </p>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={onTogglePlayerView}
            title="Switch active player to test multiplayer lock"
            className="px-2.5 py-1.5 text-xs font-medium text-[#59615C] hover:text-[#1F2421] border border-[#DDD6C8] rounded-md bg-white transition-colors whitespace-nowrap shrink-0 flex items-center gap-1"
          >
            <Lock className="w-3 h-3" />
            {simState.activePlayerName}
          </button>
          <button
            type="button"
            onClick={onCloseDrawer}
            aria-label="Collapse build panel"
            className="p-1.5 text-[#59615C] hover:text-[#1F2421] rounded-md hover:bg-[#EBE6DA] transition-colors lg:hidden"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Scrollable Body */}
      <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5">
        {/* Mode Switches: Solo vs Group & Survival vs Creative */}
        <div className="space-y-2.5">
          <div className="grid grid-cols-2 gap-1 p-1 bg-[#EBE6DA] rounded-lg" role="group" aria-label="Command mode">
            <button
              type="button"
              onClick={() => setCommandMode('solo')}
              className={`py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                commandMode === 'solo'
                  ? 'bg-white text-[#1F2421] shadow-sm'
                  : 'text-[#59615C] hover:text-[#1F2421]'
              }`}
            >
              Solo Builder
            </button>
            <button
              type="button"
              onClick={() => setCommandMode('group')}
              className={`py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                commandMode === 'group'
                  ? 'bg-white text-[#1F2421] shadow-sm'
                  : 'text-[#59615C] hover:text-[#1F2421]'
              }`}
            >
              Leader & Crew
            </button>
          </div>

          <div className="flex items-center justify-between gap-2">
            <label htmlFor="target-entity-select" className="text-xs font-medium text-[#59615C] shrink-0">
              {commandMode === 'group' ? 'Foreman' : 'Builder'}
            </label>
            <select
              id="target-entity-select"
              value={commandMode === 'group' ? leader.uuid : builder.uuid}
              onChange={(e) =>
                commandMode === 'group'
                  ? onSelectLeader(e.target.value)
                  : onSelectBuilder(e.target.value)
              }
              className="flex-1 min-w-0 text-xs font-medium bg-[#FAF8F4] border border-[#DDD6C8] rounded-md px-2.5 py-1.5 text-[#1F2421] focus:outline-none focus:ring-2 focus:ring-[#1D5F9C]/30"
            >
              {commandMode === 'group'
                ? simState.leaders.map((l) => (
                    <option key={l.uuid} value={l.uuid}>
                      {l.name} ({l.roster.length}/{ROSTER_CAP}){!l.alive ? ' — Dead' : ''}
                    </option>
                  ))
                : simState.builders.map((b) => (
                    <option key={b.uuid} value={b.uuid}>
                      {b.name} ({b.alive ? b.buildState : 'Dead'})
                    </option>
                  ))}
            </select>
          </div>

          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-[#59615C]">Game Mode</span>
            <div className="flex items-center gap-1 p-0.5 bg-[#EBE6DA] rounded-md" role="group" aria-label="Game mode">
              <button
                type="button"
                onClick={() => setGameMode('survival')}
                className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                  gameMode === 'survival'
                    ? 'bg-white text-[#1F2421] shadow-sm'
                    : 'text-[#59615C] hover:text-[#1F2421]'
                }`}
              >
                Survival
              </button>
              <button
                type="button"
                onClick={() => setGameMode('creative')}
                className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                  gameMode === 'creative'
                    ? 'bg-white text-[#1F2421] shadow-sm'
                    : 'text-[#59615C] hover:text-[#1F2421]'
                }`}
              >
                Creative
              </button>
            </div>
          </div>

          {commandMode === 'group' && (
            <button
              type="button"
              disabled={isTargetDead}
              onClick={() => setRecruitMode(!recruitMode)}
              className={`w-full py-2 px-3 rounded-md text-xs font-semibold border transition-colors flex items-center justify-center gap-1.5 disabled:opacity-45 ${
                recruitMode
                  ? 'bg-[#1D5F9C] text-white border-[#1D5F9C]'
                  : 'bg-[#FAF8F4] text-[#1F2421] border-[#DDD6C8] hover:bg-[#EBE6DA]'
              }`}
            >
              <UserPlus className="w-3.5 h-3.5" />
              {recruitMode ? 'Click a Builder in 3D to Recruit (Cancel)' : 'Recruit Builder'}
            </button>
          )}
        </div>

        {/* Read-only multiplayer lock notice */}
        {isLockedByOtherPlayer && (
          <div className="p-3 rounded-md border border-[#A85D17]/40 bg-[#FAF1E4] text-xs text-[#6E3C0D] flex items-start gap-2">
            <Lock className="w-4 h-4 shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold">Read-only lock</p>
              <p className="mt-0.5">
                Currently working for {targetOwner?.assignedPlayerName}. Switch active player back to edit or cancel.
              </p>
            </div>
          </div>
        )}

        <hr className="border-[#EBE6DA]" />

        {/* Step 1: Blueprint Picker */}
        <section className="space-y-2">
          <div className="flex items-baseline justify-between gap-2">
            <label htmlFor="blueprint-select" className="text-xs font-semibold text-[#1F2421]">
              1. Blueprint
            </label>
            <span className="text-xs font-mono-num text-[#59615C]">
              {blueprint.tier} · {rotatedWidth}×{rotatedLength}×{blueprint.height}
            </span>
          </div>

          <select
            id="blueprint-select"
            value={selectedBlueprintId}
            disabled={isLockedByOtherPlayer}
            onChange={(e) => setSelectedBlueprintId(e.target.value)}
            className="w-full text-sm font-medium bg-[#FAF8F4] border border-[#DDD6C8] rounded-md px-3 py-2 text-[#1F2421] focus:outline-none focus:ring-2 focus:ring-[#1D5F9C]/30 disabled:opacity-50"
          >
            {categories.map((cat) => (
              <optgroup key={cat} label={cat}>
                {BLUEPRINT_REGISTRY.filter((b) => b.category === cat).map((bp) => (
                  <option key={bp.id} value={bp.id}>
                    {bp.displayName} ({bp.tier})
                  </option>
                ))}
              </optgroup>
            ))}
          </select>

          <p className="text-xs text-[#59615C] leading-relaxed">{blueprint.description}</p>

          {commandMode === 'group' && (
            <div className="flex items-center justify-between text-xs pt-0.5">
              <span className="font-medium text-[#1D5F9C]">
                Recommended: {recommendedCount} {recommendedCount === 1 ? 'worker' : 'workers'}
              </span>
              <span className="font-mono-num text-[#59615C]">
                {previewDispatch
                  ? `${previewDispatch.selected.length} ready`
                  : '0 ready'}
              </span>
            </div>
          )}
        </section>

        <hr className="border-[#EBE6DA]" />

        {/* Step 2: Coordinates & Direction */}
        <section className="space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-[#1F2421]">2. Coordinates & Facing</span>
            <button
              type="button"
              disabled={isLockedByOtherPlayer}
              onClick={onUseMyPosition}
              className="text-xs font-medium text-[#1D5F9C] hover:underline flex items-center gap-1 whitespace-nowrap disabled:opacity-50"
            >
              <Crosshair className="w-3.5 h-3.5" />
              Use My Position
            </button>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <div>
              <label htmlFor="coord-x" className="block text-[11px] text-[#59615C] mb-1">
                X
              </label>
              <input
                id="coord-x"
                type="number"
                value={origin.x}
                disabled={isLockedByOtherPlayer}
                onChange={(e) => setOrigin({ ...origin, x: Number(e.target.value) })}
                className="w-full font-mono-num text-xs bg-[#FAF8F4] border border-[#DDD6C8] rounded-md px-2.5 py-1.5 text-[#1F2421] focus:outline-none focus:ring-2 focus:ring-[#1D5F9C]/30"
              />
            </div>
            <div>
              <label htmlFor="coord-z" className="block text-[11px] text-[#59615C] mb-1">
                Z
              </label>
              <input
                id="coord-z"
                type="number"
                value={origin.z}
                disabled={isLockedByOtherPlayer}
                onChange={(e) => setOrigin({ ...origin, z: Number(e.target.value) })}
                className="w-full font-mono-num text-xs bg-[#FAF8F4] border border-[#DDD6C8] rounded-md px-2.5 py-1.5 text-[#1F2421] focus:outline-none focus:ring-2 focus:ring-[#1D5F9C]/30"
              />
            </div>
            <div>
              <span className="block text-[11px] text-[#59615C] mb-1">Y (auto)</span>
              <div className="w-full font-mono-num text-xs bg-[#EBE6DA]/60 border border-[#DDD6C8] rounded-md px-2.5 py-1.5 text-[#59615C]">
                {origin.y}
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between gap-2">
            <span className="text-xs text-[#59615C] flex items-center gap-1">
              <Compass className="w-3.5 h-3.5" />
              Direction
            </span>
            <div className="flex items-center gap-1" role="group" aria-label="Build facing direction">
              {DIRECTIONS.map((d) => (
                <button
                  key={d}
                  type="button"
                  disabled={isLockedByOtherPlayer}
                  onClick={() => setDirection(d)}
                  className={`w-8 h-7 text-xs font-mono-num font-semibold rounded border transition-colors ${
                    direction === d
                      ? 'bg-[#1D5F9C] text-white border-[#1D5F9C]'
                      : 'bg-[#FAF8F4] text-[#1F2421] border-[#DDD6C8] hover:bg-[#EBE6DA]'
                  }`}
                >
                  {d}
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* Step 3: Check Location */}
        <section className="space-y-2">
          <button
            type="button"
            disabled={isLockedByOtherPlayer || isTargetDead}
            onClick={onCheckLocation}
            className="w-full py-2 px-3 rounded-md text-xs font-semibold bg-[#FAF8F4] hover:bg-[#EBE6DA] border border-[#DDD6C8] text-[#1F2421] transition-colors disabled:opacity-50"
          >
            3. Check Location
          </button>

          {locationCheck && (
            <div
              className={`p-2.5 rounded-md border text-xs flex items-start gap-2 ${
                locationCheck.valid
                  ? 'border-[#2A684C]/35 bg-[#EEF5F1] text-[#1F4E39]'
                  : 'border-[#A33830]/35 bg-[#FBF0EF] text-[#7A2721]'
              }`}
            >
              {locationCheck.valid ? (
                <Check className="w-4 h-4 shrink-0 mt-0.5" />
              ) : (
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              )}
              <div>
                <p className="font-semibold">
                  {locationCheck.valid
                    ? `Location valid (${locationCheck.distanceFromAnchor}m away)`
                    : `Rejected: ${locationCheck.checkFailed}`}
                </p>
                <p className="mt-0.5">
                  {locationCheck.valid
                    ? `Rotated footprint ${locationCheck.rotatedWidth}×${locationCheck.rotatedLength} is clear and within range.`
                    : locationCheck.reason}
                </p>
              </div>
            </div>
          )}
        </section>

        <hr className="border-[#EBE6DA]" />

        {/* Step 4: Material Checklist & Deposit Slot */}
        <section className="space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-[#1F2421] flex items-center gap-1.5">
              <Package className="w-3.5 h-3.5 text-[#59615C]" />
              4. Material Checklist
            </span>
            {gameMode === 'creative' ? (
              <span className="text-xs text-[#2A684C] font-medium">Skipped (Creative)</span>
            ) : (
              <span className="text-xs font-mono-num text-[#59615C]">
                {checklist.totalDepositedCapped}/{checklist.totalRequired}
              </span>
            )}
          </div>

          {gameMode === 'survival' ? (
            <>
              <div className="border border-[#DDD6C8] rounded-md divide-y divide-[#EBE6DA] bg-[#FAF8F4]">
                {checklist.rows.map((row) => {
                  const meta = MATERIAL_CATALOG[row.material];
                  return (
                    <div
                      key={row.material}
                      className="px-3 py-1.5 flex items-center justify-between gap-2 text-xs"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className="w-3 h-3 rounded-sm border border-black/15 shrink-0"
                          style={{ backgroundColor: meta.color }}
                        />
                        <span className="text-[#1F2421] truncate">{row.name}</span>
                      </div>
                      <div className="flex items-center gap-2 shrink-0 font-mono-num">
                        {row.surplus > 0 && (
                          <span className="text-[11px] text-[#59615C]">+{row.surplus} spare</span>
                        )}
                        <span
                          className={
                            row.satisfied ? 'text-[#2A684C] font-semibold' : 'text-[#1F2421]'
                          }
                        >
                          {row.depositedCapped}/{row.required}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Deposit Slot Controls */}
              <div className="space-y-1.5 pt-1">
                <div className="flex items-center gap-1.5">
                  <select
                    aria-label="Material to deposit"
                    value={slotMaterial}
                    disabled={isLockedByOtherPlayer}
                    onChange={(e) => setSlotMaterial(e.target.value as MaterialId)}
                    className="flex-1 min-w-0 text-xs bg-white border border-[#DDD6C8] rounded-md px-2 py-1.5 text-[#1F2421]"
                  >
                    {Object.values(MATERIAL_CATALOG).map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name}
                      </option>
                    ))}
                  </select>
                  <input
                    aria-label="Quantity to deposit"
                    type="number"
                    min={1}
                    max={200}
                    value={slotQty}
                    disabled={isLockedByOtherPlayer}
                    onChange={(e) => setSlotQty(Math.max(1, Number(e.target.value)))}
                    className="w-14 font-mono-num text-xs bg-white border border-[#DDD6C8] rounded-md px-2 py-1.5 text-[#1F2421]"
                  />
                  <button
                    type="button"
                    disabled={isLockedByOtherPlayer}
                    onClick={() => onDeposit(slotMaterial, slotQty)}
                    className="px-2.5 py-1.5 text-xs font-semibold rounded-md bg-white border border-[#DDD6C8] hover:bg-[#EBE6DA] text-[#1F2421] whitespace-nowrap"
                  >
                    Deposit
                  </button>
                </div>

                <button
                  type="button"
                  disabled={isLockedByOtherPlayer || checklist.complete}
                  onClick={onDepositAllMissing}
                  className="w-full py-1.5 text-xs font-medium text-[#1D5F9C] border border-[#1D5F9C]/30 bg-[#EFF5FA] hover:bg-[#E1EDF7] rounded-md transition-colors disabled:opacity-45"
                >
                  Fill Missing Materials into Deposit Slot
                </button>

                {depositFeedback && (
                  <p className="text-xs text-[#A33830] leading-snug">{depositFeedback}</p>
                )}
              </div>
            </>
          ) : (
            <p className="text-xs text-[#59615C] leading-relaxed bg-[#EEF5F1] border border-[#2A684C]/25 rounded-md p-2.5">
              Creative mode skips the checklist completely. Start unlocks as soon as Check Location passes.
            </p>
          )}
        </section>

        {/* Active Build Edge-Case Simulator Controls */}
        {activeOrder && activeOrder.status === 'Active' && (
          <>
            <hr className="border-[#EBE6DA]" />
            <section className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-[#1F2421] flex items-center gap-1.5">
                  <ShieldAlert className="w-3.5 h-3.5 text-[#A85D17]" />
                  Active Job: {activeOrder.blueprintName}
                </span>
                <span className="font-mono-num text-[#59615C]">
                  {activeOrder.blocks.filter((b) => b.placed).length}/{activeOrder.blocks.length}
                </span>
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                <button
                  type="button"
                  onClick={onSimulateObstruction}
                  className="py-1.5 px-2 text-[11px] font-medium rounded border border-[#DDD6C8] bg-[#FAF8F4] hover:bg-[#EBE6DA] text-[#1F2421]"
                >
                  Obstruct
                </button>
                <button
                  type="button"
                  onClick={onSimulateWorkerDeath}
                  className="py-1.5 px-2 text-[11px] font-medium rounded border border-[#A33830]/35 bg-[#FBF0EF] hover:bg-[#F5E0DE] text-[#7A2721]"
                >
                  Kill Worker
                </button>
                {activeOrder.mode === 'group' && (
                  <button
                    type="button"
                    onClick={onSimulateLeaderDeath}
                    className="py-1.5 px-2 text-[11px] font-medium rounded border border-[#A33830]/35 bg-[#FBF0EF] hover:bg-[#F5E0DE] text-[#7A2721]"
                  >
                    Kill Leader
                  </button>
                )}
              </div>
            </section>
          </>
        )}

        {startError && (
          <p className="text-xs text-[#A33830] bg-[#FBF0EF] border border-[#A33830]/30 rounded-md p-2.5">
            {startError}
          </p>
        )}
      </div>

      {/* Footer Primary Actions: Start & Cancel */}
      <div className="px-5 py-3.5 border-t border-[#DDD6C8] bg-[#FAF8F4] flex items-center gap-2">
        <button
          type="button"
          disabled={isLockedByOtherPlayer}
          onClick={onCancel}
          className="px-3.5 py-2 text-xs font-semibold rounded-md border border-[#DDD6C8] bg-white hover:bg-[#EBE6DA] text-[#1F2421] transition-colors flex items-center gap-1.5 whitespace-nowrap disabled:opacity-45"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          Cancel
        </button>
        <button
          type="button"
          disabled={!canStart}
          onClick={onStart}
          className="flex-1 py-2 px-4 text-xs font-semibold rounded-md bg-[#1D5F9C] hover:bg-[#174C7D] text-white transition-colors flex items-center justify-center gap-1.5 whitespace-nowrap disabled:bg-[#B8C4CF] disabled:cursor-not-allowed"
        >
          <Play className="w-3.5 h-3.5" />
          {commandMode === 'group' ? 'Start Group Build' : 'Start Build'}
          <ChevronRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </aside>
  );
}
