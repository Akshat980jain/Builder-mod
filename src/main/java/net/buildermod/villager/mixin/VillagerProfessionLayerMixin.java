package net.buildermod.villager.mixin;

import com.mojang.blaze3d.vertex.PoseStack;
import net.minecraft.client.renderer.SubmitNodeCollector;
import net.minecraft.client.renderer.entity.layers.VillagerProfessionLayer;
import net.minecraft.client.renderer.entity.state.LivingEntityRenderState;
import net.minecraft.client.renderer.entity.state.VillagerDataHolderRenderState;
import net.minecraft.world.entity.npc.villager.VillagerData;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;
import net.buildermod.villager.registry.ModProfessions;

@Mixin(VillagerProfessionLayer.class)
public abstract class VillagerProfessionLayerMixin {
    @Inject(
        method = "submit(Lcom/mojang/blaze3d/vertex/PoseStack;Lnet/minecraft/client/renderer/SubmitNodeCollector;ILnet/minecraft/client/renderer/entity/state/LivingEntityRenderState;FF)V",
        at = @At("HEAD"),
        cancellable = true
    )
    private void builderMod$hideVanillaOverlay(
        PoseStack poseStack,
        SubmitNodeCollector submitNodeCollector,
        int lightCoords,
        LivingEntityRenderState state,
        float yRot,
        float xRot,
        CallbackInfo ci
    ) {
        if (state instanceof VillagerDataHolderRenderState holder) {
            VillagerData data = holder.getVillagerData();
            if (data != null && (data.profession().is(ModProfessions.LEADER_KEY) || data.profession().is(ModProfessions.BUILDER_KEY))) {
                ci.cancel();
            }
        }
    }
}
