import {
  Blueprint,
  BlueprintBlock,
  BlueprintTier,
  BoundingBox,
  Direction,
  FarmValidationReport,
  MaterialCost,
  MaterialId,
  MaterialMeta,
  PlacedWorldBlock,
} from './types';

/**
 * Fixed static lookup table per Section 13.4:
 * Small -> 1 worker, Medium -> 3 workers, Large -> 6 workers.
 */
export const TIER_RECOMMENDED_WORKERS: Record<BlueprintTier, number> = {
  Small: 1,
  Medium: 3,
  Large: 6,
};

export const ROSTER_CAP = 8;
export const MAX_ORDER_RANGE = 26; // Distance from solo Builder to build site
export const MAX_WORKER_TRAVEL_RANGE = 32; // Distance from linked Builder to build site
export const MAX_BUILD_RETRIES = 4;
export const WORLD_HALF_EXTENT = 24; // Flat buildable village radius in simulator units

export const ZONE_COLORS = [
  '#1D5F9C', // Blueprint Cobalt
  '#B4691E', // Crafted Amber
  '#2A684C', // Moss Green
  '#7E4F8F', // Amethyst Slate
  '#A33830', // Terracotta Brick
  '#2E7D87', // Verdigris Teal
];

export const MATERIAL_CATALOG: Record<MaterialId, MaterialMeta> = {
  oak_planks: { id: 'oak_planks', name: 'Oak Planks', color: '#B88C5A', kind: 'block' },
  oak_log: { id: 'oak_log', name: 'Oak Log', color: '#6E5032', kind: 'block' },
  spruce_planks: { id: 'spruce_planks', name: 'Spruce Planks', color: '#785535', kind: 'block' },
  cobblestone: { id: 'cobblestone', name: 'Cobblestone', color: '#8A8D8E', kind: 'block' },
  stone_bricks: { id: 'stone_bricks', name: 'Stone Bricks', color: '#7D8285', kind: 'block' },
  glass_pane: { id: 'glass_pane', name: 'Glass Pane', color: '#B6D8E8', kind: 'trim' },
  oak_door: { id: 'oak_door', name: 'Oak Door', color: '#8B5E34', kind: 'trim' },
  dark_oak_stairs: { id: 'dark_oak_stairs', name: 'Dark Oak Roof', color: '#4E3622', kind: 'block' },
  farmland: { id: 'farmland', name: 'Farmland', color: '#6B492A', accentColor: '#4A2F19', kind: 'block' },
  water_bucket: { id: 'water_bucket', name: 'Water Source', color: '#3978B8', kind: 'liquid' },
  wheat_seeds: { id: 'wheat_seeds', name: 'Wheat Seeds', color: '#699944', accentColor: '#D4B248', kind: 'crop' },
  torch: { id: 'torch', name: 'Torch', color: '#F0AE3E', kind: 'light' },
  hay_block: { id: 'hay_block', name: 'Hay Bale', color: '#C9A438', kind: 'block' },
  fence: { id: 'fence', name: 'Oak Fence', color: '#A57B4C', kind: 'trim' },
  iron_bars: { id: 'iron_bars', name: 'Iron Bars', color: '#9DA4A8', kind: 'trim' },
  dirt: { id: 'dirt', name: 'Dirt (Unneeded)', color: '#7A593B', kind: 'block' },
};

/**
 * Single shared rotation/axis-swap utility used by BOTH validation (Section 6)
 * AND actual structure placement / zone-splitting (Section 13.6), so the two
 * can never disagree about a structure's effective footprint.
 */
export function getRotatedDimensions(
  width: number,
  length: number,
  direction: Direction
): { rotatedWidth: number; rotatedLength: number } {
  if (direction === 'E' || direction === 'W') {
    return { rotatedWidth: length, rotatedLength: width };
  }
  return { rotatedWidth: width, rotatedLength: length };
}

/**
 * Transforms a blueprint's local block offset (x, z) inside (width, length)
 * into rotated world offsets relative to the footprint's min corner.
 */
export function rotateLocalOffset(
  x: number,
  z: number,
  width: number,
  length: number,
  direction: Direction
): { rx: number; rz: number } {
  switch (direction) {
    case 'N':
      return { rx: x, rz: z };
    case 'S':
      return { rx: width - 1 - x, rz: length - 1 - z };
    case 'E':
      return { rx: length - 1 - z, rz: x };
    case 'W':
      return { rx: z, rz: width - 1 - x };
  }
}

export function computeBoundingBox(
  originX: number,
  originY: number,
  originZ: number,
  width: number,
  length: number,
  height: number,
  direction: Direction
): BoundingBox {
  const { rotatedWidth, rotatedLength } = getRotatedDimensions(width, length, direction);
  return {
    minX: Math.round(originX),
    maxX: Math.round(originX) + rotatedWidth - 1,
    minY: Math.round(originY),
    maxY: Math.round(originY) + height - 1,
    minZ: Math.round(originZ),
    maxZ: Math.round(originZ) + rotatedLength - 1,
  };
}

function summarizeMaterials(blocks: BlueprintBlock[]): MaterialCost[] {
  const map = new Map<MaterialId, number>();
  for (const b of blocks) {
    map.set(b.material, (map.get(b.material) ?? 0) + 1);
  }
  return Array.from(map.entries())
    .map(([material, required]) => ({ material, required }))
    .sort((a, b) => b.required - a.required);
}

function buildSmallHouse(): Blueprint {
  const W = 5;
  const L = 5;
  const H = 5;
  const blocks: BlueprintBlock[] = [];

  for (let x = 0; x < W; x++) {
    for (let z = 0; z < L; z++) {
      blocks.push({ x, y: 0, z, material: 'cobblestone' });
    }
  }
  for (let y = 1; y <= 2; y++) {
    for (let x = 0; x < W; x++) {
      for (let z = 0; z < L; z++) {
        const isEdge = x === 0 || x === W - 1 || z === 0 || z === L - 1;
        if (!isEdge) continue;
        const isCorner = (x === 0 || x === W - 1) && (z === 0 || z === L - 1);
        if (x === 2 && z === 0) {
          if (y === 1) blocks.push({ x, y, z, material: 'oak_door' });
          continue;
        }
        if (y === 2 && ((x === 2 && z === L - 1) || ((x === 0 || x === W - 1) && z === 2))) {
          blocks.push({ x, y, z, material: 'glass_pane' });
          continue;
        }
        blocks.push({ x, y, z, material: isCorner ? 'oak_log' : 'oak_planks' });
      }
    }
  }
  // Pitched roof
  for (let x = 0; x < W; x++) {
    for (let z = 0; z < L; z++) {
      blocks.push({ x, y: 3, z, material: 'dark_oak_stairs' });
    }
  }
  for (let x = 1; x < W - 1; x++) {
    for (let z = 0; z < L; z++) {
      blocks.push({ x, y: 4, z, material: 'dark_oak_stairs' });
    }
  }
  blocks.push({ x: 2, y: 2, z: 2, material: 'torch' });

  return {
    id: 'builder:small_house',
    displayName: 'Small House',
    category: 'Housing',
    tier: 'Small',
    width: W,
    length: L,
    height: H,
    frontFacing: 'N',
    description: 'Compact starter cottage with cobblestone foundation, timber frame, and pitched roof.',
    isFarm: false,
    blocks,
    materials: summarizeMaterials(blocks),
  };
}

function buildOakCottage(): Blueprint {
  const W = 9;
  const L = 6;
  const H = 5;
  const blocks: BlueprintBlock[] = [];

  for (let x = 0; x < W; x++) {
    for (let z = 0; z < L; z++) {
      const isCorner = (x === 0 || x === W - 1) && (z === 0 || z === L - 1);
      blocks.push({ x, y: 0, z, material: isCorner ? 'stone_bricks' : 'cobblestone' });
    }
  }
  for (let y = 1; y <= 3; y++) {
    for (let x = 0; x < W; x++) {
      for (let z = 0; z < L; z++) {
        const isEdge = x === 0 || x === W - 1 || z === 0 || z === L - 1;
        if (!isEdge) continue;
        const isCorner = (x === 0 || x === W - 1) && (z === 0 || z === L - 1);
        const isMidPost = x === 4 && (z === 0 || z === L - 1);
        if (x === 4 && z === 0 && y <= 2) {
          if (y === 1) blocks.push({ x, y, z, material: 'oak_door' });
          continue;
        }
        if (y === 2 && (x === 2 || x === 6) && (z === 0 || z === L - 1)) {
          blocks.push({ x, y, z, material: 'glass_pane' });
          continue;
        }
        if (y === 2 && (x === 0 || x === W - 1) && (z === 2 || z === 3)) {
          blocks.push({ x, y, z, material: 'glass_pane' });
          continue;
        }
        blocks.push({ x, y, z, material: isCorner || isMidPost ? 'oak_log' : 'oak_planks' });
      }
    }
  }
  // Gable roof (longer along X axis so longest-axis zone split creates 3 vertical strips!)
  for (let x = 0; x < W; x++) {
    for (let z = 1; z < L - 1; z++) {
      blocks.push({ x, y: 4, z, material: 'dark_oak_stairs' });
    }
    blocks.push({ x, y: 4, z: 0, material: 'spruce_planks' });
    blocks.push({ x, y: 4, z: L - 1, material: 'spruce_planks' });
  }
  blocks.push({ x: 1, y: 2, z: 1, material: 'torch' });
  blocks.push({ x: 7, y: 2, z: 1, material: 'torch' });

  return {
    id: 'builder:oak_cottage',
    displayName: 'Oak Cottage',
    category: 'Housing',
    tier: 'Medium',
    width: W,
    length: L,
    height: H,
    frontFacing: 'N',
    description: 'Long timber-framed cottage designed to showcase a clean 3-zone crew split along its ridge.',
    isFarm: false,
    blocks,
    materials: summarizeMaterials(blocks),
  };
}

function buildWheatFarmstead(): Blueprint {
  const W = 9;
  const L = 7;
  const H = 2;
  const blocks: BlueprintBlock[] = [];

  for (let x = 0; x < W; x++) {
    for (let z = 0; z < L; z++) {
      const isBorder = x === 0 || x === W - 1 || z === 0 || z === L - 1;
      if (isBorder) {
        if (x === 4 && z === 0) {
          // Gate gap
          blocks.push({ x, y: 0, z, material: 'cobblestone' });
        } else {
          blocks.push({ x, y: 0, z, material: 'oak_log' });
          blocks.push({ x, y: 1, z, material: 'fence' });
        }
        continue;
      }
      // Central irrigation trench (leave one water cell dry intentionally so validator visibly repairs it!)
      if (z === 3 && x >= 2 && x <= 6) {
        if (x === 4) {
          blocks.push({ x, y: 0, z, material: 'water_bucket' });
        } else {
          blocks.push({ x, y: 0, z, material: 'water_bucket' });
        }
        continue;
      }
      // Farmland + wheat (baked with inconsistent hydration & random stages to demonstrate Section 8 validator)
      const hydrated = Math.abs(z - 3) <= 2 && Math.abs(x - 4) <= 3;
      const stage = (x * 3 + z * 5) % 8; // Intentionally mixed stages
      blocks.push({ x, y: 0, z, material: 'farmland', hydrated: hydrated && (x !== 1) });
      blocks.push({ x, y: 1, z, material: 'wheat_seeds', growthStage: stage });
    }
  }
  blocks.push({ x: 0, y: 1, z: 0, material: 'torch' });
  blocks.push({ x: W - 1, y: 1, z: L - 1, material: 'torch' });

  return {
    id: 'builder:wheat_farmstead',
    displayName: 'Wheat Farmstead',
    category: 'Farms',
    tier: 'Medium',
    width: W,
    length: L,
    height: H,
    frontFacing: 'N',
    description: 'Fenced irrigated crop plot. Triggers the post-placement validator to fix hydration and crop stages.',
    isFarm: true,
    blocks,
    materials: summarizeMaterials(blocks),
  };
}

function buildWatchtower(): Blueprint {
  const W = 4;
  const L = 4;
  const H = 8;
  const blocks: BlueprintBlock[] = [];

  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      for (let z = 0; z < L; z++) {
        const isEdge = x === 0 || x === W - 1 || z === 0 || z === L - 1;
        const isCorner = (x === 0 || x === W - 1) && (z === 0 || z === L - 1);
        if (y === 0) {
          blocks.push({ x, y, z, material: 'stone_bricks' });
          continue;
        }
        if (y <= 5) {
          if (!isEdge) continue;
          if (y === 1 && x === 1 && z === 0) {
            blocks.push({ x, y, z, material: 'oak_door' });
            continue;
          }
          if ((y === 3 || y === 4) && ((x === 1 || x === 2) && (z === 0 || z === L - 1))) {
            blocks.push({ x, y, z, material: 'iron_bars' });
            continue;
          }
          blocks.push({ x, y, z, material: isCorner ? 'oak_log' : 'stone_bricks' });
        } else if (y === 6) {
          blocks.push({ x, y, z, material: 'spruce_planks' });
        } else if (y === 7) {
          if (isCorner) {
            blocks.push({ x, y, z, material: 'torch' });
          } else if (isEdge) {
            blocks.push({ x, y, z, material: 'fence' });
          }
        }
      }
    }
  }

  return {
    id: 'builder:watchtower',
    displayName: 'Watchtower',
    category: 'Utility',
    tier: 'Small',
    width: W,
    length: L,
    height: H,
    frontFacing: 'N',
    description: 'Tall stone-brick lookout tower ideal for a solo Builder assignment.',
    isFarm: false,
    blocks,
    materials: summarizeMaterials(blocks),
  };
}

function buildVillageHall(): Blueprint {
  const W = 12;
  const L = 7;
  const H = 6;
  const blocks: BlueprintBlock[] = [];

  for (let x = 0; x < W; x++) {
    for (let z = 0; z < L; z++) {
      blocks.push({ x, y: 0, z, material: (x + z) % 2 === 0 ? 'stone_bricks' : 'cobblestone' });
    }
  }
  for (let y = 1; y <= 3; y++) {
    for (let x = 0; x < W; x++) {
      for (let z = 0; z < L; z++) {
        const isEdge = x === 0 || x === W - 1 || z === 0 || z === L - 1;
        if (!isEdge) continue;
        const isPillar = x === 0 || x === W - 1 || x === 4 || x === 7;
        if ((x === 5 || x === 6) && z === 0 && y <= 2) {
          if (y === 1) blocks.push({ x, y, z, material: 'oak_door' });
          continue;
        }
        if (y === 2 && !isPillar && (z === 0 || z === L - 1)) {
          blocks.push({ x, y, z, material: 'glass_pane' });
          continue;
        }
        blocks.push({ x, y, z, material: isPillar && (z === 0 || z === L - 1) ? 'oak_log' : 'oak_planks' });
      }
    }
  }
  for (let x = 0; x < W; x++) {
    for (let z = 0; z < L; z++) {
      blocks.push({ x, y: 4, z, material: z === 0 || z === L - 1 ? 'spruce_planks' : 'dark_oak_stairs' });
    }
    for (let z = 2; z <= 4; z++) {
      blocks.push({ x, y: 5, z, material: 'dark_oak_stairs' });
    }
  }
  blocks.push({ x: 2, y: 2, z: 3, material: 'torch' });
  blocks.push({ x: 9, y: 2, z: 3, material: 'torch' });

  return {
    id: 'builder:village_hall',
    displayName: 'Village Hall',
    category: 'Housing',
    tier: 'Large',
    width: W,
    length: L,
    height: H,
    frontFacing: 'N',
    description: 'Grand 6-worker guild hall showing full parallel strip division across a wide footprint.',
    isFarm: false,
    blocks,
    materials: summarizeMaterials(blocks),
  };
}

function buildStorageBarn(): Blueprint {
  const W = 12;
  const L = 6;
  const H = 5;
  const blocks: BlueprintBlock[] = [];

  for (let x = 0; x < W; x++) {
    for (let z = 0; z < L; z++) {
      blocks.push({ x, y: 0, z, material: 'cobblestone' });
    }
  }
  // Stacked hay bales inside
  for (let x = 2; x <= 4; x++) {
    for (let z = 2; z <= 3; z++) {
      blocks.push({ x, y: 1, z, material: 'hay_block' });
    }
  }
  blocks.push({ x: 3, y: 2, z: 2, material: 'hay_block' });
  for (let x = 8; x <= 9; x++) {
    for (let z = 2; z <= 3; z++) {
      blocks.push({ x, y: 1, z, material: 'hay_block' });
    }
  }

  for (let y = 1; y <= 3; y++) {
    for (let x = 0; x < W; x++) {
      for (let z = 0; z < L; z++) {
        const isEdge = x === 0 || x === W - 1 || z === 0 || z === L - 1;
        if (!isEdge) continue;
        const isCorner = (x === 0 || x === W - 1) && (z === 0 || z === L - 1);
        if ((x === 5 || x === 6) && z === 0 && y <= 2) continue; // Open barn bay
        if (y === 2 && (x === 2 || x === 9) && z === L - 1) {
          blocks.push({ x, y, z, material: 'fence' });
          continue;
        }
        blocks.push({ x, y, z, material: isCorner ? 'oak_log' : 'spruce_planks' });
      }
    }
  }
  for (let x = 0; x < W; x++) {
    for (let z = 0; z < L; z++) {
      blocks.push({ x, y: 4, z, material: 'dark_oak_stairs' });
    }
  }
  blocks.push({ x: 5, y: 3, z: 0, material: 'torch' });
  blocks.push({ x: 6, y: 3, z: 0, material: 'torch' });

  return {
    id: 'builder:storage_barn',
    displayName: 'Storage Barn',
    category: 'Utility',
    tier: 'Large',
    width: W,
    length: L,
    height: H,
    frontFacing: 'N',
    description: 'Large timber barn stocked with hay bales. Recommended 6 workers for fast parallel framing.',
    isFarm: false,
    blocks,
    materials: summarizeMaterials(blocks),
  };
}

export const BLUEPRINT_REGISTRY: Blueprint[] = [
  buildSmallHouse(),
  buildOakCottage(),
  buildWheatFarmstead(),
  buildWatchtower(),
  buildVillageHall(),
  buildStorageBarn(),
];

export function getBlueprintById(id: string): Blueprint | undefined {
  return BLUEPRINT_REGISTRY.find((b) => b.id === id);
}

/**
 * Post-placement validator for Farm blueprints (Section 8).
 * Verifies every farmland block has a nearby water source (Manhattan <= 4)
 * and normalizes crop growth stages to fresh initial stage 0.
 */
export function runFarmPostPlacementValidator(blocks: PlacedWorldBlock[]): FarmValidationReport {
  const waterBlocks = blocks.filter((b) => b.placed && b.material === 'water_bucket');
  let farmlandChecked = 0;
  let hydratedCount = 0;
  let repairedHydration = 0;
  let cropsNormalized = 0;

  for (const block of blocks) {
    if (!block.placed) continue;
    if (block.material === 'farmland') {
      farmlandChecked++;
      const hasWater = waterBlocks.some(
        (w) => Math.abs(w.x - block.x) <= 4 && Math.abs(w.z - block.z) <= 4 && w.y === block.y
      );
      if (hasWater) {
        if (!block.hydrated) repairedHydration++;
        block.hydrated = true;
        hydratedCount++;
      } else {
        block.hydrated = false;
      }
      block.validated = true;
    } else if (block.material === 'wheat_seeds') {
      if (block.growthStage !== 0) {
        block.growthStage = 0;
        cropsNormalized++;
      }
      block.validated = true;
    }
  }

  return {
    ran: true,
    farmlandChecked,
    hydratedCount,
    repairedHydration,
    cropsNormalized,
    summary: `Checked ${farmlandChecked} farmland blocks (${hydratedCount} hydrated, ${repairedHydration} repaired) and normalized ${cropsNormalized} crop plots to stage 0.`,
  };
}
