package net.buildermod.villager.state;

import net.minecraft.core.BlockPos;
import net.minecraft.core.Direction;
import net.minecraft.core.UUIDUtil;
import net.minecraft.world.level.levelgen.structure.BoundingBox;
import net.minecraft.world.level.storage.ValueInput;
import net.minecraft.world.level.storage.ValueOutput;
import org.jspecify.annotations.Nullable;

import java.util.UUID;

public final class BuilderData {
    public final BuilderInventory inventory = new BuilderInventory();
    @Nullable public UUID linkedLeaderUuid = null;
    @Nullable public UUID assignedPlayerUuid = null;
    @Nullable public UUID activeOrderId = null;
    @Nullable public String activeBlueprintId = null;
    @Nullable public BlockPos orderOrigin = null;
    public Direction orderFacing = Direction.NORTH;
    @Nullable public BoundingBox fullBox = null;
    @Nullable public BoundingBox assignedZone = null;
    @Nullable public BlockPos targetCenter = null;
    public boolean orderCreative = false;
    public BuildStateMachine buildState = BuildStateMachine.IDLE;
    public int retryCount = 0;
    public int placedIndex = 0;
    public int travelTicks = 0;

    public boolean isIdle() {
        return buildState == BuildStateMachine.IDLE && activeOrderId == null;
    }

    public void clearOrder() {
        activeOrderId = null;
        activeBlueprintId = null;
        orderOrigin = null;
        orderFacing = Direction.NORTH;
        fullBox = null;
        assignedZone = null;
        targetCenter = null;
        assignedPlayerUuid = null;
        orderCreative = false;
        buildState = BuildStateMachine.IDLE;
        retryCount = 0;
        placedIndex = 0;
        travelTicks = 0;
    }

    private static void writeBox(ValueOutput tag, String key, BoundingBox box) {
        ValueOutput b = tag.child(key);
        b.putInt("MinX", box.minX());
        b.putInt("MinY", box.minY());
        b.putInt("MinZ", box.minZ());
        b.putInt("MaxX", box.maxX());
        b.putInt("MaxY", box.maxY());
        b.putInt("MaxZ", box.maxZ());
    }

    @Nullable
    private static BoundingBox readBox(ValueInput tag, String key) {
        return tag.child(key).map(b -> new BoundingBox(
            b.getIntOr("MinX", 0),
            b.getIntOr("MinY", 0),
            b.getIntOr("MinZ", 0),
            b.getIntOr("MaxX", 0),
            b.getIntOr("MaxY", 0),
            b.getIntOr("MaxZ", 0)
        )).orElse(null);
    }

    public void writeData(ValueOutput output) {
        ValueOutput tag = output.child("BuilderModData");
        if (linkedLeaderUuid != null) tag.store("LinkedLeader", UUIDUtil.CODEC, linkedLeaderUuid);
        if (assignedPlayerUuid != null) tag.store("AssignedPlayer", UUIDUtil.CODEC, assignedPlayerUuid);
        if (activeOrderId != null) tag.store("ActiveOrder", UUIDUtil.CODEC, activeOrderId);
        if (activeBlueprintId != null) tag.putString("BlueprintId", activeBlueprintId);
        if (orderOrigin != null) {
            ValueOutput o = tag.child("Origin");
            o.putInt("X", orderOrigin.getX());
            o.putInt("Y", orderOrigin.getY());
            o.putInt("Z", orderOrigin.getZ());
        }
        tag.putString("Facing", orderFacing.getName());
        if (fullBox != null) writeBox(tag, "FullBox", fullBox);
        if (assignedZone != null) writeBox(tag, "Zone", assignedZone);
        tag.putBoolean("OrderCreative", orderCreative);
        tag.putString("BuildState", buildState.name());
        tag.putInt("RetryCount", retryCount);
        tag.putInt("PlacedIndex", placedIndex);
        tag.putInt("TravelTicks", travelTicks);
    }

    public void readData(ValueInput input) {
        input.child("BuilderModData").ifPresent(tag -> {
            linkedLeaderUuid = tag.read("LinkedLeader", UUIDUtil.CODEC).orElse(null);
            assignedPlayerUuid = tag.read("AssignedPlayer", UUIDUtil.CODEC).orElse(null);
            activeOrderId = tag.read("ActiveOrder", UUIDUtil.CODEC).orElse(null);
            activeBlueprintId = tag.getStringOr("BlueprintId", "");
            if (activeBlueprintId.isEmpty()) activeBlueprintId = null;
            orderOrigin = tag.child("Origin").map(o -> new BlockPos(
                o.getIntOr("X", 0), o.getIntOr("Y", 0), o.getIntOr("Z", 0)
            )).orElse(null);
            String faceStr = tag.getStringOr("Facing", "north");
            Direction parsed = Direction.byName(faceStr);
            orderFacing = (parsed != null && parsed.getAxis().isHorizontal()) ? parsed : Direction.NORTH;
            fullBox = readBox(tag, "FullBox");
            assignedZone = readBox(tag, "Zone");
            targetCenter = assignedZone != null ? assignedZone.getCenter() : null;
            orderCreative = tag.getBooleanOr("OrderCreative", false);
            buildState = BuildStateMachine.valueOf(tag.getStringOr("BuildState", "IDLE"));
            retryCount = tag.getIntOr("RetryCount", 0);
            placedIndex = tag.getIntOr("PlacedIndex", 0);
            travelTicks = tag.getIntOr("TravelTicks", 0);
        });
    }
}
