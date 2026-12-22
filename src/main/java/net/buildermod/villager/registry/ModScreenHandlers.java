package net.buildermod.villager.registry;

import net.fabricmc.fabric.api.screenhandler.v1.ExtendedScreenHandlerType;
import net.minecraft.network.RegistryByteBuf;
import net.minecraft.network.codec.PacketCodec;
import net.minecraft.network.codec.PacketCodecs;
import net.minecraft.registry.Registries;
import net.minecraft.registry.Registry;
import net.minecraft.screen.ScreenHandlerType;
import net.buildermod.villager.BuilderVillagerMod;
import net.buildermod.villager.gui.BuildOrderScreenHandler;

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
