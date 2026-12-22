import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { Layers, Pause, Play, RotateCcw } from 'lucide-react';
import {
  BUILDER_SKIN_URL,
  LEADER_SKIN_URL,
  createArticulatedCharacter,
  loadMinecraftSkinTexture,
} from '../three/mcSkin';
import {
  createBuildersWorkbench,
  createForemansDesk,
  createPixelTileTexture,
} from '../three/workstations';

export type PreviewFocus = 'both' | 'leader' | 'worker' | 'workstations';
export type PreviewPose = 'idle' | 'walk' | 'build';

interface CharacterPreview3DProps {
  workbenchSkinUrl: string | null;
  deskSkinUrl: string | null;
  compact?: boolean;
}

const FOCUS_PRESETS: Record<PreviewFocus, { pos: [number, number, number]; target: [number, number, number] }> = {
  both: { pos: [0, 2.35, 6.2], target: [0, 1.15, 0] },
  leader: { pos: [-1.85, 2.0, 3.8], target: [-1.55, 1.15, 0] },
  worker: { pos: [1.85, 2.0, 3.8], target: [1.55, 1.15, 0] },
  workstations: { pos: [0, 3.2, 6.9], target: [0, 0.7, -1.6] },
};

const COMPACT_BOTH_PRESET = { pos: [0, 2.55, 7.6] as [number, number, number], target: [0, 1.05, -0.3] as [number, number, number] };

const _camGoal = new THREE.Vector3();
const _targetGoal = new THREE.Vector3();

function detectSoftwareGl(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export function CharacterPreview3D({
  workbenchSkinUrl,
  deskSkinUrl,
  compact = false,
}: CharacterPreview3DProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [focus, setFocus] = useState<PreviewFocus>('both');
  const [pose, setPose] = useState<PreviewPose>('idle');
  const [showOverlays, setShowOverlays] = useState(true);
  const [autoTurn, setAutoTurn] = useState(true);
  const [camTrigger, setCamTrigger] = useState(0);
  const [webglError, setWebglError] = useState<string | null>(null);

  const stateRef = useRef({
    focus,
    pose,
    showOverlays,
    autoTurn,
    camTrigger,
    workbenchSkinUrl,
    deskSkinUrl,
  });
  stateRef.current = {
    focus,
    pose,
    showOverlays,
    autoTurn,
    camTrigger,
    workbenchSkinUrl,
    deskSkinUrl,
  };

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareGl();

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglError('WebGL is unavailable in this browser.');
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.94;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setSize(container.clientWidth || 720, container.clientHeight || 420);
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setWebglError('WebGL rendering context was lost.');
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);

    const scene = new THREE.Scene();
    const bgHex = compact ? '#F0F3F1' : '#EAE4D6';
    scene.background = new THREE.Color(bgHex);
    scene.fog = new THREE.Fog(bgHex, 14, 34);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envRT.texture;
    scene.environmentIntensity = 0.28;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(
      36,
      (container.clientWidth || 720) / (container.clientHeight || 420),
      0.2,
      80
    );
    const startPreset = compact ? COMPACT_BOTH_PRESET : FOCUS_PRESETS.both;
    camera.position.set(...startPreset.pos);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(...startPreset.target);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.07;
    controls.maxPolarAngle = Math.PI / 2.02;
    controls.minDistance = 2.0;
    controls.maxDistance = 14;
    controls.update();

    let camTransition: { pos: THREE.Vector3; target: THREE.Vector3 } | null = null;
    controls.addEventListener('start', () => {
      camTransition = null;
    });

    // Studio 3-point warm/cool lighting
    const hemi = new THREE.HemisphereLight('#E4EFFA', '#6E634D', 0.62);
    scene.add(hemi);

    const key = new THREE.DirectionalLight('#FFF3DA', 1.38);
    key.position.set(5, 9, 7);
    key.castShadow = !isSoftwareGl;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.camera.near = 1;
    key.shadow.camera.far = 26;
    const d = 6;
    key.shadow.camera.left = -d;
    key.shadow.camera.right = d;
    key.shadow.camera.top = d;
    key.shadow.camera.bottom = -d;
    key.shadow.bias = -0.0005;
    key.shadow.normalBias = 0.02;
    scene.add(key);

    const rim = new THREE.DirectionalLight('#A6CBEB', 0.55);
    rim.position.set(-5, 6, -6);
    scene.add(rim);

    // Subtle studio floor plane
    const floorTex = createPixelTileTexture(
      compact
        ? ['#E7ECE9', '#DFE6E2', '#EDF1EF', '#D9E1DC']
        : ['#DDD5C3', '#D7CFBC', '#E2DAC9', '#D2C9B5'],
      16,
      10,
      17
    );
    const floorGeo = new THREE.CircleGeometry(14, 48);
    floorGeo.rotateX(-Math.PI / 2);
    const floor = new THREE.Mesh(
      floorGeo,
      new THREE.MeshStandardMaterial({ map: floorTex, color: 0xffffff, roughness: 0.94 })
    );
    floor.position.y = -0.22;
    floor.receiveShadow = true;
    scene.add(floor);

    // Two distinct turntable pedestals: warm oak rim for Leader, stone rim for Worker
    const createPedestal = (x: number, accentHex: number, rimColor: number) => {
      const ped = new THREE.Group();
      ped.position.set(x, 0, 0);

      const base = new THREE.Mesh(
        new THREE.CylinderGeometry(1.08, 1.18, 0.2, 32),
        new THREE.MeshStandardMaterial({ color: 0x3b3f3c, roughness: 0.72, metalness: 0.15 })
      );
      base.position.y = -0.12;
      base.receiveShadow = true;
      base.castShadow = true;
      ped.add(base);

      const top = new THREE.Mesh(
        new THREE.CylinderGeometry(0.98, 0.98, 0.04, 32),
        new THREE.MeshStandardMaterial({ color: rimColor, roughness: 0.8 })
      );
      top.position.y = -0.01;
      top.receiveShadow = true;
      ped.add(top);

      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(1.02, 0.025, 10, 48).rotateX(Math.PI / 2),
        new THREE.MeshStandardMaterial({ color: accentHex, roughness: 0.35, metalness: 0.5 })
      );
      ring.position.y = -0.01;
      ped.add(ring);

      return ped;
    };

    const leaderPed = createPedestal(-1.55, 0xa85d17, 0xcbb99d);
    const workerPed = createPedestal(1.55, 0x1d5f9c, 0xbec5c9);
    scene.add(leaderPed, workerPed);

    // Exact uploaded 64x64 Minecraft skins
    const leaderSkinTex = loadMinecraftSkinTexture(LEADER_SKIN_URL);
    const workerSkinTex = loadMinecraftSkinTexture(BUILDER_SKIN_URL);

    const leaderChar = createArticulatedCharacter({
      skinTexture: leaderSkinTex,
      role: 'leader',
      name: 'Leader',
      accentColor: '#A85D17',
      scale: 0.072,
      showLabel: false,
      showRoleRing: false,
    });
    leaderChar.group.position.set(0, 0.01, 0);
    leaderPed.add(leaderChar.group);

    const workerChar = createArticulatedCharacter({
      skinTexture: workerSkinTex,
      role: 'builder',
      name: 'Builder',
      accentColor: '#1D5F9C',
      scale: 0.072,
      showLabel: false,
      showRoleRing: false,
    });
    workerChar.group.position.set(0, 0.01, 0);
    workerPed.add(workerChar.group);

    // Job-site workstation blocks neatly behind each character
    let deskProp = createForemansDesk(null);
    deskProp.position.set(-1.55, -0.22, -2.05);
    deskProp.scale.setScalar(0.92);
    scene.add(deskProp);

    let benchProp = createBuildersWorkbench(null);
    benchProp.position.set(1.55, -0.22, -2.05);
    benchProp.scale.setScalar(0.95);
    scene.add(benchProp);

    let loadedDeskUrl: string | null = null;
    let loadedBenchUrl: string | null = null;

    const handleResize = () => {
      const w = container.clientWidth || 720;
      const h = container.clientHeight || 420;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    const ro = new ResizeObserver(handleResize);
    ro.observe(container);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    let lastTrigger = stateRef.current.camTrigger;
    let frameId = 0;
    let disposed = false;
    const startMs = performance.now();
    let prevMs = startMs;

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const st = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (st === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 85);
        }
      };
      frameId = window.setTimeout(poll, 5);
    };

    const tick = () => {
      if (disposed) return;
      const nowMs = performance.now();
      const dt = Math.min((nowMs - prevMs) / 1000, 0.1);
      prevMs = nowMs;
      const t = (nowMs - startMs) / 1000;
      const s = stateRef.current;

      // Hot-swap uploaded workstation skins live
      if (s.deskSkinUrl !== loadedDeskUrl) {
        loadedDeskUrl = s.deskSkinUrl;
        const tex = s.deskSkinUrl ? loadMinecraftSkinTexture(s.deskSkinUrl) : null;
        scene.remove(deskProp);
        deskProp = createForemansDesk(tex);
        deskProp.position.set(-1.55, -0.22, -2.05);
        deskProp.scale.setScalar(0.92);
        scene.add(deskProp);
      }
      if (s.workbenchSkinUrl !== loadedBenchUrl) {
        loadedBenchUrl = s.workbenchSkinUrl;
        const tex = s.workbenchSkinUrl ? loadMinecraftSkinTexture(s.workbenchSkinUrl) : null;
        scene.remove(benchProp);
        benchProp = createBuildersWorkbench(tex);
        benchProp.position.set(1.55, -0.22, -2.05);
        benchProp.scale.setScalar(0.95);
        scene.add(benchProp);
      }

      // Camera transition on focus click
      if (s.camTrigger !== lastTrigger) {
        lastTrigger = s.camTrigger;
        const preset = compact && s.focus === 'both' ? COMPACT_BOTH_PRESET : FOCUS_PRESETS[s.focus];
        camTransition = {
          pos: new THREE.Vector3(...preset.pos),
          target: new THREE.Vector3(...preset.target),
        };
      }
      if (camTransition) {
        const k = 1 - Math.exp(-6 * dt);
        camera.position.lerp(_camGoal.copy(camTransition.pos), k);
        controls.target.lerp(_targetGoal.copy(camTransition.target), k);
        if (camera.position.distanceTo(camTransition.pos) < 0.04) {
          camTransition = null;
        }
      }

      // Toggle outer Minecraft skin overlay layer (hat brim, toolbelt, vest, sleeves)
      leaderChar.overlayMeshes.forEach((m) => (m.visible = s.showOverlays));
      workerChar.overlayMeshes.forEach((m) => (m.visible = s.showOverlays));

      // Turntable spin (subtle default idle turn; paused on software WebGL only if user toggles off)
      if (s.autoTurn && !isSoftwareGl) {
        leaderPed.rotation.y += dt * 0.45;
        workerPed.rotation.y += dt * 0.45;
      }

      // Pose animations
      if (s.pose === 'walk') {
        const swing = Math.sin(t * 6.5) * 0.55;
        leaderChar.leftLeg.rotation.x = swing;
        leaderChar.rightLeg.rotation.x = -swing;
        leaderChar.leftArm.rotation.x = -swing * 0.7;
        leaderChar.rightArm.rotation.x = swing * 0.7;
        leaderChar.head.rotation.y = Math.sin(t * 1.4) * 0.14;

        workerChar.leftLeg.rotation.x = -swing;
        workerChar.rightLeg.rotation.x = swing;
        workerChar.leftArm.rotation.x = swing * 0.7;
        workerChar.rightArm.rotation.x = -swing * 0.7;
        workerChar.head.rotation.y = Math.cos(t * 1.4) * 0.12;
      } else if (s.pose === 'build') {
        // Leader inspects blueprints while Worker actively swings mallet!
        leaderChar.leftLeg.rotation.x = 0;
        leaderChar.rightLeg.rotation.x = 0;
        leaderChar.leftArm.rotation.x = -0.35;
        leaderChar.rightArm.rotation.x = -0.95 + Math.sin(t * 2.2) * 0.08;
        leaderChar.head.rotation.y = Math.sin(t * 1.8) * 0.28;

        workerChar.leftLeg.rotation.x = 0;
        workerChar.rightLeg.rotation.x = 0;
        workerChar.leftArm.rotation.x = -0.22;
        workerChar.rightArm.rotation.x = -1.15 + Math.sin(t * 10.5) * 0.6;
        workerChar.head.rotation.y = Math.sin(t * 2.6) * 0.1;
      } else {
        leaderChar.leftLeg.rotation.x = 0;
        leaderChar.rightLeg.rotation.x = 0;
        leaderChar.leftArm.rotation.x = Math.sin(t * 1.6) * 0.04;
        leaderChar.rightArm.rotation.x = -Math.sin(t * 1.6) * 0.04;
        leaderChar.head.rotation.y = Math.sin(t * 0.85) * 0.16;

        workerChar.leftLeg.rotation.x = 0;
        workerChar.rightLeg.rotation.x = 0;
        workerChar.leftArm.rotation.x = -Math.sin(t * 1.6) * 0.04;
        workerChar.rightArm.rotation.x = Math.sin(t * 1.6) * 0.04;
        workerChar.head.rotation.y = -Math.sin(t * 0.9) * 0.15;
      }

      controls.update();
      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    };

    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      ro.disconnect();
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      controls.dispose();
      envRT.dispose();
      floorTex.dispose();
      leaderSkinTex.dispose();
      workerSkinTex.dispose();
      leaderChar.dispose();
      workerChar.dispose();
      renderer.dispose();
    };
  }, []);

  const selectFocus = (next: PreviewFocus) => {
    setFocus(next);
    setCamTrigger((n) => n + 1);
  };

  if (webglError) {
    return (
      <div className="w-full h-64 rounded-lg border border-[#DDD6C8] bg-[#EBE6DA] flex items-center justify-center text-sm text-[#59615C]">
        {webglError}
      </div>
    );
  }

  return (
    <div
      className={
        compact
          ? 'overflow-hidden flex flex-col'
          : 'bg-white border border-[#E2E7E4] rounded-xl overflow-hidden flex flex-col'
      }
    >
      {/* Studio Viewport */}
      <div
        className={`relative w-full ${compact ? 'bg-[#F0F3F1] h-[300px] sm:h-[325px]' : 'bg-[#EAE4D6] h-[480px] sm:h-[560px]'}`}
      >
        <div
          ref={mountRef}
          data-testid="character-preview-3d"
          className="w-full h-full cursor-grab active:cursor-grabbing select-none"
        />

        {/* Quiet model labels pinned cleanly at corners */}
        <div className="pointer-events-none absolute top-3 left-3 bg-white/92 border border-[#DDD6C8] rounded-md px-2.5 py-1 text-xs">
          <span className="font-semibold text-[#A85D17]">Left: Leader (Foreman)</span>
          <span className="text-[#59615C] mx-1.5">·</span>
          <span className="font-semibold text-[#1D5F9C]">Right: Builder (Worker)</span>
        </div>

        <div className="pointer-events-none absolute top-3 right-3 bg-white/92 border border-[#DDD6C8] rounded-md px-2.5 py-1 text-[11px] text-[#59615C]">
          Drag to orbit · Scroll to zoom
        </div>
      </div>

      {/* Clean Studio Control Bar */}
      <div
        className={`border-t flex items-center justify-between gap-2 ${
          compact
            ? 'px-3 py-2 bg-[#F7F9F8] border-[#DCE3DF] overflow-x-auto'
            : 'px-4 py-3 bg-[#FAF8F4] border-[#DDD6C8] flex-wrap'
        }`}
      >
        {/* Focus Presets */}
        <div
          className={`flex items-center gap-0.5 p-0.5 rounded-md shrink-0 ${
            compact ? 'bg-[#E6ECE9]' : 'bg-[#EBE6DA]'
          }`}
          role="group"
          aria-label="Model focus"
        >
          {(
            [
              ['both', 'Both'],
              ['leader', 'Leader'],
              ['worker', 'Worker'],
              ['workstations', 'Desks'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => selectFocus(id)}
              className={`px-2 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                focus === id ? 'bg-white text-[#111815] shadow-sm' : 'text-[#54605A] hover:text-[#111815]'
              }`}
            >
              {compact ? label : id === 'both' ? 'Side by Side' : id === 'workstations' ? 'Workstations' : label}
            </button>
          ))}
        </div>

        {/* Pose Presets */}
        <div
          className={`flex items-center gap-0.5 p-0.5 rounded-md shrink-0 ${
            compact ? 'bg-[#E6ECE9]' : 'bg-[#EBE6DA]'
          }`}
          role="group"
          aria-label="Character pose"
        >
          {(
            [
              ['idle', 'Idle'],
              ['walk', 'Walk'],
              ['build', 'Build'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setPose(id)}
              className={`px-2 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                pose === id ? 'bg-white text-[#111815] shadow-sm' : 'text-[#54605A] hover:text-[#111815]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {/* Utility Toggles */}
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setShowOverlays((v) => !v)}
            className={`px-2 py-1 text-xs font-medium rounded-md border transition-colors flex items-center gap-1 whitespace-nowrap ${
              showOverlays
                ? 'bg-white border-[#16794B]/40 text-[#16794B]'
                : 'bg-white border-[#D4DDD8] text-[#54605A] hover:text-[#111815]'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            {compact ? 'Layers' : `Overlays ${showOverlays ? 'On' : 'Off'}`}
          </button>

          {!compact && (
            <button
              type="button"
              onClick={() => setAutoTurn((v) => !v)}
              className="px-2.5 py-1.5 text-xs font-medium rounded-md border border-[#DDD6C8] bg-white hover:bg-[#EBE6DA] text-[#1F2421] flex items-center gap-1.5 whitespace-nowrap"
            >
              {autoTurn ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              {autoTurn ? 'Pause Spin' : 'Spin'}
            </button>
          )}

          <button
            type="button"
            onClick={() => selectFocus('both')}
            title="Reset camera angle"
            className="p-1.5 rounded-md border border-[#D4DDD8] bg-white hover:bg-[#EEF2F0] text-[#54605A] hover:text-[#111815]"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}
