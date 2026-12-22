import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  MATERIAL_CATALOG,
  TIER_RECOMMENDED_WORKERS,
  WORLD_HALF_EXTENT,
  computeBoundingBox,
  getBlueprintById,
} from '../sim/blueprints';
import { splitBoundingBoxIntoZones, selectRespondingWorkers, boxCenter } from '../sim/engine';
import {
  ActiveBuildOrder,
  CommandMode,
  Direction,
  SimulationState,
  Vec3,
} from '../sim/types';
import {
  ArticulatedCharacter,
  BUILDER_SKIN_URL,
  LEADER_SKIN_URL,
  createArticulatedCharacter,
  loadMinecraftSkinTexture,
} from '../three/mcSkin';
import {
  createBuildersWorkbench,
  createForemansDesk,
  createPixelTileTexture,
  createVoxelOakTree,
} from '../three/workstations';

export type CameraPreset = 'overview' | 'site' | 'desk' | 'follow';

interface VillageScene3DProps {
  simState: SimulationState;
  previewBlueprintId: string;
  previewOrigin: Vec3;
  previewDirection: Direction;
  commandMode: CommandMode;
  showZonesPreview: boolean;
  cameraPreset: CameraPreset;
  cameraTrigger: number;
  recruitMode: boolean;
  workbenchSkinUrl: string | null;
  deskSkinUrl: string | null;
  onEntityClick?: (kind: 'leader' | 'builder', uuid: string) => void;
  onGroundClick?: (x: number, z: number) => void;
}

const CAMERA_PRESETS: Record<CameraPreset, { pos: [number, number, number]; target: [number, number, number] }> = {
  overview: { pos: [24, 21, 28], target: [1, 1.0, -1.5] },
  site: { pos: [9.5, 9.5, 13.5], target: [0.5, 1.5, 2] },
  desk: { pos: [-3.5, 6.2, -4], target: [-10.5, 1.2, -11.5] },
  follow: { pos: [-14, 12, 12], target: [0, 1.2, -2] },
};

const _vecA = new THREE.Vector3();
const _vecB = new THREE.Vector3();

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

export function VillageScene3D(props: VillageScene3DProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const propsRef = useRef(props);
  propsRef.current = props;

  const [webglError, setWebglError] = useState<string | null>(null);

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
    renderer.toneMappingExposure = 0.9;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setSize(container.clientWidth || 800, container.clientHeight || 540);
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setWebglError('WebGL rendering context was lost.');
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);

    const scene = new THREE.Scene();
    const skyColor = new THREE.Color('#B5D5F0');
    scene.background = skyColor;
    scene.fog = new THREE.Fog('#B5D5F0', 44, 112);

    // Subtle Studio Environment Reflection for metallic tools without washing out matte skins
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envRT.texture;
    scene.environmentIntensity = 0.24;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(
      42,
      (container.clientWidth || 800) / (container.clientHeight || 540),
      0.5,
      180
    );
    camera.position.set(...CAMERA_PRESETS.overview.pos);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(...CAMERA_PRESETS.overview.target);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.07;
    controls.maxPolarAngle = Math.PI / 2.12;
    controls.minDistance = 6;
    controls.maxDistance = 58;
    controls.update();

    // Cancel scripted camera glide immediately when user drags
    let camTransition: { pos: THREE.Vector3; target: THREE.Vector3 } | null = null;
    controls.addEventListener('start', () => {
      camTransition = null;
    });

    // Warm/Cool 3-point sunlit lighting rig (balanced saturation, crisp contrast)
    const hemi = new THREE.HemisphereLight('#C8E1F8', '#5E533E', 0.52);
    scene.add(hemi);

    const sun = new THREE.DirectionalLight('#FFF0D1', 1.28);
    sun.position.set(22, 34, 18);
    sun.castShadow = !isSoftwareGl;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.camera.near = 4;
    sun.shadow.camera.far = 90;
    const d = 28;
    sun.shadow.camera.left = -d;
    sun.shadow.camera.right = d;
    sun.shadow.camera.top = d;
    sun.shadow.camera.bottom = -d;
    sun.shadow.bias = -0.0005;
    sun.shadow.normalBias = 0.025;
    scene.add(sun);

    const rim = new THREE.DirectionalLight('#A2C6E8', 0.34);
    rim.position.set(-20, 14, -22);
    scene.add(rim);

    // Extended outdoor meadow ground (richer Minecraft meadow greens)
    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const grassTex = createPixelTileTexture(['#5A8738', '#537E32', '#62903E', '#4D752E'], 16, 26, 7);
    grassTex.anisotropy = maxAniso;
    const groundGeo = new THREE.PlaneGeometry(140, 140);
    groundGeo.rotateX(-Math.PI / 2);
    const ground = new THREE.Mesh(
      groundGeo,
      new THREE.MeshStandardMaterial({ map: grassTex, color: 0xffffff, roughness: 0.96, metalness: 0.0 })
    );
    ground.receiveShadow = true;
    ground.name = 'ground';
    scene.add(ground);

    // Village central build meadow pad (subtle border markers, offset Y to prevent Z-fighting)
    const gridHelper = new THREE.GridHelper(WORLD_HALF_EXTENT * 2 - 4, WORLD_HALF_EXTENT * 2 - 4, 0x416328, 0x4c7130);
    gridHelper.position.y = 0.02;
    (gridHelper.material as THREE.Material).transparent = true;
    (gridHelper.material as THREE.Material).opacity = 0.24;
    scene.add(gridHelper);

    // Cobblestone / dirt village paths connecting Foreman Desks to central plot
    const pathTex = createPixelTileTexture(['#99805F', '#8D7455', '#A38B69', '#826A4D'], 16, 6, 13);
    const pathMat = new THREE.MeshStandardMaterial({ map: pathTex, color: 0xffffff, roughness: 0.94 });
    const pathMain = new THREE.Mesh(new THREE.BoxGeometry(26, 0.04, 3), pathMat);
    pathMain.position.set(1, 0.02, -10.5);
    pathMain.receiveShadow = true;
    scene.add(pathMain);

    const pathCross = new THREE.Mesh(new THREE.BoxGeometry(3, 0.04, 14), pathMat);
    pathCross.position.set(-10.5, 0.02, -4);
    pathCross.receiveShadow = true;
    scene.add(pathCross);

    // Subtle cobblestone plaza under Foreman Aldric's Desk
    const plazaTex = createPixelTileTexture(['#929699', '#878B8E', '#9B9FA2', '#7E8285'], 16, 3, 21);
    const plaza = new THREE.Mesh(
      new THREE.BoxGeometry(5.8, 0.06, 5.8),
      new THREE.MeshStandardMaterial({ map: plazaTex, color: 0xffffff, roughness: 0.92 })
    );
    plaza.position.set(-10.5, 0.03, -10.8);
    plaza.receiveShadow = true;
    scene.add(plaza);

    // Natural outdoor perimeter: oak trees & subtle wooden fence posts
    const treePositions: Array<[number, number, number]> = [
      [-21, -18, 1.15],
      [-24, -6, 0.95],
      [-22, 11, 1.1],
      [-14, 21, 1.0],
      [4, 22, 1.18],
      [19, 19, 0.95],
      [25, 4, 1.12],
      [24, -14, 1.08],
      [6, -24, 1.1],
      [-9, -25, 0.98],
    ];
    for (const [tx, tz, ts] of treePositions) {
      const tree = createVoxelOakTree(ts);
      tree.position.set(tx, 0, tz);
      scene.add(tree);
    }

    // Load exact user-attached Minecraft 64x64 skins!
    const leaderSkinTex = loadMinecraftSkinTexture(LEADER_SKIN_URL);
    const builderSkinTex = loadMinecraftSkinTexture(BUILDER_SKIN_URL);

    // Workstations (re-created dynamically if user uploads custom Workbench/Desk PNG later!)
    let deskGroup1 = createForemansDesk(null);
    deskGroup1.position.set(-10.5, 0, -12);
    scene.add(deskGroup1);

    let deskGroup2 = createForemansDesk(null);
    deskGroup2.position.set(14, 0, -12.5);
    scene.add(deskGroup2);

    const benchCoords: Array<[number, number]> = [
      [-8, -7.8],
      [10.5, 3.8],
      [-13, 4.3],
    ];
    let benchGroups = benchCoords.map(([bx, bz]) => {
      const b = createBuildersWorkbench(null);
      b.position.set(bx, 0, bz);
      scene.add(b);
      return b;
    });

    let loadedDeskSkinUrl: string | null = null;
    let loadedBenchSkinUrl: string | null = null;

    // Character pools keyed by entity UUID
    const charMap = new Map<string, ArticulatedCharacter>();
    const interactables: THREE.Object3D[] = [];

    // Dynamic groups
    const previewGroup = new THREE.Group();
    scene.add(previewGroup);

    const activeOrdersGroup = new THREE.Group();
    scene.add(activeOrdersGroup);

    const tetherGroup = new THREE.Group();
    scene.add(tetherGroup);

    const dropsGroup = new THREE.Group();
    scene.add(dropsGroup);

    // Material cache for voxel placed blocks
    const blockGeo = new THREE.BoxGeometry(0.98, 0.98, 0.98);
    const slabGeo = new THREE.BoxGeometry(0.98, 0.84, 0.98);
    const cropGeo = new THREE.BoxGeometry(0.76, 0.55, 0.76);
    const paneGeo = new THREE.BoxGeometry(0.92, 0.92, 0.2);
    const fenceGeo = new THREE.BoxGeometry(0.32, 0.95, 0.32);
    const torchGeo = new THREE.BoxGeometry(0.18, 0.58, 0.18);

    const matCache = new Map<string, THREE.MeshStandardMaterial>();
    const getBlockMat = (materialId: string, hydrated?: boolean, growthStage?: number): THREE.MeshStandardMaterial => {
      const key = `${materialId}:${hydrated ? 'h' : 'd'}:${growthStage ?? -1}`;
      const existing = matCache.get(key);
      if (existing) return existing;

      const meta = MATERIAL_CATALOG[materialId as keyof typeof MATERIAL_CATALOG];
      let color = meta?.color ?? '#8A8D8E';
      let roughness = 0.85;
      let metalness = 0.04;
      let transparent = false;
      let opacity = 1;
      let emissive = 0x000000;
      let emissiveIntensity = 0;

      if (materialId === 'glass_pane') {
        transparent = true;
        opacity = 0.56;
        roughness = 0.15;
      } else if (materialId === 'water_bucket') {
        transparent = true;
        opacity = 0.78;
        roughness = 0.12;
      } else if (materialId === 'farmland') {
        color = hydrated ? '#4A2E17' : '#7C5A38';
      } else if (materialId === 'wheat_seeds') {
        color = growthStage === 0 ? '#6DA145' : growthStage && growthStage >= 5 ? '#D4B248' : '#96B546';
      } else if (materialId === 'torch') {
        emissive = 0xd98a1c;
        emissiveIntensity = 0.85;
      } else if (materialId === 'iron_bars') {
        metalness = 0.78;
        roughness = 0.32;
      }

      const mat = new THREE.MeshStandardMaterial({
        color,
        roughness,
        metalness,
        transparent,
        opacity,
        emissive,
        emissiveIntensity,
      });
      matCache.set(key, mat);
      return mat;
    };

    // Keep track of rendered orders & block mesh counts for efficient diffs
    let lastPreviewKey = '';
    let lastDropKey = '';
    const orderMeshMap = new Map<string, { group: THREE.Group; blockMeshes: THREE.Mesh[]; zoneLines: THREE.Group }>();

    const clearGroup = (grp: THREE.Group) => {
      while (grp.children.length > 0) {
        const child = grp.children[0];
        grp.remove(child);
        if (child instanceof THREE.Mesh || child instanceof THREE.LineSegments || child instanceof THREE.Line) {
          child.geometry?.dispose();
          if (Array.isArray(child.material)) child.material.forEach((m) => m.dispose());
          else child.material?.dispose();
        }
      }
    };

    const syncCharacters = (state: SimulationState, timeSec: number) => {
      const seenIds = new Set<string>();

      for (const leader of state.leaders) {
        seenIds.add(leader.uuid);
        let char = charMap.get(leader.uuid);
        if (!char) {
          char = createArticulatedCharacter({
            skinTexture: leaderSkinTex,
            role: 'leader',
            name: leader.name.replace('Foreman ', ''),
            accentColor: '#A85D17',
          });
          char.group.userData = { kind: 'leader', uuid: leader.uuid };
          charMap.set(leader.uuid, char);
          scene.add(char.group);
          interactables.push(char.group);
        }
        char.group.visible = leader.alive;
        char.group.position.set(leader.position.x, leader.position.y, leader.position.z);
        char.group.rotation.y = leader.rotationY;
        const isSelected = leader.uuid === state.selectedLeaderId && propsRef.current.commandMode === 'group';
        (char.roleRing.material as THREE.MeshBasicMaterial).opacity = isSelected ? 0.9 : 0.4;
        char.updateLabel(leader.name.replace('Foreman ', ''), `FOREMAN · ${leader.roster.length}/8`, '#A85D17');
        // Gentle idle head glance
        char.head.rotation.y = Math.sin(timeSec * 0.9 + leader.position.x) * 0.14;
      }

      for (const builder of state.builders) {
        seenIds.add(builder.uuid);
        let char = charMap.get(builder.uuid);
        if (!char) {
          char = createArticulatedCharacter({
            skinTexture: builderSkinTex,
            role: 'builder',
            name: builder.name,
            accentColor: '#1D5F9C',
          });
          char.group.userData = { kind: 'builder', uuid: builder.uuid };
          charMap.set(builder.uuid, char);
          scene.add(char.group);
          interactables.push(char.group);
        }
        char.group.visible = builder.alive;
        char.group.position.set(builder.position.x, builder.position.y, builder.position.z);
        char.group.rotation.y = builder.rotationY;

        const isSelected =
          (propsRef.current.commandMode === 'solo' && builder.uuid === state.selectedBuilderId) ||
          propsRef.current.recruitMode;
        const ringColor = builder.linkedLeaderId === state.leaders[0]?.uuid
          ? '#1D5F9C'
          : builder.linkedLeaderId
          ? '#A33830'
          : '#2A684C';
        const ringMat = char.roleRing.material as THREE.MeshBasicMaterial;
        ringMat.color.set(ringColor);
        ringMat.opacity = isSelected || builder.buildState !== 'Idle' ? 0.78 : builder.linkedLeaderId ? 0.35 : 0.18;

        // Label subtext
        let sub = builder.chunkLoaded ? (builder.linkedLeaderId ? 'LINKED' : 'FREE') : 'UNLOADED';
        if (builder.buildState !== 'Idle') sub = builder.buildState.toUpperCase();
        const accent =
          builder.buildState === 'Blocked' || builder.buildState === 'Retrying'
            ? '#B4691E'
            : builder.buildState === 'Building'
            ? '#2A684C'
            : ringColor;
        char.updateLabel(builder.name, sub, accent);

        // Articulated limb animations
        if (builder.buildState === 'Traveling') {
          const stride = Math.sin(timeSec * 9 + builder.position.x) * 0.55;
          char.leftLeg.rotation.x = stride;
          char.rightLeg.rotation.x = -stride;
          char.leftArm.rotation.x = -stride * 0.7;
          char.rightArm.rotation.x = stride * 0.7;
        } else if (builder.buildState === 'Building') {
          char.leftLeg.rotation.x = 0;
          char.rightLeg.rotation.x = 0;
          char.leftArm.rotation.x = -0.2;
          char.rightArm.rotation.x = -1.1 + Math.sin(timeSec * 12) * 0.55;
        } else {
          char.leftLeg.rotation.x = 0;
          char.rightLeg.rotation.x = 0;
          char.leftArm.rotation.x = 0;
          char.rightArm.rotation.x = 0;
        }

        const isStuck = builder.buildState === 'Blocked' || builder.buildState === 'Retrying';
        char.statusBeacon.visible = isStuck;
        if (isStuck) {
          char.statusBeacon.rotation.y = timeSec * 3.5;
          char.statusBeacon.position.y = 38 * 0.062 + Math.sin(timeSec * 5) * 0.08;
        }
      }

      // Remove stale entities on reset
      for (const [id, char] of charMap.entries()) {
        if (!seenIds.has(id)) {
          char.dispose();
          scene.remove(char.group);
          charMap.delete(id);
        }
      }
    };

    const syncTethers = (state: SimulationState) => {
      clearGroup(tetherGroup);
      const selectedLeader = state.leaders.find((l) => l.uuid === state.selectedLeaderId);
      if (!selectedLeader || !selectedLeader.alive) return;

      for (const bId of selectedLeader.roster) {
        const builder = state.builders.find((b) => b.uuid === bId);
        if (!builder || !builder.alive) continue;
        const pts = [
          new THREE.Vector3(selectedLeader.position.x, 1.35, selectedLeader.position.z),
          new THREE.Vector3(
            (selectedLeader.position.x + builder.position.x) / 2,
            2.15,
            (selectedLeader.position.z + builder.position.z) / 2
          ),
          new THREE.Vector3(builder.position.x, 1.25, builder.position.z),
        ];
        const curve = new THREE.QuadraticBezierCurve3(pts[0], pts[1], pts[2]);
        const geo = new THREE.BufferGeometry().setFromPoints(curve.getPoints(16));
        const mat = new THREE.LineBasicMaterial({
          color: builder.buildState !== 'Idle' ? 0xb4691e : 0x1d5f9c,
          transparent: true,
          opacity: propsRef.current.commandMode === 'group' ? 0.55 : 0.22,
        });
        tetherGroup.add(new THREE.Line(geo, mat));
      }
    };

    const syncPreviewFootprint = (p: VillageScene3DProps) => {
      const bp = getBlueprintById(p.previewBlueprintId);
      if (!bp) return;
      const box = computeBoundingBox(
        p.previewOrigin.x,
        p.previewOrigin.y,
        p.previewOrigin.z,
        bp.width,
        bp.length,
        bp.height,
        p.previewDirection
      );
      const leader = p.simState.leaders.find((l) => l.uuid === p.simState.selectedLeaderId);
      const workerCount =
        p.commandMode === 'group' && leader && leader.alive
          ? Math.max(
              1,
              selectRespondingWorkers({
                leader,
                builders: p.simState.builders,
                siteCenter: boxCenter(box),
                recommendedCount: TIER_RECOMMENDED_WORKERS[bp.tier],
              }).selected.length
            )
          : 1;

      const key = `${bp.id}|${p.previewOrigin.x},${p.previewOrigin.z}|${p.previewDirection}|${p.commandMode}|${workerCount}|${p.showZonesPreview}`;
      if (key === lastPreviewKey) return;
      lastPreviewKey = key;
      clearGroup(previewGroup);

      if (!p.showZonesPreview) return;

      const zones = splitBoundingBoxIntoZones(box, workerCount);

      for (const z of zones) {
        const w = z.box.maxX - z.box.minX + 1;
        const l = z.box.maxZ - z.box.minZ + 1;
        const h = Math.max(1.2, z.box.maxY - z.box.minY + 1);
        const cx = z.box.minX + w / 2;
        const cz = z.box.minZ + l / 2;

        // Zone floor pad
        const pad = new THREE.Mesh(
          new THREE.PlaneGeometry(w - 0.08, l - 0.08).rotateX(-Math.PI / 2),
          new THREE.MeshBasicMaterial({
            color: z.color,
            transparent: true,
            opacity: 0.16,
            depthWrite: false,
          })
        );
        pad.position.set(cx, 0.04, cz);
        previewGroup.add(pad);

        // Wireframe bounding prism
        const edges = new THREE.EdgesGeometry(new THREE.BoxGeometry(w - 0.06, h, l - 0.06));
        const wire = new THREE.LineSegments(
          edges,
          new THREE.LineBasicMaterial({ color: z.color, transparent: true, opacity: 0.65 })
        );
        wire.position.set(cx, h / 2 + 0.04, cz);
        previewGroup.add(wire);
      }
    };

    const syncOrders = (state: SimulationState) => {
      const allOrders: ActiveBuildOrder[] = [...state.activeOrders, ...state.completedOrders];
      const activeIds = new Set(allOrders.map((o) => o.id));

      for (const [id, entry] of orderMeshMap.entries()) {
        if (!activeIds.has(id)) {
          clearGroup(entry.group);
          clearGroup(entry.zoneLines);
          activeOrdersGroup.remove(entry.group);
          activeOrdersGroup.remove(entry.zoneLines);
          orderMeshMap.delete(id);
        }
      }

      for (const order of allOrders) {
        let entry = orderMeshMap.get(order.id);
        if (!entry) {
          const group = new THREE.Group();
          const zoneLines = new THREE.Group();
          const blockMeshes: THREE.Mesh[] = [];

          for (const blk of order.blocks) {
            let geo: THREE.BufferGeometry = blockGeo;
            let yOffset = 0.5;
            if (blk.material === 'farmland') {
              geo = slabGeo;
              yOffset = 0.42;
            } else if (blk.material === 'wheat_seeds') {
              geo = cropGeo;
              yOffset = 0.28;
            } else if (blk.material === 'glass_pane') {
              geo = paneGeo;
            } else if (blk.material === 'fence') {
              geo = fenceGeo;
            } else if (blk.material === 'torch') {
              geo = torchGeo;
              yOffset = 0.35;
            }
            const mesh = new THREE.Mesh(geo, getBlockMat(blk.material, blk.hydrated, blk.growthStage));
            mesh.position.set(blk.x + 0.5, blk.y + yOffset, blk.z + 0.5);
            mesh.castShadow = blk.material !== 'water_bucket' && blk.material !== 'wheat_seeds';
            mesh.receiveShadow = true;
            mesh.visible = blk.placed;
            group.add(mesh);
            blockMeshes.push(mesh);
          }

          // Active zone frames
          for (const z of order.zones) {
            const w = z.box.maxX - z.box.minX + 1;
            const l = z.box.maxZ - z.box.minZ + 1;
            const cx = z.box.minX + w / 2;
            const cz = z.box.minZ + l / 2;
            const frame = new THREE.LineSegments(
              new THREE.EdgesGeometry(new THREE.BoxGeometry(w - 0.04, 0.22, l - 0.04)),
              new THREE.LineBasicMaterial({ color: z.color, transparent: true, opacity: 0.72 })
            );
            frame.position.set(cx, 0.12, cz);
            zoneLines.add(frame);
          }

          activeOrdersGroup.add(group, zoneLines);
          entry = { group, blockMeshes, zoneLines };
          orderMeshMap.set(order.id, entry);
        }

        // Hide zone outlines once build finishes
        entry.zoneLines.visible = order.status === 'Active' || order.status === 'Paused';

        for (let i = 0; i < order.blocks.length; i++) {
          const blk = order.blocks[i];
          const mesh = entry.blockMeshes[i];
          if (!mesh) continue;
          mesh.visible = blk.placed;
          if (blk.validated) {
            mesh.material = getBlockMat(blk.material, blk.hydrated, blk.growthStage);
          }
        }
      }
    };

    const syncDrops = (state: SimulationState, timeSec: number) => {
      const key = state.droppedItems.map((d) => `${d.id}:${d.count}`).join('|');
      if (key !== lastDropKey) {
        lastDropKey = key;
        clearGroup(dropsGroup);
        state.droppedItems.forEach((drop, idx) => {
          const angle = (idx / Math.max(1, state.droppedItems.length)) * Math.PI * 2;
          const r = 0.7 + (idx % 3) * 0.45;
          const color = MATERIAL_CATALOG[drop.material]?.color ?? '#D4A448';
          const cube = new THREE.Mesh(
            new THREE.BoxGeometry(0.32, 0.32, 0.32),
            new THREE.MeshStandardMaterial({ color, roughness: 0.55 })
          );
          cube.position.set(
            drop.position.x + Math.cos(angle) * r,
            0.35,
            drop.position.z + Math.sin(angle) * r
          );
          cube.userData = { baseY: 0.35, phase: idx };
          dropsGroup.add(cube);
        });
      }
      dropsGroup.children.forEach((child) => {
        const phase = child.userData.phase ?? 0;
        child.rotation.y = timeSec * 1.8 + phase;
        child.position.y = (child.userData.baseY ?? 0.35) + Math.sin(timeSec * 3.2 + phase) * 0.08;
      });
    };

    const syncCustomWorkstationTextures = (p: VillageScene3DProps) => {
      if (p.deskSkinUrl !== loadedDeskSkinUrl) {
        loadedDeskSkinUrl = p.deskSkinUrl;
        const tex = p.deskSkinUrl ? loadMinecraftSkinTexture(p.deskSkinUrl) : null;
        scene.remove(deskGroup1, deskGroup2);
        deskGroup1 = createForemansDesk(tex);
        deskGroup1.position.set(-10.5, 0, -12);
        deskGroup2 = createForemansDesk(tex);
        deskGroup2.position.set(14, 0, -12.5);
        scene.add(deskGroup1, deskGroup2);
      }
      if (p.workbenchSkinUrl !== loadedBenchSkinUrl) {
        loadedBenchSkinUrl = p.workbenchSkinUrl;
        const tex = p.workbenchSkinUrl ? loadMinecraftSkinTexture(p.workbenchSkinUrl) : null;
        benchGroups.forEach((g) => scene.remove(g));
        benchGroups = benchCoords.map(([bx, bz]) => {
          const b = createBuildersWorkbench(tex);
          b.position.set(bx, 0, bz);
          scene.add(b);
          return b;
        });
      }
    };

    // Raycasting click handler for selecting/recruiting villagers or placing build origin
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let downX = 0;
    let downY = 0;

    const onPointerDown = (e: PointerEvent) => {
      downX = e.clientX;
      downY = e.clientY;
    };
    const onPointerUp = (e: PointerEvent) => {
      if (Math.hypot(e.clientX - downX, e.clientY - downY) > 6) return; // Ignore orbit drags
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);

      const hits = raycaster.intersectObjects(interactables, true);
      if (hits.length > 0) {
        let obj: THREE.Object3D | null = hits[0].object;
        while (obj && !obj.userData?.uuid) obj = obj.parent;
        if (obj?.userData?.uuid && propsRef.current.onEntityClick) {
          propsRef.current.onEntityClick(obj.userData.kind, obj.userData.uuid);
          return;
        }
      }

      if (propsRef.current.onGroundClick) {
        const gHits = raycaster.intersectObject(ground, false);
        if (gHits.length > 0) {
          const pt = gHits[0].point;
          propsRef.current.onGroundClick(Math.round(pt.x), Math.round(pt.z));
        }
      }
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointerup', onPointerUp);

    // Resize Observer
    const handleResize = () => {
      const w = container.clientWidth || 800;
      const h = container.clientHeight || 540;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    const ro = new ResizeObserver(handleResize);
    ro.observe(container);

    // Pre-warm shaders on real GPUs
    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    let lastCamTrigger = propsRef.current.cameraTrigger;
    let frameId = 0;
    let disposed = false;
    const startTimeMs = performance.now();
    let prevTimeMs = startTimeMs;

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
      const delta = Math.min((nowMs - prevTimeMs) / 1000, 0.1);
      prevTimeMs = nowMs;
      const elapsed = (nowMs - startTimeMs) / 1000;
      const p = propsRef.current;

      // Trigger smooth camera preset transitions
      if (p.cameraTrigger !== lastCamTrigger) {
        lastCamTrigger = p.cameraTrigger;
        if (p.cameraPreset === 'follow' && p.simState.activeOrders[0]) {
          const c = boxCenter(p.simState.activeOrders[0].box);
          camTransition = {
            pos: new THREE.Vector3(c.x + 11, 10, c.z + 12),
            target: new THREE.Vector3(c.x, 1.5, c.z),
          };
        } else {
          const preset = CAMERA_PRESETS[p.cameraPreset];
          camTransition = {
            pos: new THREE.Vector3(...preset.pos),
            target: new THREE.Vector3(...preset.target),
          };
        }
      }

      if (camTransition) {
        const k = 1 - Math.exp(-5 * delta);
        camera.position.lerp(_vecA.copy(camTransition.pos), k);
        controls.target.lerp(_vecB.copy(camTransition.target), k);
        if (camera.position.distanceTo(camTransition.pos) < 0.12) {
          camTransition = null;
        }
      }

      controls.update();
      syncCustomWorkstationTextures(p);
      syncCharacters(p.simState, elapsed);
      syncTethers(p.simState);
      syncPreviewFootprint(p);
      syncOrders(p.simState);
      syncDrops(p.simState, elapsed);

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
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      controls.dispose();
      envRT.dispose();
      leaderSkinTex.dispose();
      builderSkinTex.dispose();
      grassTex.dispose();
      pathTex.dispose();
      plazaTex.dispose();
      charMap.forEach((c) => c.dispose());
      matCache.forEach((m) => m.dispose());
      renderer.dispose();
    };
  }, []);

  if (webglError) {
    return (
      <div className="w-full h-full flex items-center justify-center bg-[#EBE6DA] text-[#1F2421] p-6 text-center">
        <div>
          <p className="font-display font-semibold text-lg">{webglError}</p>
          <p className="text-sm text-[#59615C] mt-1">
            All build-order, roster, and guide book controls remain active.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div
      ref={mountRef}
      data-testid="village-3d-canvas"
      className="w-full h-full relative cursor-grab active:cursor-grabbing select-none"
    />
  );
}
