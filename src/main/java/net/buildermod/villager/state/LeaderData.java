package net.buildermod.villager.state;

import net.minecraft.item.Item;
import net.minecraft.nbt.NbtCompound;
import net.minecraft.nbt.NbtList;
import org.jetbrains.annotations.Nullable;
import net.buildermod.villager.BuilderVillagerMod;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

public final class LeaderData {
    public final BuilderInventory inventory = new BuilderInventory();
    public final List<UUID> roster = new ArrayList<>();
    public final Map<Item, Integer> reservedPool = new LinkedHashMap<>();
    @Nullable public UUID assignedPlayerUuid = null;
    @Nullable public UUID activeOrderId = null;
    public boolean orderPaused = false;

    public boolean canRecruit() {
        return roster.size() < BuilderVillagerMod.ROSTER_CAP;
    }

    public boolean consumeFromPool(Item item) {
        int have = reservedPool.getOrDefault(item, 0);
        if (have <= 0) return false;
        reservedPool.put(item, have - 1);
        return true;
    }

    public void writeNbt(NbtCompound root) {
        NbtCompound tag = new NbtCompound();
        NbtList list = new NbtList();
        for (UUID id : roster) {
            NbtCompound entry = new NbtCompound();
            entry.putUuid("Id", id);
            list.add(entry);
        }
        tag.put("Roster", list);
        if (assignedPlayerUuid != null) tag.putUuid("AssignedPlayer", assignedPlayerUuid);
        if (activeOrderId != null) tag.putUuid("ActiveOrder", activeOrderId);
        tag.putBoolean("OrderPaused", orderPaused);
        root.put("LeaderModData", tag);
    }

    public void readNbt(NbtCompound root) {
        if (!root.contains("LeaderModData")) return;
        NbtCompound tag = root.getCompound("LeaderModData").orElse(new NbtCompound());
        roster.clear();
        NbtList list = tag.getList("Roster").orElse(new NbtList());
        for (int i = 0; i < list.size(); i++) {
            list.getCompound(i).flatMap(c -> c.getUuid("Id")).ifPresent(roster::add);
        }
        assignedPlayerUuid = tag.getUuid("AssignedPlayer").orElse(null);
        activeOrderId = tag.getUuid("ActiveOrder").orElse(null);
        orderPaused = tag.getBoolean("OrderPaused").orElse(false);
    }
}
