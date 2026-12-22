package net.buildermod.villager.mixin;

import net.buildermod.villager.state.BuilderData;
import net.buildermod.villager.state.LeaderData;

public interface VillagerAccessor {
    BuilderData builderMod$getBuilderData();
    LeaderData builderMod$getLeaderData();
}
