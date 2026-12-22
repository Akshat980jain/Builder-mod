package net.buildermod.villager;

import net.fabricmc.api.ClientModInitializer;
import net.minecraft.client.Minecraft;
import net.minecraft.client.gui.screens.MenuScreens;
import net.buildermod.villager.gui.BuildOrderScreen;
import net.buildermod.villager.gui.BuilderGuideScreen;
import net.buildermod.villager.item.BuilderGuideItem;
import net.buildermod.villager.net.ModPayloads;
import net.buildermod.villager.registry.ModScreenHandlers;

public final class BuilderVillagerClient implements ClientModInitializer {
    @Override
    public void onInitializeClient() {
        MenuScreens.register(ModScreenHandlers.BUILD_ORDER_HANDLER, BuildOrderScreen::new);
        BuilderGuideItem.clientOpener = () -> Minecraft.getInstance().gui.setScreen(new BuilderGuideScreen());
        ModPayloads.registerClient();
    }
}
