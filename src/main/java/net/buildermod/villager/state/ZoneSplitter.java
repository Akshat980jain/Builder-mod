package net.buildermod.villager.state;

import net.minecraft.world.level.levelgen.structure.BoundingBox;
import java.util.ArrayList;
import java.util.List;

public final class ZoneSplitter {
    private ZoneSplitter() {}

    public static List<BoundingBox> splitLongestAxis(BoundingBox box, int workerCount) {
        int count = Math.max(1, workerCount);
        int sizeX = box.getXSpan();
        int sizeZ = box.getZSpan();
        boolean alongX = sizeX >= sizeZ;
        int span = alongX ? sizeX : sizeZ;
        int zonesCount = Math.min(count, span);

        List<BoundingBox> zones = new ArrayList<>(zonesCount);
        for (int i = 0; i < zonesCount; i++) {
            int start = (i * span) / zonesCount;
            int end = ((i + 1) * span) / zonesCount - 1;
            if (alongX) {
                zones.add(new BoundingBox(
                    box.minX() + start, box.minY(), box.minZ(),
                    box.minX() + end, box.maxY(), box.maxZ()
                ));
            } else {
                zones.add(new BoundingBox(
                    box.minX(), box.minY(), box.minZ() + start,
                    box.maxX(), box.maxY(), box.minZ() + end
                ));
            }
        }
        return zones;
    }
}
