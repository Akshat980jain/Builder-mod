package net.buildermod.villager.gui;

import net.minecraft.world.entity.player.Inventory;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.inventory.AbstractContainerMenu;
import net.minecraft.world.inventory.Slot;
import net.minecraft.world.item.ItemStack;
import net.buildermod.villager.registry.ModScreenHandlers;
import net.buildermod.villager.state.BuilderInventory;

public final class BuildOrderScreenHandler extends AbstractContainerMenu {
    private final BuilderInventory targetInventory;
    public final int entityId;
    public final boolean isLeader;

    public BuildOrderScreenHandler(int syncId, Inventory playerInv, ModScreenHandlers.OpenPayload payload) {
        this(syncId, playerInv, new BuilderInventory(), payload.entityId(), payload.isLeader());
    }

    public BuildOrderScreenHandler(int syncId, Inventory playerInv, BuilderInventory targetInv, int entityId, boolean isLeader) {
        super(ModScreenHandlers.BUILD_ORDER_HANDLER, syncId);
        this.targetInventory = targetInv;
        this.entityId = entityId;
        this.isLeader = isLeader;

        // Slot 0: Dedicated Deposit Slot (no raw right-click item handing!)
        this.addSlot(new Slot(targetInventory, 0, 8, 84));

        // Player Inventory
        for (int row = 0; row < 3; row++) {
            for (int col = 0; col < 9; col++) {
                this.addSlot(new Slot(playerInv, col + row * 9 + 9, 8 + col * 18, 120 + row * 18));
            }
        }
        for (int col = 0; col < 9; col++) {
            this.addSlot(new Slot(playerInv, col, 8 + col * 18, 178));
        }
    }

    @Override
    public ItemStack quickMoveStack(Player player, int slot) {
        return ItemStack.EMPTY;
    }

    @Override
    public boolean stillValid(Player player) {
        return true;
    }
}
