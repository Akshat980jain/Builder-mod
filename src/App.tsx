import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Archive,
  Camera,
  ChevronDown,
  ChevronUp,
  Download,
  Eye,
  EyeOff,
  RotateCcw,
  SlidersHorizontal,
} from 'lucide-react';
import {
  BLUEPRINT_REGISTRY,
  MAX_ORDER_RANGE,
  getBlueprintById,
} from './sim/blueprints';
import {
  cancelPreStart,
  createInitialSimulationState,
  depositMaterial,
  dismissBuilder,
  getSuggestedOrigin,
  handleLeaderDeath,
  handleWorkerDeath,
  pushLog,
  recruitBuilder,
  startBuildOrder,
  tickSimulation,
  triggerObstruction,
  validateLocation,
} from './sim/engine';
import {
  CommandMode,
  Direction,
  GameMode,
  LocationValidationResult,
  MaterialId,
  SimulationState,
  Vec3,
} from './sim/types';
import { BuildOrderPanel } from './components/BuildOrderPanel';
import { CharacterPreview3D } from './components/CharacterPreview3D';
import { CodeViewer } from './components/CodeViewer';
import { GuideBookView } from './components/GuideBookView';
import { OverviewView } from './components/OverviewView';
import { RosterView } from './components/RosterView';
import { SkinsView } from './components/SkinsView';
import { CameraPreset, VillageScene3D } from './components/VillageScene3D';
import { ZipPreviewModal } from './components/ZipPreviewModal';
import {
  downloadModZip,
  getAllModFiles,
  getBundledBinaryAssets,
} from './modgen/projectBuilder';
import { DEFAULT_MOD_OPTIONS } from './modgen/types';

type AppTab = 'overview' | 'preview' | 'code' | 'simulator' | 'roster' | 'guide' | 'skins';

const STORAGE_KEYS = {
  workbenchSkin: 'fd_workbench_skin_v1',
  deskSkin: 'fd_desk_skin_v1',
  soloDone: 'fd_solo_build_done_v1',
};

export default function App() {
  const [activeTab, setActiveTab] = useState<AppTab>('overview');
  const [zipModalMode, setZipModalMode] = useState<'preview' | 'build' | null>(null);
  const [downloadingZip, setDownloadingZip] = useState(false);
  const [downloadToast, setDownloadToast] = useState<string | null>(null);
  const [simState, setSimState] = useState<SimulationState>(() => {
    const initial = createInitialSimulationState();
    try {
      if (localStorage.getItem(STORAGE_KEYS.soloDone) === '1') {
        initial.hasCompletedSoloBuild = true;
      }
    } catch {
      // Ignore storage access errors
    }
    return initial;
  });

  // Command / GUI state
  const [commandMode, setCommandMode] = useState<CommandMode>('group');
  const [gameMode, setGameMode] = useState<GameMode>('survival');
  const [selectedBlueprintId, setSelectedBlueprintId] = useState<string>('builder:oak_cottage');
  const [origin, setOrigin] = useState<Vec3>(() => getSuggestedOrigin(BLUEPRINT_REGISTRY[1]));
  const [direction, setDirection] = useState<Direction>('N');
  const [locationCheck, setLocationCheck] = useState<LocationValidationResult | null>(null);
  const [depositFeedback, setDepositFeedback] = useState<string | null>(null);
  const [startError, setStartError] = useState<string | null>(null);
  const [recruitMode, setRecruitMode] = useState(false);

  // Viewport / HUD state
  const [drawerOpen, setDrawerOpen] = useState(true);
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [showZonesPreview, setShowZonesPreview] = useState(true);
  const [cameraPreset, setCameraPreset] = useState<CameraPreset>('overview');
  const [cameraTrigger, setCameraTrigger] = useState(0);
  const [simSpeed, setSimSpeed] = useState<1 | 2>(1);

  // Customizable texture slots for future user uploads
  const [workbenchSkinUrl, setWorkbenchSkinUrl] = useState<string | null>(() => {
    try {
      return localStorage.getItem(STORAGE_KEYS.workbenchSkin);
    } catch {
      return null;
    }
  });
  const [deskSkinUrl, setDeskSkinUrl] = useState<string | null>(() => {
    try {
      return localStorage.getItem(STORAGE_KEYS.deskSkin);
    } catch {
      return null;
    }
  });

  const handleUploadWorkbenchSkin = (url: string | null) => {
    setWorkbenchSkinUrl(url);
    try {
      if (url) localStorage.setItem(STORAGE_KEYS.workbenchSkin, url);
      else localStorage.removeItem(STORAGE_KEYS.workbenchSkin);
    } catch {
      // Ignore quota errors
    }
  };

  const handleUploadDeskSkin = (url: string | null) => {
    setDeskSkinUrl(url);
    try {
      if (url) localStorage.setItem(STORAGE_KEYS.deskSkin, url);
      else localStorage.removeItem(STORAGE_KEYS.deskSkin);
    } catch {
      // Ignore quota errors
    }
  };

  // Clear stale validation check when blueprint/coords/direction change
  useEffect(() => {
    setLocationCheck(null);
    setStartError(null);
  }, [selectedBlueprintId, origin.x, origin.z, direction, commandMode, simState.selectedLeaderId, simState.selectedBuilderId]);

  // Persist solo build progression gate advancement
  useEffect(() => {
    if (simState.hasCompletedSoloBuild) {
      try {
        localStorage.setItem(STORAGE_KEYS.soloDone, '1');
      } catch {
        // Ignore storage errors
      }
    }
  }, [simState.hasCompletedSoloBuild]);

  // Fixed-rate simulation tick loop for active block-by-block builds
  useEffect(() => {
    if (simState.activeOrders.length === 0) return;
    const interval = window.setInterval(() => {
      setSimState((prev) => tickSimulation(prev, 0.22 * simSpeed, simSpeed === 2 ? 3 : 2));
    }, 180);
    return () => window.clearInterval(interval);
  }, [simState.activeOrders.length, simSpeed]);

  // Keyboard shortcut H to toggle bottom controls dock
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return;
      if (e.key.toLowerCase() === 'h') {
        setDockCollapsed((c) => !c);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const triggerCamera = (preset: CameraPreset) => {
    setCameraPreset(preset);
    setCameraTrigger((n) => n + 1);
  };

  const handleCheckLocation = useCallback(() => {
    const bp = getBlueprintById(selectedBlueprintId);
    if (!bp) return;
    const anchor =
      commandMode === 'group'
        ? simState.leaders.find((l) => l.uuid === simState.selectedLeaderId)?.position
        : simState.builders.find((b) => b.uuid === simState.selectedBuilderId)?.position;
    if (!anchor) return;

    const result = validateLocation({
      blueprint: bp,
      origin,
      direction,
      anchorPosition: anchor,
      reservations: simState.reservations,
      maxRange: MAX_ORDER_RANGE,
    });
    setLocationCheck(result);
    setSimState((prev) =>
      pushLog(
        prev,
        result.valid ? 'success' : 'warning',
        result.valid
          ? `Check Location passed for ${bp.displayName} (${result.rotatedWidth}×${result.rotatedLength} at ${origin.x}, ${origin.z}).`
          : `Check Location failed: ${result.reason}`
      )
    );
  }, [selectedBlueprintId, commandMode, simState.leaders, simState.builders, simState.selectedLeaderId, simState.selectedBuilderId, simState.reservations, origin, direction]);

  const handleUseMyPosition = () => {
    setOrigin({ ...simState.playerPosition });
  };

  const handleDeposit = (material: MaterialId, qty: number) => {
    const bp = getBlueprintById(selectedBlueprintId);
    if (!bp) return;
    setDepositFeedback(null);

    if (commandMode === 'group') {
      const leader = simState.leaders.find((l) => l.uuid === simState.selectedLeaderId);
      if (!leader) return;
      const res = depositMaterial(leader.inventory, bp, material, qty);
      if (!res.accepted) {
        setDepositFeedback(res.reason);
        setSimState((prev) => pushLog(prev, 'warning', res.reason ?? 'Deposit rejected.'));
        return;
      }
      setSimState((prev) => ({
        ...prev,
        leaders: prev.leaders.map((l) =>
          l.uuid === leader.uuid
            ? { ...l, inventory: res.inventory, assignedPlayerName: prev.activePlayerName }
            : l
        ),
      }));
    } else {
      const builder = simState.builders.find((b) => b.uuid === simState.selectedBuilderId);
      if (!builder) return;
      const res = depositMaterial(builder.inventory, bp, material, qty);
      if (!res.accepted) {
        setDepositFeedback(res.reason);
        setSimState((prev) => pushLog(prev, 'warning', res.reason ?? 'Deposit rejected.'));
        return;
      }
      setSimState((prev) => ({
        ...prev,
        builders: prev.builders.map((b) =>
          b.uuid === builder.uuid
            ? { ...b, inventory: res.inventory, assignedPlayerName: prev.activePlayerName }
            : b
        ),
      }));
    }
  };

  const handleDepositAllMissing = () => {
    const bp = getBlueprintById(selectedBlueprintId);
    if (!bp) return;
    setDepositFeedback(null);
    setSimState((prev) => {
      if (commandMode === 'group') {
        const leaders = prev.leaders.map((l) => {
          if (l.uuid !== prev.selectedLeaderId) return l;
          const inv = { ...l.inventory };
          for (const m of bp.materials) {
            inv[m.material] = Math.max(inv[m.material] ?? 0, m.required);
          }
          return { ...l, inventory: inv, assignedPlayerName: prev.activePlayerName };
        });
        return pushLog({ ...prev, leaders }, 'info', `Deposited required materials into ${bp.displayName} Leader stock.`);
      } else {
        const builders = prev.builders.map((b) => {
          if (b.uuid !== prev.selectedBuilderId) return b;
          const inv = { ...b.inventory };
          for (const m of bp.materials) {
            inv[m.material] = Math.max(inv[m.material] ?? 0, m.required);
          }
          return { ...b, inventory: inv, assignedPlayerName: prev.activePlayerName };
        });
        return pushLog({ ...prev, builders }, 'info', `Deposited required materials into Builder inventory.`);
      }
    });
  };

  const handleStart = () => {
    setStartError(null);
    const res = startBuildOrder(simState, {
      mode: commandMode,
      gameMode,
      blueprintId: selectedBlueprintId,
      origin,
      direction,
    });
    if (!res.ok) {
      setStartError(res.error);
      return;
    }
    setSimState(res.state);
    setLocationCheck(null);
    setDepositFeedback(null);
    setShowZonesPreview(false);
    triggerCamera('follow');
  };

  const handleCancel = () => {
    const entityId = commandMode === 'group' ? simState.selectedLeaderId : simState.selectedBuilderId;
    setSimState((prev) => cancelPreStart(prev, commandMode, entityId));
    setLocationCheck(null);
    setDepositFeedback(null);
    setStartError(null);
  };

  const handleRecruit = (leaderId: string, builderId: string): string | null => {
    const res = recruitBuilder(simState, leaderId, builderId);
    if (!res.ok) return res.error;
    setSimState(res.state);
    return null;
  };

  const handleEntityClick = (kind: 'leader' | 'builder', uuid: string) => {
    if (recruitMode && kind === 'builder') {
      const err = handleRecruit(simState.selectedLeaderId, uuid);
      if (err) setStartError(err);
      else setStartError(null);
      setRecruitMode(false);
      return;
    }
    if (kind === 'leader') {
      setCommandMode('group');
      setSimState((prev) => ({ ...prev, selectedLeaderId: uuid }));
    } else {
      setCommandMode('solo');
      setSimState((prev) => ({ ...prev, selectedBuilderId: uuid }));
    }
  };

  const handleGroundClick = (x: number, z: number) => {
    if (activeTab !== 'simulator') return;
    setOrigin({ x, y: 0, z });
    setShowZonesPreview(true);
  };

  const handleResetVillage = () => {
    setSimState(createInitialSimulationState());
    setLocationCheck(null);
    setDepositFeedback(null);
    setStartError(null);
    setRecruitMode(false);
    setShowZonesPreview(true);
    triggerCamera('overview');
  };

  const modOptions = useMemo(
    () => ({
      ...DEFAULT_MOD_OPTIONS,
      workbenchSkinUrl,
      deskSkinUrl,
    }),
    [workbenchSkinUrl, deskSkinUrl]
  );

  const modFiles = useMemo(() => getAllModFiles(modOptions), [modOptions]);
  const binaryAssets = useMemo(() => getBundledBinaryAssets(modOptions), [modOptions]);
  const totalBundleFileCount = modFiles.length + binaryAssets.length;

  const handleDownloadMod = async () => {
    if (downloadingZip) return;
    setDownloadingZip(true);
    try {
      const { filename, fileCount } = await downloadModZip(modOptions);
      setDownloadToast(`Downloaded ${filename} (${fileCount} files)`);
      window.setTimeout(() => setDownloadToast(null), 3500);
    } finally {
      setDownloadingZip(false);
    }
  };

  const activeOrder =
    simState.activeOrders.find((o) => o.status === 'Active') ?? simState.activeOrders[0];
  const latestDone = simState.completedOrders[0];

  return (
    <div
      className={`min-h-screen flex flex-col text-[#111815] ${
        activeTab === 'simulator'
          ? 'bg-[#F4F1EA] lg:h-screen lg:overflow-hidden'
          : 'bg-[#F7F9F8]'
      }`}
      data-sim-active-orders={simState.activeOrders.length}
      data-sim-completed-orders={simState.completedOrders.length}
    >
      {/* Top Bar matching Studio Workspace layout */}
      <header className="h-14 px-5 bg-white border-b border-[#E2E7E4] flex items-center justify-between gap-6 shrink-0 z-30">
        {/* Zone 1: Single wordmark */}
        <button
          type="button"
          onClick={() => setActiveTab('overview')}
          className="font-display text-[17px] font-bold tracking-tight text-[#111815] whitespace-nowrap shrink-0"
        >
          Foreman&apos;s Desk
        </button>

        {/* Zone 2: Clean single-line text nav links */}
        <nav className="flex items-center gap-4 lg:gap-6 text-[13.5px] font-medium overflow-x-auto" aria-label="Primary navigation">
          {(
            [
              ['overview', 'Overview'],
              ['preview', '3D Preview'],
              ['code', 'Code & Mixins'],
              ['simulator', 'Simulator'],
              ['roster', 'Roster'],
              ['guide', 'Guide Book'],
              ['skins', 'Skins'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setActiveTab(id)}
              className={`py-1 whitespace-nowrap shrink-0 border-b-2 transition-colors ${
                activeTab === id
                  ? 'border-[#16794B] text-[#111815] font-semibold'
                  : 'border-transparent text-[#54605A] hover:text-[#111815]'
              }`}
            >
              {label}
            </button>
          ))}
        </nav>

        {/* Zone 3: Preview ZIP + Emerald Download Mod */}
        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => setZipModalMode('preview')}
            className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#1E2824] bg-white hover:bg-[#F2F5F3] border border-[#D4DDD8] rounded-md transition-colors whitespace-nowrap shrink-0"
          >
            <Archive className="w-3.5 h-3.5 text-[#54605A]" />
            Preview ZIP
          </button>
          <button
            type="button"
            onClick={handleDownloadMod}
            disabled={downloadingZip}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-[#16794B] hover:bg-[#12633D] disabled:opacity-60 rounded-md transition-colors whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            {downloadingZip ? 'Packing…' : 'Download Mod'}
          </button>
        </div>
      </header>

      {/* Main Content */}
      {activeTab === 'overview' && (
        <main className="flex-1 overflow-y-auto">
          <OverviewView
            fileCount={totalBundleFileCount}
            workbenchSkinUrl={workbenchSkinUrl}
            deskSkinUrl={deskSkinUrl}
            onOpenPreview={() => setActiveTab('preview')}
            onOpenCode={() => setActiveTab('code')}
            onOpenSimulator={() => setActiveTab('simulator')}
            onOpenSkins={() => setActiveTab('skins')}
            onOpenBuildGuide={() => setZipModalMode('build')}
            onOpenZipPreview={() => setZipModalMode('preview')}
          />
        </main>
      )}

      {activeTab === 'code' && (
        <main className="flex-1 overflow-y-auto">
          <CodeViewer
            files={modFiles}
            onDownloadZip={handleDownloadMod}
            downloadingZip={downloadingZip}
          />
        </main>
      )}
      {activeTab === 'simulator' && (
        <main className="flex-1 min-h-0 flex flex-col lg:flex-row lg:overflow-hidden">
          {/* 3D Village Viewport */}
          <div className="relative flex-1 min-h-[430px] lg:min-h-0 lg:h-full bg-[#CFE4F5]">
            <VillageScene3D
              simState={simState}
              previewBlueprintId={selectedBlueprintId}
              previewOrigin={origin}
              previewDirection={direction}
              commandMode={commandMode}
              showZonesPreview={showZonesPreview}
              cameraPreset={cameraPreset}
              cameraTrigger={cameraTrigger}
              recruitMode={recruitMode}
              workbenchSkinUrl={workbenchSkinUrl}
              deskSkinUrl={deskSkinUrl}
              onEntityClick={handleEntityClick}
              onGroundClick={handleGroundClick}
            />

            {/* Minimal Top-Left Scene Readout (solid translucent surface, no backdrop-blur) */}
            <div className="absolute top-3.5 left-3.5 z-10 bg-white/92 border border-[#DDD6C8] rounded-md px-3 py-1.5 text-xs text-[#1F2421] pointer-events-none">
              <span className="font-semibold">
                {activeOrder
                  ? `${activeOrder.blueprintName} (${activeOrder.status})`
                  : latestDone
                  ? `Last built: ${latestDone.blueprintName}`
                  : 'Click ground to position footprint'}
              </span>
              {activeOrder && (
                <span className="font-mono-num text-[#59615C] ml-2">
                  {activeOrder.blocks.filter((b) => b.placed).length}/{activeOrder.blocks.length} blocks
                </span>
              )}
              {!activeOrder && latestDone?.farmValidation && (
                <span className="text-[#2A684C] ml-2">
                  Farm validator passed ({latestDone.farmValidation.hydratedCount} hydrated)
                </span>
              )}
            </div>

            {/* Mobile Toggle for Build Drawer */}
            {!drawerOpen && (
              <button
                type="button"
                onClick={() => setDrawerOpen(true)}
                className="absolute top-3.5 right-3.5 z-10 px-3 py-1.5 text-xs font-semibold bg-white border border-[#DDD6C8] rounded-md shadow-sm flex items-center gap-1.5 text-[#1F2421]"
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                Build Order
              </button>
            )}

            {/* Collapsible Bottom Dock (Camera, Zone Preview, Speed) */}
            <div className="absolute bottom-3.5 left-1/2 -translate-x-1/2 z-10 flex flex-col items-center gap-1.5 max-w-[94%]">
              <button
                type="button"
                onClick={() => setDockCollapsed((c) => !c)}
                className="px-2.5 py-0.5 text-[11px] font-medium bg-white/92 border border-[#DDD6C8] rounded-md text-[#59615C] hover:text-[#1F2421] flex items-center gap-1 whitespace-nowrap"
              >
                {dockCollapsed ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                {dockCollapsed ? 'Show Controls' : 'Hide Controls'}
              </button>

              {!dockCollapsed && (
                <div className="bg-white/95 border border-[#DDD6C8] rounded-lg px-2 py-1.5 flex items-center gap-2 overflow-x-auto shadow-sm">
                  <div className="flex items-center gap-1" role="group" aria-label="Camera views">
                    <Camera className="w-3.5 h-3.5 text-[#59615C] mx-1 shrink-0" />
                    {(
                      [
                        ['overview', 'Overview'],
                        ['site', 'Site'],
                        ['desk', 'Desk'],
                        ['follow', 'Follow'],
                      ] as const
                    ).map(([preset, label]) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => triggerCamera(preset)}
                        className={`px-2 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                          cameraPreset === preset
                            ? 'bg-[#1D5F9C] text-white'
                            : 'text-[#1F2421] hover:bg-[#EBE6DA]'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>

                  <span className="h-4 w-px bg-[#DDD6C8] shrink-0" aria-hidden="true" />

                  <button
                    type="button"
                    onClick={() => setShowZonesPreview((v) => !v)}
                    className="px-2 py-1 text-xs font-medium rounded hover:bg-[#EBE6DA] text-[#1F2421] flex items-center gap-1 whitespace-nowrap shrink-0"
                  >
                    {showZonesPreview ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                    Zones
                  </button>

                  <span className="h-4 w-px bg-[#DDD6C8] shrink-0" aria-hidden="true" />

                  <button
                    type="button"
                    onClick={() => setSimSpeed((s) => (s === 1 ? 2 : 1))}
                    className="px-2 py-1 text-xs font-mono-num font-semibold rounded hover:bg-[#EBE6DA] text-[#1F2421] whitespace-nowrap shrink-0"
                  >
                    {simSpeed}× Speed
                  </button>

                  <span className="h-4 w-px bg-[#DDD6C8] shrink-0" aria-hidden="true" />

                  <button
                    type="button"
                    onClick={handleResetVillage}
                    className="px-2 py-1 text-xs font-medium rounded hover:bg-[#EBE6DA] text-[#59615C] hover:text-[#1F2421] flex items-center gap-1 whitespace-nowrap shrink-0"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Reset
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Right Unified Build-Order Panel */}
          {drawerOpen && (
            <BuildOrderPanel
              simState={simState}
              commandMode={commandMode}
              setCommandMode={setCommandMode}
              gameMode={gameMode}
              setGameMode={setGameMode}
              selectedBlueprintId={selectedBlueprintId}
              setSelectedBlueprintId={(id) => {
                setSelectedBlueprintId(id);
                setShowZonesPreview(true);
              }}
              origin={origin}
              setOrigin={(v) => {
                setOrigin(v);
                setShowZonesPreview(true);
              }}
              direction={direction}
              setDirection={(d) => {
                setDirection(d);
                setShowZonesPreview(true);
              }}
              locationCheck={locationCheck}
              onCheckLocation={handleCheckLocation}
              onUseMyPosition={handleUseMyPosition}
              onDeposit={handleDeposit}
              onDepositAllMissing={handleDepositAllMissing}
              depositFeedback={depositFeedback}
              onStart={handleStart}
              onCancel={handleCancel}
              recruitMode={recruitMode}
              setRecruitMode={setRecruitMode}
              onSelectLeader={(uuid) => setSimState((p) => ({ ...p, selectedLeaderId: uuid }))}
              onSelectBuilder={(uuid) => setSimState((p) => ({ ...p, selectedBuilderId: uuid }))}
              onTogglePlayerView={() =>
                setSimState((p) => ({
                  ...p,
                  activePlayerName: p.activePlayerName === 'Alex' ? 'Sam' : 'Alex',
                }))
              }
              onSimulateObstruction={() => setSimState((p) => triggerObstruction(p))}
              onSimulateWorkerDeath={() => {
                const active = simState.activeOrders[0];
                const livingZone = active?.zones.find((z) => z.workerAlive && z.assignedWorkerId);
                if (livingZone?.assignedWorkerId) {
                  setSimState((p) => handleWorkerDeath(p, livingZone.assignedWorkerId!));
                }
              }}
              onSimulateLeaderDeath={() => {
                const active = simState.activeOrders[0];
                if (active && active.mode === 'group') {
                  setSimState((p) => handleLeaderDeath(p, active.ownerUuid));
                }
              }}
              onCloseDrawer={() => setDrawerOpen(false)}
              startError={startError}
            />
          )}
        </main>
      )}

      {activeTab === 'preview' && (
        <main className="flex-1 overflow-y-auto">
          <div className="max-w-6xl mx-auto px-6 py-8 space-y-6">
            <div className="border-b border-[#DDD6C8] pb-5 space-y-1.5">
              <p className="text-xs font-mono-num text-[#59615C]">
                3D Turntable · 64×64 Minecraft UV Mapping · Foreman&apos;s Desk &amp; Workbench
              </p>
              <h1 className="font-display text-3xl font-semibold tracking-tight text-[#1F2421]">
                Leader &amp; Builder 3D Preview
              </h1>
              <p className="text-sm text-[#59615C] max-w-2xl">
                Inspect your uploaded Foreman (Leader) and Builder (Worker) skins up close across Idle, Walk, and Build animations. Toggle outer overlay layers to verify hats, vests, and toolbelts.
              </p>
            </div>

            <CharacterPreview3D
              workbenchSkinUrl={workbenchSkinUrl}
              deskSkinUrl={deskSkinUrl}
            />

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="bg-white border border-[#DDD6C8] rounded-lg p-5 space-y-1.5">
                <p className="text-xs font-mono-num text-[#A85D17]">Foreman Profession · Left Pedestal</p>
                <h2 className="font-display text-lg font-semibold text-[#1F2421]">Leader (Foreman)</h2>
                <p className="text-sm text-[#59615C] leading-relaxed">
                  Carries a rolled blueprint scroll and oversees up to 8 permanently linked Builders from the Foreman&apos;s Desk. Holds the unified build-order GUI and the centralized material stock during group builds.
                </p>
              </div>
              <div className="bg-white border border-[#DDD6C8] rounded-lg p-5 space-y-1.5">
                <p className="text-xs font-mono-num text-[#1D5F9C]">Worker Profession · Right Pedestal</p>
                <h2 className="font-display text-lg font-semibold text-[#1F2421]">Builder (Worker)</h2>
                <p className="text-sm text-[#59615C] leading-relaxed">
                  Carries an oak-and-iron mallet and claims the Builder&apos;s Workbench. Can work solo directly or report to a build site when called by its linked Leader, constructing its assigned zone block by block.
                </p>
              </div>
            </div>
          </div>
        </main>
      )}

      {activeTab === 'roster' && (
        <main className="flex-1 overflow-y-auto">
          <RosterView
            simState={simState}
            onRecruit={handleRecruit}
            onDismiss={(lId, bId) => setSimState((p) => dismissBuilder(p, lId, bId))}
            onToggleChunkLoaded={(bId) =>
              setSimState((p) => ({
                ...p,
                builders: p.builders.map((b) =>
                  b.uuid === bId ? { ...b, chunkLoaded: !b.chunkLoaded } : b
                ),
              }))
            }
            onToggleBusy={(bId) =>
              setSimState((p) => ({
                ...p,
                builders: p.builders.map((b) =>
                  b.uuid === bId ? { ...b, busyLabel: b.busyLabel ? null : 'solo job' } : b
                ),
              }))
            }
          />
        </main>
      )}

      {activeTab === 'guide' && (
        <main className="flex-1 overflow-y-auto">
          <GuideBookView hasCompletedSoloBuild={simState.hasCompletedSoloBuild} />
        </main>
      )}

      {activeTab === 'skins' && (
        <main className="flex-1 overflow-y-auto">
          <SkinsView
            workbenchSkinUrl={workbenchSkinUrl}
            deskSkinUrl={deskSkinUrl}
            onUploadWorkbenchSkin={handleUploadWorkbenchSkin}
            onUploadDeskSkin={handleUploadDeskSkin}
          />
        </main>
      )}

      <ZipPreviewModal
        mode={zipModalMode}
        files={modFiles}
        binaryAssets={binaryAssets}
        onClose={() => setZipModalMode(null)}
        onDownloadZip={handleDownloadMod}
        onSwitchMode={setZipModalMode}
        downloadingZip={downloadingZip}
      />

      {downloadToast && (
        <div className="fixed bottom-5 right-5 z-50 bg-[#111815] text-white text-xs font-medium px-4 py-2.5 rounded-lg shadow-lg">
          {downloadToast}
        </div>
      )}
    </div>
  );
}
