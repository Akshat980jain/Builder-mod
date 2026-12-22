/**
 * Generates crisp pixel-art textures matching the attached Builder's Guide cover:
 * blueprint blue (#275A84), diagonal amber-gold stripes (#F2B82A / #E0751B),
 * brass corner brackets (#CFA04C), walnut leather strap (#6F4023),
 * yellow/black hazard clasp, terracotta brick emblem, crossed hammer & trowel,
 * and hanging orange-gold ribbon bookmark.
 */

function seeded(n: number): number {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

/** Draws the crisp 32×32 Minecraft item sprite for `builder_villager:item/builder_guide`. */
export function renderGuideItemIconCanvas(): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const size = 32;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const px = (x: number, y: number, color: string, w = 1, h = 1) => {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  };

  // Transparent background
  ctx.clearRect(0, 0, size, size);

  // Subtle dark outline silhouette for crisp Minecraft inventory readability
  px(6, 2, '#1A1E24', 20, 26);
  px(5, 3, '#1A1E24', 22, 24);
  px(7, 27, '#1A1E24', 18, 2);

  // Thick cream parchment page block peeking along right & bottom
  px(8, 24, '#D9CBB0', 17, 3);
  px(8, 25, '#C4B391', 17, 1);
  px(8, 26, '#E8DEC7', 17, 1);
  px(24, 4, '#DFD3B9', 2, 20);
  px(25, 5, '#BFAF8F', 1, 19);

  // Spine (left edge) — darker blueprint blue + leather straps
  px(6, 3, '#1B3A54', 3, 24);
  px(6, 8, '#6B3E23', 3, 3);
  px(6, 17, '#6B3E23', 3, 3);
  px(7, 9, '#C89947', 1, 1);
  px(7, 18, '#C89947', 1, 1);

  // Main front cover — blueprint blue with subtle pixel variation
  for (let y = 3; y < 24; y++) {
    for (let x = 9; x < 25; x++) {
      const r = seeded(x * 19 + y * 31);
      const col = r < 0.25 ? '#204A6E' : r < 0.65 ? '#285A84' : '#316C9B';
      px(x, y, col);
    }
  }

  // Diagonal amber/orange/brown chevron stripes at top-left, top-right, bottom-left, bottom-right
  for (let i = 0; i < 6; i++) {
    // Top-left band
    px(9 + i, 8 - i, '#F2B92C', 1, 1);
    px(9 + i, 9 - i, '#E0751B', 1, 1);
    if (i < 5) px(9 + i, 10 - i, '#69361D', 1, 1);

    // Top-right band
    px(24 - i, 8 - i, '#F2B92C', 1, 1);
    px(24 - i, 9 - i, '#E0751B', 1, 1);
    if (i < 5) px(24 - i, 10 - i, '#69361D', 1, 1);

    // Bottom-left band
    px(9 + i, 18 + i, '#F2B92C', 1, 1);
    px(9 + i, 17 + i, '#E0751B', 1, 1);
    if (i < 5) px(9 + i, 16 + i, '#69361D', 1, 1);

    // Bottom-right band
    px(24 - i, 18 + i, '#F2B92C', 1, 1);
    px(24 - i, 17 + i, '#E0751B', 1, 1);
    if (i < 5) px(24 - i, 16 + i, '#69361D', 1, 1);
  }

  // Brass corner brackets with rivets
  const corners: Array<[number, number]> = [
    [9, 3],
    [22, 3],
    [9, 21],
    [22, 21],
  ];
  for (const [cx, cy] of corners) {
    px(cx, cy, '#D2A24B', 3, 3);
    px(cx, cy, '#F0CF78', 2, 1);
    px(cx + 1, cy + 1, '#8E6222', 1, 1);
  }

  // Golden gear ring in center
  px(15, 7, '#E0B44E', 4, 1);
  px(13, 8, '#C99634', 8, 8);
  px(12, 10, '#E0B44E', 10, 4);
  px(15, 16, '#9B6F24', 4, 1);

  // Inner terracotta brick disc
  px(14, 9, '#B2553A', 6, 6);
  px(14, 11, '#D3C9B6', 6, 1);
  px(14, 14, '#D3C9B6', 6, 1);
  px(17, 9, '#D3C9B6', 1, 2);
  px(15, 12, '#D3C9B6', 1, 2);
  px(19, 12, '#D3C9B6', 1, 2);

  // Crossed Hammer (top-left -> bottom-right) & Trowel (top-right -> bottom-left)
  for (let i = 0; i < 6; i++) {
    px(14 + i, 10 + i, '#7E4B23'); // Hammer handle
    px(19 - i, 10 + i, '#91582A'); // Trowel handle
  }
  // Steel hammer head (top-left)
  px(12, 8, '#B6BFC5', 3, 2);
  px(13, 7, '#DCE3E8', 2, 1);
  // Steel trowel blade (top-right)
  px(19, 8, '#C9D2D8', 3, 2);
  px(20, 7, '#E6ECF0', 2, 1);

  // Gold title bars ("BUILDER'S GUIDE" suggestion)
  px(12, 18, '#EBC15B', 9, 1);
  px(13, 20, '#D4A13B', 7, 1);

  // Right leather clasp + hazard stripes + golden buckle
  px(22, 12, '#734424', 5, 4);
  px(21, 12, '#E8BE54', 2, 4); // Gold buckle
  px(22, 13, '#5C3419', 1, 2);
  px(25, 12, '#F0BD29', 1, 1); // Hazard dot
  px(26, 13, '#1E1F22', 1, 1);
  px(25, 14, '#F0BD29', 1, 1);
  px(26, 15, '#1E1F22', 1, 1);

  // Hanging notched golden-orange ribbon bookmark from bottom page edge
  px(11, 25, '#E4761B', 4, 5);
  px(12, 25, '#F5BE32', 2, 4);
  px(12, 29, 'rgba(0,0,0,0)', 2, 1);
  ctx.clearRect(12, 29, 2, 1);
  ctx.clearRect(12, 30, 2, 1);
  px(11, 30, '#E4761B', 1, 1);
  px(14, 30, '#E4761B', 1, 1);

  return canvas;
}

export function getGuideItemIconDataUrl(): string | null {
  const c = renderGuideItemIconCanvas();
  return c ? c.toDataURL('image/png') : null;
}

/**
 * Generates the high-resolution front cover CanvasTexture used on the 3D voxel book
 * (with diagonal amber-orange bands, blueprint cloth grain, and crisp pixel title lettering).
 */
export function createGuideCoverCanvasTexture(): HTMLCanvasElement {
  const w = 256;
  const h = 340;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  const tile = 8;
  // Base blueprint blue cloth pixel grid
  for (let y = 0; y < h; y += tile) {
    for (let x = 0; x < w; x += tile) {
      const r = seeded(x * 0.7 + y * 1.3);
      ctx.fillStyle = r < 0.25 ? '#20486B' : r < 0.65 ? '#285A84' : r < 0.9 ? '#2F6896' : '#3574A6';
      ctx.fillRect(x, y, tile, tile);
    }
  }

  // Subtle recessed frame edge
  ctx.strokeStyle = '#1B3A54';
  ctx.lineWidth = 6;
  ctx.strokeRect(3, 3, w - 6, h - 6);

  // Diagonal voxel corner ribbons (amber gold core + fiery orange edge + brown leather border)
  const drawCornerBand = (flipX: boolean, flipY: boolean) => {
    for (let gy = 0; gy < 16; gy++) {
      for (let gx = 0; gx < 16; gx++) {
        const d = gx + gy;
        let col: string | null = null;
        if (d === 11 || d === 12) col = '#F4BE2D';
        else if (d === 10 || d === 13) col = '#E07419';
        else if (d === 9 || d === 14) col = '#69361D';
        if (!col) continue;
        const px = flipX ? w - (gx + 1) * tile : gx * tile;
        const py = flipY ? h - (gy + 1) * tile : gy * tile;
        ctx.fillStyle = col;
        ctx.fillRect(px, py, tile, tile);
      }
    }
  };
  drawCornerBand(false, false);
  drawCornerBand(true, false);
  drawCornerBand(false, true);
  drawCornerBand(true, true);

  // Gold title typography: "BUILDER'S" / "GUIDE" matching the reference image placement
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 34px "Bricolage Grotesque", "Arial Black", sans-serif';

  // Extruded dark bronze shadow
  ctx.fillStyle = '#7C541A';
  ctx.fillText("BUILDER'S", w / 2 + 2, 246 + 3);
  ctx.fillText('GUIDE', w / 2 + 2, 284 + 3);

  // Warm gold fill
  ctx.fillStyle = '#F2C65A';
  ctx.fillText("BUILDER'S", w / 2, 246);
  ctx.fillText('GUIDE', w / 2, 284);

  // Bright highlight bevel
  ctx.strokeStyle = '#9A6C23';
  ctx.lineWidth = 1.5;
  ctx.strokeText("BUILDER'S", w / 2, 246);
  ctx.strokeText('GUIDE', w / 2, 284);

  return canvas;
}

/** Generates a 128×128 tileable terracotta brick disc texture for the cover emblem. */
export function createTerracottaBrickCanvas(): HTMLCanvasElement {
  const s = 64;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#D4CBB8'; // Mortar
  ctx.fillRect(0, 0, s, s);

  const brickColors = ['#B15137', '#9F452E', '#BD5C40', '#8F3C28'];
  const rowH = 16;
  for (let row = 0; row < 4; row++) {
    const offset = row % 2 === 0 ? 0 : -16;
    for (let x = offset; x < s; x += 32) {
      ctx.fillStyle = brickColors[Math.floor(seeded(row * 17 + x) * brickColors.length)];
      ctx.fillRect(x + 1, row * rowH + 1, 30, rowH - 2);
    }
  }
  return c;
}

/** Generates yellow/black hazard stripe texture for the clasp edge matching the reference image. */
export function createHazardStripeCanvas(): HTMLCanvasElement {
  const s = 64;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#F2BC2C';
  ctx.fillRect(0, 0, s, s);
  ctx.fillStyle = '#1E2124';
  for (let i = -s; i < s * 2; i += 20) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + 10, 0);
    ctx.lineTo(i - 20, s);
    ctx.lineTo(i - 30, s);
    ctx.closePath();
    ctx.fill();
  }
  return c;
}

/** Generates layered parchment page-edge texture. */
export function createPageEdgeCanvas(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  for (let y = 0; y < 64; y++) {
    const r = seeded(y * 13);
    ctx.fillStyle =
      y % 4 === 0 ? '#C9BB9B' : r < 0.35 ? '#E6DBC2' : r < 0.7 ? '#DDD0B3' : '#EFE6D0';
    ctx.fillRect(0, y, 64, 1);
  }
  return c;
}
