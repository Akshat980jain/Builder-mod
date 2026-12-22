package net.buildermod.villager;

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
import net.buildermod.villager.blueprint.BlueprintRegistry;
import net.buildermod.villager.gui.BuildOrderScreenHandler;
import net.buildermod.villager.net.ModPayloads;
import net.buildermod.villager.registry.ModBlocks;
import net.buildermod.villager.registry.ModProfessions;
import net.buildermod.villager.registry.ModScreenHandlers;
import net.buildermod.villager.state.BuilderInventory;
import net.buildermod.villager.state.ReservationManager;
import net.buildermod.villager.state.VillagerAccessor;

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
