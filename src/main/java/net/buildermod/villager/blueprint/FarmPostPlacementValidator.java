package net.buildermod.villager.blueprint;

import net.minecraft.block.BlockState;
import net.minecraft.block.Blocks;
import net.minecraft.block.CropBlock;
import net.minecraft.block.FarmlandBlock;
import net.minecraft.server.world.ServerWorld;
import net.minecraft.util.math.BlockBox;
import net.minecraft.util.math.BlockPos;

public final class FarmPostPlacementValidator {
    private FarmPostPlacementValidator() {}

    public static void validateAndRepair(ServerWorld world, BlockBox box) {
        BlockPos.Mutable cursor = new BlockPos.Mutable();
        for (int x = box.getMinX(); x <= box.getMaxX(); x++) {
            for (int y = box.getMinY(); y <= box.getMaxY(); y++) {
                for (int z = box.getMinZ(); z <= box.getMaxZ(); z++) {
                    cursor.set(x, y, z);
                    BlockState state = world.getBlockState(cursor);
                    if (state.isOf(Blocks.FARMLAND)) {
                        boolean hydrated = hasNearbyWater(world, cursor);
                        world.setBlockState(cursor, state.with(FarmlandBlock.MOISTURE, hydrated ? 7 : 0), 3);
                    } else if (state.getBlock() instanceof CropBlock crop) {
                        world.setBlockState(cursor, crop.withAge(0), 3);
                    }
                }
            }
        }
    }

    private static boolean hasNearbyWater(ServerWorld world, BlockPos center) {
        for (BlockPos p : BlockPos.iterate(center.add(-4, 0, -4), center.add(4, 1, 4))) {
            if (world.getBlockState(p).isOf(Blocks.WATER)) {
                return true;
            }
        }
        return false;
    }
}
