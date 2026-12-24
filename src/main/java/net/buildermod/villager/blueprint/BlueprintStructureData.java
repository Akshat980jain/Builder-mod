package net.buildermod.villager.blueprint;

import net.minecraft.core.BlockPos;
import net.minecraft.core.Direction;
import net.minecraft.world.item.Item;
import net.minecraft.world.item.Items;
import net.minecraft.world.level.block.Blocks;
import net.minecraft.world.level.block.DoorBlock;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.level.block.state.properties.DoubleBlockHalf;
import net.minecraft.world.level.levelgen.structure.BoundingBox;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;

public final class BlueprintStructureData {
    public record PlacedBlock(BlockPos worldPos, BlockState state, Item requiredItem, int localY) {}

    private BlueprintStructureData() {}

    public static List<PlacedBlock> buildZonePlacements(
        BlueprintEntry bp,
        BlockPos origin,
        Direction facing,
        BoundingBox zone
    ) {
        List<RawBlock> raw = switch (bp.id().getPath()) {
            case "small_house" -> smallHouse();
            case "oak_cottage" -> oakCottage();
            case "wheat_farmstead" -> wheatFarmstead();
            case "watchtower" -> watchtower();
            case "village_hall" -> villageHall();
            case "storage_barn" -> storageBarn();
            default -> smallHouse();
        };

        List<PlacedBlock> result = new ArrayList<>();
        for (RawBlock rb : raw) {
            BlockPos worldPos = RotationHelper.transformLocalOffset(
                origin, rb.x, rb.y, rb.z, bp.width(), bp.length(), facing
            );
            if (zone != null && !zone.isInside(worldPos)) continue;
            BlockState state = rb.state;
            if (state.getBlock() instanceof DoorBlock) {
                state = state.setValue(DoorBlock.FACING, facing).setValue(DoorBlock.HALF, DoubleBlockHalf.LOWER);
            }
            result.add(new PlacedBlock(worldPos, state, rb.item, rb.y));
        }

        // Bottom-up order ensures floors precede walls, farmland precedes wheat, and doors have solid ground.
        result.sort(Comparator.comparingInt(PlacedBlock::localY)
            .thenComparingInt(p -> p.worldPos().getZ())
            .thenComparingInt(p -> p.worldPos().getX()));
        return result;
    }

    private record RawBlock(int x, int y, int z, BlockState state, Item item) {}

    private static RawBlock b(int x, int y, int z, BlockState state, Item item) {
        return new RawBlock(x, y, z, state, item);
    }

    private static List<RawBlock> smallHouse() {
        int W = 5, L = 5;
        List<RawBlock> list = new ArrayList<>();
        for (int x = 0; x < W; x++) {
            for (int z = 0; z < L; z++) {
                list.add(b(x, 0, z, Blocks.COBBLESTONE.defaultBlockState(), Items.COBBLESTONE));
            }
        }
        for (int y = 1; y <= 2; y++) {
            for (int x = 0; x < W; x++) {
                for (int z = 0; z < L; z++) {
                    boolean edge = x == 0 || x == W - 1 || z == 0 || z == L - 1;
                    if (!edge) continue;
                    boolean corner = (x == 0 || x == W - 1) && (z == 0 || z == L - 1);
                    if (x == 2 && z == 0) {
                        if (y == 1) list.add(b(x, y, z, Blocks.OAK_DOOR.defaultBlockState(), Items.OAK_DOOR));
                        continue;
                    }
                    if (y == 2 && ((x == 2 && z == L - 1) || ((x == 0 || x == W - 1) && z == 2))) {
                        list.add(b(x, y, z, Blocks.GLASS_PANE.defaultBlockState(), Items.GLASS_PANE));
                        continue;
                    }
                    list.add(corner
                        ? b(x, y, z, Blocks.OAK_LOG.defaultBlockState(), Items.OAK_LOG)
                        : b(x, y, z, Blocks.OAK_PLANKS.defaultBlockState(), Items.OAK_PLANKS));
                }
            }
        }
        for (int x = 0; x < W; x++) {
            for (int z = 0; z < L; z++) {
                list.add(b(x, 3, z, Blocks.DARK_OAK_STAIRS.defaultBlockState(), Items.DARK_OAK_STAIRS));
            }
        }
        for (int x = 1; x < W - 1; x++) {
            for (int z = 0; z < L; z++) {
                list.add(b(x, 4, z, Blocks.DARK_OAK_STAIRS.defaultBlockState(), Items.DARK_OAK_STAIRS));
            }
        }
        list.add(b(2, 2, 2, Blocks.TORCH.defaultBlockState(), Items.TORCH));
        return list;
    }

    private static List<RawBlock> oakCottage() {
        int W = 9, L = 6;
        List<RawBlock> list = new ArrayList<>();
        for (int x = 0; x < W; x++) {
            for (int z = 0; z < L; z++) {
                boolean corner = (x == 0 || x == W - 1) && (z == 0 || z == L - 1);
                list.add(corner
                    ? b(x, 0, z, Blocks.STONE_BRICKS.defaultBlockState(), Items.STONE_BRICKS)
                    : b(x, 0, z, Blocks.COBBLESTONE.defaultBlockState(), Items.COBBLESTONE));
            }
        }
        for (int y = 1; y <= 3; y++) {
            for (int x = 0; x < W; x++) {
                for (int z = 0; z < L; z++) {
                    boolean edge = x == 0 || x == W - 1 || z == 0 || z == L - 1;
                    if (!edge) continue;
                    boolean corner = (x == 0 || x == W - 1) && (z == 0 || z == L - 1);
                    boolean midPost = x == 4 && (z == 0 || z == L - 1);
                    if (x == 4 && z == 0 && y <= 2) {
                        if (y == 1) list.add(b(x, y, z, Blocks.OAK_DOOR.defaultBlockState(), Items.OAK_DOOR));
                        continue;
                    }
                    if (y == 2 && (x == 2 || x == 6) && (z == 0 || z == L - 1)) {
                        list.add(b(x, y, z, Blocks.GLASS_PANE.defaultBlockState(), Items.GLASS_PANE));
                        continue;
                    }
                    if (y == 2 && (x == 0 || x == W - 1) && (z == 2 || z == 3)) {
                        list.add(b(x, y, z, Blocks.GLASS_PANE.defaultBlockState(), Items.GLASS_PANE));
                        continue;
                    }
                    list.add(corner || midPost
                        ? b(x, y, z, Blocks.OAK_LOG.defaultBlockState(), Items.OAK_LOG)
                        : b(x, y, z, Blocks.OAK_PLANKS.defaultBlockState(), Items.OAK_PLANKS));
                }
            }
        }
        for (int x = 0; x < W; x++) {
            for (int z = 1; z < L - 1; z++) {
                list.add(b(x, 4, z, Blocks.DARK_OAK_STAIRS.defaultBlockState(), Items.DARK_OAK_STAIRS));
            }
            list.add(b(x, 4, 0, Blocks.SPRUCE_PLANKS.defaultBlockState(), Items.SPRUCE_PLANKS));
            list.add(b(x, 4, L - 1, Blocks.SPRUCE_PLANKS.defaultBlockState(), Items.SPRUCE_PLANKS));
        }
        list.add(b(1, 2, 1, Blocks.TORCH.defaultBlockState(), Items.TORCH));
        list.add(b(7, 2, 1, Blocks.TORCH.defaultBlockState(), Items.TORCH));
        return list;
    }

    private static List<RawBlock> wheatFarmstead() {
        int W = 9, L = 7;
        List<RawBlock> list = new ArrayList<>();
        for (int x = 0; x < W; x++) {
            for (int z = 0; z < L; z++) {
                boolean border = x == 0 || x == W - 1 || z == 0 || z == L - 1;
                if (border) {
                    if (x == 4 && z == 0) {
                        list.add(b(x, 0, z, Blocks.COBBLESTONE.defaultBlockState(), Items.COBBLESTONE));
                    } else {
                        list.add(b(x, 0, z, Blocks.OAK_LOG.defaultBlockState(), Items.OAK_LOG));
                        list.add(b(x, 1, z, Blocks.OAK_FENCE.defaultBlockState(), Items.OAK_FENCE));
                    }
                    continue;
                }
                if (z == 3 && x >= 2 && x <= 6) {
                    list.add(b(x, 0, z, Blocks.WATER.defaultBlockState(), Items.WATER_BUCKET));
                    continue;
                }
                list.add(b(x, 0, z, Blocks.FARMLAND.defaultBlockState(), Items.FARMLAND));
                list.add(b(x, 1, z, Blocks.WHEAT.defaultBlockState(), Items.WHEAT_SEEDS));
            }
        }
        list.add(b(0, 1, 0, Blocks.TORCH.defaultBlockState(), Items.TORCH));
        list.add(b(W - 1, 1, L - 1, Blocks.TORCH.defaultBlockState(), Items.TORCH));
        return list;
    }

    private static List<RawBlock> watchtower() {
        int W = 4, L = 4, H = 8;
        List<RawBlock> list = new ArrayList<>();
        for (int y = 0; y < H; y++) {
            for (int x = 0; x < W; x++) {
                for (int z = 0; z < L; z++) {
                    boolean edge = x == 0 || x == W - 1 || z == 0 || z == L - 1;
                    boolean corner = (x == 0 || x == W - 1) && (z == 0 || z == L - 1);
                    if (y == 0) {
                        list.add(b(x, y, z, Blocks.STONE_BRICKS.defaultBlockState(), Items.STONE_BRICKS));
                    } else if (y <= 5) {
                        if (!edge) continue;
                        if (y == 1 && x == 1 && z == 0) {
                            list.add(b(x, y, z, Blocks.OAK_DOOR.defaultBlockState(), Items.OAK_DOOR));
                            continue;
                        }
                        if ((y == 3 || y == 4) && (x == 1 || x == 2) && (z == 0 || z == L - 1)) {
                            list.add(b(x, y, z, Blocks.IRON_BARS.defaultBlockState(), Items.IRON_BARS));
                            continue;
                        }
                        list.add(corner
                            ? b(x, y, z, Blocks.OAK_LOG.defaultBlockState(), Items.OAK_LOG)
                            : b(x, y, z, Blocks.STONE_BRICKS.defaultBlockState(), Items.STONE_BRICKS));
                    } else if (y == 6) {
                        list.add(b(x, y, z, Blocks.SPRUCE_PLANKS.defaultBlockState(), Items.SPRUCE_PLANKS));
                    } else {
                        if (corner) {
                            list.add(b(x, y, z, Blocks.TORCH.defaultBlockState(), Items.TORCH));
                        } else if (edge) {
                            list.add(b(x, y, z, Blocks.OAK_FENCE.defaultBlockState(), Items.OAK_FENCE));
                        }
                    }
                }
            }
        }
        return list;
    }

    private static List<RawBlock> villageHall() {
        int W = 12, L = 7;
        List<RawBlock> list = new ArrayList<>();
        for (int x = 0; x < W; x++) {
            for (int z = 0; z < L; z++) {
                list.add((x + z) % 2 == 0
                    ? b(x, 0, z, Blocks.STONE_BRICKS.defaultBlockState(), Items.STONE_BRICKS)
                    : b(x, 0, z, Blocks.COBBLESTONE.defaultBlockState(), Items.COBBLESTONE));
            }
        }
        for (int y = 1; y <= 3; y++) {
            for (int x = 0; x < W; x++) {
                for (int z = 0; z < L; z++) {
                    boolean edge = x == 0 || x == W - 1 || z == 0 || z == L - 1;
                    if (!edge) continue;
                    boolean pillar = x == 0 || x == W - 1 || x == 4 || x == 7;
                    if ((x == 5 || x == 6) && z == 0 && y <= 2) {
                        if (y == 1) list.add(b(x, y, z, Blocks.OAK_DOOR.defaultBlockState(), Items.OAK_DOOR));
                        continue;
                    }
                    if (y == 2 && !pillar && (z == 0 || z == L - 1)) {
                        list.add(b(x, y, z, Blocks.GLASS_PANE.defaultBlockState(), Items.GLASS_PANE));
                        continue;
                    }
                    list.add(pillar && (z == 0 || z == L - 1)
                        ? b(x, y, z, Blocks.OAK_LOG.defaultBlockState(), Items.OAK_LOG)
                        : b(x, y, z, Blocks.OAK_PLANKS.defaultBlockState(), Items.OAK_PLANKS));
                }
            }
        }
        for (int x = 0; x < W; x++) {
            for (int z = 0; z < L; z++) {
                list.add(z == 0 || z == L - 1
                    ? b(x, 4, z, Blocks.SPRUCE_PLANKS.defaultBlockState(), Items.SPRUCE_PLANKS)
                    : b(x, 4, z, Blocks.DARK_OAK_STAIRS.defaultBlockState(), Items.DARK_OAK_STAIRS));
            }
            for (int z = 2; z <= 4; z++) {
                list.add(b(x, 5, z, Blocks.DARK_OAK_STAIRS.defaultBlockState(), Items.DARK_OAK_STAIRS));
            }
        }
        list.add(b(2, 2, 3, Blocks.TORCH.defaultBlockState(), Items.TORCH));
        list.add(b(9, 2, 3, Blocks.TORCH.defaultBlockState(), Items.TORCH));
        return list;
    }

    private static List<RawBlock> storageBarn() {
        int W = 12, L = 6;
        List<RawBlock> list = new ArrayList<>();
        for (int x = 0; x < W; x++) {
            for (int z = 0; z < L; z++) {
                list.add(b(x, 0, z, Blocks.COBBLESTONE.defaultBlockState(), Items.COBBLESTONE));
            }
        }
        for (int x = 2; x <= 4; x++) {
            for (int z = 2; z <= 3; z++) {
                list.add(b(x, 1, z, Blocks.HAY_BLOCK.defaultBlockState(), Items.HAY_BLOCK));
            }
        }
        list.add(b(3, 2, 2, Blocks.HAY_BLOCK.defaultBlockState(), Items.HAY_BLOCK));
        for (int x = 8; x <= 9; x++) {
            for (int z = 2; z <= 3; z++) {
                list.add(b(x, 1, z, Blocks.HAY_BLOCK.defaultBlockState(), Items.HAY_BLOCK));
            }
        }
        for (int y = 1; y <= 3; y++) {
            for (int x = 0; x < W; x++) {
                for (int z = 0; z < L; z++) {
                    boolean edge = x == 0 || x == W - 1 || z == 0 || z == L - 1;
                    if (!edge) continue;
                    boolean corner = (x == 0 || x == W - 1) && (z == 0 || z == L - 1);
                    if ((x == 5 || x == 6) && z == 0 && y <= 2) continue;
                    if (y == 2 && (x == 2 || x == 9) && z == L - 1) {
                        list.add(b(x, y, z, Blocks.OAK_FENCE.defaultBlockState(), Items.OAK_FENCE));
                        continue;
                    }
                    list.add(corner
                        ? b(x, y, z, Blocks.OAK_LOG.defaultBlockState(), Items.OAK_LOG)
                        : b(x, y, z, Blocks.SPRUCE_PLANKS.defaultBlockState(), Items.SPRUCE_PLANKS));
                }
            }
        }
        for (int x = 0; x < W; x++) {
            for (int z = 0; z < L; z++) {
                list.add(b(x, 4, z, Blocks.DARK_OAK_STAIRS.defaultBlockState(), Items.DARK_OAK_STAIRS));
            }
        }
        list.add(b(5, 3, 0, Blocks.TORCH.defaultBlockState(), Items.TORCH));
        list.add(b(6, 3, 0, Blocks.TORCH.defaultBlockState(), Items.TORCH));
        return list;
    }
}
