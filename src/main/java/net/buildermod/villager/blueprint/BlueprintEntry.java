package net.buildermod.villager.blueprint;

import net.minecraft.core.Direction;
import net.minecraft.resources.Identifier;
import net.minecraft.world.item.Item;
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
