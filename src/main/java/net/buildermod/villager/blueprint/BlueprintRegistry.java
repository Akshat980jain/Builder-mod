package net.buildermod.villager.blueprint;

import net.minecraft.core.Direction;
import net.minecraft.resources.Identifier;
import net.minecraft.world.item.Items;
import net.buildermod.villager.BuilderVillagerMod;

import java.util.Collection;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Optional;

public final class BlueprintRegistry {
    private static final Map<Identifier, BlueprintEntry> ENTRIES = new LinkedHashMap<>();

    public static void register(BlueprintEntry entry) {
        ENTRIES.put(entry.id(), entry);
    }

    public static Optional<BlueprintEntry> get(Identifier id) {
        return Optional.ofNullable(ENTRIES.get(id));
    }

    public static Collection<BlueprintEntry> all() {
        return ENTRIES.values();
    }

    public static void registerDefaults() {
        ENTRIES.clear();

        register(new BlueprintEntry(
            BuilderVillagerMod.id("small_house"),
            "Small House", "Housing", BlueprintTier.SMALL,
            BuilderVillagerMod.id("housing/small_house"),
            5, 5, 5, Direction.NORTH, false,
            Map.of(Items.COBBLESTONE, 25, Items.OAK_PLANKS, 19, Items.OAK_LOG, 8,
                   Items.DARK_OAK_STAIRS, 40, Items.GLASS_PANE, 3, Items.OAK_DOOR, 1, Items.TORCH, 1)
        ));

        register(new BlueprintEntry(
            BuilderVillagerMod.id("oak_cottage"),
            "Oak Cottage", "Housing", BlueprintTier.MEDIUM,
            BuilderVillagerMod.id("housing/oak_cottage"),
            9, 6, 5, Direction.NORTH, false,
            Map.of(Items.OAK_PLANKS, 52, Items.COBBLESTONE, 50, Items.DARK_OAK_STAIRS, 36,
                   Items.SPRUCE_PLANKS, 18, Items.OAK_LOG, 16, Items.GLASS_PANE, 8,
                   Items.STONE_BRICKS, 4, Items.TORCH, 2, Items.OAK_DOOR, 1)
        ));

        register(new BlueprintEntry(
            BuilderVillagerMod.id("wheat_farmstead"),
            "Wheat Farmstead", "Farms", BlueprintTier.MEDIUM,
            BuilderVillagerMod.id("farms/wheat_farmstead"),
            9, 7, 2, Direction.NORTH, true,
            Map.of(Items.FARMLAND, 30, Items.WHEAT_SEEDS, 30, Items.OAK_LOG, 27,
                   Items.OAK_FENCE, 27, Items.WATER_BUCKET, 5, Items.TORCH, 2, Items.COBBLESTONE, 1)
        ));

        register(new BlueprintEntry(
            BuilderVillagerMod.id("watchtower"),
            "Watchtower", "Utility", BlueprintTier.SMALL,
            BuilderVillagerMod.id("utility/watchtower"),
            4, 4, 8, Direction.NORTH, false,
            Map.of(Items.STONE_BRICKS, 47, Items.OAK_LOG, 20, Items.SPRUCE_PLANKS, 16,
                   Items.IRON_BARS, 8, Items.OAK_FENCE, 8, Items.TORCH, 4, Items.OAK_DOOR, 1)
        ));

        register(new BlueprintEntry(
            BuilderVillagerMod.id("village_hall"),
            "Village Hall", "Housing", BlueprintTier.LARGE,
            BuilderVillagerMod.id("housing/village_hall"),
            12, 7, 6, Direction.NORTH, false,
            Map.of(Items.DARK_OAK_STAIRS, 96, Items.OAK_PLANKS, 60, Items.STONE_BRICKS, 42,
                   Items.COBBLESTONE, 42, Items.OAK_LOG, 24, Items.SPRUCE_PLANKS, 24,
                   Items.GLASS_PANE, 14, Items.OAK_DOOR, 2, Items.TORCH, 2)
        ));

        register(new BlueprintEntry(
            BuilderVillagerMod.id("storage_barn"),
            "Storage Barn", "Utility", BlueprintTier.LARGE,
            BuilderVillagerMod.id("utility/storage_barn"),
            12, 6, 5, Direction.NORTH, false,
            Map.of(Items.SPRUCE_PLANKS, 78, Items.COBBLESTONE, 72, Items.DARK_OAK_STAIRS, 72,
                   Items.OAK_LOG, 12, Items.HAY_BLOCK, 11, Items.OAK_FENCE, 2, Items.TORCH, 2)
        ));
    }
}
