package net.buildermod.villager.state;

import net.minecraft.core.UUIDUtil;
import net.minecraft.world.item.Item;
import net.minecraft.world.level.storage.ValueInput;
import net.minecraft.world.level.storage.ValueOutput;
import org.jspecify.annotations.Nullable;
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

    public void writeData(ValueOutput output) {
        ValueOutput tag = output.child("LeaderModData");
        tag.store("Roster", UUIDUtil.CODEC.listOf(), new ArrayList<>(roster));
        if (assignedPlayerUuid != null) tag.store("AssignedPlayer", UUIDUtil.CODEC, assignedPlayerUuid);
        if (activeOrderId != null) tag.store("ActiveOrder", UUIDUtil.CODEC, activeOrderId);
        tag.putBoolean("OrderPaused", orderPaused);
        inventory.writeItems(tag.child("Inventory"));
    }

    public void readData(ValueInput input) {
        input.child("LeaderModData").ifPresent(tag -> {
            roster.clear();
            tag.read("Roster", UUIDUtil.CODEC.listOf()).ifPresent(roster::addAll);
            assignedPlayerUuid = tag.read("AssignedPlayer", UUIDUtil.CODEC).orElse(null);
            activeOrderId = tag.read("ActiveOrder", UUIDUtil.CODEC).orElse(null);
            orderPaused = tag.getBooleanOr("OrderPaused", false);
            tag.child("Inventory").ifPresent(inventory::readItems);
        });
    }
}
