package net.buildermod.villager.blueprint;

import net.minecraft.core.BlockPos;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.world.level.block.Blocks;
import net.minecraft.world.level.block.CropBlock;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.level.block.state.properties.BlockStateProperties;
import net.minecraft.world.level.levelgen.structure.BoundingBox;

public final class FarmPostPlacementValidator {
    private FarmPostPlacementValidator() {}

    public static void validateAndRepair(ServerLevel level, BoundingBox box) {
        BlockPos.MutableBlockPos cursor = new BlockPos.MutableBlockPos();
        for (int x = box.minX(); x <= box.maxX(); x++) {
            for (int y = box.minY(); y <= box.maxY(); y++) {
                for (int z = box.minZ(); z <= box.maxZ(); z++) {
                    cursor.set(x, y, z);
                    BlockState state = level.getBlockState(cursor);
                    if (state.is(Blocks.FARMLAND)) {
                        boolean hydrated = hasNearbyWater(level, cursor);
                        level.setBlock(cursor, state.setValue(BlockStateProperties.MOISTURE, hydrated ? 7 : 0), 3);
                    } else if (state.getBlock() instanceof CropBlock crop) {
                        level.setBlock(cursor, crop.getStateForAge(0), 3);
                    }
                }
            }
        }
    }

    private static boolean hasNearbyWater(ServerLevel level, BlockPos center) {
        for (BlockPos p : BlockPos.betweenClosed(center.offset(-4, 0, -4), center.offset(4, 1, 4))) {
            if (level.getBlockState(p).is(Blocks.WATER)) {
                return true;
            }
        }
        return false;
    }
}
