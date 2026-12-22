package net.buildermod.villager.state;

import net.minecraft.world.SimpleContainer;
import net.minecraft.world.item.Item;
import net.minecraft.world.item.ItemStack;
import net.buildermod.villager.blueprint.BlueprintEntry;

import java.util.LinkedHashMap;
import java.util.Map;

public class BuilderInventory extends SimpleContainer {
    public BuilderInventory() {
        super(27);
    }

    /** Rejects any item not required by the selected blueprint (Section 3). */
    public boolean canDepositForBlueprint(ItemStack stack, BlueprintEntry blueprint) {
        if (stack.isEmpty() || blueprint == null) return false;
        return blueprint.materialCosts().containsKey(stack.getItem());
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
