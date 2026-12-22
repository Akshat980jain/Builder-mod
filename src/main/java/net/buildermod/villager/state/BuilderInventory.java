package net.buildermod.villager.state;

import net.minecraft.core.BlockPos;
import net.minecraft.core.NonNullList;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.world.ContainerHelper;
import net.minecraft.world.SimpleContainer;
import net.minecraft.world.entity.item.ItemEntity;
import net.minecraft.world.item.Item;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.level.storage.ValueInput;
import net.minecraft.world.level.storage.ValueOutput;
import net.buildermod.villager.blueprint.BlueprintEntry;

import java.util.LinkedHashMap;
import java.util.Map;

public class BuilderInventory extends SimpleContainer {
    public static final int STORAGE_SIZE = 27;

    public BuilderInventory() {
        super(STORAGE_SIZE);
    }

    /** Rejects any item not required by the selected blueprint (Section 3). */
    public boolean canDepositForBlueprint(ItemStack stack, BlueprintEntry blueprint) {
        if (stack.isEmpty() || blueprint == null) return false;
        return blueprint.materialCosts().containsKey(stack.getItem());
    }

    public int getOccupiedSlotCount() {
        int used = 0;
        for (int i = 0; i < getContainerSize(); i++) {
            if (!getItem(i).isEmpty()) used++;
        }
        return used;
    }

    public boolean isFull() {
        return getOccupiedSlotCount() >= getContainerSize();
    }

    /**
     * Inserts items into matching partial stacks first, then empty slots.
     * Returns any leftover stack that did not fit so callers can keep or drop overflow safely.
     */
    public ItemStack addItemWithOverflow(ItemStack stack) {
        if (stack.isEmpty()) return ItemStack.EMPTY;
        return addItem(stack.copy());
    }

    /** Drops every item currently stored in the 27-slot container and clears it. */
    public void dropAll(ServerLevel level, BlockPos pos) {
        for (int i = 0; i < getContainerSize(); i++) {
            ItemStack s = getItem(i);
            if (!s.isEmpty()) {
                level.addFreshEntity(new ItemEntity(level, pos.getX() + 0.5, pos.getY() + 0.5, pos.getZ() + 0.5, s.copy()));
                setItem(i, ItemStack.EMPTY);
            }
        }
        setChanged();
    }

    public void writeItems(ValueOutput output) {
        NonNullList<ItemStack> items = NonNullList.withSize(getContainerSize(), ItemStack.EMPTY);
        for (int i = 0; i < getContainerSize(); i++) {
            items.set(i, getItem(i));
        }
        ContainerHelper.saveAllItems(output, items);
    }

    public void readItems(ValueInput input) {
        NonNullList<ItemStack> items = NonNullList.withSize(getContainerSize(), ItemStack.EMPTY);
        ContainerHelper.loadAllItems(input, items);
        for (int i = 0; i < getContainerSize(); i++) {
            setItem(i, items.get(i));
        }
    }

    public int countItem(Item item) {
        int total = 0;
        for (int i = 0; i < getContainerSize(); i++) {
            ItemStack s = getItem(i);
            if (!s.isEmpty() && s.is(item)) total += s.getCount();
        }
        return total;
    }

    /** Returns capped deposited amounts so checklist never displays above 100% (Flaw 6 fix). */
    public Map<Item, Integer> computeCappedChecklist(BlueprintEntry blueprint) {
        Map<Item, Integer> result = new LinkedHashMap<>();
        for (var entry : blueprint.materialCosts().entrySet()) {
            int raw = countItem(entry.getKey());
            result.put(entry.getKey(), Math.min(raw, entry.getValue()));
        }
        return result;
    }

    public boolean isChecklistComplete(BlueprintEntry blueprint) {
        for (var entry : blueprint.materialCosts().entrySet()) {
            if (countItem(entry.getKey()) < entry.getValue()) return false;
        }
        return true;
    }

    public Map<Item, Integer> reserveRequired(BlueprintEntry blueprint) {
        Map<Item, Integer> reserved = new LinkedHashMap<>();
        for (var entry : blueprint.materialCosts().entrySet()) {
            int remaining = entry.getValue();
            for (int i = 0; i < getContainerSize() && remaining > 0; i++) {
                ItemStack s = getItem(i);
                if (!s.isEmpty() && s.is(entry.getKey())) {
                    int take = Math.min(remaining, s.getCount());
                    s.shrink(take);
                    remaining -= take;
                }
            }
            reserved.put(entry.getKey(), entry.getValue() - remaining);
        }
        setChanged();
        return reserved;
    }
}
