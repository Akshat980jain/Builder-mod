import { ModBundleOptions, ModFileEntry } from './types';

const PKG = 'net.buildermod.villager';
const BASE = 'src/main/java/net/buildermod/villager';

export function buildJavaFiles(opts: ModBundleOptions): ModFileEntry[] {
  return [
    {
      path: `${BASE}/BuilderVillagerMod.java`,
      language: 'java',
      category: 'Entrypoints & Registry',
      description: 'Main Fabric mod entrypoint: registers blocks, POIs, Builder & Leader professions, networking payloads, and blueprints.',
      content: `package ${PKG};

import net.fabricmc.api.ModInitializer;
import net.fabricmc.fabric.api.event.lifecycle.v1.ServerLifecycleEvents;
import net.fabricmc.fabric.api.event.player.UseBlockCallback;
import net.fabricmc.fabric.api.event.player.UseEntityCallback;
import net.fabricmc.fabric.api.menu.v1.ExtendedMenuProvider;
import net.minecraft.network.chat.Component;
import net.minecraft.resources.Identifier;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.world.InteractionHand;
import net.minecraft.world.InteractionResult;
import net.minecraft.world.entity.npc.villager.Villager;
import net.minecraft.world.entity.player.Inventory;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.inventory.AbstractContainerMenu;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import ${PKG}.blueprint.BlueprintRegistry;
import ${PKG}.gui.BuildOrderScreenHandler;
import ${PKG}.net.ModPayloads;
import ${PKG}.registry.ModBlocks;
import ${PKG}.registry.ModProfessions;
import ${PKG}.registry.ModScreenHandlers;
import ${PKG}.state.BuilderInventory;
import ${PKG}.state.ReservationManager;
import ${PKG}.state.VillagerAccessor;

public final class BuilderVillagerMod implements ModInitializer {
    public static final String MOD_ID = "${opts.modId}";
    public static final Logger LOGGER = LoggerFactory.getLogger(MOD_ID);

    public static final int ROSTER_CAP = ${opts.rosterCap};
    public static final double MAX_ORDER_RANGE = ${opts.maxOrderRange}.0;
    public static final double MAX_WORKER_TRAVEL_RANGE = ${opts.maxWorkerTravelRange}.0;
    public static final int BLOCKS_PER_TICK = ${opts.blocksPerTick};
    public static final int MAX_BUILD_RETRIES = 4;

    public static Identifier id(String path) {
        return Identifier.fromNamespaceAndPath(MOD_ID, path);
    }

    @Override
    public void onInitialize() {
        LOGGER.info("Initializing Builder Villager Mod (${opts.mcVersion} / Fabric ${opts.fabricLoaderVersion})");
        ModBlocks.register();
        ModProfessions.register();
        ModScreenHandlers.register();
        ModPayloads.registerServer();
        BlueprintRegistry.registerDefaults();

        ServerLifecycleEvents.SERVER_STOPPING.register(server -> ReservationManager.clearAll());

        // Auto-grant the Builder Guide Book on first Builder's Workbench interaction
        UseBlockCallback.EVENT.register((player, level, hand, hitResult) -> {
            if (!level.isClientSide() && level.getBlockState(hitResult.getBlockPos()).is(ModBlocks.BUILDERS_WORKBENCH)) {
                ModBlocks.grantGuideBookOnce(player);
            }
            return InteractionResult.PASS;
        });

        // Only the Foreman (Leader) opens the command panel; Builders take orders through a Foreman.
        UseEntityCallback.EVENT.register((player, level, hand, entity, hitResult) -> {
            if (player.isSpectator() || hand != InteractionHand.MAIN_HAND || !(entity instanceof Villager villager)) {
                return InteractionResult.PASS;
            }
            boolean isLeader = villager.getVillagerData().profession().is(ModProfessions.LEADER_KEY);
            boolean isBuilder = villager.getVillagerData().profession().is(ModProfessions.BUILDER_KEY);
            if (!isLeader && !isBuilder) {
                return InteractionResult.PASS;
            }
            if (isBuilder) {
                if (!level.isClientSide() && player instanceof ServerPlayer serverPlayer) {
                    serverPlayer.sendSystemMessage(Component.literal(
                        "Builders take orders from a Foreman. Right-click a Foreman to manage builds and materials."
                    ));
                }
                return InteractionResult.SUCCESS;
            }
            if (!level.isClientSide() && player instanceof ServerPlayer serverPlayer) {
                VillagerAccessor accessor = (VillagerAccessor) villager;
                BuilderInventory targetInv = accessor.builderMod$getLeaderData().inventory;
                Component title = Component.literal("Foreman's Command Panel");
                int entityId = villager.getId();
                serverPlayer.openMenu(new ExtendedMenuProvider<ModScreenHandlers.OpenPayload>() {
                    @Override
                    public ModScreenHandlers.OpenPayload getScreenOpeningData(ServerPlayer sp) {
                        return new ModScreenHandlers.OpenPayload(entityId, true);
                    }

                    @Override
                    public Component getDisplayName() {
                        return title;
                    }

                    @Override
                    public AbstractContainerMenu createMenu(int syncId, Inventory playerInv, Player p) {
                        return new BuildOrderScreenHandler(syncId, playerInv, targetInv, entityId, true);
                    }
                });
            }
            return InteractionResult.SUCCESS;
        });
    }
}
`,
    },
    {
      path: `${BASE}/BuilderVillagerClient.java`,
      language: 'java',
      category: 'Entrypoints & Registry',
      description: 'Client entrypoint registering the unified Build-Order Screen and native Builder Guide Book opener.',
      content: `package ${PKG};

import net.fabricmc.api.ClientModInitializer;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.screens.MenuScreens;
import ${PKG}.gui.BuildOrderScreen;
import ${PKG}.gui.BuilderGuideScreen;
import ${PKG}.item.BuilderGuideItem;
import ${PKG}.net.ModPayloads;
import ${PKG}.registry.ModScreenHandlers;

public final class BuilderVillagerClient implements ClientModInitializer {
    @Override
    public void onInitializeClient() {
        MenuScreens.register(ModScreenHandlers.BUILD_ORDER_HANDLER, BuildOrderScreen::new);
        BuilderGuideItem.clientOpener = () -> Minecraft.getInstance().gui.setScreen(new BuilderGuideScreen());
        ModPayloads.registerClient();
    }
}
`,
    },
    {
      path: `${BASE}/registry/ModBlocks.java`,
      language: 'java',
      category: 'Entrypoints & Registry',
      description: 'Registers Builder’s Workbench, Foreman’s Desk job-site blocks, and the dedicated Builder Guide Book item.',
      content: `package ${PKG}.registry;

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
import ${PKG}.BuilderVillagerMod;
import ${PKG}.item.BuilderGuideItem;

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
`,
    },
    {
      path: `${BASE}/registry/ModProfessions.java`,
      language: 'java',
      category: 'Entrypoints & Registry',
      description: 'Registers distinct Builder and Leader (Foreman) villager professions and POIs (max claimants = 1).',
      content: `package ${PKG}.registry;

import com.google.common.collect.ImmutableSet;
import it.unimi.dsi.fastutil.ints.Int2ObjectMaps;
import net.fabricmc.fabric.api.object.builder.v1.world.poi.PoiHelper;
import net.minecraft.core.Registry;
import net.minecraft.core.registries.BuiltInRegistries;
import net.minecraft.core.registries.Registries;
import net.minecraft.network.chat.Component;
import net.minecraft.resources.ResourceKey;
import net.minecraft.sounds.SoundEvents;
import net.minecraft.world.entity.ai.village.poi.PoiType;
import net.minecraft.world.entity.npc.villager.VillagerProfession;
import ${PKG}.BuilderVillagerMod;

public final class ModProfessions {
    public static final ResourceKey<PoiType> BUILDER_POI_KEY =
        ResourceKey.create(Registries.POINT_OF_INTEREST_TYPE, BuilderVillagerMod.id("builder_poi"));
    public static final ResourceKey<PoiType> LEADER_POI_KEY =
        ResourceKey.create(Registries.POINT_OF_INTEREST_TYPE, BuilderVillagerMod.id("leader_poi"));

    public static PoiType BUILDER_POI;
    public static PoiType LEADER_POI;

    public static final ResourceKey<VillagerProfession> BUILDER_KEY =
        ResourceKey.create(Registries.VILLAGER_PROFESSION, BuilderVillagerMod.id("builder"));
    public static final ResourceKey<VillagerProfession> LEADER_KEY =
        ResourceKey.create(Registries.VILLAGER_PROFESSION, BuilderVillagerMod.id("leader"));

    public static VillagerProfession BUILDER;
    public static VillagerProfession LEADER;

    public static void register() {
        // Max tickets = 1, validRange = 1 (vanilla workstation convention; AcquirePoi scans 48 blocks)
        BUILDER_POI = PoiHelper.register(
            BuilderVillagerMod.id("builder_poi"),
            1, 1,
            ModBlocks.BUILDERS_WORKBENCH
        );
        LEADER_POI = PoiHelper.register(
            BuilderVillagerMod.id("leader_poi"),
            1, 1,
            ModBlocks.FOREMANS_DESK
        );

        BUILDER = Registry.register(
            BuiltInRegistries.VILLAGER_PROFESSION,
            BUILDER_KEY,
            new VillagerProfession(
                Component.translatable("entity.minecraft.villager.builder_villager.builder"),
                holder -> holder.is(BUILDER_POI_KEY),
                holder -> holder.is(BUILDER_POI_KEY),
                ImmutableSet.of(),
                ImmutableSet.of(),
                SoundEvents.VILLAGER_WORK_TOOLSMITH,
                Int2ObjectMaps.emptyMap()
            )
        );

        LEADER = Registry.register(
            BuiltInRegistries.VILLAGER_PROFESSION,
            LEADER_KEY,
            new VillagerProfession(
                Component.translatable("entity.minecraft.villager.builder_villager.leader"),
                holder -> holder.is(LEADER_POI_KEY),
                holder -> holder.is(LEADER_POI_KEY),
                ImmutableSet.of(),
                ImmutableSet.of(),
                SoundEvents.VILLAGER_WORK_CARTOGRAPHER,
                Int2ObjectMaps.emptyMap()
            )
        );
    }
}
`,
    },
    {
      path: `${BASE}/registry/ModScreenHandlers.java`,
      language: 'java',
      category: 'Entrypoints & Registry',
      description: 'Registers the unified Build-Order MenuType shared by both solo Builders and Leaders.',
      content: `package ${PKG}.registry;

import net.fabricmc.fabric.api.menu.v1.ExtendedMenuType;
import net.minecraft.core.Registry;
import net.minecraft.core.registries.BuiltInRegistries;
import net.minecraft.network.RegistryFriendlyByteBuf;
import net.minecraft.network.codec.ByteBufCodecs;
import net.minecraft.network.codec.StreamCodec;
import net.minecraft.world.inventory.MenuType;
import ${PKG}.BuilderVillagerMod;
import ${PKG}.gui.BuildOrderScreenHandler;

public final class ModScreenHandlers {
    public record OpenPayload(int entityId, boolean isLeader) {
        public static final StreamCodec<RegistryFriendlyByteBuf, OpenPayload> STREAM_CODEC = StreamCodec.composite(
            ByteBufCodecs.VAR_INT, OpenPayload::entityId,
            ByteBufCodecs.BOOL, OpenPayload::isLeader,
            OpenPayload::new
        );
    }

    public static MenuType<BuildOrderScreenHandler> BUILD_ORDER_HANDLER;

    public static void register() {
        BUILD_ORDER_HANDLER = Registry.register(
            BuiltInRegistries.MENU,
            BuilderVillagerMod.id("build_order"),
            new ExtendedMenuType<>(BuildOrderScreenHandler::new, OpenPayload.STREAM_CODEC)
        );
    }
}
`,
    },
    {
      path: `${BASE}/blueprint/BlueprintTier.java`,
      language: 'java',
      category: 'Blueprints & Rotation',
      description: 'Static tier-to-recommended-worker lookup table (Small=1, Medium=3, Large=6).',
      content: `package ${PKG}.blueprint;

public enum BlueprintTier {
    SMALL(1),
    MEDIUM(3),
    LARGE(6);

    private final int recommendedWorkers;

    BlueprintTier(int recommendedWorkers) {
        this.recommendedWorkers = recommendedWorkers;
    }

    public int getRecommendedWorkers() {
        return recommendedWorkers;
    }
}
`,
    },
    {
      path: `${BASE}/blueprint/BlueprintEntry.java`,
      language: 'java',
      category: 'Blueprints & Rotation',
      description: 'Immutable Blueprint Registry record with category, tier, footprint, facing, materials, and optional farm flag.',
      content: `package ${PKG}.blueprint;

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
`,
    },
    {
      path: `${BASE}/blueprint/BlueprintRegistry.java`,
      language: 'java',
      category: 'Blueprints & Rotation',
      description: 'Central data-driven registry holding all 6 buildable structures across Housing, Farms, and Utility.',
      content: `package ${PKG}.blueprint;

import net.minecraft.core.Direction;
import net.minecraft.resources.Identifier;
import net.minecraft.world.item.Items;
import ${PKG}.BuilderVillagerMod;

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
`,
    },
    {
      path: `${BASE}/blueprint/BlueprintStructureData.java`,
      language: 'java',
      category: 'Blueprints & Rotation',
      description: 'Real bottom-up voxel placement generator for all 6 blueprints matching the web studio preview, with rotation and zone filtering.',
      content: `package ${PKG}.blueprint;

import net.minecraft.core.BlockPos;
import net.minecraft.core.Direction;
import net.minecraft.world.item.Item;
import net.minecraft.world.item.Items;
import net.minecraft.world.level.block.Blocks;
import net.minecraft.world.level.block.DoorBlock;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.level.block.state.properties.DoubleBlockHalf;
import net.minecraft.world.level.levelgen.structure.BoundingBox;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;

public final class BlueprintStructureData {
    public record PlacedBlock(BlockPos worldPos, BlockState state, Item requiredItem, int localY) {}

    private BlueprintStructureData() {}

    public static List<PlacedBlock> buildZonePlacements(
        BlueprintEntry bp,
        BlockPos origin,
        Direction facing,
        BoundingBox zone
    ) {
        List<RawBlock> raw = switch (bp.id().getPath()) {
            case "small_house" -> smallHouse();
            case "oak_cottage" -> oakCottage();
            case "wheat_farmstead" -> wheatFarmstead();
            case "watchtower" -> watchtower();
            case "village_hall" -> villageHall();
            case "storage_barn" -> storageBarn();
            default -> smallHouse();
        };

        List<PlacedBlock> result = new ArrayList<>();
        for (RawBlock rb : raw) {
            BlockPos worldPos = RotationHelper.transformLocalOffset(
                origin, rb.x, rb.y, rb.z, bp.width(), bp.length(), facing
            );
            if (zone != null && !zone.isInside(worldPos)) continue;
            BlockState state = rb.state;
            if (state.getBlock() instanceof DoorBlock) {
                state = state.setValue(DoorBlock.FACING, facing).setValue(DoorBlock.HALF, DoubleBlockHalf.LOWER);
            }
            result.add(new PlacedBlock(worldPos, state, rb.item, rb.y));
        }

        // Bottom-up order ensures floors precede walls, farmland precedes wheat, and doors have solid ground.
        result.sort(Comparator.comparingInt(PlacedBlock::localY)
            .thenComparingInt(p -> p.worldPos().getZ())
            .thenComparingInt(p -> p.worldPos().getX()));
        return result;
    }

    private record RawBlock(int x, int y, int z, BlockState state, Item item) {}

    private static RawBlock b(int x, int y, int z, BlockState state, Item item) {
        return new RawBlock(x, y, z, state, item);
    }

    private static List<RawBlock> smallHouse() {
        int W = 5, L = 5;
        List<RawBlock> list = new ArrayList<>();
        for (int x = 0; x < W; x++) {
            for (int z = 0; z < L; z++) {
                list.add(b(x, 0, z, Blocks.COBBLESTONE.defaultBlockState(), Items.COBBLESTONE));
            }
        }
        for (int y = 1; y <= 2; y++) {
            for (int x = 0; x < W; x++) {
                for (int z = 0; z < L; z++) {
                    boolean edge = x == 0 || x == W - 1 || z == 0 || z == L - 1;
                    if (!edge) continue;
                    boolean corner = (x == 0 || x == W - 1) && (z == 0 || z == L - 1);
                    if (x == 2 && z == 0) {
                        if (y == 1) list.add(b(x, y, z, Blocks.OAK_DOOR.defaultBlockState(), Items.OAK_DOOR));
                        continue;
                    }
                    if (y == 2 && ((x == 2 && z == L - 1) || ((x == 0 || x == W - 1) && z == 2))) {
                        list.add(b(x, y, z, Blocks.GLASS_PANE.defaultBlockState(), Items.GLASS_PANE));
                        continue;
                    }
                    list.add(corner
                        ? b(x, y, z, Blocks.OAK_LOG.defaultBlockState(), Items.OAK_LOG)
                        : b(x, y, z, Blocks.OAK_PLANKS.defaultBlockState(), Items.OAK_PLANKS));
                }
            }
        }
        for (int x = 0; x < W; x++) {
            for (int z = 0; z < L; z++) {
                list.add(b(x, 3, z, Blocks.DARK_OAK_STAIRS.defaultBlockState(), Items.DARK_OAK_STAIRS));
            }
        }
        for (int x = 1; x < W - 1; x++) {
            for (int z = 0; z < L; z++) {
                list.add(b(x, 4, z, Blocks.DARK_OAK_STAIRS.defaultBlockState(), Items.DARK_OAK_STAIRS));
            }
        }
        list.add(b(2, 2, 2, Blocks.TORCH.defaultBlockState(), Items.TORCH));
        return list;
    }

    private static List<RawBlock> oakCottage() {
        int W = 9, L = 6;
        List<RawBlock> list = new ArrayList<>();
        for (int x = 0; x < W; x++) {
            for (int z = 0; z < L; z++) {
                boolean corner = (x == 0 || x == W - 1) && (z == 0 || z == L - 1);
                list.add(corner
                    ? b(x, 0, z, Blocks.STONE_BRICKS.defaultBlockState(), Items.STONE_BRICKS)
                    : b(x, 0, z, Blocks.COBBLESTONE.defaultBlockState(), Items.COBBLESTONE));
            }
        }
        for (int y = 1; y <= 3; y++) {
            for (int x = 0; x < W; x++) {
                for (int z = 0; z < L; z++) {
                    boolean edge = x == 0 || x == W - 1 || z == 0 || z == L - 1;
                    if (!edge) continue;
                    boolean corner = (x == 0 || x == W - 1) && (z == 0 || z == L - 1);
                    boolean midPost = x == 4 && (z == 0 || z == L - 1);
                    if (x == 4 && z == 0 && y <= 2) {
                        if (y == 1) list.add(b(x, y, z, Blocks.OAK_DOOR.defaultBlockState(), Items.OAK_DOOR));
                        continue;
                    }
                    if (y == 2 && (x == 2 || x == 6) && (z == 0 || z == L - 1)) {
                        list.add(b(x, y, z, Blocks.GLASS_PANE.defaultBlockState(), Items.GLASS_PANE));
                        continue;
                    }
                    if (y == 2 && (x == 0 || x == W - 1) && (z == 2 || z == 3)) {
                        list.add(b(x, y, z, Blocks.GLASS_PANE.defaultBlockState(), Items.GLASS_PANE));
                        continue;
                    }
                    list.add(corner || midPost
                        ? b(x, y, z, Blocks.OAK_LOG.defaultBlockState(), Items.OAK_LOG)
                        : b(x, y, z, Blocks.OAK_PLANKS.defaultBlockState(), Items.OAK_PLANKS));
                }
            }
        }
        for (int x = 0; x < W; x++) {
            for (int z = 1; z < L - 1; z++) {
                list.add(b(x, 4, z, Blocks.DARK_OAK_STAIRS.defaultBlockState(), Items.DARK_OAK_STAIRS));
            }
            list.add(b(x, 4, 0, Blocks.SPRUCE_PLANKS.defaultBlockState(), Items.SPRUCE_PLANKS));
            list.add(b(x, 4, L - 1, Blocks.SPRUCE_PLANKS.defaultBlockState(), Items.SPRUCE_PLANKS));
        }
        list.add(b(1, 2, 1, Blocks.TORCH.defaultBlockState(), Items.TORCH));
        list.add(b(7, 2, 1, Blocks.TORCH.defaultBlockState(), Items.TORCH));
        return list;
    }

    private static List<RawBlock> wheatFarmstead() {
        int W = 9, L = 7;
        List<RawBlock> list = new ArrayList<>();
        for (int x = 0; x < W; x++) {
            for (int z = 0; z < L; z++) {
                boolean border = x == 0 || x == W - 1 || z == 0 || z == L - 1;
                if (border) {
                    if (x == 4 && z == 0) {
                        list.add(b(x, 0, z, Blocks.COBBLESTONE.defaultBlockState(), Items.COBBLESTONE));
                    } else {
                        list.add(b(x, 0, z, Blocks.OAK_LOG.defaultBlockState(), Items.OAK_LOG));
                        list.add(b(x, 1, z, Blocks.OAK_FENCE.defaultBlockState(), Items.OAK_FENCE));
                    }
                    continue;
                }
                if (z == 3 && x >= 2 && x <= 6) {
                    list.add(b(x, 0, z, Blocks.WATER.defaultBlockState(), Items.WATER_BUCKET));
                    continue;
                }
                list.add(b(x, 0, z, Blocks.FARMLAND.defaultBlockState(), Items.FARMLAND));
                list.add(b(x, 1, z, Blocks.WHEAT.defaultBlockState(), Items.WHEAT_SEEDS));
            }
        }
        list.add(b(0, 1, 0, Blocks.TORCH.defaultBlockState(), Items.TORCH));
        list.add(b(W - 1, 1, L - 1, Blocks.TORCH.defaultBlockState(), Items.TORCH));
        return list;
    }

    private static List<RawBlock> watchtower() {
        int W = 4, L = 4, H = 8;
        List<RawBlock> list = new ArrayList<>();
        for (int y = 0; y < H; y++) {
            for (int x = 0; x < W; x++) {
                for (int z = 0; z < L; z++) {
                    boolean edge = x == 0 || x == W - 1 || z == 0 || z == L - 1;
                    boolean corner = (x == 0 || x == W - 1) && (z == 0 || z == L - 1);
                    if (y == 0) {
                        list.add(b(x, y, z, Blocks.STONE_BRICKS.defaultBlockState(), Items.STONE_BRICKS));
                    } else if (y <= 5) {
                        if (!edge) continue;
                        if (y == 1 && x == 1 && z == 0) {
                            list.add(b(x, y, z, Blocks.OAK_DOOR.defaultBlockState(), Items.OAK_DOOR));
                            continue;
                        }
                        if ((y == 3 || y == 4) && (x == 1 || x == 2) && (z == 0 || z == L - 1)) {
                            list.add(b(x, y, z, Blocks.IRON_BARS.defaultBlockState(), Items.IRON_BARS));
                            continue;
                        }
                        list.add(corner
                            ? b(x, y, z, Blocks.OAK_LOG.defaultBlockState(), Items.OAK_LOG)
                            : b(x, y, z, Blocks.STONE_BRICKS.defaultBlockState(), Items.STONE_BRICKS));
                    } else if (y == 6) {
                        list.add(b(x, y, z, Blocks.SPRUCE_PLANKS.defaultBlockState(), Items.SPRUCE_PLANKS));
                    } else {
                        if (corner) {
                            list.add(b(x, y, z, Blocks.TORCH.defaultBlockState(), Items.TORCH));
                        } else if (edge) {
                            list.add(b(x, y, z, Blocks.OAK_FENCE.defaultBlockState(), Items.OAK_FENCE));
                        }
                    }
                }
            }
        }
        return list;
    }

    private static List<RawBlock> villageHall() {
        int W = 12, L = 7;
        List<RawBlock> list = new ArrayList<>();
        for (int x = 0; x < W; x++) {
            for (int z = 0; z < L; z++) {
                list.add((x + z) % 2 == 0
                    ? b(x, 0, z, Blocks.STONE_BRICKS.defaultBlockState(), Items.STONE_BRICKS)
                    : b(x, 0, z, Blocks.COBBLESTONE.defaultBlockState(), Items.COBBLESTONE));
            }
        }
        for (int y = 1; y <= 3; y++) {
            for (int x = 0; x < W; x++) {
                for (int z = 0; z < L; z++) {
                    boolean edge = x == 0 || x == W - 1 || z == 0 || z == L - 1;
                    if (!edge) continue;
                    boolean pillar = x == 0 || x == W - 1 || x == 4 || x == 7;
                    if ((x == 5 || x == 6) && z == 0 && y <= 2) {
                        if (y == 1) list.add(b(x, y, z, Blocks.OAK_DOOR.defaultBlockState(), Items.OAK_DOOR));
                        continue;
                    }
                    if (y == 2 && !pillar && (z == 0 || z == L - 1)) {
                        list.add(b(x, y, z, Blocks.GLASS_PANE.defaultBlockState(), Items.GLASS_PANE));
                        continue;
                    }
                    list.add(pillar && (z == 0 || z == L - 1)
                        ? b(x, y, z, Blocks.OAK_LOG.defaultBlockState(), Items.OAK_LOG)
                        : b(x, y, z, Blocks.OAK_PLANKS.defaultBlockState(), Items.OAK_PLANKS));
                }
            }
        }
        for (int x = 0; x < W; x++) {
            for (int z = 0; z < L; z++) {
                list.add(z == 0 || z == L - 1
                    ? b(x, 4, z, Blocks.SPRUCE_PLANKS.defaultBlockState(), Items.SPRUCE_PLANKS)
                    : b(x, 4, z, Blocks.DARK_OAK_STAIRS.defaultBlockState(), Items.DARK_OAK_STAIRS));
            }
            for (int z = 2; z <= 4; z++) {
                list.add(b(x, 5, z, Blocks.DARK_OAK_STAIRS.defaultBlockState(), Items.DARK_OAK_STAIRS));
            }
        }
        list.add(b(2, 2, 3, Blocks.TORCH.defaultBlockState(), Items.TORCH));
        list.add(b(9, 2, 3, Blocks.TORCH.defaultBlockState(), Items.TORCH));
        return list;
    }

    private static List<RawBlock> storageBarn() {
        int W = 12, L = 6;
        List<RawBlock> list = new ArrayList<>();
        for (int x = 0; x < W; x++) {
            for (int z = 0; z < L; z++) {
                list.add(b(x, 0, z, Blocks.COBBLESTONE.defaultBlockState(), Items.COBBLESTONE));
            }
        }
        for (int x = 2; x <= 4; x++) {
            for (int z = 2; z <= 3; z++) {
                list.add(b(x, 1, z, Blocks.HAY_BLOCK.defaultBlockState(), Items.HAY_BLOCK));
            }
        }
        list.add(b(3, 2, 2, Blocks.HAY_BLOCK.defaultBlockState(), Items.HAY_BLOCK));
        for (int x = 8; x <= 9; x++) {
            for (int z = 2; z <= 3; z++) {
                list.add(b(x, 1, z, Blocks.HAY_BLOCK.defaultBlockState(), Items.HAY_BLOCK));
            }
        }
        for (int y = 1; y <= 3; y++) {
            for (int x = 0; x < W; x++) {
                for (int z = 0; z < L; z++) {
                    boolean edge = x == 0 || x == W - 1 || z == 0 || z == L - 1;
                    if (!edge) continue;
                    boolean corner = (x == 0 || x == W - 1) && (z == 0 || z == L - 1);
                    if ((x == 5 || x == 6) && z == 0 && y <= 2) continue;
                    if (y == 2 && (x == 2 || x == 9) && z == L - 1) {
                        list.add(b(x, y, z, Blocks.OAK_FENCE.defaultBlockState(), Items.OAK_FENCE));
                        continue;
                    }
                    list.add(corner
                        ? b(x, y, z, Blocks.OAK_LOG.defaultBlockState(), Items.OAK_LOG)
                        : b(x, y, z, Blocks.SPRUCE_PLANKS.defaultBlockState(), Items.SPRUCE_PLANKS));
                }
            }
        }
        for (int x = 0; x < W; x++) {
            for (int z = 0; z < L; z++) {
                list.add(b(x, 4, z, Blocks.DARK_OAK_STAIRS.defaultBlockState(), Items.DARK_OAK_STAIRS));
            }
        }
        list.add(b(5, 3, 0, Blocks.TORCH.defaultBlockState(), Items.TORCH));
        list.add(b(6, 3, 0, Blocks.TORCH.defaultBlockState(), Items.TORCH));
        return list;
    }
}
`,
    },
    {
      path: `${BASE}/blueprint/RotationHelper.java`,
      language: 'java',
      category: 'Blueprints & Rotation',
      description: 'Single shared axis-swap & bounding-box helper used by BOTH validation and placement (Flaw 7 fix).',
      content: `package ${PKG}.blueprint;

import net.minecraft.core.BlockPos;
import net.minecraft.core.Direction;
import net.minecraft.world.level.block.Rotation;
import net.minecraft.world.level.levelgen.structure.BoundingBox;

public final class RotationHelper {
    private RotationHelper() {}

    public static Rotation toRotation(Direction facing) {
        return switch (facing) {
            case EAST -> Rotation.CLOCKWISE_90;
            case SOUTH -> Rotation.CLOCKWISE_180;
            case WEST -> Rotation.COUNTERCLOCKWISE_90;
            default -> Rotation.NONE;
        };
    }

    /** Computes the effective rotation-adjusted footprint box used by validation, zone splitting, and placement. */
    public static BoundingBox computeBoundingBox(BlockPos origin, int width, int length, int height, Direction facing) {
        boolean swap = (facing == Direction.EAST || facing == Direction.WEST);
        int effX = swap ? length : width;
        int effZ = swap ? width : length;
        return new BoundingBox(
            origin.getX(),
            origin.getY(),
            origin.getZ(),
            origin.getX() + effX - 1,
            origin.getY() + height - 1,
            origin.getZ() + effZ - 1
        );
    }

    public static BlockPos transformLocalOffset(BlockPos origin, int localX, int localY, int localZ, int width, int length, Direction facing) {
        return switch (facing) {
            case NORTH -> origin.offset(localX, localY, localZ);
            case SOUTH -> origin.offset(width - 1 - localX, localY, length - 1 - localZ);
            case EAST -> origin.offset(length - 1 - localZ, localY, localX);
            case WEST -> origin.offset(localZ, localY, width - 1 - localX);
            default -> origin.offset(localX, localY, localZ);
        };
    }
}
`,
    },
    {
      path: `${BASE}/blueprint/FarmPostPlacementValidator.java`,
      language: 'java',
      category: 'Blueprints & Rotation',
      description: 'Validates farmland hydration and normalizes wheat crop growth stages to 0 after farm placement (Section 8).',
      content: `package ${PKG}.blueprint;

import net.minecraft.core.BlockPos;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.world.level.block.Blocks;
import net.minecraft.world.level.block.CropBlock;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.level.block.state.properties.BlockStateProperties;
import net.minecraft.world.level.levelgen.structure.BoundingBox;

public final class FarmPostPlacementValidator {
    private FarmPostPlacementValidator() {}

    public static void validateAndRepair(ServerLevel level, BoundingBox box) {
        BlockPos.MutableBlockPos cursor = new BlockPos.MutableBlockPos();
        for (int x = box.minX(); x <= box.maxX(); x++) {
            for (int y = box.minY(); y <= box.maxY(); y++) {
                for (int z = box.minZ(); z <= box.maxZ(); z++) {
                    cursor.set(x, y, z);
                    BlockState state = level.getBlockState(cursor);
                    if (state.is(Blocks.FARMLAND)) {
                        boolean hydrated = hasNearbyWater(level, cursor);
                        level.setBlock(cursor, state.setValue(BlockStateProperties.MOISTURE, hydrated ? 7 : 0), 3);
                    } else if (state.getBlock() instanceof CropBlock crop) {
                        level.setBlock(cursor, crop.getStateForAge(0), 3);
                    }
                }
            }
        }
    }

    private static boolean hasNearbyWater(ServerLevel level, BlockPos center) {
        for (BlockPos p : BlockPos.betweenClosed(center.offset(-4, 0, -4), center.offset(4, 1, 4))) {
            if (level.getBlockState(p).is(Blocks.WATER)) {
                return true;
            }
        }
        return false;
    }
}
`,
    },
    {
      path: `${BASE}/state/BuildStateMachine.java`,
      language: 'java',
      category: 'Roster & AI',
      description: 'Explicit build AI state enum preventing infinite loops on obstructions.',
      content: `package ${PKG}.state;

public enum BuildStateMachine {
    IDLE,
    TRAVELING,
    BUILDING,
    BLOCKED,
    RETRYING,
    ABANDONED,
    COMPLETE
}
`,
    },
    {
      path: `${BASE}/state/ReservationManager.java`,
      language: 'java',
      category: 'Roster & AI',
      description: 'Server-side world-keyed reservation table preventing overlapping active build footprints (Flaw 3 fix).',
      content: `package ${PKG}.state;

import net.minecraft.world.level.Level;
import net.minecraft.world.level.levelgen.structure.BoundingBox;

import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;

public final class ReservationManager {
    public record Reservation(UUID orderId, UUID ownerUuid, String ownerName, String blueprintName, BoundingBox box) {}

    private static final Map<String, Map<UUID, Reservation>> BY_WORLD = new ConcurrentHashMap<>();

    private static Map<UUID, Reservation> mapFor(Level level) {
        return BY_WORLD.computeIfAbsent(level.dimension().identifier().toString(), k -> new ConcurrentHashMap<>());
    }

    public static Optional<Reservation> findOverlap(Level level, BoundingBox candidate) {
        for (Reservation r : mapFor(level).values()) {
            if (r.box().intersects(candidate)) {
                return Optional.of(r);
            }
        }
        return Optional.empty();
    }

    public static void reserve(Level level, Reservation reservation) {
        mapFor(level).put(reservation.orderId(), reservation);
    }

    public static void releaseByOrder(Level level, UUID orderId) {
        mapFor(level).remove(orderId);
    }

    public static void releaseByOwner(Level level, UUID ownerUuid) {
        mapFor(level).values().removeIf(r -> r.ownerUuid().equals(ownerUuid));
    }

    public static void clearAll() {
        BY_WORLD.clear();
    }
}
`,
    },
    {
      path: `${BASE}/state/ZoneSplitter.java`,
      language: 'java',
      category: 'Roster & AI',
      description: 'Divides any rotation-adjusted bounding box along its longest horizontal axis into N roughly equal strips.',
      content: `package ${PKG}.state;

import net.minecraft.world.level.levelgen.structure.BoundingBox;
import java.util.ArrayList;
import java.util.List;

public final class ZoneSplitter {
    private ZoneSplitter() {}

    public static List<BoundingBox> splitLongestAxis(BoundingBox box, int workerCount) {
        int count = Math.max(1, workerCount);
        int sizeX = box.getXSpan();
        int sizeZ = box.getZSpan();
        boolean alongX = sizeX >= sizeZ;
        int span = alongX ? sizeX : sizeZ;
        int zonesCount = Math.min(count, span);

        List<BoundingBox> zones = new ArrayList<>(zonesCount);
        for (int i = 0; i < zonesCount; i++) {
            int start = (i * span) / zonesCount;
            int end = ((i + 1) * span) / zonesCount - 1;
            if (alongX) {
                zones.add(new BoundingBox(
                    box.minX() + start, box.minY(), box.minZ(),
                    box.minX() + end, box.maxY(), box.maxZ()
                ));
            } else {
                zones.add(new BoundingBox(
                    box.minX(), box.minY(), box.minZ() + start,
                    box.maxX(), box.maxY(), box.minZ() + end
                ));
            }
        }
        return zones;
    }
}
`,
    },
    {
      path: `${BASE}/state/BuilderInventory.java`,
      language: 'java',
      category: 'GUI & Networking',
      description: 'Deposit-slot validation: rejects unneeded materials, allows surplus for required items, caps checklist display at 100%.',
      content: `package ${PKG}.state;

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
import ${PKG}.blueprint.BlueprintEntry;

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
`,
    },
    {
      path: `${BASE}/state/BuilderData.java`,
      language: 'java',
      category: 'Roster & AI',
      description: 'Per-Builder Value I/O state: inventory, two-way linkedLeaderUuid, player ownership lock, and Build AI state machine.',
      content: `package ${PKG}.state;

import net.minecraft.core.BlockPos;
import net.minecraft.core.Direction;
import net.minecraft.core.UUIDUtil;
import net.minecraft.world.level.levelgen.structure.BoundingBox;
import net.minecraft.world.level.storage.ValueInput;
import net.minecraft.world.level.storage.ValueOutput;
import org.jspecify.annotations.Nullable;

import java.util.UUID;

public final class BuilderData {
    public final BuilderInventory inventory = new BuilderInventory();
    @Nullable public UUID linkedLeaderUuid = null;
    @Nullable public UUID assignedPlayerUuid = null;
    @Nullable public UUID activeOrderId = null;
    @Nullable public String activeBlueprintId = null;
    @Nullable public BlockPos orderOrigin = null;
    public Direction orderFacing = Direction.NORTH;
    @Nullable public BoundingBox fullBox = null;
    @Nullable public BoundingBox assignedZone = null;
    @Nullable public BlockPos targetCenter = null;
    public boolean orderCreative = false;
    public BuildStateMachine buildState = BuildStateMachine.IDLE;
    public int retryCount = 0;
    public int placedIndex = 0;
    public int travelTicks = 0;

    public boolean isIdle() {
        return buildState == BuildStateMachine.IDLE && activeOrderId == null;
    }

    public void clearOrder() {
        activeOrderId = null;
        activeBlueprintId = null;
        orderOrigin = null;
        orderFacing = Direction.NORTH;
        fullBox = null;
        assignedZone = null;
        targetCenter = null;
        assignedPlayerUuid = null;
        orderCreative = false;
        buildState = BuildStateMachine.IDLE;
        retryCount = 0;
        placedIndex = 0;
        travelTicks = 0;
    }

    private static void writeBox(ValueOutput tag, String key, BoundingBox box) {
        ValueOutput b = tag.child(key);
        b.putInt("MinX", box.minX());
        b.putInt("MinY", box.minY());
        b.putInt("MinZ", box.minZ());
        b.putInt("MaxX", box.maxX());
        b.putInt("MaxY", box.maxY());
        b.putInt("MaxZ", box.maxZ());
    }

    @Nullable
    private static BoundingBox readBox(ValueInput tag, String key) {
        return tag.child(key).map(b -> new BoundingBox(
            b.getIntOr("MinX", 0),
            b.getIntOr("MinY", 0),
            b.getIntOr("MinZ", 0),
            b.getIntOr("MaxX", 0),
            b.getIntOr("MaxY", 0),
            b.getIntOr("MaxZ", 0)
        )).orElse(null);
    }

    public void writeData(ValueOutput output) {
        ValueOutput tag = output.child("BuilderModData");
        if (linkedLeaderUuid != null) tag.store("LinkedLeader", UUIDUtil.CODEC, linkedLeaderUuid);
        if (assignedPlayerUuid != null) tag.store("AssignedPlayer", UUIDUtil.CODEC, assignedPlayerUuid);
        if (activeOrderId != null) tag.store("ActiveOrder", UUIDUtil.CODEC, activeOrderId);
        if (activeBlueprintId != null) tag.putString("BlueprintId", activeBlueprintId);
        if (orderOrigin != null) {
            ValueOutput o = tag.child("Origin");
            o.putInt("X", orderOrigin.getX());
            o.putInt("Y", orderOrigin.getY());
            o.putInt("Z", orderOrigin.getZ());
        }
        tag.putString("Facing", orderFacing.getName());
        if (fullBox != null) writeBox(tag, "FullBox", fullBox);
        if (assignedZone != null) writeBox(tag, "Zone", assignedZone);
        tag.putBoolean("OrderCreative", orderCreative);
        tag.putString("BuildState", buildState.name());
        tag.putInt("RetryCount", retryCount);
        tag.putInt("PlacedIndex", placedIndex);
        tag.putInt("TravelTicks", travelTicks);
    }

    public void readData(ValueInput input) {
        input.child("BuilderModData").ifPresent(tag -> {
            linkedLeaderUuid = tag.read("LinkedLeader", UUIDUtil.CODEC).orElse(null);
            assignedPlayerUuid = tag.read("AssignedPlayer", UUIDUtil.CODEC).orElse(null);
            activeOrderId = tag.read("ActiveOrder", UUIDUtil.CODEC).orElse(null);
            activeBlueprintId = tag.getStringOr("BlueprintId", "");
            if (activeBlueprintId.isEmpty()) activeBlueprintId = null;
            orderOrigin = tag.child("Origin").map(o -> new BlockPos(
                o.getIntOr("X", 0), o.getIntOr("Y", 0), o.getIntOr("Z", 0)
            )).orElse(null);
            String faceStr = tag.getStringOr("Facing", "north");
            Direction parsed = Direction.byName(faceStr);
            orderFacing = (parsed != null && parsed.getAxis().isHorizontal()) ? parsed : Direction.NORTH;
            fullBox = readBox(tag, "FullBox");
            assignedZone = readBox(tag, "Zone");
            targetCenter = assignedZone != null ? assignedZone.getCenter() : null;
            orderCreative = tag.getBooleanOr("OrderCreative", false);
            buildState = BuildStateMachine.valueOf(tag.getStringOr("BuildState", "IDLE"));
            retryCount = tag.getIntOr("RetryCount", 0);
            placedIndex = tag.getIntOr("PlacedIndex", 0);
            travelTicks = tag.getIntOr("TravelTicks", 0);
        });
    }
}
`,
    },
    {
      path: `${BASE}/state/LeaderData.java`,
      language: 'java',
      category: 'Roster & AI',
      description: 'Per-Leader Value I/O state: two-way persistent roster (cap 8), single reserved material pool, active order lock.',
      content: `package ${PKG}.state;

import net.minecraft.core.UUIDUtil;
import net.minecraft.world.item.Item;
import net.minecraft.world.level.storage.ValueInput;
import net.minecraft.world.level.storage.ValueOutput;
import org.jspecify.annotations.Nullable;
import ${PKG}.BuilderVillagerMod;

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
`,
    },
    {
      path: `${BASE}/ai/LeaderDispatchService.java`,
      language: 'java',
      category: 'Roster & AI',
      description: 'Recruit exclusivity, Dismiss, closest-first report-to-site dispatch, worker death, and Leader death freeze/refund/unlink.',
      content: `package ${PKG}.ai;

import net.minecraft.core.BlockPos;
import net.minecraft.core.Direction;
import net.minecraft.network.chat.Component;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.world.entity.ai.memory.MemoryModuleType;
import net.minecraft.world.entity.ai.memory.WalkTarget;
import net.minecraft.world.entity.item.ItemEntity;
import net.minecraft.world.entity.npc.villager.Villager;
import net.minecraft.world.item.Item;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.level.levelgen.structure.BoundingBox;
import ${PKG}.BuilderVillagerMod;
import ${PKG}.blueprint.BlueprintEntry;
import ${PKG}.blueprint.FarmPostPlacementValidator;
import ${PKG}.state.VillagerAccessor;
import ${PKG}.state.*;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.UUID;

public final class LeaderDispatchService {
    private LeaderDispatchService() {}

    public static String tryRecruit(Villager leader, Villager targetBuilder) {
        LeaderData ld = ((VillagerAccessor) leader).builderMod$getLeaderData();
        BuilderData bd = ((VillagerAccessor) targetBuilder).builderMod$getBuilderData();

        if (!ld.canRecruit()) {
            return "Roster full (" + BuilderVillagerMod.ROSTER_CAP + "/" + BuilderVillagerMod.ROSTER_CAP + ").";
        }
        if (bd.linkedLeaderUuid != null && !bd.linkedLeaderUuid.equals(leader.getUUID())) {
            return "Already working for another foreman.";
        }
        if (ld.roster.contains(targetBuilder.getUUID())) {
            return "Already on this foreman's roster.";
        }
        ld.roster.add(targetBuilder.getUUID());
        bd.linkedLeaderUuid = leader.getUUID();
        return null; // success
    }

    public static void dismiss(Villager leader, Villager targetBuilder) {
        LeaderData ld = ((VillagerAccessor) leader).builderMod$getLeaderData();
        BuilderData bd = ((VillagerAccessor) targetBuilder).builderMod$getBuilderData();
        ld.roster.remove(targetBuilder.getUUID());
        if (leader.getUUID().equals(bd.linkedLeaderUuid)) {
            bd.linkedLeaderUuid = null;
        }
    }

    /** Dispatches up to recommendedWorkers closest idle linked Builders within travel range & loaded chunks. */
    public static int dispatchGroupBuild(
        ServerLevel level,
        Villager leader,
        BlueprintEntry blueprint,
        BlockPos origin,
        Direction facing,
        BoundingBox fullBox,
        UUID orderId,
        UUID playerUuid,
        boolean creative
    ) {
        LeaderData ld = ((VillagerAccessor) leader).builderMod$getLeaderData();
        if (ld.activeOrderId != null) {
            return 0; // Prevent double-booking the same Leader
        }

        BlockPos center = fullBox.getCenter();
        List<Villager> candidates = new ArrayList<>();
        for (UUID bId : ld.roster) {
            if (!(level.getEntity(bId) instanceof Villager builder)) continue; // unloaded chunk -> skipped
            if (!builder.isAlive()) continue;
            BuilderData bd = ((VillagerAccessor) builder).builderMod$getBuilderData();
            if (!bd.isIdle()) continue;
            double dist = Math.sqrt(builder.distanceToSqr(center.getX(), center.getY(), center.getZ()));
            if (dist > BuilderVillagerMod.MAX_WORKER_TRAVEL_RANGE) continue; // out of range -> skipped
            candidates.add(builder);
        }

        candidates.sort(Comparator.comparingDouble(
            v -> v.distanceToSqr(center.getX(), center.getY(), center.getZ())
        ));

        int take = Math.min(candidates.size(), blueprint.recommendedWorkers());
        if (take == 0) return 0;

        List<Villager> chosen = candidates.subList(0, take);
        List<BoundingBox> zones = ZoneSplitter.splitLongestAxis(fullBox, chosen.size());

        if (!creative) {
            ld.reservedPool.clear();
            ld.reservedPool.putAll(ld.inventory.reserveRequired(blueprint));
        }
        ld.activeOrderId = orderId;
        ld.assignedPlayerUuid = playerUuid;
        ld.orderPaused = false;

        ReservationManager.reserve(level, new ReservationManager.Reservation(
            orderId, leader.getUUID(), leader.getName().getString(), blueprint.displayName(), fullBox
        ));

        for (int i = 0; i < zones.size(); i++) {
            Villager worker = chosen.get(i);
            BoundingBox zone = zones.get(i);
            BlockPos target = zone.getCenter();
            BuilderData bd = ((VillagerAccessor) worker).builderMod$getBuilderData();
            bd.activeOrderId = orderId;
            bd.activeBlueprintId = blueprint.id().toString();
            bd.orderOrigin = origin;
            bd.orderFacing = facing;
            bd.fullBox = fullBox;
            bd.assignedZone = zone;
            bd.targetCenter = target;
            bd.assignedPlayerUuid = playerUuid;
            bd.orderCreative = creative;
            bd.buildState = BuildStateMachine.TRAVELING;
            bd.retryCount = 0;
            bd.placedIndex = 0;
            bd.travelTicks = 0;
            // Drive Villager Brain directly so vanilla schedules don't override navigation
            worker.getBrain().setMemory(MemoryModuleType.WALK_TARGET, new WalkTarget(target, 0.72f, 2));
            worker.getNavigation().moveTo(target.getX(), target.getY(), target.getZ(), 0.72);
        }
        return zones.size();
    }

    /** Finalizes a group order once all linked Builders have finished their assigned zones. */
    public static void checkOrderComplete(
        ServerLevel level,
        Villager leader,
        UUID orderId,
        BlueprintEntry bp,
        BoundingBox fullBox,
        BlockPos origin,
        UUID playerUuid
    ) {
        LeaderData ld = ((VillagerAccessor) leader).builderMod$getLeaderData();
        if (!orderId.equals(ld.activeOrderId)) return;

        for (UUID bId : ld.roster) {
            if (level.getEntity(bId) instanceof Villager other && other.isAlive()) {
                BuilderData obd = ((VillagerAccessor) other).builderMod$getBuilderData();
                if (orderId.equals(obd.activeOrderId) && obd.buildState != BuildStateMachine.IDLE && obd.buildState != BuildStateMachine.COMPLETE) {
                    return;
                }
            }
        }

        if (bp.isFarm() && fullBox != null) {
            FarmPostPlacementValidator.validateAndRepair(level, fullBox);
        }
        ReservationManager.releaseByOrder(level, orderId);
        ReservationManager.releaseByOwner(level, leader.getUUID());
        ld.reservedPool.clear();
        ld.activeOrderId = null;
        ld.assignedPlayerUuid = null;
        ld.orderPaused = false;

        if (playerUuid != null && level.getPlayerByUUID(playerUuid) instanceof ServerPlayer player) {
            player.sendSystemMessage(Component.literal(
                "Completed " + bp.displayName() + " at " + origin.getX() + " " + origin.getY() + " " + origin.getZ() + "!"
            ));
        }
    }

    /** Leader death freezes group build, drops reserved & stored materials, and unlinks every Builder simultaneously. */
    public static void onLeaderDied(ServerLevel level, Villager leader) {
        LeaderData ld = ((VillagerAccessor) leader).builderMod$getLeaderData();
        dropReservedPool(level, leader.blockPosition(), ld.reservedPool);
        ld.inventory.dropAll(level, leader.blockPosition());
        ReservationManager.releaseByOwner(level, leader.getUUID());

        for (UUID bId : ld.roster) {
            if (level.getEntity(bId) instanceof Villager builder) {
                BuilderData bd = ((VillagerAccessor) builder).builderMod$getBuilderData();
                bd.linkedLeaderUuid = null;
                if (ld.activeOrderId != null && ld.activeOrderId.equals(bd.activeOrderId)) {
                    bd.clearOrder();
                }
            }
        }
        ld.roster.clear();
        ld.activeOrderId = null;
        ld.orderPaused = true;
    }

    /** Builder death: leaves partial structure intact, drops unconsumed solo materials, releases reservation, unlinks from Leader. */
    public static void onBuilderDied(ServerLevel level, Villager builder) {
        BuilderData bd = ((VillagerAccessor) builder).builderMod$getBuilderData();
        if (bd.linkedLeaderUuid == null) {
            ReservationManager.releaseByOwner(level, builder.getUUID());
        } else if (level.getEntity(bd.linkedLeaderUuid) instanceof Villager leader) {
            LeaderData ld = ((VillagerAccessor) leader).builderMod$getLeaderData();
            ld.roster.remove(builder.getUUID());
        }
        bd.linkedLeaderUuid = null;
        bd.clearOrder();
        bd.buildState = BuildStateMachine.ABANDONED;
    }

    public static void dropReservedPool(ServerLevel level, BlockPos pos, Map<Item, Integer> pool) {
        for (var e : pool.entrySet()) {
            int count = e.getValue();
            while (count > 0) {
                int stack = Math.min(64, count);
                level.addFreshEntity(new ItemEntity(level, pos.getX() + 0.5, pos.getY() + 0.5, pos.getZ() + 0.5, new ItemStack(e.getKey(), stack)));
                count -= stack;
            }
        }
        pool.clear();
    }
}
`,
    },
    {
      path: `${BASE}/ai/BuilderBuildGoal.java`,
      language: 'java',
      category: 'Roster & AI',
      description: 'Real tick-batched Build AI Goal placing blocks bottom-up via Brain WALK_TARGET navigation and completing group orders cleanly.',
      content: `package ${PKG}.ai;

import net.minecraft.core.BlockPos;
import net.minecraft.resources.Identifier;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.world.InteractionHand;
import net.minecraft.world.entity.ai.goal.Goal;
import net.minecraft.world.entity.ai.memory.MemoryModuleType;
import net.minecraft.world.entity.ai.memory.WalkTarget;
import net.minecraft.world.entity.npc.villager.Villager;
import net.minecraft.world.level.block.DoorBlock;
import net.minecraft.world.level.block.state.properties.DoubleBlockHalf;
import net.minecraft.world.level.levelgen.structure.BoundingBox;
import ${PKG}.BuilderVillagerMod;
import ${PKG}.blueprint.BlueprintEntry;
import ${PKG}.blueprint.BlueprintRegistry;
import ${PKG}.blueprint.BlueprintStructureData;
import ${PKG}.state.BuildStateMachine;
import ${PKG}.state.BuilderData;
import ${PKG}.state.LeaderData;
import ${PKG}.state.VillagerAccessor;

import java.util.EnumSet;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public final class BuilderBuildGoal extends Goal {
    private final Villager villager;
    private int blockedTicks = 0;
    private UUID cachedOrderId = null;
    private List<BlueprintStructureData.PlacedBlock> cachedBlocks = null;

    public BuilderBuildGoal(Villager villager) {
        this.villager = villager;
        this.setFlags(EnumSet.of(Flag.MOVE, Flag.LOOK));
    }

    @Override
    public boolean canUse() {
        BuilderData bd = ((VillagerAccessor) villager).builderMod$getBuilderData();
        return bd.activeOrderId != null
            && bd.buildState != BuildStateMachine.IDLE
            && bd.buildState != BuildStateMachine.COMPLETE
            && bd.buildState != BuildStateMachine.ABANDONED;
    }

    @Override
    public boolean canContinueToUse() {
        return canUse();
    }

    private List<BlueprintStructureData.PlacedBlock> getBlocksForOrder(BuilderData bd, BlueprintEntry bp) {
        if (cachedBlocks == null || cachedOrderId == null || !cachedOrderId.equals(bd.activeOrderId)) {
            cachedOrderId = bd.activeOrderId;
            cachedBlocks = BlueprintStructureData.buildZonePlacements(bp, bd.orderOrigin, bd.orderFacing, bd.assignedZone);
        }
        return cachedBlocks;
    }

    @Override
    public void tick() {
        if (!(villager.level() instanceof ServerLevel level)) return;
        BuilderData bd = ((VillagerAccessor) villager).builderMod$getBuilderData();
        if (bd.activeOrderId == null || bd.targetCenter == null) {
            cachedBlocks = null;
            cachedOrderId = null;
            return;
        }

        switch (bd.buildState) {
            case TRAVELING -> {
                bd.travelTicks++;
                double distSqr = villager.distanceToSqr(
                    bd.targetCenter.getX() + 0.5,
                    bd.targetCenter.getY(),
                    bd.targetCenter.getZ() + 0.5
                );
                // Begin building once near the zone center (or after 8s fallback so terrain/fences never deadlock the order)
                if (distSqr <= 36.0 || bd.travelTicks >= 160) {
                    villager.getBrain().eraseMemory(MemoryModuleType.WALK_TARGET);
                    villager.getNavigation().stop();
                    bd.buildState = BuildStateMachine.BUILDING;
                } else if (bd.travelTicks % 20 == 1 || villager.getNavigation().isDone()) {
                    villager.getBrain().setMemory(
                        MemoryModuleType.WALK_TARGET,
                        new WalkTarget(bd.targetCenter, 0.72f, 2)
                    );
                    villager.getNavigation().moveTo(bd.targetCenter.getX(), bd.targetCenter.getY(), bd.targetCenter.getZ(), 0.72);
                }
            }
            case BUILDING -> {
                villager.getBrain().eraseMemory(MemoryModuleType.WALK_TARGET);
                if (bd.activeBlueprintId == null || bd.orderOrigin == null || bd.assignedZone == null) {
                    bd.clearOrder();
                    cachedBlocks = null;
                    cachedOrderId = null;
                    return;
                }
                Identifier bpId = Identifier.tryParse(bd.activeBlueprintId);
                Optional<BlueprintEntry> bpOpt = bpId == null ? Optional.empty() : BlueprintRegistry.get(bpId);
                if (bpOpt.isEmpty()) {
                    bd.clearOrder();
                    cachedBlocks = null;
                    cachedOrderId = null;
                    return;
                }
                BlueprintEntry bp = bpOpt.get();
                List<BlueprintStructureData.PlacedBlock> blocks = getBlocksForOrder(bd, bp);

                Villager leader = (bd.linkedLeaderUuid != null && level.getEntity(bd.linkedLeaderUuid) instanceof Villager l) ? l : null;
                LeaderData ld = leader != null ? ((VillagerAccessor) leader).builderMod$getLeaderData() : null;

                int placedThisTick = 0;
                while (placedThisTick < BuilderVillagerMod.BLOCKS_PER_TICK && bd.placedIndex < blocks.size()) {
                    BlueprintStructureData.PlacedBlock target = blocks.get(bd.placedIndex);
                    if (!bd.orderCreative) {
                        if (ld == null) {
                            // Foreman is temporarily unloaded — pause cleanly until loaded again
                            return;
                        }
                        ld.consumeFromPool(target.requiredItem());
                    }

                    BlockPos pos = target.worldPos();
                    villager.getLookControl().setLookAt(pos.getX() + 0.5, pos.getY() + 0.5, pos.getZ() + 0.5);
                    level.setBlock(pos, target.state(), 3);
                    if (target.state().getBlock() instanceof DoorBlock) {
                        level.setBlock(pos.above(), target.state().setValue(DoorBlock.HALF, DoubleBlockHalf.UPPER), 3);
                    }
                    villager.swing(InteractionHand.MAIN_HAND);
                    bd.placedIndex++;
                    placedThisTick++;
                }

                if (bd.placedIndex >= blocks.size()) {
                    UUID finishedOrder = bd.activeOrderId;
                    BoundingBox fullBox = bd.fullBox;
                    BlockPos origin = bd.orderOrigin;
                    UUID playerUuid = bd.assignedPlayerUuid;

                    bd.clearOrder();
                    cachedBlocks = null;
                    cachedOrderId = null;

                    if (leader != null) {
                        LeaderDispatchService.checkOrderComplete(level, leader, finishedOrder, bp, fullBox, origin, playerUuid);
                    }
                }
            }
            case BLOCKED -> {
                if (++blockedTicks >= 20) {
                    blockedTicks = 0;
                    bd.retryCount++;
                    bd.buildState = bd.retryCount > BuilderVillagerMod.MAX_BUILD_RETRIES
                        ? BuildStateMachine.ABANDONED
                        : BuildStateMachine.RETRYING;
                }
            }
            case RETRYING -> {
                if (++blockedTicks >= 20) {
                    blockedTicks = 0;
                    bd.buildState = BuildStateMachine.BUILDING;
                }
            }
            default -> {}
        }
    }
}
`,
    },
    {
      path: `${BASE}/gui/BuildOrderScreenHandler.java`,
      language: 'java',
      category: 'GUI & Networking',
      description: 'Unified AbstractContainerMenu backing the deposit slot and live checklist sync for both Builders and Leaders.',
      content: `package ${PKG}.gui;

import net.minecraft.world.entity.player.Inventory;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.inventory.AbstractContainerMenu;
import net.minecraft.world.inventory.Slot;
import net.minecraft.world.item.ItemStack;
import ${PKG}.registry.ModScreenHandlers;
import ${PKG}.state.BuilderInventory;

public final class BuildOrderScreenHandler extends AbstractContainerMenu {
    public static final int STORAGE_SLOTS = BuilderInventory.STORAGE_SIZE; // 27 slots (3x9)
    private static final int PLAYER_INV_END = STORAGE_SLOTS + 36;

    private final BuilderInventory targetInventory;
    public final int entityId;
    public final boolean isLeader;

    public BuildOrderScreenHandler(int syncId, Inventory playerInv, ModScreenHandlers.OpenPayload payload) {
        this(syncId, playerInv, new BuilderInventory(), payload.entityId(), payload.isLeader());
    }

    public BuildOrderScreenHandler(int syncId, Inventory playerInv, BuilderInventory targetInv, int entityId, boolean isLeader) {
        super(ModScreenHandlers.BUILD_ORDER_HANDLER, syncId);
        this.targetInventory = targetInv;
        this.entityId = entityId;
        this.isLeader = isLeader;

        // Slots 0..26: Foreman 27-slot Material Storage (3x9)
        for (int row = 0; row < 3; row++) {
            for (int col = 0; col < 9; col++) {
                this.addSlot(new Slot(targetInventory, col + row * 9, 8 + col * 18, 118 + row * 18));
            }
        }

        // Slots 27..53: Player Main Inventory (3x9)
        for (int row = 0; row < 3; row++) {
            for (int col = 0; col < 9; col++) {
                this.addSlot(new Slot(playerInv, col + row * 9 + 9, 8 + col * 18, 190 + row * 18));
            }
        }

        // Slots 54..62: Player Hotbar (1x9)
        for (int col = 0; col < 9; col++) {
            this.addSlot(new Slot(playerInv, col, 8 + col * 18, 248));
        }
    }

    public int getOccupiedSlotCount() {
        return targetInventory.getOccupiedSlotCount();
    }

    public boolean isStorageFull() {
        return targetInventory.isFull();
    }

    @Override
    public ItemStack quickMoveStack(Player player, int index) {
        Slot slot = this.slots.get(index);
        if (slot == null || !slot.hasItem()) {
            return ItemStack.EMPTY;
        }
        ItemStack stack = slot.getItem();
        ItemStack original = stack.copy();

        if (index < STORAGE_SLOTS) {
            // Shift-click from Foreman storage -> Player inventory/hotbar
            if (!this.moveItemStackTo(stack, STORAGE_SLOTS, PLAYER_INV_END, true)) {
                return ItemStack.EMPTY;
            }
        } else {
            // Shift-click from Player inventory/hotbar -> Foreman storage.
            // When all 27 slots are full (and no matching stack has room), returns EMPTY safely with zero loss.
            if (!this.moveItemStackTo(stack, 0, STORAGE_SLOTS, false)) {
                return ItemStack.EMPTY;
            }
        }

        if (stack.isEmpty()) {
            slot.set(ItemStack.EMPTY);
        } else {
            slot.setChanged();
        }
        if (stack.getCount() == original.getCount()) {
            return ItemStack.EMPTY;
        }
        slot.onTake(player, stack);
        return original;
    }

    @Override
    public boolean stillValid(Player player) {
        return true;
    }
}
`,
    },
    {
      path: `${BASE}/gui/BuildOrderScreen.java`,
      language: 'java',
      category: 'GUI & Networking',
      description: 'Single-screen unified Build-Order GUI client renderer (blueprint picker, coordinates, N/E/S/W, Check Location, Start, Cancel).',
      content: `package ${PKG}.gui;

import net.fabricmc.fabric.api.client.networking.v1.ClientPlayNetworking;
import net.minecraft.client.gui.GuiGraphicsExtractor;
import net.minecraft.client.gui.components.Button;
import net.minecraft.client.gui.components.EditBox;
import net.minecraft.client.gui.screens.inventory.AbstractContainerScreen;
import net.minecraft.core.BlockPos;
import net.minecraft.network.chat.Component;
import net.minecraft.world.entity.player.Inventory;
import ${PKG}.net.ModPayloads;

public final class BuildOrderScreen extends AbstractContainerScreen<BuildOrderScreenHandler> {
    private static final String[] BLUEPRINT_IDS = {
        "builder_villager:oak_cottage",
        "builder_villager:small_house",
        "builder_villager:wheat_farmstead",
        "builder_villager:storage_barn",
        "builder_villager:watchtower",
        "builder_villager:village_hall"
    };
    private static final String[] BLUEPRINT_LABELS = {
        "Oak Cottage (M · 3)",
        "Small House (S · 1)",
        "Wheat Farm (M · 3)",
        "Storage Barn (L · 6)",
        "Watchtower (S · 1)",
        "Village Hall (L · 6)"
    };
    private static final String[] DIRECTIONS = { "N", "E", "S", "W" };

    private int blueprintIndex = 0;
    private int directionIndex = 0;
    private EditBox xInput;
    private EditBox yInput;
    private EditBox zInput;

    public BuildOrderScreen(BuildOrderScreenHandler handler, Inventory inventory, Component title) {
        // 176x274 fits plan, X/Y/Z coordinate inputs, 3 command rows, 27-slot storage, and player inventory cleanly (inventoryLabelY = 274 - 94 = 180)
        super(handler, inventory, title, 176, 274);
    }

    private static EditBox createCoordBox(net.minecraft.client.gui.Font font, int bx, int by, int bw, String label, int initialValue) {
        EditBox box = new EditBox(font, bx, by, bw, 14, Component.literal(label));
        box.setMaxLength(7);
        box.setFilter(s -> s.isEmpty() || s.matches("-?\\\\d{0,7}"));
        box.setValue(String.valueOf(initialValue));
        return box;
    }

    private int parseCoord(EditBox box, int fallback) {
        if (box == null) return fallback;
        String raw = box.getValue().trim();
        if (raw.isEmpty() || raw.equals("-")) return fallback;
        try {
            return Integer.parseInt(raw);
        } catch (NumberFormatException ignored) {
            return fallback;
        }
    }

    private BlockPos parseTargetOrigin() {
        BlockPos fallback = (this.minecraft != null && this.minecraft.player != null)
            ? this.minecraft.player.blockPosition()
            : BlockPos.ZERO;
        int tx = parseCoord(xInput, fallback.getX());
        int ty = Math.max(-64, Math.min(319, parseCoord(yInput, fallback.getY())));
        int tz = parseCoord(zInput, fallback.getZ());
        return new BlockPos(tx, ty, tz);
    }

    @Override
    protected void init() {
        super.init();
        int x = this.leftPos;
        int y = this.topPos;

        BlockPos playerPos = (this.minecraft != null && this.minecraft.player != null)
            ? this.minecraft.player.blockPosition()
            : BlockPos.ZERO;

        // Row 1: Blueprint selector (exact tiers matching BlueprintRegistry)
        this.addRenderableWidget(
            Button.builder(Component.literal("Plan: " + BLUEPRINT_LABELS[blueprintIndex]), btn -> {
                blueprintIndex = (blueprintIndex + 1) % BLUEPRINT_IDS.length;
                btn.setMessage(Component.literal("Plan: " + BLUEPRINT_LABELS[blueprintIndex]));
            }).bounds(x + 8, y + 18, 160, 16).build()
        );

        // Row 2: Target X / Y / Z coordinate inputs + "Here" quick-fill button
        int prevX = parseCoord(xInput, playerPos.getX());
        int prevY = parseCoord(yInput, playerPos.getY());
        int prevZ = parseCoord(zInput, playerPos.getZ());
        xInput = createCoordBox(this.font, x + 15, y + 37, 34, "X", prevX);
        yInput = createCoordBox(this.font, x + 59, y + 37, 26, "Y", prevY);
        zInput = createCoordBox(this.font, x + 95, y + 37, 34, "Z", prevZ);
        this.addRenderableWidget(xInput);
        this.addRenderableWidget(yInput);
        this.addRenderableWidget(zInput);

        this.addRenderableWidget(
            Button.builder(Component.literal("Here"), btn -> {
                if (this.minecraft != null && this.minecraft.player != null) {
                    BlockPos pos = this.minecraft.player.blockPosition();
                    xInput.setValue(String.valueOf(pos.getX()));
                    yInput.setValue(String.valueOf(pos.getY()));
                    zInput.setValue(String.valueOf(pos.getZ()));
                }
            }).bounds(x + 132, y + 37, 36, 14).build()
        );

        // Row 3: Facing direction, Check Site (range + footprint + overlap), Guide Book
        this.addRenderableWidget(
            Button.builder(Component.literal("Dir: " + DIRECTIONS[directionIndex]), btn -> {
                directionIndex = (directionIndex + 1) % DIRECTIONS.length;
                btn.setMessage(Component.literal("Dir: " + DIRECTIONS[directionIndex]));
            }).bounds(x + 8, y + 54, 44, 16).build()
        );

        this.addRenderableWidget(
            Button.builder(Component.literal("Check Site"), btn ->
                ClientPlayNetworking.send(new ModPayloads.CheckLocationC2S(
                    this.menu.entityId,
                    BLUEPRINT_IDS[blueprintIndex],
                    parseTargetOrigin(),
                    DIRECTIONS[directionIndex]
                ))
            ).bounds(x + 55, y + 54, 66, 16).build()
        );

        this.addRenderableWidget(
            Button.builder(Component.literal("Guide"), btn -> {
                if (this.minecraft != null) {
                    this.minecraft.gui.setScreen(new BuilderGuideScreen());
                }
            }).bounds(x + 124, y + 54, 44, 16).build()
        );

        // Row 4: Recruit closest Builder, Start Build (uses typed X/Y/Z & Dir), Cancel & Refund
        this.addRenderableWidget(
            Button.builder(Component.literal("Recruit"), btn ->
                ClientPlayNetworking.send(new ModPayloads.RecruitNearestC2S(this.menu.entityId))
            ).bounds(x + 8, y + 72, 46, 16).build()
        );

        this.addRenderableWidget(
            Button.builder(Component.literal("Start Build"), btn ->
                ClientPlayNetworking.send(new ModPayloads.StartOrderC2S(
                    this.menu.entityId,
                    BLUEPRINT_IDS[blueprintIndex],
                    parseTargetOrigin(),
                    DIRECTIONS[directionIndex]
                ))
            ).bounds(x + 57, y + 72, 62, 16).build()
        );

        this.addRenderableWidget(
            Button.builder(Component.literal("Cancel"), btn ->
                ClientPlayNetworking.send(new ModPayloads.CancelOrderC2S(this.menu.entityId))
            ).bounds(x + 122, y + 72, 46, 16).build()
        );

        // Row 5: Materials Checklist (or Creative free status) & Dismiss All crew
        this.addRenderableWidget(
            Button.builder(Component.literal("Materials"), btn ->
                ClientPlayNetworking.send(new ModPayloads.ShowMaterialsC2S(
                    this.menu.entityId,
                    BLUEPRINT_IDS[blueprintIndex]
                ))
            ).bounds(x + 8, y + 90, 80, 16).build()
        );

        this.addRenderableWidget(
            Button.builder(Component.literal("Dismiss All"), btn ->
                ClientPlayNetworking.send(new ModPayloads.DismissCrewC2S(this.menu.entityId))
            ).bounds(x + 91, y + 90, 77, 16).build()
        );
    }

    @Override
    public void extractBackground(GuiGraphicsExtractor graphics, int mouseX, int mouseY, float delta) {
        super.extractBackground(graphics, mouseX, mouseY, delta);
        int x = this.leftPos;
        int y = this.topPos;

        // Blueprint & Brass outer frame + parchment body
        graphics.fill(x - 1, y - 1, x + this.imageWidth + 1, y + this.imageHeight + 1, 0xFF245075);
        graphics.fill(x, y, x + this.imageWidth, y + this.imageHeight, 0xFFF4F1EA);
        graphics.fill(x, y, x + this.imageWidth, y + 3, 0xFFDFB252);
        graphics.outline(x, y, this.imageWidth, this.imageHeight, 0xFF8B7E68);

        // Coordinate labels beside X/Y/Z input boxes
        graphics.text(this.font, "X", x + 8, y + 40, 0xFF245075, false);
        graphics.text(this.font, "Y", x + 52, y + 40, 0xFF245075, false);
        graphics.text(this.font, "Z", x + 88, y + 40, 0xFF245075, false);

        // Live storage & mode status header right above the 27-slot Foreman inventory
        int used = this.menu.getOccupiedSlotCount();
        boolean full = this.menu.isStorageFull();
        boolean creative = this.minecraft != null && this.minecraft.player != null && this.minecraft.player.isCreative();
        String modeTag = creative ? " | Creative" : " | Survival";
        String storageLabel = full
            ? "FULL (27/27)" + modeTag
            : "Storage: " + used + "/27" + modeTag;
        graphics.text(this.font, storageLabel, x + 8, y + 108, full ? 0xFFB23A2A : 0xFF245075, false);

        // Foreman 27-slot Material Storage bevel frames (matches slots 0..26 at x+8, y+118)
        for (int row = 0; row < 3; row++) {
            for (int col = 0; col < 9; col++) {
                drawSlotFrame(graphics, x + 7 + col * 18, y + 117 + row * 18);
            }
        }

        // Player Inventory bevel frames (matches 3x9 at y+190 and hotbar at y+248)
        for (int row = 0; row < 3; row++) {
            for (int col = 0; col < 9; col++) {
                drawSlotFrame(graphics, x + 7 + col * 18, y + 189 + row * 18);
            }
        }
        for (int col = 0; col < 9; col++) {
            drawSlotFrame(graphics, x + 7 + col * 18, y + 247);
        }
    }

    private void drawSlotFrame(GuiGraphicsExtractor graphics, int sx, int sy) {
        graphics.fill(sx, sy, sx + 18, sy + 18, 0xFF5E5649);
        graphics.fill(sx + 1, sy + 1, sx + 18, sy + 18, 0xFFFFFFFF);
        graphics.fill(sx + 1, sy + 1, sx + 17, sy + 17, 0xFFC8C2B6);
    }

    @Override
    public void extractRenderState(GuiGraphicsExtractor graphics, int mouseX, int mouseY, float delta) {
        super.extractRenderState(graphics, mouseX, mouseY, delta);
        this.extractTooltip(graphics, mouseX, mouseY);
    }
}
`,
    },
    {
      path: `${BASE}/item/BuilderGuideItem.java`,
      language: 'java',
      category: 'GUI & Networking',
      description: "Custom Builder's Guide item: right-clicking opens the native in-game BuilderGuideScreen (no Patchouli required).",
      content: `package ${PKG}.item;

import net.minecraft.world.InteractionHand;
import net.minecraft.world.InteractionResult;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.item.Item;
import net.minecraft.world.level.Level;

public final class BuilderGuideItem extends Item {
    /** Assigned on the client in BuilderVillagerClient to avoid referencing client classes on servers. */
    public static Runnable clientOpener = () -> {};

    public BuilderGuideItem(Properties properties) {
        super(properties);
    }

    @Override
    public InteractionResult use(Level level, Player user, InteractionHand hand) {
        if (level.isClientSide()) {
            clientOpener.run();
        }
        return InteractionResult.SUCCESS;
    }
}
`,
    },
    {
      path: `${BASE}/gui/BuilderGuideScreen.java`,
      language: 'java',
      category: 'GUI & Networking',
      description: "Native Blueprint & Brass in-game Guide Book screen displaying mod introduction, real Minecraft ItemStack crafting grids for both workbenches & book, and villager job assignment steps.",
      content: `package ${PKG}.gui;

import net.minecraft.client.gui.GuiGraphicsExtractor;
import net.minecraft.client.gui.components.Button;
import net.minecraft.client.gui.screens.Screen;
import net.minecraft.network.chat.Component;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.item.Items;
import ${PKG}.registry.ModBlocks;

public final class BuilderGuideScreen extends Screen {
    private static final int BOOK_W = 368;
    private static final int BOOK_H = 226;

    // Blueprint & Brass palette matching the Builder's Guide reference cover
    private static final int COL_COVER_BLUE = 0xFF245075;
    private static final int COL_COVER_DARK = 0xFF193852;
    private static final int COL_BRASS = 0xFFDFB252;
    private static final int COL_AMBER = 0xFFE49A28;
    private static final int COL_PARCHMENT_LEFT = 0xFFEFE6D2;
    private static final int COL_PARCHMENT_RIGHT = 0xFFFAF5E9;
    private static final int COL_SPINE = 0xFFB9A47D;
    private static final int COL_INK_TITLE = 0xFF1D3E5B;
    private static final int COL_INK_BODY = 0xFF383228;
    private static final int COL_ACCENT_BRICK = 0xFFB2553A;
    private static final int COL_RIBBON_GOLD = 0xFFF4BE2D;
    private static final int COL_RIBBON_EDGE = 0xFFE2761B;
    private static final int COL_LEATHER = 0xFF6F4124;

    private static final String[] PAGE_TITLES = {
        "00 Introduction",
        "01 Workbenches",
        "02 Guide Recipe",
        "03 Make a Builder",
        "04 Recruit a Crew",
        "05 Materials",
        "06 Build Orders",
        "07 Build Rules"
    };

    private int page = 0;

    public BuilderGuideScreen() {
        super(Component.literal("Builder's Guide"));
    }

    @Override
    protected void init() {
        int left = (this.width - BOOK_W) / 2;
        int top = (this.height - BOOK_H) / 2;

        // Previous / Next page buttons at bottom of the right parchment page
        this.addRenderableWidget(Button.builder(Component.literal("< Prev"), btn -> {
            if (page > 0) page--;
        }).bounds(left + 148, top + BOOK_H - 30, 58, 18).build());

        this.addRenderableWidget(Button.builder(Component.literal("Next >"), btn -> {
            if (page < PAGE_TITLES.length - 1) page++;
        }).bounds(left + BOOK_W - 76, top + BOOK_H - 30, 58, 18).build());

        // Clickable left-page Table of Contents entries (8 compact rows)
        for (int i = 0; i < PAGE_TITLES.length; i++) {
            final int idx = i;
            this.addRenderableWidget(Button.builder(Component.literal(PAGE_TITLES[i]), btn -> page = idx)
                .bounds(left + 18, top + 34 + i * 20, 114, 18).build());
        }
    }

    @Override
    public void extractBackground(GuiGraphicsExtractor graphics, int mouseX, int mouseY, float delta) {
        super.extractBackground(graphics, mouseX, mouseY, delta);

        int x = (this.width - BOOK_W) / 2;
        int y = (this.height - BOOK_H) / 2;

        // Outer Blueprint-Blue cover board + dark edge
        graphics.fill(x - 2, y - 2, x + BOOK_W + 2, y + BOOK_H + 2, COL_COVER_DARK);
        graphics.fill(x, y, x + BOOK_W, y + BOOK_H, COL_COVER_BLUE);

        // Brass L-corner brackets
        drawCornerBrackets(graphics, x, y, BOOK_W, BOOK_H);

        // Hanging golden-orange ribbon bookmark on bottom-left edge
        graphics.fill(x + 42, y + BOOK_H, x + 56, y + BOOK_H + 14, COL_RIBBON_EDGE);
        graphics.fill(x + 45, y + BOOK_H, x + 53, y + BOOK_H + 11, COL_RIBBON_GOLD);

        // Right leather clasp tab with hazard stripes
        graphics.fill(x + BOOK_W, y + BOOK_H / 2 - 20, x + BOOK_W + 8, y + BOOK_H / 2 + 20, COL_LEATHER);
        for (int s = 0; s < 5; s++) {
            graphics.fill(x + BOOK_W + 2, y + BOOK_H / 2 - 14 + s * 6, x + BOOK_W + 6, y + BOOK_H / 2 - 11 + s * 6,
                s % 2 == 0 ? 0xFFF2BC2C : 0xFF1E2124);
        }

        // Amber inner trim & open parchment pages
        graphics.fill(x + 8, y + 8, x + BOOK_W - 8, y + BOOK_H - 8, COL_AMBER);
        graphics.fill(x + 11, y + 11, x + 138, y + BOOK_H - 11, COL_PARCHMENT_LEFT);
        graphics.fill(x + 138, y + 11, x + 140, y + BOOK_H - 11, COL_SPINE);
        graphics.fill(x + 140, y + 11, x + BOOK_W - 11, y + BOOK_H - 11, COL_PARCHMENT_RIGHT);

        // Left Contents heading
        graphics.text(this.font, "Contents", x + 22, y + 19, COL_INK_TITLE, false);

        // Right Page Header & Body
        int rx = x + 150;
        int ry = y + 18;
        graphics.text(this.font, "PAGE " + (page + 1) + " / " + PAGE_TITLES.length, rx, ry, COL_ACCENT_BRICK, false);
        graphics.text(this.font, PAGE_TITLES[page], rx, ry + 11, COL_INK_TITLE, false);
        graphics.fill(rx, ry + 22, x + BOOK_W - 20, ry + 23, 0xFFD9C6A0);

        switch (page) {
            case 0 -> renderIntroPage(graphics, rx, ry + 30, mouseX, mouseY);
            case 1 -> renderWorkbenchRecipesPage(graphics, rx, ry + 29, mouseX, mouseY);
            case 2 -> renderGuideRecipePage(graphics, rx, ry + 30, mouseX, mouseY);
            case 3 -> renderMakeBuilderPage(graphics, rx, ry + 30, mouseX, mouseY);
            case 4 -> renderRecruitCrewPage(graphics, rx, ry + 30, mouseX, mouseY);
            case 5 -> renderTextPage(graphics, rx, ry + 32, new String[]{
                "Right-click a Builder or Foreman to",
                "open the unified Build-Order GUI.",
                "",
                "Move items ONLY via the Deposit Slot",
                "(no raw right-click item handing).",
                "",
                "Unneeded items are rejected. Surplus",
                "stays saved; checklist caps at 100%."
            });
            case 6 -> renderTextPage(graphics, rx, ry + 32, new String[]{
                "1. Pick blueprint (Housing/Farm/Util).",
                "2. Set X/Z coords or Use My Position.",
                "3. Choose N, E, S, or W facing.",
                "4. Press Check Location (validates",
                "   range, rotated box & overlap).",
                "5. Fill checklist (skipped in Creative).",
                "6. Press Start — or Cancel to refund!"
            });
            case 7 -> renderTextPage(graphics, rx, ry + 32, new String[]{
                "Tiers: Small=1, Medium=3, Large=6.",
                "Closest idle linked Builders walk to",
                "site and split the longest axis into",
                "parallel zones (max 8 per crew).",
                "",
                "Worker dies: zone stops, others finish.",
                "Leader dies: job freezes, reserved",
                "items drop & crew unlinks safely."
            });
        }
    }

    @Override
    public void extractRenderState(GuiGraphicsExtractor graphics, int mouseX, int mouseY, float delta) {
        super.extractRenderState(graphics, mouseX, mouseY, delta);
    }

    private void renderIntroPage(GuiGraphicsExtractor graphics, int rx, int ry, int mouseX, int mouseY) {
        renderTextPage(graphics, rx, ry, new String[]{
            "Welcome to the Builder Villager Mod!",
            "Builders construct blueprints block by",
            "block. Foremen lead crews of up to 8.",
            "",
            "Starter block — Builder's Workbench:"
        });
        ItemStack[] wb = {
            new ItemStack(Items.OAK_PLANKS), new ItemStack(Items.OAK_PLANKS), ItemStack.EMPTY,
            new ItemStack(Items.COBBLESTONE), new ItemStack(Items.COBBLESTONE), ItemStack.EMPTY,
            ItemStack.EMPTY, ItemStack.EMPTY, ItemStack.EMPTY
        };
        drawCraftingGrid(graphics, rx, ry + 64, wb, new ItemStack(ModBlocks.BUILDERS_WORKBENCH_ITEM), mouseX, mouseY);
    }

    private void renderWorkbenchRecipesPage(GuiGraphicsExtractor graphics, int rx, int ry, int mouseX, int mouseY) {
        graphics.text(this.font, "Builder's Workbench (Builder Job)", rx, ry, COL_INK_TITLE, false);
        ItemStack[] wb = {
            new ItemStack(Items.OAK_PLANKS), new ItemStack(Items.OAK_PLANKS), ItemStack.EMPTY,
            new ItemStack(Items.COBBLESTONE), new ItemStack(Items.COBBLESTONE), ItemStack.EMPTY,
            ItemStack.EMPTY, ItemStack.EMPTY, ItemStack.EMPTY
        };
        drawCraftingGrid(graphics, rx, ry + 11, wb, new ItemStack(ModBlocks.BUILDERS_WORKBENCH_ITEM), mouseX, mouseY);

        int y2 = ry + 72;
        graphics.text(this.font, "Foreman's Desk (Leader Job)", rx, y2, COL_INK_TITLE, false);
        ItemStack[] desk = {
            new ItemStack(Items.PAPER), new ItemStack(Items.PAPER), new ItemStack(Items.PAPER),
            ItemStack.EMPTY, new ItemStack(Items.LECTERN), ItemStack.EMPTY,
            new ItemStack(Items.DARK_OAK_PLANKS), new ItemStack(Items.DARK_OAK_PLANKS), new ItemStack(Items.DARK_OAK_PLANKS)
        };
        drawCraftingGrid(graphics, rx, y2 + 11, desk, new ItemStack(ModBlocks.FOREMANS_DESK_ITEM), mouseX, mouseY);
    }

    private void renderGuideRecipePage(GuiGraphicsExtractor graphics, int rx, int ry, int mouseX, int mouseY) {
        graphics.text(this.font, "Builder's Guide (Replacement)", rx, ry, COL_INK_TITLE, false);
        ItemStack[] guide = {
            ItemStack.EMPTY, new ItemStack(Items.OAK_PLANKS), ItemStack.EMPTY,
            new ItemStack(Items.BRICK), new ItemStack(Items.BOOK), new ItemStack(Items.BRICK),
            ItemStack.EMPTY, new ItemStack(Items.OAK_PLANKS), ItemStack.EMPTY
        };
        drawCraftingGrid(graphics, rx, ry + 14, guide, new ItemStack(ModBlocks.BUILDER_GUIDE_BOOK), mouseX, mouseY);

        renderTextPage(graphics, rx, ry + 80, new String[]{
            "Granted automatically the first time",
            "you place a Builder's Workbench.",
            "",
            "Craft another copy anytime using",
            "2 Oak Planks, 2 Bricks, and 1 Book."
        });
    }

    private void renderMakeBuilderPage(GuiGraphicsExtractor graphics, int rx, int ry, int mouseX, int mouseY) {
        graphics.text(this.font, "Stage A: Make a Builder Worker", rx, ry, COL_INK_TITLE, false);
        renderTextPage(graphics, rx, ry + 13, new String[]{
            "1. Place a Builder's Workbench.",
            "2. Bring an unemployed villager",
            "   within 48 blocks (max 1 per block).",
            "3. During work hours, green sparkles",
            "   appear — villager equips outfit.",
            "4. Right-click to open Build GUI.",
            "",
            "Ignored? Check: not a nitwit, no",
            "prior trades, daytime, unclaimed."
        });
        drawSlot(graphics, rx + 4, ry + 119, new ItemStack(ModBlocks.BUILDERS_WORKBENCH_ITEM), mouseX, mouseY);
        graphics.text(this.font, "-> Builder Worker", rx + 26, ry + 123, COL_INK_BODY, false);
    }

    private void renderRecruitCrewPage(GuiGraphicsExtractor graphics, int rx, int ry, int mouseX, int mouseY) {
        graphics.text(this.font, "Stage B: Foreman & Crew Roster", rx, ry, COL_INK_TITLE, false);
        renderTextPage(graphics, rx, ry + 13, new String[]{
            "1. Place a Foreman's Desk near an",
            "   unemployed villager -> Foreman.",
            "2. Right-click Foreman -> Roster GUI.",
            "3. Press 'Recruit Builder', then click",
            "   any free Builder worker to link.",
            "4. Cap: 8 Builders per Foreman (one",
            "   Foreman each). Use Dismiss to",
            "   unlink cleanly without harm."
        });
        drawSlot(graphics, rx + 4, ry + 119, new ItemStack(ModBlocks.FOREMANS_DESK_ITEM), mouseX, mouseY);
        graphics.text(this.font, "-> Manages up to 8", rx + 26, ry + 123, COL_INK_BODY, false);
    }

    private void renderTextPage(GuiGraphicsExtractor graphics, int rx, int ry, String[] lines) {
        int lineY = ry;
        for (String line : lines) {
            graphics.text(this.font, line, rx, lineY, COL_INK_BODY, false);
            lineY += 12;
        }
    }

    /** Draws an authentic Minecraft beveled 3×3 crafting table UI with real ItemStack rendering & tooltips. */
    private void drawCraftingGrid(GuiGraphicsExtractor graphics, int x, int y, ItemStack[] pattern, ItemStack output, int mouseX, int mouseY) {
        graphics.fill(x - 3, y - 3, x + 114, y + 57, 0xFFC6C6C6);
        for (int r = 0; r < 3; r++) {
            for (int c = 0; c < 3; c++) {
                drawSlot(graphics, x + c * 18, y + r * 18, pattern[r * 3 + c], mouseX, mouseY);
            }
        }
        graphics.text(this.font, "->", x + 62, y + 22, 0xFF505050, false);
        drawSlot(graphics, x + 84, y + 18, output, mouseX, mouseY);
    }

    private void drawSlot(GuiGraphicsExtractor graphics, int sx, int sy, ItemStack stack, int mouseX, int mouseY) {
        graphics.fill(sx, sy, sx + 18, sy + 18, 0xFF373737);
        graphics.fill(sx + 1, sy + 1, sx + 18, sy + 18, 0xFFFFFFFF);
        graphics.fill(sx + 1, sy + 1, sx + 17, sy + 17, 0xFF8B8B8B);
        if (!stack.isEmpty()) {
            graphics.item(stack, sx + 1, sy + 1);
            if (mouseX >= sx && mouseX <= sx + 18 && mouseY >= sy && mouseY <= sy + 18) {
                graphics.setTooltipForNextFrame(this.font, stack, mouseX, mouseY);
            }
        }
    }

    private void drawCornerBrackets(GuiGraphicsExtractor graphics, int x, int y, int w, int h) {
        int l = 16;
        int t = 4;
        graphics.fill(x, y, x + l, y + t, COL_BRASS);
        graphics.fill(x, y, x + t, y + l, COL_BRASS);
        graphics.fill(x + w - l, y, x + w, y + t, COL_BRASS);
        graphics.fill(x + w - t, y, x + w, y + l, COL_BRASS);
        graphics.fill(x, y + h - t, x + l, y + h, COL_BRASS);
        graphics.fill(x, y + h - l, x + t, y + h, COL_BRASS);
        graphics.fill(x + w - l, y + h - t, x + w, y + h, COL_BRASS);
        graphics.fill(x + w - t, y + h - l, x + w, y + h, COL_BRASS);
    }

    @Override
    public boolean isPauseScreen() {
        return false;
    }
}
`,
    },
    {
      path: `${BASE}/net/ModPayloads.java`,
      language: 'java',
      category: 'GUI & Networking',
      description: 'Server-authoritative custom networking payloads for Check Location, Start, Cancel, Recruit, and Dismiss.',
      content: `package ${PKG}.net;

import net.fabricmc.fabric.api.networking.v1.PayloadTypeRegistry;
import net.fabricmc.fabric.api.networking.v1.ServerPlayNetworking;
import net.minecraft.core.BlockPos;
import net.minecraft.core.Direction;
import net.minecraft.network.RegistryFriendlyByteBuf;
import net.minecraft.network.chat.Component;
import net.minecraft.network.codec.ByteBufCodecs;
import net.minecraft.network.codec.StreamCodec;
import net.minecraft.network.protocol.common.custom.CustomPacketPayload;
import net.minecraft.resources.Identifier;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.server.level.ServerPlayer;
import net.minecraft.world.entity.Entity;
import net.minecraft.world.entity.item.ItemEntity;
import net.minecraft.world.entity.npc.villager.Villager;
import net.minecraft.world.item.Item;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.level.levelgen.structure.BoundingBox;
import ${PKG}.BuilderVillagerMod;
import ${PKG}.ai.LeaderDispatchService;
import ${PKG}.blueprint.BlueprintEntry;
import ${PKG}.blueprint.BlueprintRegistry;
import ${PKG}.blueprint.RotationHelper;
import ${PKG}.registry.ModProfessions;
import ${PKG}.state.BuildStateMachine;
import ${PKG}.state.BuilderData;
import ${PKG}.state.LeaderData;
import ${PKG}.state.ReservationManager;
import ${PKG}.state.VillagerAccessor;

import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

public final class ModPayloads {
    public record CheckLocationC2S(int entityId, String blueprintId, BlockPos origin, String direction) implements CustomPacketPayload {
        public static final CustomPacketPayload.Type<CheckLocationC2S> TYPE =
            new CustomPacketPayload.Type<>(BuilderVillagerMod.id("check_location"));
        public static final StreamCodec<RegistryFriendlyByteBuf, CheckLocationC2S> CODEC = StreamCodec.composite(
            ByteBufCodecs.VAR_INT, CheckLocationC2S::entityId,
            ByteBufCodecs.STRING_UTF8, CheckLocationC2S::blueprintId,
            BlockPos.STREAM_CODEC, CheckLocationC2S::origin,
            ByteBufCodecs.STRING_UTF8, CheckLocationC2S::direction,
            CheckLocationC2S::new
        );

        @Override
        public Type<? extends CustomPacketPayload> type() { return TYPE; }
    }

    public record StartOrderC2S(int entityId, String blueprintId, BlockPos origin, String direction) implements CustomPacketPayload {
        public static final CustomPacketPayload.Type<StartOrderC2S> TYPE =
            new CustomPacketPayload.Type<>(BuilderVillagerMod.id("start_order"));
        public static final StreamCodec<RegistryFriendlyByteBuf, StartOrderC2S> CODEC = StreamCodec.composite(
            ByteBufCodecs.VAR_INT, StartOrderC2S::entityId,
            ByteBufCodecs.STRING_UTF8, StartOrderC2S::blueprintId,
            BlockPos.STREAM_CODEC, StartOrderC2S::origin,
            ByteBufCodecs.STRING_UTF8, StartOrderC2S::direction,
            StartOrderC2S::new
        );

        @Override
        public Type<? extends CustomPacketPayload> type() { return TYPE; }
    }

    public record CancelOrderC2S(int entityId) implements CustomPacketPayload {
        public static final CustomPacketPayload.Type<CancelOrderC2S> TYPE =
            new CustomPacketPayload.Type<>(BuilderVillagerMod.id("cancel_order"));
        public static final StreamCodec<RegistryFriendlyByteBuf, CancelOrderC2S> CODEC = StreamCodec.composite(
            ByteBufCodecs.VAR_INT, CancelOrderC2S::entityId,
            CancelOrderC2S::new
        );

        @Override
        public Type<? extends CustomPacketPayload> type() { return TYPE; }
    }

    public record RecruitNearestC2S(int entityId) implements CustomPacketPayload {
        public static final CustomPacketPayload.Type<RecruitNearestC2S> TYPE =
            new CustomPacketPayload.Type<>(BuilderVillagerMod.id("recruit_nearest"));
        public static final StreamCodec<RegistryFriendlyByteBuf, RecruitNearestC2S> CODEC = StreamCodec.composite(
            ByteBufCodecs.VAR_INT, RecruitNearestC2S::entityId,
            RecruitNearestC2S::new
        );

        @Override
        public Type<? extends CustomPacketPayload> type() { return TYPE; }
    }

    public record DismissCrewC2S(int entityId) implements CustomPacketPayload {
        public static final CustomPacketPayload.Type<DismissCrewC2S> TYPE =
            new CustomPacketPayload.Type<>(BuilderVillagerMod.id("dismiss_crew"));
        public static final StreamCodec<RegistryFriendlyByteBuf, DismissCrewC2S> CODEC = StreamCodec.composite(
            ByteBufCodecs.VAR_INT, DismissCrewC2S::entityId,
            DismissCrewC2S::new
        );

        @Override
        public Type<? extends CustomPacketPayload> type() { return TYPE; }
    }

    public record ShowMaterialsC2S(int entityId, String blueprintId) implements CustomPacketPayload {
        public static final CustomPacketPayload.Type<ShowMaterialsC2S> TYPE =
            new CustomPacketPayload.Type<>(BuilderVillagerMod.id("show_materials"));
        public static final StreamCodec<RegistryFriendlyByteBuf, ShowMaterialsC2S> CODEC = StreamCodec.composite(
            ByteBufCodecs.VAR_INT, ShowMaterialsC2S::entityId,
            ByteBufCodecs.STRING_UTF8, ShowMaterialsC2S::blueprintId,
            ShowMaterialsC2S::new
        );

        @Override
        public Type<? extends CustomPacketPayload> type() { return TYPE; }
    }

    private static Direction parseDirection(String dir) {
        return switch (dir) {
            case "E" -> Direction.EAST;
            case "S" -> Direction.SOUTH;
            case "W" -> Direction.WEST;
            default -> Direction.NORTH;
        };
    }

    private static Optional<BlueprintEntry> findBlueprint(String rawId) {
        Identifier id = Identifier.tryParse(rawId);
        return id == null ? Optional.empty() : BlueprintRegistry.get(id);
    }

    private static Villager findLeader(ServerLevel level, int entityId) {
        Entity entity = level.getEntity(entityId);
        if (entity instanceof Villager v && v.getVillagerData().profession().is(ModProfessions.LEADER_KEY)) {
            return v;
        }
        return null;
    }

    public static void registerServer() {
        PayloadTypeRegistry.serverboundPlay().register(CheckLocationC2S.TYPE, CheckLocationC2S.CODEC);
        PayloadTypeRegistry.serverboundPlay().register(StartOrderC2S.TYPE, StartOrderC2S.CODEC);
        PayloadTypeRegistry.serverboundPlay().register(CancelOrderC2S.TYPE, CancelOrderC2S.CODEC);
        PayloadTypeRegistry.serverboundPlay().register(RecruitNearestC2S.TYPE, RecruitNearestC2S.CODEC);
        PayloadTypeRegistry.serverboundPlay().register(DismissCrewC2S.TYPE, DismissCrewC2S.CODEC);
        PayloadTypeRegistry.serverboundPlay().register(ShowMaterialsC2S.TYPE, ShowMaterialsC2S.CODEC);

        ServerPlayNetworking.registerGlobalReceiver(CheckLocationC2S.TYPE, (payload, ctx) ->
            ctx.server().execute(() -> {
                ServerPlayer player = ctx.player();
                if (!(player.level() instanceof ServerLevel level)) return;
                Villager leader = findLeader(level, payload.entityId());
                Optional<BlueprintEntry> bpOpt = findBlueprint(payload.blueprintId());
                if (leader == null || bpOpt.isEmpty()) return;

                BlueprintEntry bp = bpOpt.get();
                double dist = Math.sqrt(leader.distanceToSqr(payload.origin().getX(), payload.origin().getY(), payload.origin().getZ()));
                if (dist > BuilderVillagerMod.MAX_ORDER_RANGE) {
                    player.sendSystemMessage(Component.translatable("message.builder_villager.too_far"));
                    return;
                }
                BoundingBox box = RotationHelper.computeBoundingBox(
                    payload.origin(), bp.width(), bp.length(), bp.height(), parseDirection(payload.direction())
                );
                Optional<ReservationManager.Reservation> overlap = ReservationManager.findOverlap(level, box);
                if (overlap.isPresent()) {
                    player.sendSystemMessage(Component.translatable("message.builder_villager.overlap"));
                    return;
                }
                player.sendSystemMessage(Component.literal(
                    "Site OK: " + bp.displayName() + " (" + box.getXSpan() + "x" + box.getYSpan() + "x" + box.getZSpan()
                        + ") at " + payload.origin().getX() + " " + payload.origin().getY() + " " + payload.origin().getZ()
                        + " dir " + payload.direction() + (player.isCreative() ? " [Creative: free]" : "")
                ));
            })
        );

        ServerPlayNetworking.registerGlobalReceiver(RecruitNearestC2S.TYPE, (payload, ctx) ->
            ctx.server().execute(() -> {
                ServerPlayer player = ctx.player();
                if (!(player.level() instanceof ServerLevel level)) return;
                Villager leader = findLeader(level, payload.entityId());
                if (leader == null) return;

                LeaderData ld = ((VillagerAccessor) leader).builderMod$getLeaderData();
                if (!ld.canRecruit()) {
                    player.sendSystemMessage(Component.translatable("message.builder_villager.roster_full"));
                    return;
                }
                List<Villager> nearby = level.getEntitiesOfClass(
                    Villager.class,
                    leader.getBoundingBox().inflate(BuilderVillagerMod.MAX_WORKER_TRAVEL_RANGE)
                );
                nearby.sort(Comparator.comparingDouble(v -> v.distanceToSqr(leader)));
                for (Villager candidate : nearby) {
                    if (!candidate.isAlive() || !candidate.getVillagerData().profession().is(ModProfessions.BUILDER_KEY)) continue;
                    BuilderData bd = ((VillagerAccessor) candidate).builderMod$getBuilderData();
                    if (bd.linkedLeaderUuid != null) continue;
                    String err = LeaderDispatchService.tryRecruit(leader, candidate);
                    if (err == null) {
                        player.sendSystemMessage(Component.literal(
                            "Recruited " + candidate.getName().getString() + "! Crew: "
                                + ld.roster.size() + "/" + BuilderVillagerMod.ROSTER_CAP
                        ));
                    } else {
                        player.sendSystemMessage(Component.literal(err));
                    }
                    return;
                }
                player.sendSystemMessage(Component.literal("No free Builders within 32 blocks."));
            })
        );

        ServerPlayNetworking.registerGlobalReceiver(DismissCrewC2S.TYPE, (payload, ctx) ->
            ctx.server().execute(() -> {
                ServerPlayer player = ctx.player();
                if (!(player.level() instanceof ServerLevel level)) return;
                Villager leader = findLeader(level, payload.entityId());
                if (leader == null) return;

                LeaderData ld = ((VillagerAccessor) leader).builderMod$getLeaderData();
                int count = ld.roster.size();
                for (UUID bId : List.copyOf(ld.roster)) {
                    if (level.getEntity(bId) instanceof Villager builder) {
                        LeaderDispatchService.dismiss(leader, builder);
                    }
                }
                ld.roster.clear();
                player.sendSystemMessage(Component.literal("Dismissed " + count + " Builder(s) from this Foreman."));
            })
        );

        ServerPlayNetworking.registerGlobalReceiver(ShowMaterialsC2S.TYPE, (payload, ctx) ->
            ctx.server().execute(() -> {
                ServerPlayer player = ctx.player();
                if (!(player.level() instanceof ServerLevel level)) return;
                Villager leader = findLeader(level, payload.entityId());
                Optional<BlueprintEntry> bpOpt = findBlueprint(payload.blueprintId());
                if (leader == null || bpOpt.isEmpty()) return;

                BlueprintEntry bp = bpOpt.get();
                if (player.isCreative()) {
                    player.sendSystemMessage(Component.literal(
                        bp.displayName() + " — Creative mode: no materials required (recommended "
                            + bp.recommendedWorkers() + " worker(s))."
                    ));
                    return;
                }
                LeaderData ld = ((VillagerAccessor) leader).builderMod$getLeaderData();
                Map<Item, Integer> capped = ld.inventory.computeCappedChecklist(bp);
                StringBuilder sb = new StringBuilder(bp.displayName()).append(": ");
                boolean first = true;
                for (var entry : bp.materialCosts().entrySet()) {
                    if (!first) sb.append(", ");
                    first = false;
                    int have = capped.getOrDefault(entry.getKey(), 0);
                    sb.append(new ItemStack(entry.getKey()).getHoverName().getString())
                        .append(" ").append(have).append("/").append(entry.getValue());
                }
                player.sendSystemMessage(Component.literal(sb.toString()));
            })
        );

        ServerPlayNetworking.registerGlobalReceiver(StartOrderC2S.TYPE, (payload, ctx) ->
            ctx.server().execute(() -> {
                ServerPlayer player = ctx.player();
                if (!(player.level() instanceof ServerLevel level)) return;
                Villager leader = findLeader(level, payload.entityId());
                Optional<BlueprintEntry> bpOpt = findBlueprint(payload.blueprintId());
                if (leader == null || bpOpt.isEmpty()) return;

                LeaderData ld = ((VillagerAccessor) leader).builderMod$getLeaderData();
                if (ld.activeOrderId != null) {
                    player.sendSystemMessage(Component.literal("This Foreman already has an active build. Cancel it first."));
                    return;
                }
                if (ld.roster.isEmpty()) {
                    player.sendSystemMessage(Component.literal("No Builders on crew yet. Press Recruit first."));
                    return;
                }
                BlueprintEntry bp = bpOpt.get();
                double dist = Math.sqrt(leader.distanceToSqr(payload.origin().getX(), payload.origin().getY(), payload.origin().getZ()));
                if (dist > BuilderVillagerMod.MAX_ORDER_RANGE) {
                    player.sendSystemMessage(Component.translatable("message.builder_villager.too_far"));
                    return;
                }
                Direction facing = parseDirection(payload.direction());
                BoundingBox box = RotationHelper.computeBoundingBox(
                    payload.origin(), bp.width(), bp.length(), bp.height(), facing
                );
                if (ReservationManager.findOverlap(level, box).isPresent()) {
                    player.sendSystemMessage(Component.translatable("message.builder_villager.overlap"));
                    return;
                }
                boolean creative = player.isCreative();
                if (!creative && !ld.inventory.isChecklistComplete(bp)) {
                    player.sendSystemMessage(Component.literal("Missing materials! Click Materials to check what is still needed."));
                    return;
                }
                int dispatched = LeaderDispatchService.dispatchGroupBuild(
                    level, leader, bp, payload.origin(), facing, box, UUID.randomUUID(), player.getUUID(), creative
                );
                if (dispatched == 0) {
                    player.sendSystemMessage(Component.literal("No idle linked Builders are loaded within 32 blocks."));
                } else {
                    player.sendSystemMessage(Component.literal(
                        "Started " + bp.displayName() + " at "
                            + payload.origin().getX() + " " + payload.origin().getY() + " " + payload.origin().getZ()
                            + " (dir " + payload.direction() + ") with " + dispatched + " Builder(s)"
                            + (creative ? " [Creative: free]." : ".")
                    ));
                }
            })
        );

        ServerPlayNetworking.registerGlobalReceiver(CancelOrderC2S.TYPE, (payload, ctx) ->
            ctx.server().execute(() -> {
                ServerPlayer player = ctx.player();
                if (!(player.level() instanceof ServerLevel level)) return;
                Villager leader = findLeader(level, payload.entityId());
                if (leader == null) return;

                LeaderData ld = ((VillagerAccessor) leader).builderMod$getLeaderData();
                UUID oldOrder = ld.activeOrderId;
                ReservationManager.releaseByOwner(level, leader.getUUID());
                for (UUID bId : ld.roster) {
                    if (level.getEntity(bId) instanceof Villager builder) {
                        BuilderData bd = ((VillagerAccessor) builder).builderMod$getBuilderData();
                        if (oldOrder == null || oldOrder.equals(bd.activeOrderId)) {
                            bd.clearOrder();
                        }
                    }
                }
                int dropped = 0;
                for (var entry : ld.reservedPool.entrySet()) {
                    int remaining = entry.getValue();
                    while (remaining > 0) {
                        int batch = Math.min(64, remaining);
                        ItemStack overflow = ld.inventory.addItemWithOverflow(new ItemStack(entry.getKey(), batch));
                        if (!overflow.isEmpty()) {
                            level.addFreshEntity(new ItemEntity(
                                level, leader.getX(), leader.getY() + 0.5, leader.getZ(), overflow
                            ));
                            dropped += overflow.getCount();
                        }
                        remaining -= batch;
                    }
                }
                ld.reservedPool.clear();
                ld.activeOrderId = null;
                ld.assignedPlayerUuid = null;
                ld.orderPaused = false;
                player.sendSystemMessage(Component.literal(
                    dropped > 0
                        ? "Build cancelled. Refunded materials (" + dropped + " overflow item(s) dropped at Foreman)."
                        : "Build cancelled. Reserved materials returned to Foreman storage."
                ));
            })
        );
    }

    public static void registerClient() {
        // Register S2C validation & checklist sync receivers here
    }
}
`,
    },
    {
      path: `${BASE}/state/VillagerAccessor.java`,
      language: 'java',
      category: 'Mixins',
      description: 'Duck-typing interface exposing BuilderData and LeaderData on Villager.',
      content: `package ${PKG}.state;

public interface VillagerAccessor {
    BuilderData builderMod$getBuilderData();
    LeaderData builderMod$getLeaderData();
}
`,
    },
    {
      path: `${BASE}/mixin/VillagerEntityMixin.java`,
      language: 'java',
      category: 'Mixins',
      description: 'Attaches Value I/O persistence, handles death cleanup, and registers BuilderBuildGoal on Villager.',
      content: `package ${PKG}.mixin;

import net.minecraft.server.level.ServerLevel;
import net.minecraft.world.damagesource.DamageSource;
import net.minecraft.world.entity.EntityType;
import net.minecraft.world.entity.npc.villager.AbstractVillager;
import net.minecraft.world.entity.npc.villager.Villager;
import net.minecraft.world.level.Level;
import net.minecraft.world.level.storage.ValueInput;
import net.minecraft.world.level.storage.ValueOutput;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Unique;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;
import ${PKG}.ai.BuilderBuildGoal;
import ${PKG}.ai.LeaderDispatchService;
import ${PKG}.registry.ModProfessions;
import ${PKG}.state.BuilderData;
import ${PKG}.state.LeaderData;
import ${PKG}.state.VillagerAccessor;

@Mixin(Villager.class)
public abstract class VillagerEntityMixin extends AbstractVillager implements VillagerAccessor {
    @Unique private final BuilderData builderMod$builderData = new BuilderData();
    @Unique private final LeaderData builderMod$leaderData = new LeaderData();

    protected VillagerEntityMixin(EntityType<? extends AbstractVillager> type, Level level) {
        super(type, level);
    }

    @Override public BuilderData builderMod$getBuilderData() { return builderMod$builderData; }
    @Override public LeaderData builderMod$getLeaderData() { return builderMod$leaderData; }

    @Inject(method = "<init>*", at = @At("TAIL"))
    private void builderMod$attachGoal(CallbackInfo ci) {
        this.goalSelector.addGoal(4, new BuilderBuildGoal((Villager) (Object) this));
    }

    @Inject(method = "addAdditionalSaveData", at = @At("TAIL"))
    private void builderMod$writeData(ValueOutput output, CallbackInfo ci) {
        builderMod$builderData.writeData(output);
        builderMod$leaderData.writeData(output);
    }

    @Inject(method = "readAdditionalSaveData", at = @At("TAIL"))
    private void builderMod$readData(ValueInput input, CallbackInfo ci) {
        builderMod$builderData.readData(input);
        builderMod$leaderData.readData(input);
    }

    @Inject(method = "die", at = @At("HEAD"))
    private void builderMod$onDie(DamageSource source, CallbackInfo ci) {
        Villager self = (Villager) (Object) this;
        if (!(self.level() instanceof ServerLevel level)) return;
        if (self.getVillagerData().profession().is(ModProfessions.LEADER_KEY)) {
            LeaderDispatchService.onLeaderDied(level, self);
        } else if (self.getVillagerData().profession().is(ModProfessions.BUILDER_KEY)) {
            LeaderDispatchService.onBuilderDied(level, self);
        }
    }
}
`,
    },
    {
      path: `${BASE}/mixin/VillagerEntityRendererMixin.java`,
      language: 'java',
      category: 'Mixins',
      description: 'Swaps VillagerRenderer textures for Builder and Leader professions to bob_builder.png and leader_builder.png.',
      content: `package ${PKG}.mixin;

import net.minecraft.client.renderer.entity.VillagerRenderer;
import net.minecraft.client.renderer.entity.state.VillagerRenderState;
import net.minecraft.resources.Identifier;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Unique;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfoReturnable;
import ${PKG}.BuilderVillagerMod;
import ${PKG}.registry.ModProfessions;

@Mixin(VillagerRenderer.class)
public abstract class VillagerEntityRendererMixin {
    @Unique private static final Identifier BUILDER_TEX = BuilderVillagerMod.id("textures/entity/bob_builder.png");
    @Unique private static final Identifier LEADER_TEX = BuilderVillagerMod.id("textures/entity/leader_builder.png");

    @Inject(method = "getTextureLocation(Lnet/minecraft/client/renderer/entity/state/VillagerRenderState;)Lnet/minecraft/resources/Identifier;", at = @At("HEAD"), cancellable = true)
    private void builderMod$swapTexture(VillagerRenderState state, CallbackInfoReturnable<Identifier> cir) {
        if (state.villagerData != null) {
            if (state.villagerData.profession().is(ModProfessions.LEADER_KEY)) {
                cir.setReturnValue(LEADER_TEX);
            } else if (state.villagerData.profession().is(ModProfessions.BUILDER_KEY)) {
                cir.setReturnValue(BUILDER_TEX);
            }
        }
    }
}
`,
    },
    {
      path: `${BASE}/mixin/VillagerProfessionLayerMixin.java`,
      language: 'java',
      category: 'Mixins',
      description: 'Hides vanilla biome/profession overlay layer for Builder and Leader villagers so custom bob_builder.png and leader_builder.png skins render cleanly without missing texture or robe occlusion.',
      content: `package ${PKG}.mixin;

import com.mojang.blaze3d.vertex.PoseStack;
import net.minecraft.client.renderer.SubmitNodeCollector;
import net.minecraft.client.renderer.entity.layers.VillagerProfessionLayer;
import net.minecraft.client.renderer.entity.state.LivingEntityRenderState;
import net.minecraft.client.renderer.entity.state.VillagerDataHolderRenderState;
import net.minecraft.world.entity.npc.villager.VillagerData;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;
import ${PKG}.registry.ModProfessions;

@Mixin(VillagerProfessionLayer.class)
public abstract class VillagerProfessionLayerMixin {
    @Inject(
        method = "submit(Lcom/mojang/blaze3d/vertex/PoseStack;Lnet/minecraft/client/renderer/SubmitNodeCollector;ILnet/minecraft/client/renderer/entity/state/LivingEntityRenderState;FF)V",
        at = @At("HEAD"),
        cancellable = true
    )
    private void builderMod$hideVanillaOverlay(
        PoseStack poseStack,
        SubmitNodeCollector submitNodeCollector,
        int lightCoords,
        LivingEntityRenderState state,
        float yRot,
        float xRot,
        CallbackInfo ci
    ) {
        if (state instanceof VillagerDataHolderRenderState holder) {
            VillagerData data = holder.getVillagerData();
            if (data != null && (data.profession().is(ModProfessions.LEADER_KEY) || data.profession().is(ModProfessions.BUILDER_KEY))) {
                ci.cancel();
            }
        }
    }
}
`,
    },
  ];
}
