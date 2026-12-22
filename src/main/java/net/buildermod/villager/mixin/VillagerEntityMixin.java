package net.buildermod.villager.mixin;

import net.minecraft.entity.EntityType;
import net.minecraft.entity.damage.DamageSource;
import net.minecraft.entity.passive.MerchantEntity;
import net.minecraft.entity.passive.VillagerEntity;
import net.minecraft.nbt.NbtCompound;
import net.minecraft.server.world.ServerWorld;
import net.minecraft.world.World;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Unique;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;
import net.buildermod.villager.ai.BuilderBuildGoal;
import net.buildermod.villager.ai.LeaderDispatchService;
import net.buildermod.villager.registry.ModProfessions;
import net.buildermod.villager.state.BuilderData;
import net.buildermod.villager.state.LeaderData;

@Mixin(VillagerEntity.class)
public abstract class VillagerEntityMixin extends MerchantEntity implements VillagerAccessor {
    @Unique private final BuilderData builderMod$builderData = new BuilderData();
    @Unique private final LeaderData builderMod$leaderData = new LeaderData();

    protected VillagerEntityMixin(EntityType<? extends MerchantEntity> type, World world) {
        super(type, world);
    }

    @Override public BuilderData builderMod$getBuilderData() { return builderMod$builderData; }
    @Override public LeaderData builderMod$getLeaderData() { return builderMod$leaderData; }

    @Inject(method = "<init>*", at = @At("TAIL"))
    private void builderMod$attachGoal(CallbackInfo ci) {
        this.goalSelector.add(4, new BuilderBuildGoal((VillagerEntity) (Object) this));
    }

    @Inject(method = "writeCustomDataToNbt", at = @At("TAIL"))
    private void builderMod$writeNbt(NbtCompound nbt, CallbackInfo ci) {
        builderMod$builderData.writeNbt(nbt);
        builderMod$leaderData.writeNbt(nbt);
    }

    @Inject(method = "readCustomDataFromNbt", at = @At("TAIL"))
    private void builderMod$readNbt(NbtCompound nbt, CallbackInfo ci) {
        builderMod$builderData.readNbt(nbt);
        builderMod$leaderData.readNbt(nbt);
    }

    @Inject(method = "onDeath", at = @At("HEAD"))
    private void builderMod$onDeath(DamageSource source, CallbackInfo ci) {
        VillagerEntity self = (VillagerEntity) (Object) this;
        if (!(self.getWorld() instanceof ServerWorld world)) return;
        if (self.getVillagerData().profession().matchesKey(ModProfessions.LEADER_KEY)) {
            LeaderDispatchService.onLeaderDied(world, self);
        } else if (self.getVillagerData().profession().matchesKey(ModProfessions.BUILDER_KEY)) {
            LeaderDispatchService.onBuilderDied(world, self);
        }
    }
}
