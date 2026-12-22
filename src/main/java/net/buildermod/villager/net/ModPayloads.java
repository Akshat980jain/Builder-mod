package net.buildermod.villager.net;

import net.fabricmc.fabric.api.networking.v1.PayloadTypeRegistry;
import net.fabricmc.fabric.api.networking.v1.ServerPlayNetworking;
import net.minecraft.network.RegistryByteBuf;
import net.minecraft.network.codec.PacketCodec;
import net.minecraft.network.codec.PacketCodecs;
import net.minecraft.network.packet.CustomPayload;
import net.minecraft.util.math.BlockPos;
import net.buildermod.villager.BuilderVillagerMod;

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
