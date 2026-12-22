package net.buildermod.villager.blueprint;

import net.minecraft.core.BlockPos;
import net.minecraft.core.Direction;
import net.minecraft.world.level.block.Rotation;
import net.minecraft.world.level.levelgen.structure.BoundingBox;

public final class RotationHelper {
    private RotationHelper() {}

    public static Rotation toRotation(Direction facing) {
        return switch (facing) {
            case EAST -> Rotation.CLOCKWISE_90;
            case SOUTH -> Rotation.CLOCKWISE_180;
            case WEST -> Rotation.COUNTERCLOCKWISE_90;
            default -> Rotation.NONE;
        };
    }

    /** Computes the effective rotation-adjusted footprint box used by validation, zone splitting, and placement. */
    public static BoundingBox computeBoundingBox(BlockPos origin, int width, int length, int height, Direction facing) {
        boolean swap = (facing == Direction.EAST || facing == Direction.WEST);
        int effX = swap ? length : width;
        int effZ = swap ? width : length;
        return new BoundingBox(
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
            case NORTH -> origin.offset(localX, localY, localZ);
            case SOUTH -> origin.offset(width - 1 - localX, localY, length - 1 - localZ);
            case EAST -> origin.offset(length - 1 - localZ, localY, localX);
            case WEST -> origin.offset(localZ, localY, width - 1 - localX);
            default -> origin.offset(localX, localY, localZ);
        };
    }
}
