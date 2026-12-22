package net.buildermod.villager.ai;

import net.minecraft.core.BlockPos;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.world.entity.item.ItemEntity;
import net.minecraft.world.entity.npc.villager.Villager;
import net.minecraft.world.item.Item;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.level.levelgen.structure.BoundingBox;
import net.buildermod.villager.BuilderVillagerMod;
import net.buildermod.villager.blueprint.BlueprintEntry;
import net.buildermod.villager.state.VillagerAccessor;
import net.buildermod.villager.state.*;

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
            BuilderData bd = ((VillagerAccessor) worker).builderMod$getBuilderData();
            bd.activeOrderId = orderId;
            bd.assignedZone = zone;
            bd.targetCenter = zone.getCenter();
            bd.assignedPlayerUuid = playerUuid;
            bd.buildState = BuildStateMachine.TRAVELING;
            bd.retryCount = 0;
            worker.getNavigation().moveTo(zone.getCenter().getX(), zone.getCenter().getY(), zone.getCenter().getZ(), 0.72);
        }
        return zones.size();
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
    public static void onBuilderDied(ServerLevel level, Villager builder) {
        BuilderData bd = ((VillagerAccessor) builder).builderMod$getBuilderData();
        if (bd.linkedLeaderUuid == null) {
            ReservationManager.releaseByOwner(level, builder.getUUID());
        } else if (level.getEntity(bd.linkedLeaderUuid) instanceof Villager leader) {
            LeaderData ld = ((VillagerAccessor) leader).builderMod$getLeaderData();
            ld.roster.remove(builder.getUUID());
        }
        bd.linkedLeaderUuid = null;
        bd.activeOrderId = null;
        bd.assignedZone = null;
        bd.targetCenter = null;
        bd.assignedPlayerUuid = null;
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
