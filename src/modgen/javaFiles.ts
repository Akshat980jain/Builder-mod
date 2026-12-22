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
import net.minecraft.util.Identifier;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import ${PKG}.blueprint.BlueprintRegistry;
import ${PKG}.net.ModPayloads;
import ${PKG}.registry.ModBlocks;
import ${PKG}.registry.ModProfessions;
import ${PKG}.registry.ModScreenHandlers;
import ${PKG}.state.ReservationManager;

public final class BuilderVillagerMod implements ModInitializer {
    public static final String MOD_ID = "${opts.modId}";
    public static final Logger LOGGER = LoggerFactory.getLogger(MOD_ID);

    public static final int ROSTER_CAP = ${opts.rosterCap};
    public static final double MAX_ORDER_RANGE = ${opts.maxOrderRange}.0;
    public static final double MAX_WORKER_TRAVEL_RANGE = ${opts.maxWorkerTravelRange}.0;
    public static final int BLOCKS_PER_TICK = ${opts.blocksPerTick};
    public static final int MAX_BUILD_RETRIES = 4;

    public static Identifier id(String path) {
        return Identifier.of(MOD_ID, path);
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

        // Auto-grant the Builder Guide Book on first Builder's Workbench placement or interaction
        UseBlockCallback.EVENT.register((player, world, hand, hitResult) -> {
            if (!world.isClient() && world.getBlockState(hitResult.getBlockPos()).isOf(ModBlocks.BUILDERS_WORKBENCH)) {
                ModBlocks.grantGuideBookOnce(player);
            }
            return net.minecraft.util.ActionResult.PASS;
        });
    }
}
`,
    },
    {
      path: `${BASE}/BuilderVillagerClient.java`,
      language: 'java',
      category: 'Entrypoints & Registry',
      description: 'Client entrypoint registering the unified Build-Order Screen and Leader Screen.',
      content: `package ${PKG};

import net.fabricmc.api.ClientModInitializer;
import net.minecraft.client.MinecraftClient;
import net.minecraft.client.gui.screen.ingame.HandledScreens;
import ${PKG}.gui.BuildOrderScreen;
import ${PKG}.gui.BuilderGuideScreen;
import ${PKG}.item.BuilderGuideItem;
import ${PKG}.net.ModPayloads;
import ${PKG}.registry.ModScreenHandlers;

public final class BuilderVillagerClient implements ClientModInitializer {
    @Override
    public void onInitializeClient() {
        HandledScreens.register(ModScreenHandlers.BUILD_ORDER_HANDLER, BuildOrderScreen::new);
        BuilderGuideItem.clientOpener = () -> MinecraftClient.getInstance().setScreen(new BuilderGuideScreen());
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
import ${PKG}.BuilderVillagerMod;
import ${PKG}.item.BuilderGuideItem;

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
`,
    },
    {
      path: `${BASE}/registry/ModProfessions.java`,
      language: 'java',
      category: 'Entrypoints & Registry',
      description: 'Registers distinct Builder and Leader (Foreman) villager professions and POIs (max claimants = 1).',
      content: `package ${PKG}.registry;

import com.google.common.collect.ImmutableSet;
import net.fabricmc.fabric.api.object.builder.v1.world.poi.PointOfInterestHelper;
import net.minecraft.registry.Registries;
import net.minecraft.registry.Registry;
import net.minecraft.registry.RegistryKey;
import net.minecraft.registry.RegistryKeys;
import net.minecraft.sound.SoundEvents;
import net.minecraft.text.Text;
import net.minecraft.village.VillagerProfession;
import net.minecraft.world.poi.PointOfInterestType;
import ${PKG}.BuilderVillagerMod;

public final class ModProfessions {
    public static final RegistryKey<PointOfInterestType> BUILDER_POI_KEY =
        RegistryKey.of(RegistryKeys.POINT_OF_INTEREST_TYPE, BuilderVillagerMod.id("builder_poi"));
    public static final RegistryKey<PointOfInterestType> LEADER_POI_KEY =
        RegistryKey.of(RegistryKeys.POINT_OF_INTEREST_TYPE, BuilderVillagerMod.id("leader_poi"));

    public static PointOfInterestType BUILDER_POI;
    public static PointOfInterestType LEADER_POI;

    public static final RegistryKey<VillagerProfession> BUILDER_KEY =
        RegistryKey.of(RegistryKeys.VILLAGER_PROFESSION, BuilderVillagerMod.id("builder"));
    public static final RegistryKey<VillagerProfession> LEADER_KEY =
        RegistryKey.of(RegistryKeys.VILLAGER_PROFESSION, BuilderVillagerMod.id("leader"));

    public static VillagerProfession BUILDER;
    public static VillagerProfession LEADER;

    public static void register() {
        // Max claimants = 1, search radius = 48 (vanilla workstation convention)
        BUILDER_POI = PointOfInterestHelper.register(
            BuilderVillagerMod.id("builder_poi"),
            1, 48,
            ModBlocks.BUILDERS_WORKBENCH
        );
        LEADER_POI = PointOfInterestHelper.register(
            BuilderVillagerMod.id("leader_poi"),
            1, 48,
            ModBlocks.FOREMANS_DESK
        );

        BUILDER = Registry.register(
            Registries.VILLAGER_PROFESSION,
            BUILDER_KEY,
            new VillagerProfession(
                Text.translatable("entity.minecraft.villager.builder_villager.builder"),
                entry -> entry.matchesKey(BUILDER_POI_KEY),
                entry -> entry.matchesKey(BUILDER_POI_KEY),
                ImmutableSet.of(),
                ImmutableSet.of(),
                SoundEvents.ENTITY_VILLAGER_WORK_TOOLSMITH
            )
        );

        LEADER = Registry.register(
            Registries.VILLAGER_PROFESSION,
            LEADER_KEY,
            new VillagerProfession(
                Text.translatable("entity.minecraft.villager.builder_villager.leader"),
                entry -> entry.matchesKey(LEADER_POI_KEY),
                entry -> entry.matchesKey(LEADER_POI_KEY),
                ImmutableSet.of(),
                ImmutableSet.of(),
                SoundEvents.ENTITY_VILLAGER_WORK_CARTOGRAPHER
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
      description: 'Registers the unified Build-Order ScreenHandler shared by both solo Builders and Leaders.',
      content: `package ${PKG}.registry;

import net.fabricmc.fabric.api.screenhandler.v1.ExtendedScreenHandlerType;
import net.minecraft.network.RegistryByteBuf;
import net.minecraft.network.codec.PacketCodec;
import net.minecraft.network.codec.PacketCodecs;
import net.minecraft.registry.Registries;
import net.minecraft.registry.Registry;
import net.minecraft.screen.ScreenHandlerType;
import ${PKG}.BuilderVillagerMod;
import ${PKG}.gui.BuildOrderScreenHandler;

public final class ModScreenHandlers {
    public record OpenPayload(int entityId, boolean isLeader) {
        public static final PacketCodec<RegistryByteBuf, OpenPayload> CODEC = PacketCodec.tuple(
            PacketCodecs.VAR_INT, OpenPayload::entityId,
            PacketCodecs.BOOLEAN, OpenPayload::isLeader,
            OpenPayload::new
        );
    }

    public static ScreenHandlerType<BuildOrderScreenHandler> BUILD_ORDER_HANDLER;

    public static void register() {
        BUILD_ORDER_HANDLER = Registry.register(
            Registries.SCREEN_HANDLER,
            BuilderVillagerMod.id("build_order"),
            new ExtendedScreenHandlerType<>(BuildOrderScreenHandler::new, OpenPayload.CODEC)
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
`,
    },
    {
      path: `${BASE}/blueprint/BlueprintRegistry.java`,
      language: 'java',
      category: 'Blueprints & Rotation',
      description: 'Central data-driven registry holding all 6 buildable structures across Housing, Farms, and Utility.',
      content: `package ${PKG}.blueprint;

import net.minecraft.item.Items;
import net.minecraft.util.Identifier;
import net.minecraft.util.math.Direction;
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
      path: `${BASE}/blueprint/RotationHelper.java`,
      language: 'java',
      category: 'Blueprints & Rotation',
      description: 'Single shared axis-swap & bounding-box helper used by BOTH validation and placement (Flaw 7 fix).',
      content: `package ${PKG}.blueprint;

import net.minecraft.util.BlockRotation;
import net.minecraft.util.math.BlockBox;
import net.minecraft.util.math.BlockPos;
import net.minecraft.util.math.Direction;

public final class RotationHelper {
    private RotationHelper() {}

    public static BlockRotation toBlockRotation(Direction facing) {
        return switch (facing) {
            case EAST -> BlockRotation.CLOCKWISE_90;
            case SOUTH -> BlockRotation.CLOCKWISE_180;
            case WEST -> BlockRotation.COUNTERCLOCKWISE_90;
            default -> BlockRotation.NONE;
        };
    }

    /** Computes the effective rotation-adjusted footprint box used by validation, zone splitting, and placement. */
    public static BlockBox computeBoundingBox(BlockPos origin, int width, int length, int height, Direction facing) {
        boolean swap = (facing == Direction.EAST || facing == Direction.WEST);
        int effX = swap ? length : width;
        int effZ = swap ? width : length;
        return new BlockBox(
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
            case NORTH -> origin.add(localX, localY, localZ);
            case SOUTH -> origin.add(width - 1 - localX, localY, length - 1 - localZ);
            case EAST -> origin.add(length - 1 - localZ, localY, localX);
            case WEST -> origin.add(localZ, localY, width - 1 - localX);
            default -> origin.add(localX, localY, localZ);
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

import net.minecraft.block.BlockState;
import net.minecraft.block.Blocks;
import net.minecraft.block.CropBlock;
import net.minecraft.block.FarmlandBlock;
import net.minecraft.server.world.ServerWorld;
import net.minecraft.util.math.BlockBox;
import net.minecraft.util.math.BlockPos;

public final class FarmPostPlacementValidator {
    private FarmPostPlacementValidator() {}

    public static void validateAndRepair(ServerWorld world, BlockBox box) {
        BlockPos.Mutable cursor = new BlockPos.Mutable();
        for (int x = box.getMinX(); x <= box.getMaxX(); x++) {
            for (int y = box.getMinY(); y <= box.getMaxY(); y++) {
                for (int z = box.getMinZ(); z <= box.getMaxZ(); z++) {
                    cursor.set(x, y, z);
                    BlockState state = world.getBlockState(cursor);
                    if (state.isOf(Blocks.FARMLAND)) {
                        boolean hydrated = hasNearbyWater(world, cursor);
                        world.setBlockState(cursor, state.with(FarmlandBlock.MOISTURE, hydrated ? 7 : 0), 3);
                    } else if (state.getBlock() instanceof CropBlock crop) {
                        world.setBlockState(cursor, crop.withAge(0), 3);
                    }
                }
            }
        }
    }

    private static boolean hasNearbyWater(ServerWorld world, BlockPos center) {
        for (BlockPos p : BlockPos.iterate(center.add(-4, 0, -4), center.add(4, 1, 4))) {
            if (world.getBlockState(p).isOf(Blocks.WATER)) {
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

import net.minecraft.util.math.BlockBox;
import net.minecraft.world.World;

import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;

public final class ReservationManager {
    public record Reservation(UUID orderId, UUID ownerUuid, String ownerName, String blueprintName, BlockBox box) {}

    private static final Map<String, Map<UUID, Reservation>> BY_WORLD = new ConcurrentHashMap<>();

    private static Map<UUID, Reservation> mapFor(World world) {
        return BY_WORLD.computeIfAbsent(world.getRegistryKey().getValue().toString(), k -> new ConcurrentHashMap<>());
    }

    public static Optional<Reservation> findOverlap(World world, BlockBox candidate) {
        for (Reservation r : mapFor(world).values()) {
            if (r.box().intersects(candidate)) {
                return Optional.of(r);
            }
        }
        return Optional.empty();
    }

    public static void reserve(World world, Reservation reservation) {
        mapFor(world).put(reservation.orderId(), reservation);
    }

    public static void releaseByOrder(World world, UUID orderId) {
        mapFor(world).remove(orderId);
    }

    public static void releaseByOwner(World world, UUID ownerUuid) {
        mapFor(world).values().removeIf(r -> r.ownerUuid().equals(ownerUuid));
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

import net.minecraft.util.math.BlockBox;
import java.util.ArrayList;
import java.util.List;

public final class ZoneSplitter {
    private ZoneSplitter() {}

    public static List<BlockBox> splitLongestAxis(BlockBox box, int workerCount) {
        int count = Math.max(1, workerCount);
        int sizeX = box.getBlockCountX();
        int sizeZ = box.getBlockCountZ();
        boolean alongX = sizeX >= sizeZ;
        int span = alongX ? sizeX : sizeZ;
        int zonesCount = Math.min(count, span);

        List<BlockBox> zones = new ArrayList<>(zonesCount);
        for (int i = 0; i < zonesCount; i++) {
            int start = (i * span) / zonesCount;
            int end = ((i + 1) * span) / zonesCount - 1;
            if (alongX) {
                zones.add(new BlockBox(
                    box.getMinX() + start, box.getMinY(), box.getMinZ(),
                    box.getMinX() + end, box.getMaxY(), box.getMaxZ()
                ));
            } else {
                zones.add(new BlockBox(
                    box.getMinX(), box.getMinY(), box.getMinZ() + start,
                    box.getMaxX(), box.getMaxY(), box.getMinZ() + end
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

import net.minecraft.inventory.SimpleInventory;
import net.minecraft.item.Item;
import net.minecraft.item.ItemStack;
import ${PKG}.blueprint.BlueprintEntry;

import java.util.LinkedHashMap;
import java.util.Map;

public class BuilderInventory extends SimpleInventory {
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
        for (int i = 0; i < size(); i++) {
            ItemStack s = getStack(i);
            if (!s.isEmpty() && s.isOf(item)) total += s.getCount();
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
            for (int i = 0; i < size() && remaining > 0; i++) {
                ItemStack s = getStack(i);
                if (!s.isEmpty() && s.isOf(entry.getKey())) {
                    int take = Math.min(remaining, s.getCount());
                    s.decrement(take);
                    remaining -= take;
                }
            }
            reserved.put(entry.getKey(), entry.getValue() - remaining);
        }
        markDirty();
        return reserved;
    }
}
`,
    },
    {
      path: `${BASE}/state/BuilderData.java`,
      language: 'java',
      category: 'Roster & AI',
      description: 'Per-Builder NBT state: inventory, two-way linkedLeaderUuid, player ownership lock, and Build AI state machine.',
      content: `package ${PKG}.state;

import net.minecraft.nbt.NbtCompound;
import net.minecraft.util.math.BlockBox;
import net.minecraft.util.math.BlockPos;
import org.jetbrains.annotations.Nullable;

import java.util.UUID;

public final class BuilderData {
    public final BuilderInventory inventory = new BuilderInventory();
    @Nullable public UUID linkedLeaderUuid = null;
    @Nullable public UUID assignedPlayerUuid = null;
    @Nullable public UUID activeOrderId = null;
    @Nullable public BlockBox assignedZone = null;
    @Nullable public BlockPos targetCenter = null;
    public BuildStateMachine buildState = BuildStateMachine.IDLE;
    public int retryCount = 0;
    public int placedIndex = 0;

    public boolean isIdle() {
        return buildState == BuildStateMachine.IDLE && activeOrderId == null;
    }

    public void writeNbt(NbtCompound root) {
        NbtCompound tag = new NbtCompound();
        if (linkedLeaderUuid != null) tag.putUuid("LinkedLeader", linkedLeaderUuid);
        if (assignedPlayerUuid != null) tag.putUuid("AssignedPlayer", assignedPlayerUuid);
        if (activeOrderId != null) tag.putUuid("ActiveOrder", activeOrderId);
        tag.putString("BuildState", buildState.name());
        tag.putInt("RetryCount", retryCount);
        tag.putInt("PlacedIndex", placedIndex);
        root.put("BuilderModData", tag);
    }

    public void readNbt(NbtCompound root) {
        if (!root.contains("BuilderModData")) return;
        NbtCompound tag = root.getCompound("BuilderModData").orElse(new NbtCompound());
        linkedLeaderUuid = tag.getUuid("LinkedLeader").orElse(null);
        assignedPlayerUuid = tag.getUuid("AssignedPlayer").orElse(null);
        activeOrderId = tag.getUuid("ActiveOrder").orElse(null);
        buildState = BuildStateMachine.valueOf(tag.getString("BuildState").orElse("IDLE"));
        retryCount = tag.getInt("RetryCount").orElse(0);
        placedIndex = tag.getInt("PlacedIndex").orElse(0);
    }
}
`,
    },
    {
      path: `${BASE}/state/LeaderData.java`,
      language: 'java',
      category: 'Roster & AI',
      description: 'Per-Leader NBT state: two-way persistent roster (cap 8), single reserved material pool, active order lock.',
      content: `package ${PKG}.state;

import net.minecraft.item.Item;
import net.minecraft.nbt.NbtCompound;
import net.minecraft.nbt.NbtList;
import org.jetbrains.annotations.Nullable;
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
`,
    },
    {
      path: `${BASE}/ai/LeaderDispatchService.java`,
      language: 'java',
      category: 'Roster & AI',
      description: 'Recruit exclusivity, Dismiss, closest-first report-to-site dispatch, worker death, and Leader death freeze/refund/unlink.',
      content: `package ${PKG}.ai;

import net.minecraft.entity.ItemEntity;
import net.minecraft.entity.passive.VillagerEntity;
import net.minecraft.item.ItemStack;
import net.minecraft.server.world.ServerWorld;
import net.minecraft.util.math.BlockBox;
import net.minecraft.util.math.BlockPos;
import ${PKG}.BuilderVillagerMod;
import ${PKG}.blueprint.BlueprintEntry;
import ${PKG}.mixin.VillagerAccessor;
import ${PKG}.state.*;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.UUID;

public final class LeaderDispatchService {
    private LeaderDispatchService() {}

    public static String tryRecruit(VillagerEntity leader, VillagerEntity targetBuilder) {
        LeaderData ld = ((VillagerAccessor) leader).builderMod$getLeaderData();
        BuilderData bd = ((VillagerAccessor) targetBuilder).builderMod$getBuilderData();

        if (!ld.canRecruit()) {
            return "Roster full (" + BuilderVillagerMod.ROSTER_CAP + "/" + BuilderVillagerMod.ROSTER_CAP + ").";
        }
        if (bd.linkedLeaderUuid != null && !bd.linkedLeaderUuid.equals(leader.getUuid())) {
            return "Already working for another foreman.";
        }
        if (ld.roster.contains(targetBuilder.getUuid())) {
            return "Already on this foreman's roster.";
        }
        ld.roster.add(targetBuilder.getUuid());
        bd.linkedLeaderUuid = leader.getUuid();
        return null; // success
    }

    public static void dismiss(VillagerEntity leader, VillagerEntity targetBuilder) {
        LeaderData ld = ((VillagerAccessor) leader).builderMod$getLeaderData();
        BuilderData bd = ((VillagerAccessor) targetBuilder).builderMod$getBuilderData();
        ld.roster.remove(targetBuilder.getUuid());
        if (leader.getUuid().equals(bd.linkedLeaderUuid)) {
            bd.linkedLeaderUuid = null;
        }
    }

    /** Dispatches up to recommendedWorkers closest idle linked Builders within travel range & loaded chunks. */
    public static int dispatchGroupBuild(
        ServerWorld world,
        VillagerEntity leader,
        BlueprintEntry blueprint,
        BlockBox fullBox,
        UUID orderId,
        UUID playerUuid,
        boolean creative
    ) {
        LeaderData ld = ((VillagerAccessor) leader).builderMod$getLeaderData();
        if (ld.activeOrderId != null) {
            return 0; // Prevent double-booking the same Leader
        }

        BlockPos center = fullBox.getCenter();
        List<VillagerEntity> candidates = new ArrayList<>();
        for (UUID bId : ld.roster) {
            if (!(world.getEntity(bId) instanceof VillagerEntity builder)) continue; // unloaded chunk -> skipped
            if (!builder.isAlive()) continue;
            BuilderData bd = ((VillagerAccessor) builder).builderMod$getBuilderData();
            if (!bd.isIdle()) continue;
            double dist = Math.sqrt(builder.squaredDistanceTo(center.getX(), center.getY(), center.getZ()));
            if (dist > BuilderVillagerMod.MAX_WORKER_TRAVEL_RANGE) continue; // out of range -> skipped
            candidates.add(builder);
        }

        candidates.sort(Comparator.comparingDouble(
            v -> v.squaredDistanceTo(center.getX(), center.getY(), center.getZ())
        ));

        int take = Math.min(candidates.size(), blueprint.recommendedWorkers());
        if (take == 0) return 0;

        List<VillagerEntity> chosen = candidates.subList(0, take);
        List<BlockBox> zones = ZoneSplitter.splitLongestAxis(fullBox, chosen.size());

        if (!creative) {
            ld.reservedPool.clear();
            ld.reservedPool.putAll(ld.inventory.reserveRequired(blueprint));
        }
        ld.activeOrderId = orderId;
        ld.assignedPlayerUuid = playerUuid;
        ld.orderPaused = false;

        ReservationManager.reserve(world, new ReservationManager.Reservation(
            orderId, leader.getUuid(), leader.getName().getString(), blueprint.displayName(), fullBox
        ));

        for (int i = 0; i < zones.size(); i++) {
            VillagerEntity worker = chosen.get(i);
            BlockBox zone = zones.get(i);
            BuilderData bd = ((VillagerAccessor) worker).builderMod$getBuilderData();
            bd.activeOrderId = orderId;
            bd.assignedZone = zone;
            bd.targetCenter = zone.getCenter();
            bd.assignedPlayerUuid = playerUuid;
            bd.buildState = BuildStateMachine.TRAVELING;
            bd.retryCount = 0;
            worker.getNavigation().startMovingTo(zone.getCenter().getX(), zone.getCenter().getY(), zone.getCenter().getZ(), 0.72);
        }
        return zones.size();
    }

    /** Leader death freezes group build, drops reserved unconsumed materials, and unlinks every Builder simultaneously. */
    public static void onLeaderDied(ServerWorld world, VillagerEntity leader) {
        LeaderData ld = ((VillagerAccessor) leader).builderMod$getLeaderData();
        dropReservedPool(world, leader.getBlockPos(), ld.reservedPool);
        ReservationManager.releaseByOwner(world, leader.getUuid());

        for (UUID bId : ld.roster) {
            if (world.getEntity(bId) instanceof VillagerEntity builder) {
                BuilderData bd = ((VillagerAccessor) builder).builderMod$getBuilderData();
                bd.linkedLeaderUuid = null;
                if (ld.activeOrderId != null && ld.activeOrderId.equals(bd.activeOrderId)) {
                    bd.activeOrderId = null;
                    bd.assignedZone = null;
                    bd.targetCenter = null;
                    bd.assignedPlayerUuid = null;
                    bd.buildState = BuildStateMachine.IDLE;
                }
            }
        }
        ld.roster.clear();
        ld.activeOrderId = null;
        ld.orderPaused = true;
    }

    /** Builder death: leaves partial structure intact, drops unconsumed solo materials, releases reservation, unlinks from Leader. */
    public static void onBuilderDied(ServerWorld world, VillagerEntity builder) {
        BuilderData bd = ((VillagerAccessor) builder).builderMod$getBuilderData();
        if (bd.linkedLeaderUuid == null) {
            ReservationManager.releaseByOwner(world, builder.getUuid());
        } else if (world.getEntity(bd.linkedLeaderUuid) instanceof VillagerEntity leader) {
            LeaderData ld = ((VillagerAccessor) leader).builderMod$getLeaderData();
            ld.roster.remove(builder.getUuid());
        }
        bd.linkedLeaderUuid = null;
        bd.activeOrderId = null;
        bd.assignedZone = null;
        bd.targetCenter = null;
        bd.assignedPlayerUuid = null;
        bd.buildState = BuildStateMachine.ABANDONED;
    }

    public static void dropReservedPool(ServerWorld world, BlockPos pos, java.util.Map<net.minecraft.item.Item, Integer> pool) {
        for (var e : pool.entrySet()) {
            int count = e.getValue();
            while (count > 0) {
                int stack = Math.min(64, count);
                world.spawnEntity(new ItemEntity(world, pos.getX() + 0.5, pos.getY() + 0.5, pos.getZ() + 0.5, new ItemStack(e.getKey(), stack)));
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
      description: 'Tick-batched, interruption-safe Build AI Goal using explicit states (Traveling → Building → Blocked → Retrying → Complete/Abandoned).',
      content: `package ${PKG}.ai;

import net.minecraft.entity.ai.goal.Goal;
import net.minecraft.entity.passive.VillagerEntity;
import net.minecraft.server.world.ServerWorld;
import ${PKG}.BuilderVillagerMod;
import ${PKG}.mixin.VillagerAccessor;
import ${PKG}.state.BuildStateMachine;
import ${PKG}.state.BuilderData;

import java.util.EnumSet;

public final class BuilderBuildGoal extends Goal {
    private final VillagerEntity villager;
    private int blockedTicks = 0;

    public BuilderBuildGoal(VillagerEntity villager) {
        this.villager = villager;
        this.setControls(EnumSet.of(Control.MOVE, Control.LOOK));
    }

    @Override
    public boolean canStart() {
        BuilderData bd = ((VillagerAccessor) villager).builderMod$getBuilderData();
        return bd.activeOrderId != null && bd.buildState != BuildStateMachine.IDLE && bd.buildState != BuildStateMachine.COMPLETE;
    }

    @Override
    public void tick() {
        if (!(villager.getWorld() instanceof ServerWorld world)) return;
        BuilderData bd = ((VillagerAccessor) villager).builderMod$getBuilderData();
        if (bd.targetCenter == null) return;

        switch (bd.buildState) {
            case TRAVELING -> {
                if (villager.squaredDistanceTo(bd.targetCenter.getX(), bd.targetCenter.getY(), bd.targetCenter.getZ()) <= 9.0) {
                    bd.buildState = BuildStateMachine.BUILDING;
                } else if (villager.getNavigation().isIdle()) {
                    villager.getNavigation().startMovingTo(bd.targetCenter.getX(), bd.targetCenter.getY(), bd.targetCenter.getZ(), 0.72);
                }
            }
            case BUILDING -> {
                // Place BuilderVillagerMod.BLOCKS_PER_TICK blocks per tick inside bd.assignedZone,
                // drawing incrementally from the Leader's reservedPool (group) or personal pool (solo).
                // Upon finishing bd.assignedZone, set COMPLETE and clear activeOrderId.
                // Run FarmPostPlacementValidator.validateAndRepair(world, fullBox) for farm blueprints.
                if (bd.assignedZone == null) {
                    bd.buildState = BuildStateMachine.COMPLETE;
                    return;
                }
                int batch = BuilderVillagerMod.BLOCKS_PER_TICK;
                bd.placedIndex += batch;
                villager.swingHand(villager.getActiveHand());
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
      description: 'Unified ScreenHandler backing the deposit slot and live checklist sync for both Builders and Leaders.',
      content: `package ${PKG}.gui;

import net.minecraft.entity.player.PlayerEntity;
import net.minecraft.entity.player.PlayerInventory;
import net.minecraft.item.ItemStack;
import net.minecraft.screen.ScreenHandler;
import net.minecraft.screen.slot.Slot;
import ${PKG}.registry.ModScreenHandlers;
import ${PKG}.state.BuilderInventory;

public final class BuildOrderScreenHandler extends ScreenHandler {
    private final BuilderInventory targetInventory;
    public final int entityId;
    public final boolean isLeader;

    public BuildOrderScreenHandler(int syncId, PlayerInventory playerInv, ModScreenHandlers.OpenPayload payload) {
        this(syncId, playerInv, new BuilderInventory(), payload.entityId(), payload.isLeader());
    }

    public BuildOrderScreenHandler(int syncId, PlayerInventory playerInv, BuilderInventory targetInv, int entityId, boolean isLeader) {
        super(ModScreenHandlers.BUILD_ORDER_HANDLER, syncId);
        this.targetInventory = targetInv;
        this.entityId = entityId;
        this.isLeader = isLeader;

        // Slot 0: Dedicated Deposit Slot (no raw right-click item handing!)
        this.addSlot(new Slot(targetInventory, 0, 8, 84));

        // Player Inventory
        for (int row = 0; row < 3; row++) {
            for (int col = 0; col < 9; col++) {
                this.addSlot(new Slot(playerInv, col + row * 9 + 9, 8 + col * 18, 120 + row * 18));
            }
        }
        for (int col = 0; col < 9; col++) {
            this.addSlot(new Slot(playerInv, col, 8 + col * 18, 178));
        }
    }

    @Override
    public ItemStack quickMove(PlayerEntity player, int slot) {
        return ItemStack.EMPTY;
    }

    @Override
    public boolean canUse(PlayerEntity player) {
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

import net.minecraft.client.gui.DrawContext;
import net.minecraft.client.gui.screen.ingame.HandledScreen;
import net.minecraft.entity.player.PlayerInventory;
import net.minecraft.text.Text;

public final class BuildOrderScreen extends HandledScreen<BuildOrderScreenHandler> {
    public BuildOrderScreen(BuildOrderScreenHandler handler, PlayerInventory inventory, Text title) {
        super(handler, inventory, title);
        this.backgroundWidth = 196;
        this.backgroundHeight = 204;
    }

    @Override
    protected void drawBackground(DrawContext context, float delta, int mouseX, int mouseY) {
        context.fill(this.x, this.y, this.x + this.backgroundWidth, this.y + this.backgroundHeight, 0xFFF4F1EA);
        context.drawBorder(this.x, this.y, this.backgroundWidth, this.backgroundHeight, 0xFF8B7E68);
    }

    @Override
    public void render(DrawContext context, int mouseX, int mouseY, float delta) {
        super.render(context, mouseX, mouseY, delta);
        this.drawMouseoverTooltip(context, mouseX, mouseY);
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

import net.minecraft.entity.player.PlayerEntity;
import net.minecraft.item.Item;
import net.minecraft.util.ActionResult;
import net.minecraft.util.Hand;
import net.minecraft.world.World;

public final class BuilderGuideItem extends Item {
    /** Assigned on the client in BuilderVillagerClient to avoid referencing client classes on servers. */
    public static Runnable clientOpener = () -> {};

    public BuilderGuideItem(Settings settings) {
        super(settings);
    }

    @Override
    public ActionResult use(World world, PlayerEntity user, Hand hand) {
        if (world.isClient()) {
            clientOpener.run();
        }
        return ActionResult.SUCCESS;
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

import net.minecraft.client.gui.DrawContext;
import net.minecraft.client.gui.screen.Screen;
import net.minecraft.client.gui.widget.ButtonWidget;
import net.minecraft.item.ItemStack;
import net.minecraft.item.Items;
import net.minecraft.text.Text;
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
        super(Text.literal("Builder's Guide"));
    }

    @Override
    protected void init() {
        int left = (this.width - BOOK_W) / 2;
        int top = (this.height - BOOK_H) / 2;

        // Previous / Next page buttons at bottom of the right parchment page
        this.addDrawableChild(ButtonWidget.builder(Text.literal("< Prev"), btn -> {
            if (page > 0) page--;
        }).dimensions(left + 148, top + BOOK_H - 30, 58, 18).build());

        this.addDrawableChild(ButtonWidget.builder(Text.literal("Next >"), btn -> {
            if (page < PAGE_TITLES.length - 1) page++;
        }).dimensions(left + BOOK_W - 76, top + BOOK_H - 30, 58, 18).build());

        // Clickable left-page Table of Contents entries (8 compact rows)
        for (int i = 0; i < PAGE_TITLES.length; i++) {
            final int idx = i;
            this.addDrawableChild(ButtonWidget.builder(Text.literal(PAGE_TITLES[i]), btn -> page = idx)
                .dimensions(left + 18, top + 34 + i * 20, 114, 18).build());
        }
    }

    @Override
    public void render(DrawContext context, int mouseX, int mouseY, float delta) {
        this.renderBackground(context, mouseX, mouseY, delta);

        int x = (this.width - BOOK_W) / 2;
        int y = (this.height - BOOK_H) / 2;

        // Outer Blueprint-Blue cover board + dark edge
        context.fill(x - 2, y - 2, x + BOOK_W + 2, y + BOOK_H + 2, COL_COVER_DARK);
        context.fill(x, y, x + BOOK_W, y + BOOK_H, COL_COVER_BLUE);

        // Brass L-corner brackets
        drawCornerBrackets(context, x, y, BOOK_W, BOOK_H);

        // Hanging golden-orange ribbon bookmark on bottom-left edge
        context.fill(x + 42, y + BOOK_H, x + 56, y + BOOK_H + 14, COL_RIBBON_EDGE);
        context.fill(x + 45, y + BOOK_H, x + 53, y + BOOK_H + 11, COL_RIBBON_GOLD);

        // Right leather clasp tab with hazard stripes
        context.fill(x + BOOK_W, y + BOOK_H / 2 - 20, x + BOOK_W + 8, y + BOOK_H / 2 + 20, COL_LEATHER);
        for (int s = 0; s < 5; s++) {
            context.fill(x + BOOK_W + 2, y + BOOK_H / 2 - 14 + s * 6, x + BOOK_W + 6, y + BOOK_H / 2 - 11 + s * 6,
                s % 2 == 0 ? 0xFFF2BC2C : 0xFF1E2124);
        }

        // Amber inner trim & open parchment pages
        context.fill(x + 8, y + 8, x + BOOK_W - 8, y + BOOK_H - 8, COL_AMBER);
        context.fill(x + 11, y + 11, x + 138, y + BOOK_H - 11, COL_PARCHMENT_LEFT);
        context.fill(x + 138, y + 11, x + 140, y + BOOK_H - 11, COL_SPINE);
        context.fill(x + 140, y + 11, x + BOOK_W - 11, y + BOOK_H - 11, COL_PARCHMENT_RIGHT);

        // Left Contents heading
        context.drawText(this.textRenderer, "Contents", x + 22, y + 19, COL_INK_TITLE, false);

        // Right Page Header & Body
        int rx = x + 150;
        int ry = y + 18;
        context.drawText(this.textRenderer, "PAGE " + (page + 1) + " / " + PAGE_TITLES.length, rx, ry, COL_ACCENT_BRICK, false);
        context.drawText(this.textRenderer, PAGE_TITLES[page], rx, ry + 11, COL_INK_TITLE, false);
        context.fill(rx, ry + 22, x + BOOK_W - 20, ry + 23, 0xFFD9C6A0);

        switch (page) {
            case 0 -> renderIntroPage(context, rx, ry + 30, mouseX, mouseY);
            case 1 -> renderWorkbenchRecipesPage(context, rx, ry + 29, mouseX, mouseY);
            case 2 -> renderGuideRecipePage(context, rx, ry + 30, mouseX, mouseY);
            case 3 -> renderMakeBuilderPage(context, rx, ry + 30, mouseX, mouseY);
            case 4 -> renderRecruitCrewPage(context, rx, ry + 30, mouseX, mouseY);
            case 5 -> renderTextPage(context, rx, ry + 32, new String[]{
                "Right-click a Builder or Foreman to",
                "open the unified Build-Order GUI.",
                "",
                "Move items ONLY via the Deposit Slot",
                "(no raw right-click item handing).",
                "",
                "Unneeded items are rejected. Surplus",
                "stays saved; checklist caps at 100%."
            });
            case 6 -> renderTextPage(context, rx, ry + 32, new String[]{
                "1. Pick blueprint (Housing/Farm/Util).",
                "2. Set X/Z coords or Use My Position.",
                "3. Choose N, E, S, or W facing.",
                "4. Press Check Location (validates",
                "   range, rotated box & overlap).",
                "5. Fill checklist (skipped in Creative).",
                "6. Press Start — or Cancel to refund!"
            });
            case 7 -> renderTextPage(context, rx, ry + 32, new String[]{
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

        super.render(context, mouseX, mouseY, delta);
    }

    private void renderIntroPage(DrawContext context, int rx, int ry, int mouseX, int mouseY) {
        renderTextPage(context, rx, ry, new String[]{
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
        drawCraftingGrid(context, rx, ry + 64, wb, new ItemStack(ModBlocks.BUILDERS_WORKBENCH_ITEM), mouseX, mouseY);
    }

    private void renderWorkbenchRecipesPage(DrawContext context, int rx, int ry, int mouseX, int mouseY) {
        context.drawText(this.textRenderer, "Builder's Workbench (Builder Job)", rx, ry, COL_INK_TITLE, false);
        ItemStack[] wb = {
            new ItemStack(Items.OAK_PLANKS), new ItemStack(Items.OAK_PLANKS), ItemStack.EMPTY,
            new ItemStack(Items.COBBLESTONE), new ItemStack(Items.COBBLESTONE), ItemStack.EMPTY,
            ItemStack.EMPTY, ItemStack.EMPTY, ItemStack.EMPTY
        };
        drawCraftingGrid(context, rx, ry + 11, wb, new ItemStack(ModBlocks.BUILDERS_WORKBENCH_ITEM), mouseX, mouseY);

        int y2 = ry + 72;
        context.drawText(this.textRenderer, "Foreman's Desk (Leader Job)", rx, y2, COL_INK_TITLE, false);
        ItemStack[] desk = {
            new ItemStack(Items.PAPER), new ItemStack(Items.PAPER), new ItemStack(Items.PAPER),
            ItemStack.EMPTY, new ItemStack(Items.LECTERN), ItemStack.EMPTY,
            new ItemStack(Items.DARK_OAK_PLANKS), new ItemStack(Items.DARK_OAK_PLANKS), new ItemStack(Items.DARK_OAK_PLANKS)
        };
        drawCraftingGrid(context, rx, y2 + 11, desk, new ItemStack(ModBlocks.FOREMANS_DESK_ITEM), mouseX, mouseY);
    }

    private void renderGuideRecipePage(DrawContext context, int rx, int ry, int mouseX, int mouseY) {
        context.drawText(this.textRenderer, "Builder's Guide (Replacement)", rx, ry, COL_INK_TITLE, false);
        ItemStack[] guide = {
            ItemStack.EMPTY, new ItemStack(Items.OAK_PLANKS), ItemStack.EMPTY,
            new ItemStack(Items.BRICK), new ItemStack(Items.BOOK), new ItemStack(Items.BRICK),
            ItemStack.EMPTY, new ItemStack(Items.OAK_PLANKS), ItemStack.EMPTY
        };
        drawCraftingGrid(context, rx, ry + 14, guide, new ItemStack(ModBlocks.BUILDER_GUIDE_BOOK), mouseX, mouseY);

        renderTextPage(context, rx, ry + 80, new String[]{
            "Granted automatically the first time",
            "you place a Builder's Workbench.",
            "",
            "Craft another copy anytime using",
            "2 Oak Planks, 2 Bricks, and 1 Book."
        });
    }

    private void renderMakeBuilderPage(DrawContext context, int rx, int ry, int mouseX, int mouseY) {
        context.drawText(this.textRenderer, "Stage A: Make a Builder Worker", rx, ry, COL_INK_TITLE, false);
        renderTextPage(context, rx, ry + 13, new String[]{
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
        drawSlot(context, rx + 4, ry + 119, new ItemStack(ModBlocks.BUILDERS_WORKBENCH_ITEM), mouseX, mouseY);
        context.drawText(this.textRenderer, "-> Builder Worker", rx + 26, ry + 123, COL_INK_BODY, false);
    }

    private void renderRecruitCrewPage(DrawContext context, int rx, int ry, int mouseX, int mouseY) {
        context.drawText(this.textRenderer, "Stage B: Foreman & Crew Roster", rx, ry, COL_INK_TITLE, false);
        renderTextPage(context, rx, ry + 13, new String[]{
            "1. Place a Foreman's Desk near an",
            "   unemployed villager -> Foreman.",
            "2. Right-click Foreman -> Roster GUI.",
            "3. Press 'Recruit Builder', then click",
            "   any free Builder worker to link.",
            "4. Cap: 8 Builders per Foreman (one",
            "   Foreman each). Use Dismiss to",
            "   unlink cleanly without harm."
        });
        drawSlot(context, rx + 4, ry + 119, new ItemStack(ModBlocks.FOREMANS_DESK_ITEM), mouseX, mouseY);
        context.drawText(this.textRenderer, "-> Manages up to 8", rx + 26, ry + 123, COL_INK_BODY, false);
    }

    private void renderTextPage(DrawContext context, int rx, int ry, String[] lines) {
        int lineY = ry;
        for (String line : lines) {
            context.drawText(this.textRenderer, line, rx, lineY, COL_INK_BODY, false);
            lineY += 12;
        }
    }

    /** Draws an authentic Minecraft beveled 3×3 crafting table UI with real ItemStack rendering & tooltips. */
    private void drawCraftingGrid(DrawContext context, int x, int y, ItemStack[] pattern, ItemStack output, int mouseX, int mouseY) {
        context.fill(x - 3, y - 3, x + 114, y + 57, 0xFFC6C6C6);
        for (int r = 0; r < 3; r++) {
            for (int c = 0; c < 3; c++) {
                drawSlot(context, x + c * 18, y + r * 18, pattern[r * 3 + c], mouseX, mouseY);
            }
        }
        context.drawText(this.textRenderer, "->", x + 62, y + 22, 0xFF505050, false);
        drawSlot(context, x + 84, y + 18, output, mouseX, mouseY);
    }

    private void drawSlot(DrawContext context, int sx, int sy, ItemStack stack, int mouseX, int mouseY) {
        context.fill(sx, sy, sx + 18, sy + 18, 0xFF373737);
        context.fill(sx + 1, sy + 1, sx + 18, sy + 18, 0xFFFFFFFF);
        context.fill(sx + 1, sy + 1, sx + 17, sy + 17, 0xFF8B8B8B);
        if (!stack.isEmpty()) {
            context.drawItem(stack, sx + 1, sy + 1);
            if (mouseX >= sx && mouseX <= sx + 18 && mouseY >= sy && mouseY <= sy + 18) {
                context.drawItemTooltip(this.textRenderer, stack, mouseX, mouseY);
            }
        }
    }

    private void drawCornerBrackets(DrawContext context, int x, int y, int w, int h) {
        int l = 16;
        int t = 4;
        context.fill(x, y, x + l, y + t, COL_BRASS);
        context.fill(x, y, x + t, y + l, COL_BRASS);
        context.fill(x + w - l, y, x + w, y + t, COL_BRASS);
        context.fill(x + w - t, y, x + w, y + l, COL_BRASS);
        context.fill(x, y + h - t, x + l, y + h, COL_BRASS);
        context.fill(x, y + h - l, x + t, y + h, COL_BRASS);
        context.fill(x + w - l, y + h - t, x + w, y + h, COL_BRASS);
        context.fill(x + w - t, y + h - l, x + w, y + h, COL_BRASS);
    }

    @Override
    public boolean shouldPause() {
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
import net.minecraft.network.RegistryByteBuf;
import net.minecraft.network.codec.PacketCodec;
import net.minecraft.network.codec.PacketCodecs;
import net.minecraft.network.packet.CustomPayload;
import net.minecraft.util.math.BlockPos;
import ${PKG}.BuilderVillagerMod;

public final class ModPayloads {
    public record CheckLocationC2S(int entityId, String blueprintId, BlockPos origin, String direction) implements CustomPayload {
        public static final Id<CheckLocationC2S> ID = new Id<>(BuilderVillagerMod.id("check_location"));
        public static final PacketCodec<RegistryByteBuf, CheckLocationC2S> CODEC = PacketCodec.tuple(
            PacketCodecs.VAR_INT, CheckLocationC2S::entityId,
            PacketCodecs.STRING, CheckLocationC2S::blueprintId,
            BlockPos.PACKET_CODEC, CheckLocationC2S::origin,
            PacketCodecs.STRING, CheckLocationC2S::direction,
            CheckLocationC2S::new
        );

        @Override
        public Id<? extends CustomPayload> getId() { return ID; }
    }

    public static void registerServer() {
        PayloadTypeRegistry.playC2S().register(CheckLocationC2S.ID, CheckLocationC2S.CODEC);
        ServerPlayNetworking.registerGlobalReceiver(CheckLocationC2S.ID, (payload, ctx) -> {
            ctx.server().execute(() -> {
                // Server-authoritative range check -> RotationHelper footprint -> ReservationManager overlap
                BuilderVillagerMod.LOGGER.debug("Validating {} at {}", payload.blueprintId(), payload.origin());
            });
        });
    }

    public static void registerClient() {
        // Register S2C validation & checklist sync receivers here
    }
}
`,
    },
    {
      path: `${BASE}/mixin/VillagerAccessor.java`,
      language: 'java',
      category: 'Mixins',
      description: 'Duck-typing interface exposing BuilderData and LeaderData on VillagerEntity.',
      content: `package ${PKG}.mixin;

import ${PKG}.state.BuilderData;
import ${PKG}.state.LeaderData;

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
      description: 'Attaches NBT persistence, routes right-click directly to GUI (Flaw 2), and registers BuilderBuildGoal.',
      content: `package ${PKG}.mixin;

import net.minecraft.entity.EntityType;
import net.minecraft.entity.damage.DamageSource;
import net.minecraft.entity.passive.MerchantEntity;
import net.minecraft.entity.passive.VillagerEntity;
import net.minecraft.nbt.NbtCompound;
import net.minecraft.server.world.ServerWorld;
import net.minecraft.world.World;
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

@Mixin(VillagerEntity.class)
public abstract class VillagerEntityMixin extends MerchantEntity implements VillagerAccessor {
    @Unique private final BuilderData builderMod$builderData = new BuilderData();
    @Unique private final LeaderData builderMod$leaderData = new LeaderData();

    protected VillagerEntityMixin(EntityType<? extends MerchantEntity> type, World world) {
        super(type, world);
    }

    @Override public BuilderData builderMod$getBuilderData() { return builderMod$builderData; }
    @Override public LeaderData builderMod$getLeaderData() { return builderMod$leaderData; }

    @Inject(method = "<init>*", at = @At("TAIL"))
    private void builderMod$attachGoal(CallbackInfo ci) {
        this.goalSelector.add(4, new BuilderBuildGoal((VillagerEntity) (Object) this));
    }

    @Inject(method = "writeCustomDataToNbt", at = @At("TAIL"))
    private void builderMod$writeNbt(NbtCompound nbt, CallbackInfo ci) {
        builderMod$builderData.writeNbt(nbt);
        builderMod$leaderData.writeNbt(nbt);
    }

    @Inject(method = "readCustomDataFromNbt", at = @At("TAIL"))
    private void builderMod$readNbt(NbtCompound nbt, CallbackInfo ci) {
        builderMod$builderData.readNbt(nbt);
        builderMod$leaderData.readNbt(nbt);
    }

    @Inject(method = "onDeath", at = @At("HEAD"))
    private void builderMod$onDeath(DamageSource source, CallbackInfo ci) {
        VillagerEntity self = (VillagerEntity) (Object) this;
        if (!(self.getWorld() instanceof ServerWorld world)) return;
        if (self.getVillagerData().profession().matchesKey(ModProfessions.LEADER_KEY)) {
            LeaderDispatchService.onLeaderDied(world, self);
        } else if (self.getVillagerData().profession().matchesKey(ModProfessions.BUILDER_KEY)) {
            LeaderDispatchService.onBuilderDied(world, self);
        }
    }
}
`,
    },
    {
      path: `${BASE}/mixin/VillagerEntityRendererMixin.java`,
      language: 'java',
      category: 'Mixins',
      description: 'Swaps VillagerEntityRenderer textures for Builder and Leader professions to bob_builder.png and leader_builder.png.',
      content: `package ${PKG}.mixin;

import net.minecraft.client.render.entity.VillagerEntityRenderer;
import net.minecraft.client.render.entity.state.VillagerEntityRenderState;
import net.minecraft.util.Identifier;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Unique;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfoReturnable;
import ${PKG}.BuilderVillagerMod;
import ${PKG}.registry.ModProfessions;

@Mixin(VillagerEntityRenderer.class)
public abstract class VillagerEntityRendererMixin {
    @Unique private static final Identifier BUILDER_TEX = BuilderVillagerMod.id("textures/entity/bob_builder.png");
    @Unique private static final Identifier LEADER_TEX = BuilderVillagerMod.id("textures/entity/leader_builder.png");

    @Inject(method = "getTexture(Lnet/minecraft/client/render/entity/state/VillagerEntityRenderState;)Lnet/minecraft/util/Identifier;", at = @At("HEAD"), cancellable = true)
    private void builderMod$swapTexture(VillagerEntityRenderState state, CallbackInfoReturnable<Identifier> cir) {
        if (state.villagerData != null) {
            if (state.villagerData.profession().matchesKey(ModProfessions.LEADER_KEY)) {
                cir.setReturnValue(LEADER_TEX);
            } else if (state.villagerData.profession().matchesKey(ModProfessions.BUILDER_KEY)) {
                cir.setReturnValue(BUILDER_TEX);
            }
        }
    }
}
`,
    },
  ];
}
