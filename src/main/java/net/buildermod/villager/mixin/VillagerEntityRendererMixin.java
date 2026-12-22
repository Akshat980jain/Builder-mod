package net.buildermod.villager.mixin;

import net.minecraft.client.render.entity.VillagerEntityRenderer;
import net.minecraft.client.render.entity.state.VillagerEntityRenderState;
import net.minecraft.util.Identifier;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Unique;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfoReturnable;
import net.buildermod.villager.BuilderVillagerMod;
import net.buildermod.villager.registry.ModProfessions;

@Mixin(VillagerEntityRenderer.class)
public abstract class VillagerEntityRendererMixin {
    @Unique private static final Identifier BUILDER_TEX = BuilderVillagerMod.id("textures/entity/bob_builder.png");
    @Unique private static final Identifier LEADER_TEX = BuilderVillagerMod.id("textures/entity/leader_builder.png");

    @Inject(method = "getTexture(Lnet/minecraft/client/render/entity/state/VillagerEntityRenderState;)Lnet/minecraft/util/Identifier;", at = @At("HEAD"), cancellable = true)
    private void builderMod$swapTexture(VillagerEntityRenderState state, CallbackInfoReturnable<Identifier> cir) {
        if (state.villagerData != null) {
            if (state.villagerData.profession().matchesKey(ModProfessions.LEADER_KEY)) {
                cir.setReturnValue(LEADER_TEX);
            } else if (state.villagerData.profession().matchesKey(ModProfessions.BUILDER_KEY)) {
                cir.setReturnValue(BUILDER_TEX);
            }
        }
    }
}
