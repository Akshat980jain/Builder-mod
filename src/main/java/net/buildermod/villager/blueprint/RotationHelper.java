package net.buildermod.villager.blueprint;

import net.minecraft.util.BlockRotation;
import net.minecraft.util.math.BlockBox;
import net.minecraft.util.math.BlockPos;
import net.minecraft.util.math.Direction;

public final class RotationHelper {
    private RotationHelper() {}

    public static BlockRotation toBlockRotation(Direction facing) {
        return switch (facing) {
            case EAST -> BlockRotation.CLOCKWISE_90;
            case SOUTH -> BlockRotation.CLOCKWISE_180;
            case WEST -> BlockRotation.COUNTERCLOCKWISE_90;
            default -> BlockRotation.NONE;
        };
    }

    /** Computes the effective rotation-adjusted footprint box used by validation, zone splitting, and placement. */
    public static BlockBox computeBoundingBox(BlockPos origin, int width, int length, int height, Direction facing) {
        boolean swap = (facing == Direction.EAST || facing == Direction.WEST);
        int effX = swap ? length : width;
        int effZ = swap ? width : length;
        return new BlockBox(
            origin.getX(),
            origin.getY(),
            origin.getZ(),
            origin.getX() + effX - 1,
            origin.getY() + height - 1,
            origin.getZ() + effZ - 1
        );
    }

    public static BlockPos transformLocalOffset(BlockPos origin, int localX, int localY, int localZ, int width, int length, Direction facing) {
        return switch (facing) {
            case NORTH -> origin.add(localX, localY, localZ);
            case SOUTH -> origin.add(width - 1 - localX, localY, length - 1 - localZ);
            case EAST -> origin.add(length - 1 - localZ, localY, localX);
            case WEST -> origin.add(localZ, localY, width - 1 - localX);
            default -> origin.add(localX, localY, localZ);
        };
    }
}
