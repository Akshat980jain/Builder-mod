/**
 * Procedural 16×16 Minecraft pixel-art textures & texture manifest for both
 * custom job-site blocks: Builder's Workbench and Foreman's Desk.
 * Zero external image dependencies; safe to import in Node tests (DOM guards).
 */

export interface WorkstationTextureSpec {
  id: string;
  block: 'builders_workbench' | 'foremans_desk';
  faceLabel: string;
  fileName: string; // e.g. builders_workbench_top.png
}

export const WORKSTATION_TEXTURE_SPECS: WorkstationTextureSpec[] = [
  { id: 'wb_top', block: 'builders_workbench', faceLabel: 'Top', fileName: 'builders_workbench_top.png' },
  { id: 'wb_front', block: 'builders_workbench', faceLabel: 'Front', fileName: 'builders_workbench_front.png' },
  { id: 'wb_side', block: 'builders_workbench', faceLabel: 'Side', fileName: 'builders_workbench_side.png' },
  { id: 'wb_bottom', block: 'builders_workbench', faceLabel: 'Bottom', fileName: 'builders_workbench_bottom.png' },
  { id: 'wb_iron', block: 'builders_workbench', faceLabel: 'Iron Trim', fileName: 'builders_workbench_iron.png' },
  { id: 'desk_top', block: 'foremans_desk', faceLabel: 'Top', fileName: 'foremans_desk_top.png' },
  { id: 'desk_front', block: 'foremans_desk', faceLabel: 'Front', fileName: 'foremans_desk_front.png' },
  { id: 'desk_side', block: 'foremans_desk', faceLabel: 'Side', fileName: 'foremans_desk_side.png' },
  { id: 'desk_bottom', block: 'foremans_desk', faceLabel: 'Bottom', fileName: 'foremans_desk_bottom.png' },
  { id: 'desk_brass', block: 'foremans_desk', faceLabel: 'Brass Trim', fileName: 'foremans_desk_brass.png' },
  { id: 'desk_lantern', block: 'foremans_desk', faceLabel: 'Lantern', fileName: 'foremans_desk_lantern.png' },
];

function seeded(n: number): number {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

function makeCanvas16(): {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  px: (x: number, y: number, color: string, w?: number, h?: number) => void;
} | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 16;
  canvas.height = 16;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  const px = (x: number, y: number, color: string, w = 1, h = 1) => {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  };
  return { canvas, ctx, px };
}

function drawPlanks(
  px: (x: number, y: number, color: string, w?: number, h?: number) => void,
  yStart: number,
  yEnd: number,
  palette: [string, string, string, string],
  seamColor: string,
  seedOffset: number
) {
  for (let y = yStart; y < yEnd; y++) {
    const isSeam = (y - yStart) % 4 === 3;
    for (let x = 0; x < 16; x++) {
      if (isSeam) {
        px(x, y, seamColor);
      } else {
        const r = seeded(x * 13 + y * 29 + seedOffset);
        const col = r < 0.25 ? palette[0] : r < 0.55 ? palette[1] : r < 0.85 ? palette[2] : palette[3];
        px(x, y, col);
      }
    }
    if (!isSeam && (y - yStart) % 4 === 1) {
      const jointX = (Math.floor((y - yStart) / 4) * 7 + 4 + seedOffset) % 14 + 1;
      px(jointX, y - 1, seamColor, 1, 3);
    }
  }
}

function drawCobble(
  px: (x: number, y: number, color: string, w?: number, h?: number) => void,
  yStart: number,
  yEnd: number,
  seedOffset: number
) {
  const tones = ['#5D5E5F', '#727475', '#858788', '#969899', '#67696A'];
  for (let y = yStart; y < yEnd; y++) {
    for (let x = 0; x < 16; x++) {
      const r = seeded(x * 17 + y * 31 + seedOffset);
      px(x, y, tones[Math.floor(r * tones.length)]);
    }
  }
  // Crisp mortar lines for readable cobblestone silhouette
  if (yEnd - yStart >= 4) {
    px(0, yStart, '#4F5051', 16, 1);
    px(4, yStart + 1, '#505253', 1, Math.min(3, yEnd - yStart - 1));
    px(11, yStart + 1, '#505253', 1, Math.min(3, yEnd - yStart - 1));
    if (yStart + 3 < yEnd) px(0, yStart + 3, '#525455', 16, 1);
  }
}

export function renderWorkstationTextureCanvas(specId: string): HTMLCanvasElement | null {
  const c = makeCanvas16();
  if (!c) return null;
  const { canvas, px } = c;

  const oak: [string, string, string, string] = ['#9D743F', '#AD834B', '#B99158', '#C39B62'];
  const darkOak: [string, string, string, string] = ['#3F2916', '#4B311B', '#573920', '#634327'];

  switch (specId) {
    case 'wb_top': {
      drawPlanks(px, 0, 16, oak, '#7D5A30', 11);
      // Dark oak border rim
      px(0, 0, '#745229', 16, 1);
      px(0, 15, '#745229', 16, 1);
      px(0, 0, '#745229', 1, 16);
      px(15, 0, '#745229', 1, 16);
      // Corner iron rivets
      px(1, 1, '#8D959C');
      px(14, 1, '#8D959C');
      px(1, 14, '#8D959C');
      px(14, 14, '#8D959C');
      // Blueprint mat pinned to left side of workbench
      px(2, 3, '#1D466A', 7, 9);
      px(3, 4, '#29608E', 5, 7);
      px(4, 5, '#D9E9F5', 3, 1);
      px(4, 7, '#D9E9F5', 3, 3);
      px(5, 7, '#29608E', 1, 2);
      // Saw blade & wooden handle on right side
      px(11, 2, '#B6C0C8', 2, 7);
      px(12, 3, '#DCE3E8', 1, 5);
      px(10, 9, '#7E4D24', 4, 3);
      px(11, 10, '#A56A36', 2, 1);
      // Measuring T-square pencil mark
      px(10, 13, '#E8C054', 4, 1);
      break;
    }

    case 'wb_front': {
      // Upper oak cabinet
      drawPlanks(px, 0, 11, oak, '#78562C', 23);
      // Tabletop lip shadow
      px(0, 0, '#C89F66', 16, 2);
      px(0, 2, '#6A4923', 16, 1);
      // Twin recessed tool drawers
      px(2, 4, '#6E4C26', 5, 5);
      px(3, 5, '#9A703C', 3, 3);
      px(4, 6, '#DFB252', 1, 1); // Brass pull

      px(9, 4, '#6E4C26', 5, 5);
      px(10, 5, '#9A703C', 3, 3);
      px(11, 6, '#DFB252', 1, 1); // Brass pull
      // Side timber stiles
      px(0, 2, '#7D582E', 1, 9);
      px(15, 2, '#7D582E', 1, 9);
      // Cobblestone base plinth
      drawCobble(px, 11, 16, 37);
      break;
    }

    case 'wb_side': {
      drawPlanks(px, 0, 11, oak, '#78562C', 41);
      px(0, 0, '#C89F66', 16, 2);
      px(0, 2, '#6A4923', 16, 1);
      // Hanging iron carpenter's square decal
      px(5, 4, '#7E8790', 6, 1);
      px(5, 4, '#7E8790', 1, 5);
      px(6, 4, '#B9C3CA', 4, 1);
      // Brass side peg
      px(11, 6, '#D2A24B', 2, 1);
      // Cobblestone base plinth
      drawCobble(px, 11, 16, 53);
      break;
    }

    case 'wb_bottom': {
      drawCobble(px, 0, 16, 71);
      break;
    }

    case 'wb_iron': {
      for (let y = 0; y < 16; y++) {
        for (let x = 0; x < 16; x++) {
          const r = seeded(x * 11 + y * 19 + 83);
          px(x, y, r < 0.3 ? '#5E656B' : r < 0.7 ? '#7E878E' : '#A9B2B8');
        }
      }
      px(0, 0, '#C4CCD2', 16, 1);
      px(0, 15, '#4A5056', 16, 1);
      break;
    }

    case 'desk_top': {
      drawPlanks(px, 0, 16, darkOak, '#2D1D0F', 101);
      // Outer timber trim + brass corner brackets
      px(0, 0, '#322011', 16, 1);
      px(0, 15, '#322011', 16, 1);
      px(0, 0, '#322011', 1, 16);
      px(15, 0, '#322011', 1, 16);
      px(0, 0, '#D2A24B', 2, 2);
      px(14, 0, '#D2A24B', 2, 2);
      px(0, 14, '#D2A24B', 2, 2);
      px(14, 14, '#D2A24B', 2, 2);
      // Open blueprint & parchment drafting sheet
      px(2, 3, '#EFE7D3', 9, 10);
      px(3, 4, '#245075', 7, 8);
      px(4, 5, '#D9E9F5', 5, 1);
      px(4, 7, '#D9E9F5', 5, 3);
      px(6, 7, '#245075', 1, 2);
      // Inkwell & brass seal
      px(12, 4, '#2A2F36', 2, 2);
      px(12, 9, '#E4B13C', 2, 2);
      px(13, 10, '#F5CF6B');
      break;
    }

    case 'desk_front': {
      drawPlanks(px, 0, 16, darkOak, '#2A1B0E', 113);
      // Tabletop beveled cap
      px(0, 0, '#6B492A', 16, 2);
      px(0, 2, '#2B1B0E', 16, 1);
      // Recessed twin drawers with brass pulls
      px(2, 4, '#2C1C0E', 5, 4);
      px(3, 5, '#583A21', 3, 2);
      px(4, 5, '#E4B13C');

      px(9, 4, '#2C1C0E', 5, 4);
      px(10, 5, '#583A21', 3, 2);
      px(11, 5, '#E4B13C');
      // Signature Blueprint Blue cloth banner strip with brass edge
      px(2, 10, '#245075', 12, 4);
      px(2, 10, '#DFB252', 12, 1);
      px(5, 11, '#F2C65A', 6, 1);
      px(7, 12, '#DCE7F0', 2, 1);
      break;
    }

    case 'desk_side': {
      drawPlanks(px, 0, 16, darkOak, '#2A1B0E', 127);
      px(0, 0, '#6B492A', 16, 2);
      px(0, 2, '#2B1B0E', 16, 1);
      // Framed brass corner accents
      px(2, 4, '#332111', 12, 9);
      px(3, 5, '#52361E', 10, 7);
      px(3, 5, '#C99B42');
      px(12, 5, '#C99B42');
      px(3, 11, '#C99B42');
      px(12, 11, '#C99B42');
      break;
    }

    case 'desk_bottom': {
      drawPlanks(px, 0, 16, darkOak, '#291A0D', 139);
      break;
    }

    case 'desk_brass': {
      for (let y = 0; y < 16; y++) {
        for (let x = 0; x < 16; x++) {
          const r = seeded(x * 7 + y * 23 + 151);
          px(x, y, r < 0.25 ? '#9E7128' : r < 0.65 ? '#CFA049' : '#ECC66C');
        }
      }
      px(0, 0, '#F6DA8E', 16, 1);
      px(0, 15, '#7A5419', 16, 1);
      break;
    }

    case 'desk_lantern': {
      px(0, 0, '#3B2F22', 16, 16);
      px(2, 2, '#FFD77A', 12, 12);
      px(3, 3, '#FFF0B8', 10, 8);
      px(5, 4, '#FFFFFF', 4, 4);
      // Iron crossbars
      px(7, 2, '#4A3B2A', 2, 12);
      px(2, 8, '#4A3B2A', 12, 2);
      break;
    }
  }

  return canvas;
}

export function getWorkstationTextureDataUrl(specId: string): string | null {
  const c = renderWorkstationTextureCanvas(specId);
  return c ? c.toDataURL('image/png') : null;
}

/** Builds a multi-element Minecraft block model JSON for Builder's Workbench (0–16 coord space). */
export function buildBuildersWorkbenchModelJson(modId: string, hasCustomUpload: boolean): string {
  const frontTex = hasCustomUpload ? `${modId}:block/builders_workbench` : `${modId}:block/builders_workbench_front`;
  const sideTex = hasCustomUpload ? `${modId}:block/builders_workbench` : `${modId}:block/builders_workbench_side`;
  const topTex = hasCustomUpload ? `${modId}:block/builders_workbench` : `${modId}:block/builders_workbench_top`;
  const bottomTex = `${modId}:block/builders_workbench_bottom`;
  const ironTex = `${modId}:block/builders_workbench_iron`;

  return JSON.stringify(
    {
      parent: 'minecraft:block/block',
      textures: {
        particle: frontTex,
        front: frontTex,
        side: sideTex,
        top: topTex,
        bottom: bottomTex,
        iron: ironTex,
      },
      elements: [
        // Main cabinet body resting on cobblestone plinth (y: 0 -> 13)
        {
          from: [1, 0, 1],
          to: [15, 13, 15],
          faces: {
            north: { texture: '#front', cullface: undefined },
            south: { texture: '#side' },
            east: { texture: '#side' },
            west: { texture: '#side' },
            down: { texture: '#bottom', cullface: 'down' },
          },
        },
        // Overhanging oak & blueprint tabletop slab (y: 13 -> 16)
        {
          from: [0, 13, 0],
          to: [16, 16, 16],
          faces: {
            up: { texture: '#top', cullface: 'up' },
            down: { texture: '#bottom' },
            north: { texture: '#side' },
            south: { texture: '#side' },
            east: { texture: '#side' },
            west: { texture: '#side' },
          },
        },
        // Front iron vise jaw mounted on north lip
        {
          from: [10, 12, -1],
          to: [14, 15, 1],
          faces: {
            up: { texture: '#iron' },
            down: { texture: '#iron' },
            north: { texture: '#iron' },
            south: { texture: '#iron' },
            east: { texture: '#iron' },
            west: { texture: '#iron' },
          },
        },
      ],
    },
    null,
    2
  );
}

/** Builds a multi-element Minecraft block model JSON for Foreman's Desk (0–16 coord space, non-opaque). */
export function buildForemansDeskModelJson(modId: string, hasCustomUpload: boolean): string {
  const frontTex = hasCustomUpload ? `${modId}:block/foremans_desk` : `${modId}:block/foremans_desk_front`;
  const sideTex = hasCustomUpload ? `${modId}:block/foremans_desk` : `${modId}:block/foremans_desk_side`;
  const topTex = hasCustomUpload ? `${modId}:block/foremans_desk` : `${modId}:block/foremans_desk_top`;
  const bottomTex = `${modId}:block/foremans_desk_bottom`;
  const brassTex = `${modId}:block/foremans_desk_brass`;
  const lanternTex = `${modId}:block/foremans_desk_lantern`;

  const leg = (x1: number, z1: number) => ({
    from: [x1, 0, z1],
    to: [x1 + 2, 12, z1 + 2],
    faces: {
      north: { texture: '#bottom' },
      south: { texture: '#bottom' },
      east: { texture: '#bottom' },
      west: { texture: '#bottom' },
      down: { texture: '#bottom', cullface: 'down' },
    },
  });

  return JSON.stringify(
    {
      parent: 'minecraft:block/block',
      textures: {
        particle: frontTex,
        front: frontTex,
        side: sideTex,
        top: topTex,
        bottom: bottomTex,
        brass: brassTex,
        lantern: lanternTex,
      },
      elements: [
        // Four dark oak legs grounded flush at y = 0
        leg(1, 1),
        leg(13, 1),
        leg(1, 13),
        leg(13, 13),
        // Recessed drafting drawer cabinet (y: 6 -> 13)
        {
          from: [2, 6, 2],
          to: [14, 13, 14],
          faces: {
            north: { texture: '#front' },
            south: { texture: '#side' },
            east: { texture: '#side' },
            west: { texture: '#side' },
            down: { texture: '#bottom' },
          },
        },
        // Overhanging tabletop deck with blueprint sheet (y: 13 -> 16)
        {
          from: [0, 13, 0],
          to: [16, 16, 16],
          faces: {
            up: { texture: '#top', cullface: 'up' },
            down: { texture: '#bottom' },
            north: { texture: '#side' },
            south: { texture: '#side' },
            east: { texture: '#side' },
            west: { texture: '#side' },
          },
        },
        // Brass lantern base, warm glass core, and cap sitting on tabletop back-right
        {
          from: [11, 16, 2],
          to: [14, 17, 5],
          faces: {
            up: { texture: '#brass' },
            north: { texture: '#brass' },
            south: { texture: '#brass' },
            east: { texture: '#brass' },
            west: { texture: '#brass' },
          },
        },
        {
          from: [11.5, 17, 2.5],
          to: [13.5, 20, 4.5],
          faces: {
            north: { texture: '#lantern' },
            south: { texture: '#lantern' },
            east: { texture: '#lantern' },
            west: { texture: '#lantern' },
          },
        },
        {
          from: [11, 20, 2],
          to: [14, 21, 5],
          faces: {
            up: { texture: '#brass' },
            down: { texture: '#brass' },
            north: { texture: '#brass' },
            south: { texture: '#brass' },
            east: { texture: '#brass' },
            west: { texture: '#brass' },
          },
        },
      ],
    },
    null,
    2
  );
}
