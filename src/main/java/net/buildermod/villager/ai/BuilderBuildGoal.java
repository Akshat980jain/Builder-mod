package net.buildermod.villager.ai;

import net.minecraft.core.BlockPos;
import net.minecraft.resources.Identifier;
import net.minecraft.server.level.ServerLevel;
import net.minecraft.world.InteractionHand;
import net.minecraft.world.entity.ai.goal.Goal;
import net.minecraft.world.entity.ai.memory.MemoryModuleType;
import net.minecraft.world.entity.ai.memory.WalkTarget;
import net.minecraft.world.entity.npc.villager.Villager;
import net.minecraft.world.level.block.DoorBlock;
import net.minecraft.world.level.block.state.properties.DoubleBlockHalf;
import net.minecraft.world.level.levelgen.structure.BoundingBox;
import net.buildermod.villager.BuilderVillagerMod;
import net.buildermod.villager.blueprint.BlueprintEntry;
import net.buildermod.villager.blueprint.BlueprintRegistry;
import net.buildermod.villager.blueprint.BlueprintStructureData;
import net.buildermod.villager.state.BuildStateMachine;
import net.buildermod.villager.state.BuilderData;
import net.buildermod.villager.state.LeaderData;
import net.buildermod.villager.state.VillagerAccessor;

import java.util.EnumSet;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public final class BuilderBuildGoal extends Goal {
    private final Villager villager;
    private int blockedTicks = 0;
    private UUID cachedOrderId = null;
    private List<BlueprintStructureData.PlacedBlock> cachedBlocks = null;

    public BuilderBuildGoal(Villager villager) {
        this.villager = villager;
        this.setFlags(EnumSet.of(Flag.MOVE, Flag.LOOK));
    }

    @Override
    public boolean canUse() {
        BuilderData bd = ((VillagerAccessor) villager).builderMod$getBuilderData();
        return bd.activeOrderId != null
            && bd.buildState != BuildStateMachine.IDLE
            && bd.buildState != BuildStateMachine.COMPLETE
            && bd.buildState != BuildStateMachine.ABANDONED;
    }

    @Override
    public boolean canContinueToUse() {
        return canUse();
    }

    private List<BlueprintStructureData.PlacedBlock> getBlocksForOrder(BuilderData bd, BlueprintEntry bp) {
        if (cachedBlocks == null || cachedOrderId == null || !cachedOrderId.equals(bd.activeOrderId)) {
            cachedOrderId = bd.activeOrderId;
            cachedBlocks = BlueprintStructureData.buildZonePlacements(bp, bd.orderOrigin, bd.orderFacing, bd.assignedZone);
        }
        return cachedBlocks;
    }

    @Override
    public void tick() {
        if (!(villager.level() instanceof ServerLevel level)) return;
        BuilderData bd = ((VillagerAccessor) villager).builderMod$getBuilderData();
        if (bd.activeOrderId == null || bd.targetCenter == null) {
            cachedBlocks = null;
            cachedOrderId = null;
            return;
        }

        switch (bd.buildState) {
            case TRAVELING -> {
                bd.travelTicks++;
                double distSqr = villager.distanceToSqr(
                    bd.targetCenter.getX() + 0.5,
                    bd.targetCenter.getY(),
                    bd.targetCenter.getZ() + 0.5
                );
                // Begin building once near the zone center (or after 8s fallback so terrain/fences never deadlock the order)
                if (distSqr <= 36.0 || bd.travelTicks >= 160) {
                    villager.getBrain().eraseMemory(MemoryModuleType.WALK_TARGET);
                    villager.getNavigation().stop();
                    bd.buildState = BuildStateMachine.BUILDING;
                } else if (bd.travelTicks % 20 == 1 || villager.getNavigation().isDone()) {
                    villager.getBrain().setMemory(
                        MemoryModuleType.WALK_TARGET,
                        new WalkTarget(bd.targetCenter, 0.72f, 2)
                    );
                    villager.getNavigation().moveTo(bd.targetCenter.getX(), bd.targetCenter.getY(), bd.targetCenter.getZ(), 0.72);
                }
            }
            case BUILDING -> {
                villager.getBrain().eraseMemory(MemoryModuleType.WALK_TARGET);
                if (bd.activeBlueprintId == null || bd.orderOrigin == null || bd.assignedZone == null) {
                    bd.clearOrder();
                    cachedBlocks = null;
                    cachedOrderId = null;
                    return;
                }
                Identifier bpId = Identifier.tryParse(bd.activeBlueprintId);
                Optional<BlueprintEntry> bpOpt = bpId == null ? Optional.empty() : BlueprintRegistry.get(bpId);
                if (bpOpt.isEmpty()) {
                    bd.clearOrder();
                    cachedBlocks = null;
                    cachedOrderId = null;
                    return;
                }
                BlueprintEntry bp = bpOpt.get();
                List<BlueprintStructureData.PlacedBlock> blocks = getBlocksForOrder(bd, bp);

                Villager leader = (bd.linkedLeaderUuid != null && level.getEntity(bd.linkedLeaderUuid) instanceof Villager l) ? l : null;
                LeaderData ld = leader != null ? ((VillagerAccessor) leader).builderMod$getLeaderData() : null;

                int placedThisTick = 0;
                while (placedThisTick < BuilderVillagerMod.BLOCKS_PER_TICK && bd.placedIndex < blocks.size()) {
                    BlueprintStructureData.PlacedBlock target = blocks.get(bd.placedIndex);
                    if (!bd.orderCreative) {
                        if (ld == null) {
                            // Foreman is temporarily unloaded — pause cleanly until loaded again
                            return;
                        }
                        ld.consumeFromPool(target.requiredItem());
                    }

                    BlockPos pos = target.worldPos();
                    villager.getLookControl().setLookAt(pos.getX() + 0.5, pos.getY() + 0.5, pos.getZ() + 0.5);
                    level.setBlock(pos, target.state(), 3);
                    if (target.state().getBlock() instanceof DoorBlock) {
                        level.setBlock(pos.above(), target.state().setValue(DoorBlock.HALF, DoubleBlockHalf.UPPER), 3);
                    }
                    villager.swing(InteractionHand.MAIN_HAND);
                    bd.placedIndex++;
                    placedThisTick++;
                }

                if (bd.placedIndex >= blocks.size()) {
                    UUID finishedOrder = bd.activeOrderId;
                    BoundingBox fullBox = bd.fullBox;
                    BlockPos origin = bd.orderOrigin;
                    UUID playerUuid = bd.assignedPlayerUuid;

                    bd.clearOrder();
                    cachedBlocks = null;
                    cachedOrderId = null;

                    if (leader != null) {
                        LeaderDispatchService.checkOrderComplete(level, leader, finishedOrder, bp, fullBox, origin, playerUuid);
                    }
                }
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
