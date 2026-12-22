package net.buildermod.villager.registry;

import net.fabricmc.fabric.api.menu.v1.ExtendedMenuType;
import net.minecraft.core.Registry;
import net.minecraft.core.registries.BuiltInRegistries;
import net.minecraft.network.RegistryFriendlyByteBuf;
import net.minecraft.network.codec.ByteBufCodecs;
import net.minecraft.network.codec.StreamCodec;
import net.minecraft.world.inventory.MenuType;
import net.buildermod.villager.BuilderVillagerMod;
import net.buildermod.villager.gui.BuildOrderScreenHandler;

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
