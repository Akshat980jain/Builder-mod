package net.buildermod.villager.net;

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
import net.buildermod.villager.BuilderVillagerMod;
import net.buildermod.villager.ai.LeaderDispatchService;
import net.buildermod.villager.blueprint.BlueprintEntry;
import net.buildermod.villager.blueprint.BlueprintRegistry;
import net.buildermod.villager.blueprint.RotationHelper;
import net.buildermod.villager.registry.ModProfessions;
import net.buildermod.villager.state.BuildStateMachine;
import net.buildermod.villager.state.BuilderData;
import net.buildermod.villager.state.LeaderData;
import net.buildermod.villager.state.ReservationManager;
import net.buildermod.villager.state.VillagerAccessor;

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
