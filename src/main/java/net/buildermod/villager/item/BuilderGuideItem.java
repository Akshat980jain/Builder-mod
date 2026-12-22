package net.buildermod.villager.item;

import net.minecraft.entity.player.PlayerEntity;
import net.minecraft.item.Item;
import net.minecraft.util.ActionResult;
import net.minecraft.util.Hand;
import net.minecraft.world.World;

public final class BuilderGuideItem extends Item {
    /** Assigned on the client in BuilderVillagerClient to avoid referencing client classes on servers. */
    public static Runnable clientOpener = () -> {};

    public BuilderGuideItem(Settings settings) {
        super(settings);
    }

    @Override
    public ActionResult use(World world, PlayerEntity user, Hand hand) {
        if (world.isClient()) {
            clientOpener.run();
        }
        return ActionResult.SUCCESS;
    }
}
