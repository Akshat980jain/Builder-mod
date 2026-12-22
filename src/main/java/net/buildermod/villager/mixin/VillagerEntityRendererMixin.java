package net.buildermod.villager.mixin;

import net.minecraft.client.renderer.entity.VillagerRenderer;
import net.minecraft.client.renderer.entity.state.VillagerRenderState;
import net.minecraft.resources.Identifier;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Unique;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfoReturnable;
import net.buildermod.villager.BuilderVillagerMod;
import net.buildermod.villager.registry.ModProfessions;

@Mixin(VillagerRenderer.class)
public abstract class VillagerEntityRendererMixin {
    @Unique private static final Identifier BUILDER_TEX = BuilderVillagerMod.id("textures/entity/bob_builder.png");
    @Unique private static final Identifier LEADER_TEX = BuilderVillagerMod.id("textures/entity/leader_builder.png");

    @Inject(method = "getTextureLocation(Lnet/minecraft/client/renderer/entity/state/VillagerRenderState;)Lnet/minecraft/resources/Identifier;", at = @At("HEAD"), cancellable = true)
    private void builderMod$swapTexture(VillagerRenderState state, CallbackInfoReturnable<Identifier> cir) {
        if (state.villagerData != null) {
            if (state.villagerData.profession().is(ModProfessions.LEADER_KEY)) {
                cir.setReturnValue(LEADER_TEX);
            } else if (state.villagerData.profession().is(ModProfessions.BUILDER_KEY)) {
                cir.setReturnValue(BUILDER_TEX);
            }
        }
    }
}
