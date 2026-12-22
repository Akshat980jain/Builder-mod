package net.buildermod.villager.mixin;

import net.minecraft.server.level.ServerLevel;
import net.minecraft.world.damagesource.DamageSource;
import net.minecraft.world.entity.EntityType;
import net.minecraft.world.entity.npc.villager.AbstractVillager;
import net.minecraft.world.entity.npc.villager.Villager;
import net.minecraft.world.level.Level;
import net.minecraft.world.level.storage.ValueInput;
import net.minecraft.world.level.storage.ValueOutput;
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
import net.buildermod.villager.state.VillagerAccessor;

@Mixin(Villager.class)
public abstract class VillagerEntityMixin extends AbstractVillager implements VillagerAccessor {
    @Unique private final BuilderData builderMod$builderData = new BuilderData();
    @Unique private final LeaderData builderMod$leaderData = new LeaderData();

    protected VillagerEntityMixin(EntityType<? extends AbstractVillager> type, Level level) {
        super(type, level);
    }

    @Override public BuilderData builderMod$getBuilderData() { return builderMod$builderData; }
    @Override public LeaderData builderMod$getLeaderData() { return builderMod$leaderData; }

    @Inject(method = "<init>*", at = @At("TAIL"))
    private void builderMod$attachGoal(CallbackInfo ci) {
        this.goalSelector.addGoal(4, new BuilderBuildGoal((Villager) (Object) this));
    }

    @Inject(method = "addAdditionalSaveData", at = @At("TAIL"))
    private void builderMod$writeData(ValueOutput output, CallbackInfo ci) {
        builderMod$builderData.writeData(output);
        builderMod$leaderData.writeData(output);
    }

    @Inject(method = "readAdditionalSaveData", at = @At("TAIL"))
    private void builderMod$readData(ValueInput input, CallbackInfo ci) {
        builderMod$builderData.readData(input);
        builderMod$leaderData.readData(input);
    }

    @Inject(method = "die", at = @At("HEAD"))
    private void builderMod$onDie(DamageSource source, CallbackInfo ci) {
        Villager self = (Villager) (Object) this;
        if (!(self.level() instanceof ServerLevel level)) return;
        if (self.getVillagerData().profession().is(ModProfessions.LEADER_KEY)) {
            LeaderDispatchService.onLeaderDied(level, self);
        } else if (self.getVillagerData().profession().is(ModProfessions.BUILDER_KEY)) {
            LeaderDispatchService.onBuilderDied(level, self);
        }
    }
}
