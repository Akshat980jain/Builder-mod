package net.buildermod.villager.net;

import net.fabricmc.fabric.api.networking.v1.PayloadTypeRegistry;
import net.fabricmc.fabric.api.networking.v1.ServerPlayNetworking;
import net.minecraft.core.BlockPos;
import net.minecraft.network.RegistryFriendlyByteBuf;
import net.minecraft.network.codec.ByteBufCodecs;
import net.minecraft.network.codec.StreamCodec;
import net.minecraft.network.protocol.common.custom.CustomPacketPayload;
import net.buildermod.villager.BuilderVillagerMod;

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

    public static void registerServer() {
        PayloadTypeRegistry.serverboundPlay().register(CheckLocationC2S.TYPE, CheckLocationC2S.CODEC);
        ServerPlayNetworking.registerGlobalReceiver(CheckLocationC2S.TYPE, (payload, ctx) -> {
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
