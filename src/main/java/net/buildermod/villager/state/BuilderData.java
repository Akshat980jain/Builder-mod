package net.buildermod.villager.state;

import net.minecraft.nbt.NbtCompound;
import net.minecraft.util.math.BlockBox;
import net.minecraft.util.math.BlockPos;
import org.jetbrains.annotations.Nullable;

import java.util.UUID;

public final class BuilderData {
    public final BuilderInventory inventory = new BuilderInventory();
    @Nullable public UUID linkedLeaderUuid = null;
    @Nullable public UUID assignedPlayerUuid = null;
    @Nullable public UUID activeOrderId = null;
    @Nullable public BlockBox assignedZone = null;
    @Nullable public BlockPos targetCenter = null;
    public BuildStateMachine buildState = BuildStateMachine.IDLE;
    public int retryCount = 0;
    public int placedIndex = 0;

    public boolean isIdle() {
        return buildState == BuildStateMachine.IDLE && activeOrderId == null;
    }

    public void writeNbt(NbtCompound root) {
        NbtCompound tag = new NbtCompound();
        if (linkedLeaderUuid != null) tag.putUuid("LinkedLeader", linkedLeaderUuid);
        if (assignedPlayerUuid != null) tag.putUuid("AssignedPlayer", assignedPlayerUuid);
        if (activeOrderId != null) tag.putUuid("ActiveOrder", activeOrderId);
        tag.putString("BuildState", buildState.name());
        tag.putInt("RetryCount", retryCount);
        tag.putInt("PlacedIndex", placedIndex);
        root.put("BuilderModData", tag);
    }

    public void readNbt(NbtCompound root) {
        if (!root.contains("BuilderModData")) return;
        NbtCompound tag = root.getCompound("BuilderModData").orElse(new NbtCompound());
        linkedLeaderUuid = tag.getUuid("LinkedLeader").orElse(null);
        assignedPlayerUuid = tag.getUuid("AssignedPlayer").orElse(null);
        activeOrderId = tag.getUuid("ActiveOrder").orElse(null);
        buildState = BuildStateMachine.valueOf(tag.getString("BuildState").orElse("IDLE"));
        retryCount = tag.getInt("RetryCount").orElse(0);
        placedIndex = tag.getInt("PlacedIndex").orElse(0);
    }
}
