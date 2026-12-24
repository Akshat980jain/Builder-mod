package net.buildermod.villager.gui;

import net.minecraft.world.entity.player.Inventory;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.inventory.AbstractContainerMenu;
import net.minecraft.world.inventory.Slot;
import net.minecraft.world.item.ItemStack;
import net.buildermod.villager.registry.ModScreenHandlers;
import net.buildermod.villager.state.BuilderInventory;

public final class BuildOrderScreenHandler extends AbstractContainerMenu {
    public static final int STORAGE_SLOTS = BuilderInventory.STORAGE_SIZE; // 27 slots (3x9)
    private static final int PLAYER_INV_END = STORAGE_SLOTS + 36;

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

        // Slots 0..26: Foreman 27-slot Material Storage (3x9)
        for (int row = 0; row < 3; row++) {
            for (int col = 0; col < 9; col++) {
                this.addSlot(new Slot(targetInventory, col + row * 9, 8 + col * 18, 118 + row * 18));
            }
        }

        // Slots 27..53: Player Main Inventory (3x9)
        for (int row = 0; row < 3; row++) {
            for (int col = 0; col < 9; col++) {
                this.addSlot(new Slot(playerInv, col + row * 9 + 9, 8 + col * 18, 190 + row * 18));
            }
        }

        // Slots 54..62: Player Hotbar (1x9)
        for (int col = 0; col < 9; col++) {
            this.addSlot(new Slot(playerInv, col, 8 + col * 18, 248));
        }
    }

    public int getOccupiedSlotCount() {
        return targetInventory.getOccupiedSlotCount();
    }

    public boolean isStorageFull() {
        return targetInventory.isFull();
    }

    @Override
    public ItemStack quickMoveStack(Player player, int index) {
        Slot slot = this.slots.get(index);
        if (slot == null || !slot.hasItem()) {
            return ItemStack.EMPTY;
        }
        ItemStack stack = slot.getItem();
        ItemStack original = stack.copy();

        if (index < STORAGE_SLOTS) {
            // Shift-click from Foreman storage -> Player inventory/hotbar
            if (!this.moveItemStackTo(stack, STORAGE_SLOTS, PLAYER_INV_END, true)) {
                return ItemStack.EMPTY;
            }
        } else {
            // Shift-click from Player inventory/hotbar -> Foreman storage.
            // When all 27 slots are full (and no matching stack has room), returns EMPTY safely with zero loss.
            if (!this.moveItemStackTo(stack, 0, STORAGE_SLOTS, false)) {
                return ItemStack.EMPTY;
            }
        }

        if (stack.isEmpty()) {
            slot.set(ItemStack.EMPTY);
        } else {
            slot.setChanged();
        }
        if (stack.getCount() == original.getCount()) {
            return ItemStack.EMPTY;
        }
        slot.onTake(player, stack);
        return original;
    }

    @Override
    public boolean stillValid(Player player) {
        return true;
    }
}
