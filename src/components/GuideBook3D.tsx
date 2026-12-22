import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { BookOpen, Pause, Play, RotateCcw } from 'lucide-react';
import {
  createGuideCoverCanvasTexture,
  createHazardStripeCanvas,
  createPageEdgeCanvas,
  createTerracottaBrickCanvas,
} from '../modgen/bookTextures';

interface GuideBook3DProps {
  isOpen: boolean;
  onToggleOpen: () => void;
  activeCategoryTitle?: string;
}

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

function createInsidePageTexture(title: string, subtitle: string, lines: string[]): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 340;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#F2EAD7';
  ctx.fillRect(0, 0, 256, 340);

  // Subtle parchment border
  ctx.strokeStyle = '#C8B894';
  ctx.lineWidth = 4;
  ctx.strokeRect(10, 10, 236, 320);

  ctx.fillStyle = '#A8621E';
  ctx.font = 'bold 12px "DM Sans", sans-serif';
  ctx.fillText(subtitle.toUpperCase(), 24, 38);

  ctx.fillStyle = '#1E2A32';
  ctx.font = 'bold 20px "Bricolage Grotesque", sans-serif';
  ctx.fillText(title.slice(0, 22), 24, 66);

  ctx.fillStyle = '#C89B4B';
  ctx.fillRect(24, 78, 208, 2);

  ctx.fillStyle = '#3E3A32';
  ctx.font = '12px "DM Sans", sans-serif';
  let y = 102;
  for (const line of lines) {
    ctx.fillText(line.slice(0, 34), 24, y);
    y += 17;
  }

  // Mini decorative stamp box below text with clean clearance
  const boxY = Math.max(y + 10, 266);
  if (boxY + 46 <= 322) {
    ctx.strokeStyle = '#275A84';
    ctx.lineWidth = 2;
    ctx.strokeRect(24, boxY, 208, 44);
    ctx.fillStyle = '#275A84';
    ctx.font = 'bold 10.5px "JetBrains Mono", monospace';
    ctx.fillText('BUILDER & LEADER MANUAL', 46, boxY + 26);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function GuideBook3D({
  isOpen,
  onToggleOpen,
  activeCategoryTitle = 'The Builder Profession',
}: GuideBook3DProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [autoSpin, setAutoSpin] = useState(true);
  const [camTrigger, setCamTrigger] = useState(0);
  const [webglError, setWebglError] = useState<string | null>(null);

  const stateRef = useRef({ isOpen, autoSpin, camTrigger, activeCategoryTitle });
  stateRef.current = { isOpen, autoSpin, camTrigger, activeCategoryTitle };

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
    renderer.toneMappingExposure = 0.96;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setSize(container.clientWidth || 520, container.clientHeight || 380);
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setWebglError('WebGL context lost.');
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#13191F');
    scene.fog = new THREE.Fog('#13191F', 12, 28);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envRT.texture;
    scene.environmentIntensity = 0.36;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(
      34,
      (container.clientWidth || 520) / (container.clientHeight || 380),
      0.1,
      50
    );
    const closedCamPos = new THREE.Vector3(3.05, 4.0, 3.85);
    const closedTarget = new THREE.Vector3(0, 0.12, 0.08);
    const openCamPos = new THREE.Vector3(-0.98, 5.2, 4.55);
    const openTarget = new THREE.Vector3(-0.98, 0.05, 0.05);
    camera.position.copy(closedCamPos);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.copy(closedTarget);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.07;
    controls.minDistance = 2.6;
    controls.maxDistance = 9.5;
    controls.maxPolarAngle = Math.PI / 2.02;
    controls.update();

    let camGoal: { pos: THREE.Vector3; target: THREE.Vector3 } | null = null;
    controls.addEventListener('start', () => {
      camGoal = null;
    });

    // Dramatic warm studio key + cool blueprint rim matching the reference dark studio backdrop
    scene.add(new THREE.HemisphereLight('#DCEBFF', '#3E3326', 0.65));

    const key = new THREE.DirectionalLight('#FFEED1', 1.65);
    key.position.set(4.2, 6.5, 4.8);
    key.castShadow = !isSoftwareGl;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.bias = -0.0005;
    key.shadow.normalBias = 0.02;
    scene.add(key);

    const rim = new THREE.DirectionalLight('#5EA2DA', 0.72);
    rim.position.set(-4.5, 4.0, -4.0);
    scene.add(rim);

    // Subtle dark slate pedestal glow ring
    const floor = new THREE.Mesh(
      new THREE.CircleGeometry(7, 48).rotateX(-Math.PI / 2),
      new THREE.MeshStandardMaterial({ color: 0x161c22, roughness: 0.92, metalness: 0.08 })
    );
    floor.position.y = -0.62;
    floor.receiveShadow = true;
    scene.add(floor);

    // Shared PBR textures matching reference cover
    const coverTex = new THREE.CanvasTexture(createGuideCoverCanvasTexture());
    coverTex.colorSpace = THREE.SRGBColorSpace;
    coverTex.magFilter = THREE.NearestFilter;

    const brickTex = new THREE.CanvasTexture(createTerracottaBrickCanvas());
    brickTex.colorSpace = THREE.SRGBColorSpace;
    brickTex.magFilter = THREE.NearestFilter;

    const hazardTex = new THREE.CanvasTexture(createHazardStripeCanvas());
    hazardTex.colorSpace = THREE.SRGBColorSpace;
    hazardTex.magFilter = THREE.NearestFilter;

    const pageEdgeTex = new THREE.CanvasTexture(createPageEdgeCanvas());
    pageEdgeTex.colorSpace = THREE.SRGBColorSpace;
    pageEdgeTex.magFilter = THREE.NearestFilter;

    const matCoverBlue = new THREE.MeshStandardMaterial({ color: 0x265680, roughness: 0.72, metalness: 0.05 });
    const matBrass = new THREE.MeshStandardMaterial({ color: 0xd4a44d, roughness: 0.34, metalness: 0.62 });
    const matBrassDark = new THREE.MeshStandardMaterial({ color: 0x9b7028, roughness: 0.42, metalness: 0.55 });
    const matLeather = new THREE.MeshStandardMaterial({ color: 0x6f4124, roughness: 0.78, metalness: 0.04 });
    const matSteel = new THREE.MeshStandardMaterial({ color: 0xc2ccd4, roughness: 0.28, metalness: 0.74 });
    const matWood = new THREE.MeshStandardMaterial({ color: 0x8a5228, roughness: 0.74 });
    const matPageEdge = new THREE.MeshStandardMaterial({ map: pageEdgeTex, roughness: 0.9 });
    const matPageTop = new THREE.MeshStandardMaterial({ color: 0xf2ead7, roughness: 0.92 });
    const matRibbon = new THREE.MeshStandardMaterial({ color: 0xf2b529, roughness: 0.58 });
    const matRibbonEdge = new THREE.MeshStandardMaterial({ color: 0xde721a, roughness: 0.62 });

    const leftPageTex = createInsidePageTexture(
      'Contents',
      'Builder Field Manual',
      [
        '1. The Builder Profession',
        '2. Giving a Builder Materials',
        '3. Commanding a Build',
        '4. Creative vs. Survival',
        '5. While a Build Is Active',
        '6. Leaders & Crews',
        '',
        'Auto-granted on first',
        "Builder's Workbench.",
      ]
    );
    let rightPageTex = createInsidePageTexture(
      activeCategoryTitle,
      'Active Chapter',
      [
        'Open the full reader below',
        'to browse every entry, key',
        'rule, and crafting recipe.',
        '',
        'Scoped strictly to solo',
        'Builders and Leader crews.',
      ]
    );

    const bookRoot = new THREE.Group();
    bookRoot.rotation.y = -0.25;
    scene.add(bookRoot);

    const W = 2.04; // width along X
    const D = 2.74; // height along Z
    const PAGE_H = 0.44;
    const COVER_T = 0.1;

    // Helper for chunky brass L-corner brackets with rivets
    const addCornerBracket = (
      parent: THREE.Object3D,
      cx: number,
      cy: number,
      cz: number,
      signX: number,
      signZ: number,
      isTop: boolean
    ) => {
      const g = new THREE.Group();
      g.position.set(cx, cy, cz);

      const armA = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.055, 0.18), matBrass);
      armA.position.set(signX * 0.21, isTop ? 0.025 : -0.025, signZ * 0.07);
      const armB = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.055, 0.46), matBrass);
      armB.position.set(signX * 0.07, isTop ? 0.025 : -0.025, signZ * 0.21);
      armA.castShadow = true;
      armB.castShadow = true;
      g.add(armA, armB);

      // Edge lip wrapping down onto board
      const lipA = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.11, 0.04), matBrassDark);
      lipA.position.set(signX * 0.21, isTop ? -0.02 : 0.02, -signZ * 0.02);
      const lipB = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.11, 0.46), matBrassDark);
      lipB.position.set(-signX * 0.02, isTop ? -0.02 : 0.02, signZ * 0.21);
      g.add(lipA, lipB);

      // Square voxel rivets
      const rivetOffsets: Array<[number, number]> = [
        [0.09, 0.09],
        [0.32, 0.08],
        [0.08, 0.32],
      ];
      for (const [rx, rz] of rivetOffsets) {
        const stud = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.03, 0.06), matBrassDark);
        stud.position.set(signX * rx, isTop ? 0.06 : -0.06, signZ * rz);
        g.add(stud);
      }
      parent.add(g);
    };

    // ---- Back Cover (fixed base) ----
    const backCover = new THREE.Mesh(new THREE.BoxGeometry(W, COVER_T, D), matCoverBlue);
    backCover.position.set(0, -PAGE_H / 2 - COVER_T / 2, 0);
    backCover.castShadow = true;
    backCover.receiveShadow = true;
    bookRoot.add(backCover);

    // Back corner brackets (visible when orbiting underneath)
    addCornerBracket(bookRoot, -W / 2, -PAGE_H / 2 - COVER_T, -D / 2, 1, 1, false);
    addCornerBracket(bookRoot, W / 2, -PAGE_H / 2 - COVER_T, -D / 2, -1, 1, false);
    addCornerBracket(bookRoot, -W / 2, -PAGE_H / 2 - COVER_T, D / 2, 1, -1, false);
    addCornerBracket(bookRoot, W / 2, -PAGE_H / 2 - COVER_T, D / 2, -1, -1, false);

    // ---- Stacked Parchment Page Block ----
    const pagesBlock = new THREE.Mesh(
      new THREE.BoxGeometry(W - 0.14, PAGE_H, D - 0.18),
      [matPageEdge, matPageEdge, matPageTop, matPageTop, matPageEdge, matPageEdge]
    );
    pagesBlock.position.set(0.01, 0, 0);
    pagesBlock.castShadow = true;
    pagesBlock.receiveShadow = true;
    bookRoot.add(pagesBlock);

    // Illustrated Right Page (visible when open)
    const rightPagePlane = new THREE.Mesh(
      new THREE.PlaneGeometry(W - 0.2, D - 0.24).rotateX(-Math.PI / 2),
      new THREE.MeshStandardMaterial({ map: rightPageTex, roughness: 0.9 })
    );
    rightPagePlane.position.set(0.02, PAGE_H / 2 + 0.004, 0);
    bookRoot.add(rightPagePlane);

    // ---- Spine (Left Edge) with Leather Straps & Rivets ----
    const spine = new THREE.Mesh(
      new THREE.BoxGeometry(0.14, PAGE_H + COVER_T * 2 + 0.02, D + 0.02),
      matCoverBlue
    );
    spine.position.set(-W / 2 - 0.03, 0, 0);
    spine.castShadow = true;
    bookRoot.add(spine);

    for (const sz of [-0.74, 0.74]) {
      const strap = new THREE.Mesh(
        new THREE.BoxGeometry(0.18, PAGE_H + COVER_T * 2 + 0.05, 0.28),
        matLeather
      );
      strap.position.set(-W / 2 - 0.02, 0, sz);
      strap.castShadow = true;
      bookRoot.add(strap);

      const rivetTop = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.035, 0.055), matBrass);
      rivetTop.position.set(-W / 2 + 0.02, PAGE_H / 2 + COVER_T + 0.04, sz - 0.06);
      const rivetBot = rivetTop.clone();
      rivetBot.position.z = sz + 0.06;
      bookRoot.add(rivetTop, rivetBot);
    }

    // ---- Notched Ribbon Bookmark hanging from Bottom Fore-Edge ----
    const ribbonGroup = new THREE.Group();
    ribbonGroup.position.set(-0.34, -0.02, D / 2 - 0.06);
    const ribCore = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.025, 0.62), matRibbon);
    ribCore.position.set(0, -0.08, 0.28);
    ribCore.rotation.x = 0.28;
    const ribLeft = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.028, 0.68), matRibbonEdge);
    ribLeft.position.set(-0.14, -0.085, 0.31);
    ribLeft.rotation.x = 0.28;
    const ribRight = ribLeft.clone();
    ribRight.position.x = 0.14;
    ribbonGroup.add(ribCore, ribLeft, ribRight);
    bookRoot.add(ribbonGroup);

    // ---- Front Cover Hinge (swings open on X = -W/2!) ----
    const coverHinge = new THREE.Group();
    coverHinge.position.set(-W / 2, PAGE_H / 2 + COVER_T / 2, 0);
    bookRoot.add(coverHinge);

    const frontCoverMats = [
      matCoverBlue,
      matCoverBlue,
      new THREE.MeshStandardMaterial({ map: coverTex, roughness: 0.72, metalness: 0.05 }),
      matCoverBlue,
      matCoverBlue,
      matCoverBlue,
    ];
    const frontCover = new THREE.Mesh(new THREE.BoxGeometry(W, COVER_T, D), frontCoverMats);
    frontCover.position.set(W / 2, 0, 0);
    frontCover.castShadow = true;
    frontCover.receiveShadow = true;
    coverHinge.add(frontCover);

    // Inside left page mounted underneath front cover (rotated so text reads right-side-up once swung open!)
    const leftPageGeo = new THREE.PlaneGeometry(W - 0.2, D - 0.24);
    leftPageGeo.rotateX(Math.PI / 2);
    leftPageGeo.rotateY(Math.PI);
    const leftPagePlane = new THREE.Mesh(
      leftPageGeo,
      new THREE.MeshStandardMaterial({ map: leftPageTex, roughness: 0.9 })
    );
    leftPagePlane.position.set(W / 2, -COVER_T / 2 - 0.02, 0);
    coverHinge.add(leftPagePlane);

    // Chunky brass corner brackets on Front Cover
    addCornerBracket(coverHinge, 0, COVER_T / 2, -D / 2, 1, 1, true);
    addCornerBracket(coverHinge, W, COVER_T / 2, -D / 2, -1, 1, true);
    addCornerBracket(coverHinge, 0, COVER_T / 2, D / 2, 1, -1, true);
    addCornerBracket(coverHinge, W, COVER_T / 2, D / 2, -1, -1, true);

    // ---- Central Raised Emblem: Golden Gear + Terracotta Brick Disc + Crossed Hammer & Trowel ----
    const emblem = new THREE.Group();
    emblem.position.set(W / 2, COVER_T / 2 + 0.055, -0.34);
    coverHinge.add(emblem);

    // Golden gear body + 12 crisp voxel teeth
    const gearRing = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.56, 0.08, 24), matBrass);
    gearRing.castShadow = true;
    emblem.add(gearRing);

    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const tooth = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.08, 0.16), matBrass);
      tooth.position.set(Math.cos(a) * 0.57, 0, Math.sin(a) * 0.57);
      tooth.rotation.y = -a;
      tooth.castShadow = true;
      emblem.add(tooth);
    }

    // Recessed terracotta brick medallion inside gear
    const brickDisc = new THREE.Mesh(
      new THREE.CylinderGeometry(0.42, 0.42, 0.092, 20),
      new THREE.MeshStandardMaterial({ map: brickTex, roughness: 0.85 })
    );
    emblem.add(brickDisc);

    // Crossed Hammer (left-top to right-bottom)
    const hammer = new THREE.Group();
    hammer.position.set(0, 0.09, 0);
    hammer.rotation.y = Math.PI / 4;
    const hHandle = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.075, 1.05), matWood);
    hHandle.castShadow = true;
    const hHead = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.16, 0.2), matSteel);
    hHead.position.set(0, 0.03, -0.38);
    hHead.castShadow = true;
    const hClaw = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.11, 0.14), matSteel);
    hClaw.position.set(0.18, 0.02, -0.35);
    hClaw.rotation.y = -0.35;
    hammer.add(hHandle, hHead, hClaw);
    emblem.add(hammer);

    // Crossed Masonry Trowel (right-top to left-bottom)
    const trowel = new THREE.Group();
    trowel.position.set(0, 0.125, 0);
    trowel.rotation.y = -Math.PI / 4;
    const tHandle = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.075, 0.72), matWood);
    tHandle.position.z = 0.14;
    tHandle.castShadow = true;
    const tNeck = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.18), matSteel);
    tNeck.position.z = -0.22;
    const tBlade = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.045, 0.36), matSteel);
    tBlade.position.z = -0.44;
    tBlade.rotation.y = Math.PI / 4;
    tBlade.scale.set(0.95, 1, 0.95);
    tBlade.castShadow = true;
    trowel.add(tHandle, tNeck, tBlade);
    emblem.add(trowel);

    // ---- Right Leather Clasp Strap + Yellow/Black Hazard Badge + Golden E-Buckle ----
    const claspGroup = new THREE.Group();
    claspGroup.position.set(W + 0.04, -PAGE_H / 2 - COVER_T / 2, 0.12);
    coverHinge.add(claspGroup);

    const strapSide = new THREE.Mesh(
      new THREE.BoxGeometry(0.14, PAGE_H + COVER_T * 2 + 0.04, 0.44),
      matLeather
    );
    strapSide.castShadow = true;
    claspGroup.add(strapSide);

    // Hazard warning stripe badge on fore-edge of clasp (matches reference image!)
    const hazardBadge = new THREE.Mesh(
      new THREE.BoxGeometry(0.03, 0.24, 0.32),
      new THREE.MeshStandardMaterial({ map: hazardTex, roughness: 0.55 })
    );
    hazardBadge.position.set(0.068, 0, 0);
    claspGroup.add(hazardBadge);

    // Top tab overlapping front cover
    const strapTop = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.07, 0.44), matLeather);
    strapTop.position.set(-0.22, PAGE_H / 2 + COVER_T / 2 + 0.05, 0);
    strapTop.castShadow = true;
    claspGroup.add(strapTop);

    // Golden E-shaped Buckle
    const buckleFrame = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.09, 0.52), matBrass);
    buckleFrame.position.set(-0.36, PAGE_H / 2 + COVER_T / 2 + 0.065, 0);
    buckleFrame.castShadow = true;
    const buckleCutout = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.1, 0.32), matLeather);
    buckleCutout.position.set(-0.34, PAGE_H / 2 + COVER_T / 2 + 0.065, 0);
    const bucklePin = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.11, 0.055), matBrassDark);
    bucklePin.position.set(-0.36, PAGE_H / 2 + COVER_T / 2 + 0.072, 0);
    claspGroup.add(buckleFrame, buckleCutout, bucklePin);

    const handleResize = () => {
      const w = container.clientWidth || 520;
      const h = container.clientHeight || 380;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    const ro = new ResizeObserver(handleResize);
    ro.observe(container);

    if (!isSoftwareGl) renderer.compile(scene, camera);

    let lastTrigger = stateRef.current.camTrigger;
    let lastOpen = stateRef.current.isOpen;
    let lastCat = stateRef.current.activeCategoryTitle;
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

      if (s.activeCategoryTitle !== lastCat) {
        lastCat = s.activeCategoryTitle;
        const nextTex = createInsidePageTexture(s.activeCategoryTitle, 'Active Chapter', [
          'Open the full reader below',
          'to browse every entry, key',
          'rule, and crafting recipe.',
          '',
          'Scoped strictly to solo',
          'Builders and Leader crews.',
        ]);
        (rightPagePlane.material as THREE.MeshStandardMaterial).map = nextTex;
        (rightPagePlane.material as THREE.MeshStandardMaterial).needsUpdate = true;
        rightPageTex.dispose();
        rightPageTex = nextTex;
      }

      if (s.isOpen !== lastOpen) {
        lastOpen = s.isOpen;
        camGoal = {
          pos: (s.isOpen ? openCamPos : closedCamPos).clone(),
          target: (s.isOpen ? openTarget : closedTarget).clone(),
        };
      }
      if (s.camTrigger !== lastTrigger) {
        lastTrigger = s.camTrigger;
        camGoal = {
          pos: (s.isOpen ? openCamPos : closedCamPos).clone(),
          target: (s.isOpen ? openTarget : closedTarget).clone(),
        };
      }
      if (camGoal) {
        const k = isSoftwareGl ? 1 : 1 - Math.exp(-5.5 * dt);
        camera.position.lerp(camGoal.pos, k);
        controls.target.lerp(camGoal.target, k);
        if (camera.position.distanceTo(camGoal.pos) < 0.04) camGoal = null;
      }

      // Smooth hinge swing to open / close the book cover + hide clasp when open
      const targetAngle = s.isOpen ? Math.PI * 0.96 : 0;
      const lerpAmt = isSoftwareGl ? 1 : 1 - Math.exp(-6.5 * dt);
      coverHinge.rotation.z += (targetAngle - coverHinge.rotation.z) * lerpAmt;
      claspGroup.visible = coverHinge.rotation.z < 0.45;

      // Subtle floating hover + ribbon sway
      bookRoot.position.y = Math.sin(t * 1.4) * 0.04;
      ribbonGroup.rotation.x = Math.sin(t * 1.9) * 0.04;

      if (s.autoSpin && !s.isOpen && !isSoftwareGl) {
        bookRoot.rotation.y += dt * 0.36;
      } else if (s.isOpen) {
        bookRoot.rotation.y += (0 - bookRoot.rotation.y) * (isSoftwareGl ? 1 : Math.min(1, dt * 4));
      }

      controls.update();
      renderer.render(scene, camera);

      if (isSoftwareGl) afterDraw(tick);
      else frameId = requestAnimationFrame(tick);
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
      coverTex.dispose();
      brickTex.dispose();
      hazardTex.dispose();
      pageEdgeTex.dispose();
      leftPageTex.dispose();
      rightPageTex.dispose();
      renderer.dispose();
    };
  }, []);

  if (webglError) {
    return (
      <div className="h-[340px] rounded-xl border border-[#2C3740] bg-[#13191F] flex items-center justify-center text-sm text-[#9CB0C1]">
        {webglError}
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-[#233240] bg-[#13191F] overflow-hidden flex flex-col">
      <div className="relative w-full h-[330px] sm:h-[365px]">
        <div
          ref={mountRef}
          data-testid="guide-book-3d"
          className="w-full h-full cursor-grab active:cursor-grabbing select-none"
        />
        <div className="pointer-events-none absolute top-3 left-3 bg-[#1A242D]/92 border border-[#2F4354] rounded-md px-2.5 py-1 text-[11px] font-medium text-[#E9D7A7]">
          Interactive 3D Tome · Drag to orbit
        </div>
      </div>

      <div className="px-3.5 py-2.5 bg-[#0F151B] border-t border-[#22303C] flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={onToggleOpen}
          className="px-3 py-1.5 text-xs font-semibold rounded-md bg-[#E8AA2C] hover:bg-[#D4971D] text-[#1A1610] inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
        >
          <BookOpen className="w-3.5 h-3.5" />
          {isOpen ? 'Close Cover' : 'Open Book'}
        </button>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setAutoSpin((v) => !v)}
            className="px-2.5 py-1.5 text-xs font-medium rounded-md border border-[#2C3D4D] bg-[#172028] hover:bg-[#202C37] text-[#D7E1E9] inline-flex items-center gap-1"
          >
            {autoSpin ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            {autoSpin ? 'Pause' : 'Spin'}
          </button>
          <button
            type="button"
            onClick={() => setCamTrigger((n) => n + 1)}
            title="Reset book angle"
            className="p-1.5 rounded-md border border-[#2C3D4D] bg-[#172028] hover:bg-[#202C37] text-[#D7E1E9]"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}
