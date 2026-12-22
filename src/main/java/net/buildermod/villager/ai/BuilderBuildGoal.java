package net.buildermod.villager.ai;

import net.minecraft.server.level.ServerLevel;
import net.minecraft.world.InteractionHand;
import net.minecraft.world.entity.ai.goal.Goal;
import net.minecraft.world.entity.npc.villager.Villager;
import net.buildermod.villager.BuilderVillagerMod;
import net.buildermod.villager.state.VillagerAccessor;
import net.buildermod.villager.state.BuildStateMachine;
import net.buildermod.villager.state.BuilderData;

import java.util.EnumSet;

public final class BuilderBuildGoal extends Goal {
    private final Villager villager;
    private int blockedTicks = 0;

    public BuilderBuildGoal(Villager villager) {
        this.villager = villager;
        this.setFlags(EnumSet.of(Flag.MOVE, Flag.LOOK));
    }

    @Override
    public boolean canUse() {
        BuilderData bd = ((VillagerAccessor) villager).builderMod$getBuilderData();
        return bd.activeOrderId != null && bd.buildState != BuildStateMachine.IDLE && bd.buildState != BuildStateMachine.COMPLETE;
    }

    @Override
    public void tick() {
        if (!(villager.level() instanceof ServerLevel)) return;
        BuilderData bd = ((VillagerAccessor) villager).builderMod$getBuilderData();
        if (bd.targetCenter == null) return;

        switch (bd.buildState) {
            case TRAVELING -> {
                if (villager.distanceToSqr(bd.targetCenter.getX(), bd.targetCenter.getY(), bd.targetCenter.getZ()) <= 9.0) {
                    bd.buildState = BuildStateMachine.BUILDING;
                } else if (villager.getNavigation().isDone()) {
                    villager.getNavigation().moveTo(bd.targetCenter.getX(), bd.targetCenter.getY(), bd.targetCenter.getZ(), 0.72);
                }
            }
            case BUILDING -> {
                // Place BuilderVillagerMod.BLOCKS_PER_TICK blocks per tick inside bd.assignedZone,
                // drawing incrementally from the Leader's reservedPool (group) or personal pool (solo).
                // Upon finishing bd.assignedZone, set COMPLETE and clear activeOrderId.
                // Run FarmPostPlacementValidator.validateAndRepair(level, fullBox) for farm blueprints.
                if (bd.assignedZone == null) {
                    bd.buildState = BuildStateMachine.COMPLETE;
                    return;
                }
                int batch = BuilderVillagerMod.BLOCKS_PER_TICK;
                bd.placedIndex += batch;
                villager.swing(InteractionHand.MAIN_HAND);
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
