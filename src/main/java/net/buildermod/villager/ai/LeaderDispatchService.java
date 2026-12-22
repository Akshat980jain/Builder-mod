package net.buildermod.villager.ai;

import net.minecraft.entity.ItemEntity;
import net.minecraft.entity.passive.VillagerEntity;
import net.minecraft.item.ItemStack;
import net.minecraft.server.world.ServerWorld;
import net.minecraft.util.math.BlockBox;
import net.minecraft.util.math.BlockPos;
import net.buildermod.villager.BuilderVillagerMod;
import net.buildermod.villager.blueprint.BlueprintEntry;
import net.buildermod.villager.mixin.VillagerAccessor;
import net.buildermod.villager.state.*;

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
