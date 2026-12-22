package net.buildermod.villager.item;

import net.minecraft.world.InteractionHand;
import net.minecraft.world.InteractionResult;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.item.Item;
import net.minecraft.world.level.Level;

public final class BuilderGuideItem extends Item {
    /** Assigned on the client in BuilderVillagerClient to avoid referencing client classes on servers. */
    public static Runnable clientOpener = () -> {};

    public BuilderGuideItem(Properties properties) {
        super(properties);
    }

    @Override
    public InteractionResult use(Level level, Player user, InteractionHand hand) {
        if (level.isClientSide()) {
            clientOpener.run();
        }
        return InteractionResult.SUCCESS;
    }
}
