package net.buildermod.villager;

import net.fabricmc.api.ClientModInitializer;
import net.minecraft.client.MinecraftClient;
import net.minecraft.client.gui.screen.ingame.HandledScreens;
import net.buildermod.villager.gui.BuildOrderScreen;
import net.buildermod.villager.gui.BuilderGuideScreen;
import net.buildermod.villager.item.BuilderGuideItem;
import net.buildermod.villager.net.ModPayloads;
import net.buildermod.villager.registry.ModScreenHandlers;

public final class BuilderVillagerClient implements ClientModInitializer {
    @Override
    public void onInitializeClient() {
        HandledScreens.register(ModScreenHandlers.BUILD_ORDER_HANDLER, BuildOrderScreen::new);
        BuilderGuideItem.clientOpener = () -> MinecraftClient.getInstance().setScreen(new BuilderGuideScreen());
        ModPayloads.registerClient();
    }
}
