package net.buildermod.villager;

import net.fabricmc.api.ModInitializer;
import net.fabricmc.fabric.api.event.lifecycle.v1.ServerLifecycleEvents;
import net.fabricmc.fabric.api.event.player.UseBlockCallback;
import net.minecraft.resources.Identifier;
import net.minecraft.world.InteractionResult;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import net.buildermod.villager.blueprint.BlueprintRegistry;
import net.buildermod.villager.net.ModPayloads;
import net.buildermod.villager.registry.ModBlocks;
import net.buildermod.villager.registry.ModProfessions;
import net.buildermod.villager.registry.ModScreenHandlers;
import net.buildermod.villager.state.ReservationManager;

public final class BuilderVillagerMod implements ModInitializer {
    public static final String MOD_ID = "builder_villager";
    public static final Logger LOGGER = LoggerFactory.getLogger(MOD_ID);

    public static final int ROSTER_CAP = 8;
    public static final double MAX_ORDER_RANGE = 26.0;
    public static final double MAX_WORKER_TRAVEL_RANGE = 32.0;
    public static final int BLOCKS_PER_TICK = 2;
    public static final int MAX_BUILD_RETRIES = 4;

    public static Identifier id(String path) {
        return Identifier.fromNamespaceAndPath(MOD_ID, path);
    }

    @Override
    public void onInitialize() {
        LOGGER.info("Initializing Builder Villager Mod (26.2 / Fabric 0.20.1)");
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
    }
}
