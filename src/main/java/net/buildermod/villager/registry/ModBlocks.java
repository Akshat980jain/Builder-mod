package net.buildermod.villager.registry;

import net.fabricmc.fabric.api.itemgroup.v1.ItemGroupEvents;
import net.minecraft.block.AbstractBlock;
import net.minecraft.block.Block;
import net.minecraft.block.Blocks;
import net.minecraft.entity.player.PlayerEntity;
import net.minecraft.item.BlockItem;
import net.minecraft.item.Item;
import net.minecraft.item.ItemGroups;
import net.minecraft.item.ItemStack;
import net.minecraft.registry.Registries;
import net.minecraft.registry.Registry;
import net.minecraft.registry.RegistryKey;
import net.minecraft.registry.RegistryKeys;
import net.minecraft.sound.BlockSoundGroup;
import net.minecraft.util.Identifier;
import net.buildermod.villager.BuilderVillagerMod;
import net.buildermod.villager.item.BuilderGuideItem;

public final class ModBlocks {
    public static final RegistryKey<Block> WORKBENCH_KEY =
        RegistryKey.of(RegistryKeys.BLOCK, BuilderVillagerMod.id("builders_workbench"));
    public static final RegistryKey<Block> FOREMANS_DESK_KEY =
        RegistryKey.of(RegistryKeys.BLOCK, BuilderVillagerMod.id("foremans_desk"));

    public static final Block BUILDERS_WORKBENCH = Registry.register(
        Registries.BLOCK,
        WORKBENCH_KEY,
        new Block(AbstractBlock.Settings.copy(Blocks.CRAFTING_TABLE)
            .registryKey(WORKBENCH_KEY)
            .strength(2.5f)
            .nonOpaque()
            .sounds(BlockSoundGroup.WOOD))
    );

    public static final Block FOREMANS_DESK = Registry.register(
        Registries.BLOCK,
        FOREMANS_DESK_KEY,
        new Block(AbstractBlock.Settings.copy(Blocks.LECTERN)
            .registryKey(FOREMANS_DESK_KEY)
            .strength(2.8f)
            .nonOpaque()
            .sounds(BlockSoundGroup.WOOD))
    );

    public static final Item BUILDERS_WORKBENCH_ITEM = registerBlockItem("builders_workbench", BUILDERS_WORKBENCH);
    public static final Item FOREMANS_DESK_ITEM = registerBlockItem("foremans_desk", FOREMANS_DESK);

    public static final RegistryKey<Item> GUIDE_BOOK_KEY =
        RegistryKey.of(RegistryKeys.ITEM, BuilderVillagerMod.id("builder_guide"));
    public static final Item BUILDER_GUIDE_BOOK = Registry.register(
        Registries.ITEM,
        GUIDE_BOOK_KEY,
        new BuilderGuideItem(new Item.Settings().registryKey(GUIDE_BOOK_KEY).maxCount(1))
    );

    private static Item registerBlockItem(String name, Block block) {
        RegistryKey<Item> key = RegistryKey.of(RegistryKeys.ITEM, BuilderVillagerMod.id(name));
        return Registry.register(Registries.ITEM, key, new BlockItem(block, new Item.Settings().registryKey(key)));
    }

    public static void grantGuideBookOnce(PlayerEntity player) {
        if (player.getCommandTags().contains("builder_guide_granted")) {
            return;
        }
        player.addCommandTag("builder_guide_granted");
        ItemStack book = new ItemStack(BUILDER_GUIDE_BOOK);
        if (!player.getInventory().insertStack(book)) {
            player.dropItem(book, false);
        }
    }

    public static void register() {
        ItemGroupEvents.modifyEntriesEvent(ItemGroups.FUNCTIONAL).register(entries -> {
            entries.add(BUILDERS_WORKBENCH_ITEM);
            entries.add(FOREMANS_DESK_ITEM);
        });
        ItemGroupEvents.modifyEntriesEvent(ItemGroups.TOOLS).register(entries -> entries.add(BUILDER_GUIDE_BOOK));
    }
}
