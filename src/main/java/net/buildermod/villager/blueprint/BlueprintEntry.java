package net.buildermod.villager.blueprint;

import net.minecraft.item.Item;
import net.minecraft.util.Identifier;
import net.minecraft.util.math.Direction;
import java.util.Map;

public record BlueprintEntry(
    Identifier id,
    String displayName,
    String category,
    BlueprintTier tier,
    Identifier structureTemplate,
    int width,
    int length,
    int height,
    Direction frontFacing,
    boolean isFarm,
    Map<Item, Integer> materialCosts
) {
    public int recommendedWorkers() {
        return tier.getRecommendedWorkers();
    }
}
