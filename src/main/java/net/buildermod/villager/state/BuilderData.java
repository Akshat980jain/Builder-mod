package net.buildermod.villager.state;

import net.minecraft.core.BlockPos;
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
    @Nullable public BoundingBox assignedZone = null;
    @Nullable public BlockPos targetCenter = null;
    public BuildStateMachine buildState = BuildStateMachine.IDLE;
    public int retryCount = 0;
    public int placedIndex = 0;

    public boolean isIdle() {
        return buildState == BuildStateMachine.IDLE && activeOrderId == null;
    }

    public void writeData(ValueOutput output) {
        ValueOutput tag = output.child("BuilderModData");
        if (linkedLeaderUuid != null) tag.store("LinkedLeader", UUIDUtil.CODEC, linkedLeaderUuid);
        if (assignedPlayerUuid != null) tag.store("AssignedPlayer", UUIDUtil.CODEC, assignedPlayerUuid);
        if (activeOrderId != null) tag.store("ActiveOrder", UUIDUtil.CODEC, activeOrderId);
        tag.putString("BuildState", buildState.name());
        tag.putInt("RetryCount", retryCount);
        tag.putInt("PlacedIndex", placedIndex);
    }

    public void readData(ValueInput input) {
        input.child("BuilderModData").ifPresent(tag -> {
            linkedLeaderUuid = tag.read("LinkedLeader", UUIDUtil.CODEC).orElse(null);
            assignedPlayerUuid = tag.read("AssignedPlayer", UUIDUtil.CODEC).orElse(null);
            activeOrderId = tag.read("ActiveOrder", UUIDUtil.CODEC).orElse(null);
            buildState = BuildStateMachine.valueOf(tag.getStringOr("BuildState", "IDLE"));
            retryCount = tag.getIntOr("RetryCount", 0);
            placedIndex = tag.getIntOr("PlacedIndex", 0);
        });
    }
}
