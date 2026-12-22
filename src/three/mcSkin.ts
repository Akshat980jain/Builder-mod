import * as THREE from 'three';

export const LEADER_SKIN_URL = '/assets/aistudio/Leader_Builder_a7afc0f7.png';
export const BUILDER_SKIN_URL = '/assets/aistudio/2026_12_14_bob-the-builder-24504453_f0404487.png';

/**
 * Sets Minecraft-accurate UVs on a BoxGeometry given its origin (u, v) and
 * dimensions (w, h, d) inside a 64x64 standard player skin PNG.
 *
 * Three.js BoxGeometry face order:
 * 0: +X (right side of character in local space facing +Z -> texture "left" face)
 * 1: -X (left side of character in local space facing +Z -> texture "right" face)
 * 2: +Y (top)
 * 3: -Y (bottom)
 * 4: +Z (front)
 * 5: -Z (back)
 */
function applySkinBoxUVs(
  geometry: THREE.BoxGeometry,
  u: number,
  v: number,
  w: number,
  h: number,
  d: number,
  texW = 64,
  texH = 64
) {
  const uv = geometry.attributes.uv as THREE.BufferAttribute;

  // Helper to write a rectangle in top-left pixel coordinates onto a BoxGeometry face (4 verts)
  const setFace = (faceIndex: number, x0: number, y0: number, x1: number, y1: number) => {
    const u0 = x0 / texW;
    const u1 = x1 / texW;
    const vTop = 1 - y0 / texH;
    const vBot = 1 - y1 / texH;
    const base = faceIndex * 4;
    // Standard Three.js BoxGeometry vertex order per face:
    // 0: top-left, 1: top-right, 2: bottom-left, 3: bottom-right
    uv.setXY(base + 0, u0, vTop);
    uv.setXY(base + 1, u1, vTop);
    uv.setXY(base + 2, u0, vBot);
    uv.setXY(base + 3, u1, vBot);
  };

  // Standard Minecraft skin net layout:
  // Top:    (u + d, v)           size (w, d)
  // Bottom: (u + d + w, v)       size (w, d)
  // Right:  (u, v + d)           size (d, h)
  // Front:  (u + d, v + d)       size (w, h)
  // Left:   (u + d + w, v + d)   size (d, h)
  // Back:   (u + d + w + d, v+d) size (w, h)
  setFace(0, u + d + w, v + d, u + d + w + d, v + d + h); // +X (viewer's left / character left)
  setFace(1, u, v + d, u + d, v + d + h); // -X (character right)
  setFace(2, u + d, v, u + d + w, v + d); // +Y (top)
  setFace(3, u + d + w, v + d, u + d + w + w, v); // -Y (bottom flipped vertically)
  setFace(4, u + d, v + d, u + d + w, v + d + h); // +Z (front)
  setFace(5, u + d + w + d, v + d, u + d + w + d + w, v + d + h); // -Z (back)

  uv.needsUpdate = true;
}

function createSkinPart(
  scale: number,
  w: number,
  h: number,
  d: number,
  u: number,
  v: number,
  material: THREE.Material,
  inflate = 0
): THREE.Mesh {
  const geo = new THREE.BoxGeometry(
    (w + inflate) * scale,
    (h + inflate) * scale,
    (d + inflate) * scale
  );
  applySkinBoxUVs(geo, u, v, w, h, d, 64, 64);
  const mesh = new THREE.Mesh(geo, material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

export interface ArticulatedCharacter {
  group: THREE.Group;
  head: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  overlayMeshes: THREE.Mesh[];
  statusBeacon: THREE.Mesh;
  roleRing: THREE.Mesh;
  labelSprite: THREE.Sprite;
  updateLabel: (text: string, subtext?: string, accentHex?: string) => void;
  dispose: () => void;
}

function drawLabelCanvas(text: string, subtext: string, accentHex: string): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 68;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  // Subtle rounded parchment backing (no backdrop-filter, crisp readable typography)
  ctx.fillStyle = 'rgba(255, 253, 248, 0.98)';
  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 4;
  const r = 10;
  const x = 10;
  const y = 6;
  const w = canvas.width - 20;
  const h = 56;
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#181C19';
  ctx.font = '700 25px "DM Sans", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, canvas.width / 2, subtext ? 25 : 34);

  if (subtext) {
    ctx.fillStyle = accentHex;
    ctx.font = '700 16px "JetBrains Mono", monospace';
    ctx.fillText(subtext, canvas.width / 2, 48);
  }
  return canvas;
}

/**
 * Loads a Minecraft 64x64 skin texture with crisp NearestFilter pixel art.
 */
export function loadMinecraftSkinTexture(url: string, onLoad?: () => void): THREE.Texture {
  const loader = new THREE.TextureLoader();
  const tex = loader.load(url, () => {
    tex.needsUpdate = true;
    if (onLoad) onLoad();
  });
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

/**
 * Builds an articulated Minecraft-proportioned character group (bottom-center pivot at y=0).
 * Total height is 32 skin pixels * scale (~1.92 world units at scale = 0.06).
 */
export function createArticulatedCharacter(params: {
  skinTexture: THREE.Texture;
  role: 'leader' | 'builder';
  name: string;
  accentColor: string;
  scale?: number;
  showLabel?: boolean;
  showRoleRing?: boolean;
}): ArticulatedCharacter {
  const {
    skinTexture,
    role,
    name,
    accentColor,
    scale = 0.062,
    showLabel = true,
    showRoleRing = true,
  } = params;
  const group = new THREE.Group();
  const overlayMeshes: THREE.Mesh[] = [];

  const baseMat = new THREE.MeshStandardMaterial({
    map: skinTexture,
    color: 0xffffff,
    roughness: 0.82,
    metalness: 0.04,
    alphaTest: 0.1,
  });

  const overlayMat = new THREE.MeshStandardMaterial({
    map: skinTexture,
    color: 0xffffff,
    roughness: 0.72,
    metalness: 0.06,
    transparent: true,
    alphaTest: 0.25,
    side: THREE.DoubleSide,
  });

  // Soft contact shadow disc on ground
  const shadowGeo = new THREE.CircleGeometry(0.46, 24);
  shadowGeo.rotateX(-Math.PI / 2);
  const shadowMat = new THREE.MeshBasicMaterial({
    color: 0x1a221c,
    transparent: true,
    opacity: 0.28,
    depthWrite: false,
  });
  const shadowDisc = new THREE.Mesh(shadowGeo, shadowMat);
  shadowDisc.position.y = 0.015;
  group.add(shadowDisc);

  // Subtle role/selection ground ring
  const ringGeo = new THREE.RingGeometry(0.5, 0.62, 32);
  ringGeo.rotateX(-Math.PI / 2);
  const ringMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(accentColor),
    transparent: true,
    opacity: role === 'leader' ? 0.65 : 0.0,
    depthWrite: false,
  });
  const roleRing = new THREE.Mesh(ringGeo, ringMat);
  roleRing.position.y = 0.025;
  roleRing.visible = showRoleRing;
  group.add(roleRing);

  // Body pivot at hips (12px up from feet)
  const body = new THREE.Group();
  body.position.y = 18 * scale;
  const torsoBase = createSkinPart(scale, 8, 12, 4, 16, 16, baseMat);
  const torsoOuter = createSkinPart(scale, 8, 12, 4, 16, 32, overlayMat, 0.5);
  overlayMeshes.push(torsoOuter);
  body.add(torsoBase, torsoOuter);
  group.add(body);

  // Head pivot at neck (24px up)
  const head = new THREE.Group();
  head.position.y = 24 * scale;
  const headBase = createSkinPart(scale, 8, 8, 8, 0, 0, baseMat);
  headBase.position.y = 4 * scale;
  const hatOuter = createSkinPart(scale, 8, 8, 8, 32, 0, overlayMat, 0.9);
  hatOuter.position.y = 4 * scale;
  overlayMeshes.push(hatOuter);
  head.add(headBase, hatOuter);
  group.add(head);

  // Right arm (character's right = -X)
  const rightArm = new THREE.Group();
  rightArm.position.set(-6 * scale, 22 * scale, 0);
  const rArmBase = createSkinPart(scale, 4, 12, 4, 40, 16, baseMat);
  rArmBase.position.y = -4 * scale;
  const rArmOuter = createSkinPart(scale, 4, 12, 4, 40, 32, overlayMat, 0.5);
  rArmOuter.position.y = -4 * scale;
  overlayMeshes.push(rArmOuter);
  rightArm.add(rArmBase, rArmOuter);

  // Give builders a tiny crafted oak mallet & leaders a rolled blueprint scroll in right hand!
  if (role === 'builder') {
    const handle = new THREE.Mesh(
      new THREE.BoxGeometry(0.06, 0.34, 0.06),
      new THREE.MeshStandardMaterial({ color: 0x704a29, roughness: 0.9 })
    );
    handle.position.set(0, -0.58, 0.14);
    handle.rotation.x = Math.PI / 2.2;
    const malletHead = new THREE.Mesh(
      new THREE.BoxGeometry(0.14, 0.14, 0.24),
      new THREE.MeshStandardMaterial({ color: 0x8b9298, roughness: 0.45, metalness: 0.55 })
    );
    malletHead.position.set(0, -0.62, 0.28);
    rightArm.add(handle, malletHead);
  } else {
    const scroll = new THREE.Mesh(
      new THREE.CylinderGeometry(0.06, 0.06, 0.38, 10),
      new THREE.MeshStandardMaterial({ color: 0x2c6fb0, roughness: 0.65 })
    );
    scroll.position.set(0, -0.55, 0.16);
    scroll.rotation.z = Math.PI / 2.4;
    rightArm.add(scroll);
  }
  group.add(rightArm);

  // Left arm (character's left = +X)
  const leftArm = new THREE.Group();
  leftArm.position.set(6 * scale, 22 * scale, 0);
  const lArmBase = createSkinPart(scale, 4, 12, 4, 32, 48, baseMat);
  lArmBase.position.y = -4 * scale;
  const lArmOuter = createSkinPart(scale, 4, 12, 4, 48, 48, overlayMat, 0.5);
  lArmOuter.position.y = -4 * scale;
  overlayMeshes.push(lArmOuter);
  leftArm.add(lArmBase, lArmOuter);
  group.add(leftArm);

  // Right leg (-X)
  const rightLeg = new THREE.Group();
  rightLeg.position.set(-2 * scale, 12 * scale, 0);
  const rLegBase = createSkinPart(scale, 4, 12, 4, 0, 16, baseMat);
  rLegBase.position.y = -6 * scale;
  const rLegOuter = createSkinPart(scale, 4, 12, 4, 0, 32, overlayMat, 0.45);
  rLegOuter.position.y = -6 * scale;
  overlayMeshes.push(rLegOuter);
  rightLeg.add(rLegBase, rLegOuter);
  group.add(rightLeg);

  // Left leg (+X)
  const leftLeg = new THREE.Group();
  leftLeg.position.set(2 * scale, 12 * scale, 0);
  const lLegBase = createSkinPart(scale, 4, 12, 4, 16, 48, baseMat);
  lLegBase.position.y = -6 * scale;
  const lLegOuter = createSkinPart(scale, 4, 12, 4, 0, 48, overlayMat, 0.45);
  lLegOuter.position.y = -6 * scale;
  overlayMeshes.push(lLegOuter);
  leftLeg.add(lLegBase, lLegOuter);
  group.add(leftLeg);

  // Status beacon cube above head (visible when Blocked / Retrying)
  const beaconGeo = new THREE.OctahedronGeometry(0.18, 0);
  const beaconMat = new THREE.MeshStandardMaterial({
    color: 0xd98a1c,
    emissive: 0x7c4900,
    emissiveIntensity: 0.4,
    roughness: 0.35,
  });
  const statusBeacon = new THREE.Mesh(beaconGeo, beaconMat);
  statusBeacon.position.y = 38 * scale;
  statusBeacon.visible = false;
  group.add(statusBeacon);

  // Name label sprite
  const labelCanvas = drawLabelCanvas(name, role === 'leader' ? 'FOREMAN' : 'IDLE', accentColor);
  const labelTex = new THREE.CanvasTexture(labelCanvas);
  labelTex.colorSpace = THREE.SRGBColorSpace;
  const labelMat = new THREE.SpriteMaterial({ map: labelTex, transparent: true, depthTest: false });
  const labelSprite = new THREE.Sprite(labelMat);
  labelSprite.position.set(0, 46 * scale, 0);
  labelSprite.scale.set(2.45, 0.65, 1);
  labelSprite.renderOrder = 20;
  labelSprite.visible = showLabel;
  group.add(labelSprite);

  let currentLabelKey = `${name}|${role === 'leader' ? 'FOREMAN' : 'IDLE'}|${accentColor}`;
  const updateLabel = (text: string, subtext = '', accentHex = accentColor) => {
    const key = `${text}|${subtext}|${accentHex}`;
    if (key === currentLabelKey) return;
    currentLabelKey = key;
    const nextCanvas = drawLabelCanvas(text, subtext, accentHex);
    const oldMap = labelMat.map;
    const nextTex = new THREE.CanvasTexture(nextCanvas);
    nextTex.colorSpace = THREE.SRGBColorSpace;
    labelMat.map = nextTex;
    labelMat.needsUpdate = true;
    oldMap?.dispose();
  };

  const dispose = () => {
    group.traverse((obj) => {
      if (obj instanceof THREE.Mesh || obj instanceof THREE.Sprite) {
        obj.geometry?.dispose();
        const mat = obj.material;
        if (Array.isArray(mat)) {
          mat.forEach((m) => m.dispose());
        } else {
          if (obj instanceof THREE.Sprite && mat.map) mat.map.dispose();
          mat.dispose();
        }
      }
    });
  };

  return {
    group,
    head,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    overlayMeshes,
    statusBeacon,
    roleRing,
    labelSprite,
    updateLabel,
    dispose,
  };
}
