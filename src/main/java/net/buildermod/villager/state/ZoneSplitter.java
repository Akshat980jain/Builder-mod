package net.buildermod.villager.state;

import net.minecraft.util.math.BlockBox;
import java.util.ArrayList;
import java.util.List;

public final class ZoneSplitter {
    private ZoneSplitter() {}

    public static List<BlockBox> splitLongestAxis(BlockBox box, int workerCount) {
        int count = Math.max(1, workerCount);
        int sizeX = box.getBlockCountX();
        int sizeZ = box.getBlockCountZ();
        boolean alongX = sizeX >= sizeZ;
        int span = alongX ? sizeX : sizeZ;
        int zonesCount = Math.min(count, span);

        List<BlockBox> zones = new ArrayList<>(zonesCount);
        for (int i = 0; i < zonesCount; i++) {
            int start = (i * span) / zonesCount;
            int end = ((i + 1) * span) / zonesCount - 1;
            if (alongX) {
                zones.add(new BlockBox(
                    box.getMinX() + start, box.getMinY(), box.getMinZ(),
                    box.getMinX() + end, box.getMaxY(), box.getMaxZ()
                ));
            } else {
                zones.add(new BlockBox(
                    box.getMinX(), box.getMinY(), box.getMinZ() + start,
                    box.getMaxX(), box.getMaxY(), box.getMinZ() + end
                ));
            }
        }
        return zones;
    }
}
