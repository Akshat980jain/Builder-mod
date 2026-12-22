package net.buildermod.villager.registry;

import net.fabricmc.fabric.api.creativetab.v1.CreativeModeTabEvents;
import net.minecraft.core.BlockPos;
import net.minecraft.core.Registry;
import net.minecraft.core.registries.BuiltInRegistries;
import net.minecraft.core.registries.Registries;
import net.minecraft.resources.ResourceKey;
import net.minecraft.world.entity.LivingEntity;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.item.BlockItem;
import net.minecraft.world.item.CreativeModeTabs;
import net.minecraft.world.item.Item;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.level.Level;
import net.minecraft.world.level.block.Block;
import net.minecraft.world.level.block.Blocks;
import net.minecraft.world.level.block.SoundType;
import net.minecraft.world.level.block.state.BlockBehaviour;
import net.minecraft.world.level.block.state.BlockState;
import org.jspecify.annotations.Nullable;
import net.buildermod.villager.BuilderVillagerMod;
import net.buildermod.villager.item.BuilderGuideItem;

public final class ModBlocks {
    public static final ResourceKey<Block> WORKBENCH_KEY =
        ResourceKey.create(Registries.BLOCK, BuilderVillagerMod.id("builders_workbench"));
    public static final ResourceKey<Block> FOREMANS_DESK_KEY =
        ResourceKey.create(Registries.BLOCK, BuilderVillagerMod.id("foremans_desk"));

    public static final Block BUILDERS_WORKBENCH = Registry.register(
        BuiltInRegistries.BLOCK,
        WORKBENCH_KEY,
        new Block(BlockBehaviour.Properties.ofFullCopy(Blocks.CRAFTING_TABLE)
            .setId(WORKBENCH_KEY)
            .strength(2.5f)
            .noOcclusion()
            .sound(SoundType.WOOD)) {
            @Override
            public void setPlacedBy(Level level, BlockPos pos, BlockState state, @Nullable LivingEntity placer, ItemStack stack) {
                super.setPlacedBy(level, pos, state, placer, stack);
                if (!level.isClientSide() && placer instanceof Player player) {
                    grantGuideBookOnce(player);
                }
            }
        }
    );

    public static final Block FOREMANS_DESK = Registry.register(
        BuiltInRegistries.BLOCK,
        FOREMANS_DESK_KEY,
        new Block(BlockBehaviour.Properties.ofFullCopy(Blocks.LECTERN)
            .setId(FOREMANS_DESK_KEY)
            .strength(2.8f)
            .noOcclusion()
            .sound(SoundType.WOOD))
    );

    public static final Item BUILDERS_WORKBENCH_ITEM = registerBlockItem("builders_workbench", BUILDERS_WORKBENCH);
    public static final Item FOREMANS_DESK_ITEM = registerBlockItem("foremans_desk", FOREMANS_DESK);

    public static final ResourceKey<Item> GUIDE_BOOK_KEY =
        ResourceKey.create(Registries.ITEM, BuilderVillagerMod.id("builder_guide"));
    public static final Item BUILDER_GUIDE_BOOK = Registry.register(
        BuiltInRegistries.ITEM,
        GUIDE_BOOK_KEY,
        new BuilderGuideItem(new Item.Properties().setId(GUIDE_BOOK_KEY).stacksTo(1))
    );

    private static Item registerBlockItem(String name, Block block) {
        ResourceKey<Item> key = ResourceKey.create(Registries.ITEM, BuilderVillagerMod.id(name));
        return Registry.register(
            BuiltInRegistries.ITEM,
            key,
            new BlockItem(block, new Item.Properties().useBlockDescriptionPrefix().setId(key))
        );
    }

    public static void grantGuideBookOnce(Player player) {
        if (!player.addTag("builder_guide_granted")) {
            return;
        }
        ItemStack book = new ItemStack(BUILDER_GUIDE_BOOK);
        if (!player.getInventory().add(book)) {
            player.drop(book, false);
        }
    }

    public static void register() {
        CreativeModeTabEvents.modifyOutputEvent(CreativeModeTabs.FUNCTIONAL_BLOCKS).register(output -> {
            output.accept(BUILDERS_WORKBENCH_ITEM);
            output.accept(FOREMANS_DESK_ITEM);
        });
        CreativeModeTabEvents.modifyOutputEvent(CreativeModeTabs.TOOLS_AND_UTILITIES).register(output ->
            output.accept(BUILDER_GUIDE_BOOK)
        );
    }
}
