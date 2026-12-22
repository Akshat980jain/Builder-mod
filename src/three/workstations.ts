import * as THREE from 'three';
import { renderWorkstationTextureCanvas } from '../modgen/workstationTextures';

/**
 * Generates a tileable procedural pixel-art grass/dirt/stone CanvasTexture
 * so the Minecraft-style village feels tactile and crisp without external 404 assets.
 */
export function createPixelTileTexture(
  palette: string[],
  tileSize = 16,
  repeat = 1,
  seed = 42
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = tileSize;
  canvas.height = tileSize;
  const ctx = canvas.getContext('2d')!;

  let s = seed;
  const rand = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };

  for (let y = 0; y < tileSize; y++) {
    for (let x = 0; x < tileSize; x++) {
      const idx = Math.floor(rand() * palette.length);
      ctx.fillStyle = palette[idx];
      ctx.fillRect(x, y, 1, 1);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat, repeat);
  return tex;
}

function makeWorkstationCanvasTex(specId: string, fallbackHex: string): THREE.CanvasTexture {
  const c = renderWorkstationTextureCanvas(specId);
  if (c) {
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.magFilter = THREE.NearestFilter;
    tex.minFilter = THREE.NearestFilter;
    tex.generateMipmaps = false;
    return tex;
  }
  return createPixelTileTexture([fallbackHex], 16, 1, 99);
}

/**
 * Creates a composite multi-part Foreman's Desk (Leader job-site block).
 * Uses bundled 16×16 pixel-art textures by default, or swaps in the user's custom PNG upload.
 */
export function createForemansDesk(customSkinTex?: THREE.Texture | null): THREE.Group {
  const group = new THREE.Group();

  const deskBottomMat = new THREE.MeshStandardMaterial({
    map: makeWorkstationCanvasTex('desk_bottom', '#4a311c'),
    roughness: 0.88,
    metalness: 0.04,
  });
  const deskFrontMat = customSkinTex
    ? new THREE.MeshStandardMaterial({ map: customSkinTex, color: 0xffffff, roughness: 0.78 })
    : new THREE.MeshStandardMaterial({
        map: makeWorkstationCanvasTex('desk_front', '#52361e'),
        roughness: 0.82,
        metalness: 0.05,
      });
  const deskSideMat = customSkinTex
    ? new THREE.MeshStandardMaterial({ map: customSkinTex, color: 0xffffff, roughness: 0.78 })
    : new THREE.MeshStandardMaterial({
        map: makeWorkstationCanvasTex('desk_side', '#4f341d'),
        roughness: 0.84,
        metalness: 0.05,
      });
  const deskTopMat = customSkinTex
    ? new THREE.MeshStandardMaterial({ map: customSkinTex, color: 0xffffff, roughness: 0.76 })
    : new THREE.MeshStandardMaterial({
        map: makeWorkstationCanvasTex('desk_top', '#573920'),
        roughness: 0.78,
        metalness: 0.05,
      });

  const brassMat = new THREE.MeshStandardMaterial({
    map: makeWorkstationCanvasTex('desk_brass', '#cfa049'),
    color: 0xffffff,
    roughness: 0.28,
    metalness: 0.78,
  });

  // 4 dark oak legs grounded flush at y = 0
  const legGeo = new THREE.BoxGeometry(0.18, 0.82, 0.18);
  const legCoords: Array<[number, number]> = [
    [-0.78, -0.42],
    [0.78, -0.42],
    [-0.78, 0.42],
    [0.78, 0.42],
  ];
  for (const [lx, lz] of legCoords) {
    const leg = new THREE.Mesh(legGeo, deskBottomMat);
    leg.position.set(lx, 0.41, lz);
    leg.castShadow = true;
    leg.receiveShadow = true;
    group.add(leg);
  }

  // Recessed drafting cabinet with per-face textures (front shows twin drawers + Blueprint banner)
  const cabinet = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.46, 0.86), [
    deskSideMat,
    deskSideMat,
    deskBottomMat,
    deskBottomMat,
    deskFrontMat,
    deskSideMat,
  ]);
  cabinet.position.set(0, 0.56, 0);
  cabinet.castShadow = true;
  cabinet.receiveShadow = true;
  group.add(cabinet);

  // Tabletop deck with blueprint grid, parchment sheet, and brass corners
  const tabletop = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.16, 1.12), [
    deskSideMat,
    deskSideMat,
    deskTopMat,
    deskBottomMat,
    deskSideMat,
    deskSideMat,
  ]);
  tabletop.position.set(0, 0.89, 0);
  tabletop.castShadow = true;
  tabletop.receiveShadow = true;
  group.add(tabletop);

  // Brass lantern with pixel-art warm glowing glass core
  const lanternBase = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.08, 0.24), brassMat);
  lanternBase.position.set(0.58, 1.01, -0.22);
  lanternBase.castShadow = true;
  const lanternGlass = new THREE.Mesh(
    new THREE.BoxGeometry(0.18, 0.22, 0.18),
    new THREE.MeshStandardMaterial({
      map: makeWorkstationCanvasTex('desk_lantern', '#ffd170'),
      emissive: 0xd98a1c,
      emissiveIntensity: 0.65,
      roughness: 0.22,
      metalness: 0.1,
    })
  );
  lanternGlass.position.set(0.58, 1.16, -0.22);
  const lanternCap = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.08, 0.24), brassMat);
  lanternCap.position.set(0.58, 1.31, -0.22);
  lanternCap.castShadow = true;
  group.add(lanternBase, lanternGlass, lanternCap);

  // Rolled blueprint scroll resting at front-right
  const scroll = new THREE.Mesh(
    new THREE.CylinderGeometry(0.065, 0.065, 0.56, 10),
    new THREE.MeshStandardMaterial({ color: 0xf0e4c8, roughness: 0.86 })
  );
  scroll.rotation.z = Math.PI / 2;
  scroll.position.set(0.42, 1.03, 0.3);
  scroll.castShadow = true;
  group.add(scroll);

  // Soft contact shadow
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(2.2, 1.4).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: 0x1a221c, transparent: true, opacity: 0.26, depthWrite: false })
  );
  shadow.position.y = 0.015;
  group.add(shadow);

  return group;
}

/**
 * Creates a composite multi-part Builder's Workbench (oak cabinet + cobblestone plinth + vise + saw).
 * Uses bundled 16×16 pixel-art textures by default, or swaps in the user's custom PNG upload.
 */
export function createBuildersWorkbench(customSkinTex?: THREE.Texture | null): THREE.Group {
  const group = new THREE.Group();

  const wbBottomMat = new THREE.MeshStandardMaterial({
    map: makeWorkstationCanvasTex('wb_bottom', '#7d7f80'),
    roughness: 0.92,
    metalness: 0.02,
  });
  const wbFrontMat = customSkinTex
    ? new THREE.MeshStandardMaterial({ map: customSkinTex, color: 0xffffff, roughness: 0.78 })
    : new THREE.MeshStandardMaterial({
        map: makeWorkstationCanvasTex('wb_front', '#ad834b'),
        roughness: 0.84,
        metalness: 0.04,
      });
  const wbSideMat = customSkinTex
    ? new THREE.MeshStandardMaterial({ map: customSkinTex, color: 0xffffff, roughness: 0.78 })
    : new THREE.MeshStandardMaterial({
        map: makeWorkstationCanvasTex('wb_side', '#a57c46'),
        roughness: 0.85,
        metalness: 0.04,
      });
  const wbTopMat = customSkinTex
    ? new THREE.MeshStandardMaterial({ map: customSkinTex, color: 0xffffff, roughness: 0.76 })
    : new THREE.MeshStandardMaterial({
        map: makeWorkstationCanvasTex('wb_top', '#b99158'),
        roughness: 0.78,
        metalness: 0.04,
      });

  const ironMat = new THREE.MeshStandardMaterial({
    map: makeWorkstationCanvasTex('wb_iron', '#7e878e'),
    color: 0xffffff,
    roughness: 0.34,
    metalness: 0.76,
  });

  // Main bench body with per-face textures (front drawers + cobble plinth)
  const baseBlock = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.92, 1.12), [
    wbSideMat,
    wbSideMat,
    wbBottomMat,
    wbBottomMat,
    wbFrontMat,
    wbSideMat,
  ]);
  baseBlock.position.y = 0.46;
  baseBlock.castShadow = true;
  baseBlock.receiveShadow = true;
  group.add(baseBlock);

  // Overhanging tabletop slab with blueprint mat & saw graphic
  const rim = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.16, 1.24), [
    wbSideMat,
    wbSideMat,
    wbTopMat,
    wbBottomMat,
    wbSideMat,
    wbSideMat,
  ]);
  rim.position.y = 0.99;
  rim.castShadow = true;
  rim.receiveShadow = true;
  group.add(rim);

  // Iron vise jaw mounted on front face
  const vise = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.2, 0.18), ironMat);
  vise.position.set(0.28, 0.94, 0.64);
  vise.castShadow = true;
  const viseBar = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.34, 8), ironMat);
  viseBar.rotation.z = Math.PI / 2;
  viseBar.position.set(0.28, 0.94, 0.74);
  group.add(vise, viseBar);

  // Spare oak plank & steel saw blade resting on top
  const sparePlank = new THREE.Mesh(
    new THREE.BoxGeometry(0.52, 0.07, 0.28),
    new THREE.MeshStandardMaterial({ color: 0xc49562, roughness: 0.88 })
  );
  sparePlank.position.set(-0.2, 1.1, -0.14);
  sparePlank.rotation.y = 0.18;
  sparePlank.castShadow = true;
  const saw = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.025, 0.11), ironMat);
  saw.position.set(0.22, 1.08, 0.2);
  saw.rotation.y = -0.45;
  group.add(sparePlank, saw);

  // Soft contact shadow
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(1.5, 1.5).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: 0x1a221c, transparent: true, opacity: 0.24, depthWrite: false })
  );
  shadow.position.y = 0.015;
  group.add(shadow);

  return group;
}

/**
 * Creates a composite Minecraft-style oak tree (multi-part trunk + tiered voxel canopy).
 */
export function createVoxelOakTree(scale = 1): THREE.Group {
  const group = new THREE.Group();
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x6b4c2e, roughness: 0.92 });
  const leafDark = new THREE.MeshStandardMaterial({ color: 0x457335, roughness: 0.9 });
  const leafLight = new THREE.MeshStandardMaterial({ color: 0x578842, roughness: 0.88 });

  const trunk = new THREE.Mesh(new THREE.BoxGeometry(0.9, 3.2, 0.9), trunkMat);
  trunk.position.y = 1.6;
  trunk.castShadow = true;
  trunk.receiveShadow = true;
  group.add(trunk);

  const canopy1 = new THREE.Mesh(new THREE.BoxGeometry(3.4, 1.3, 3.4), leafDark);
  canopy1.position.y = 3.25;
  canopy1.castShadow = true;
  const canopy2 = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.1, 2.6), leafLight);
  canopy2.position.y = 4.3;
  canopy2.castShadow = true;
  const canopy3 = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.8, 1.4), leafLight);
  canopy3.position.y = 5.1;
  group.add(canopy1, canopy2, canopy3);

  group.scale.setScalar(scale);
  return group;
}
