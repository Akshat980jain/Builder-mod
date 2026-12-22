package net.buildermod.villager.gui;

import net.fabricmc.fabric.api.client.networking.v1.ClientPlayNetworking;
import net.minecraft.client.gui.GuiGraphicsExtractor;
import net.minecraft.client.gui.components.Button;
import net.minecraft.client.gui.screens.inventory.AbstractContainerScreen;
import net.minecraft.core.BlockPos;
import net.minecraft.network.chat.Component;
import net.minecraft.world.entity.player.Inventory;
import net.buildermod.villager.net.ModPayloads;

public final class BuildOrderScreen extends AbstractContainerScreen<BuildOrderScreenHandler> {
    private static final String[] BLUEPRINT_IDS = {
        "builder_villager:oak_cottage",
        "builder_villager:small_house",
        "builder_villager:wheat_farmstead",
        "builder_villager:storage_barn",
        "builder_villager:watchtower",
        "builder_villager:village_hall"
    };
    private static final String[] BLUEPRINT_LABELS = {
        "Oak Cottage (M · 3)",
        "Small House (S · 1)",
        "Wheat Farm (M · 3)",
        "Storage Barn (L · 6)",
        "Watchtower (S · 1)",
        "Village Hall (L · 6)"
    };
    private static final String[] DIRECTIONS = { "N", "E", "S", "W" };

    private int blueprintIndex = 0;
    private int directionIndex = 0;

    public BuildOrderScreen(BuildOrderScreenHandler handler, Inventory inventory, Component title) {
        // 176x256 fits all 4 command rows, 27-slot storage, and player inventory cleanly (inventoryLabelY = 256 - 94 = 162)
        super(handler, inventory, title, 176, 256);
    }

    @Override
    protected void init() {
        super.init();
        int x = this.leftPos;
        int y = this.topPos;

        // Row 1: Blueprint selector (exact tiers matching BlueprintRegistry)
        this.addRenderableWidget(
            Button.builder(Component.literal("Plan: " + BLUEPRINT_LABELS[blueprintIndex]), btn -> {
                blueprintIndex = (blueprintIndex + 1) % BLUEPRINT_IDS.length;
                btn.setMessage(Component.literal("Plan: " + BLUEPRINT_LABELS[blueprintIndex]));
            }).bounds(x + 8, y + 18, 160, 16).build()
        );

        // Row 2: Facing direction, Check Site (range + footprint + overlap), Guide Book
        this.addRenderableWidget(
            Button.builder(Component.literal("Dir: " + DIRECTIONS[directionIndex]), btn -> {
                directionIndex = (directionIndex + 1) % DIRECTIONS.length;
                btn.setMessage(Component.literal("Dir: " + DIRECTIONS[directionIndex]));
            }).bounds(x + 8, y + 36, 44, 16).build()
        );

        this.addRenderableWidget(
            Button.builder(Component.literal("Check Site"), btn -> {
                if (this.minecraft != null && this.minecraft.player != null) {
                    ClientPlayNetworking.send(new ModPayloads.CheckLocationC2S(
                        this.menu.entityId,
                        BLUEPRINT_IDS[blueprintIndex],
                        this.minecraft.player.blockPosition(),
                        DIRECTIONS[directionIndex]
                    ));
                }
            }).bounds(x + 55, y + 36, 66, 16).build()
        );

        this.addRenderableWidget(
            Button.builder(Component.literal("Guide"), btn -> {
                if (this.minecraft != null) {
                    this.minecraft.gui.setScreen(new BuilderGuideScreen());
                }
            }).bounds(x + 124, y + 36, 44, 16).build()
        );

        // Row 3: Recruit closest Builder, Start Build (Creative-free aware), Cancel & Refund
        this.addRenderableWidget(
            Button.builder(Component.literal("Recruit"), btn ->
                ClientPlayNetworking.send(new ModPayloads.RecruitNearestC2S(this.menu.entityId))
            ).bounds(x + 8, y + 54, 51, 16).build()
        );

        this.addRenderableWidget(
            Button.builder(Component.literal("Start"), btn -> {
                if (this.minecraft != null && this.minecraft.player != null) {
                    ClientPlayNetworking.send(new ModPayloads.StartOrderC2S(
                        this.menu.entityId,
                        BLUEPRINT_IDS[blueprintIndex],
                        this.minecraft.player.blockPosition(),
                        DIRECTIONS[directionIndex]
                    ));
                }
            }).bounds(x + 62, y + 54, 52, 16).build()
        );

        this.addRenderableWidget(
            Button.builder(Component.literal("Cancel"), btn ->
                ClientPlayNetworking.send(new ModPayloads.CancelOrderC2S(this.menu.entityId))
            ).bounds(x + 117, y + 54, 51, 16).build()
        );

        // Row 4: Materials Checklist (or Creative free status) & Dismiss All crew
        this.addRenderableWidget(
            Button.builder(Component.literal("Materials"), btn ->
                ClientPlayNetworking.send(new ModPayloads.ShowMaterialsC2S(
                    this.menu.entityId,
                    BLUEPRINT_IDS[blueprintIndex]
                ))
            ).bounds(x + 8, y + 72, 80, 16).build()
        );

        this.addRenderableWidget(
            Button.builder(Component.literal("Dismiss All"), btn ->
                ClientPlayNetworking.send(new ModPayloads.DismissCrewC2S(this.menu.entityId))
            ).bounds(x + 91, y + 72, 77, 16).build()
        );
    }

    @Override
    public void extractBackground(GuiGraphicsExtractor graphics, int mouseX, int mouseY, float delta) {
        super.extractBackground(graphics, mouseX, mouseY, delta);
        int x = this.leftPos;
        int y = this.topPos;

        // Blueprint & Brass outer frame + parchment body
        graphics.fill(x - 1, y - 1, x + this.imageWidth + 1, y + this.imageHeight + 1, 0xFF245075);
        graphics.fill(x, y, x + this.imageWidth, y + this.imageHeight, 0xFFF4F1EA);
        graphics.fill(x, y, x + this.imageWidth, y + 3, 0xFFDFB252);
        graphics.outline(x, y, this.imageWidth, this.imageHeight, 0xFF8B7E68);

        // Live storage & mode status header right above the 27-slot Foreman inventory
        int used = this.menu.getOccupiedSlotCount();
        boolean full = this.menu.isStorageFull();
        boolean creative = this.minecraft != null && this.minecraft.player != null && this.minecraft.player.isCreative();
        String modeTag = creative ? " | Creative" : " | Survival";
        String storageLabel = full
            ? "FULL (27/27)" + modeTag
            : "Storage: " + used + "/27" + modeTag;
        graphics.text(this.font, storageLabel, x + 8, y + 90, full ? 0xFFB23A2A : 0xFF245075, false);

        // Foreman 27-slot Material Storage bevel frames (matches slots 0..26 at x+8, y+100)
        for (int row = 0; row < 3; row++) {
            for (int col = 0; col < 9; col++) {
                drawSlotFrame(graphics, x + 7 + col * 18, y + 99 + row * 18);
            }
        }

        // Player Inventory bevel frames (matches 3x9 at y+172 and hotbar at y+230)
        for (int row = 0; row < 3; row++) {
            for (int col = 0; col < 9; col++) {
                drawSlotFrame(graphics, x + 7 + col * 18, y + 171 + row * 18);
            }
        }
        for (int col = 0; col < 9; col++) {
            drawSlotFrame(graphics, x + 7 + col * 18, y + 229);
        }
    }

    private void drawSlotFrame(GuiGraphicsExtractor graphics, int sx, int sy) {
        graphics.fill(sx, sy, sx + 18, sy + 18, 0xFF5E5649);
        graphics.fill(sx + 1, sy + 1, sx + 18, sy + 18, 0xFFFFFFFF);
        graphics.fill(sx + 1, sy + 1, sx + 17, sy + 17, 0xFFC8C2B6);
    }

    @Override
    public void extractRenderState(GuiGraphicsExtractor graphics, int mouseX, int mouseY, float delta) {
        super.extractRenderState(graphics, mouseX, mouseY, delta);
        this.extractTooltip(graphics, mouseX, mouseY);
    }
}
