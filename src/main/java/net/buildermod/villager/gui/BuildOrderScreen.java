package net.buildermod.villager.gui;

import net.fabricmc.fabric.api.client.networking.v1.ClientPlayNetworking;
import net.minecraft.client.gui.GuiGraphicsExtractor;
import net.minecraft.client.gui.components.Button;
import net.minecraft.client.gui.components.EditBox;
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
    private EditBox xInput;
    private EditBox yInput;
    private EditBox zInput;

    public BuildOrderScreen(BuildOrderScreenHandler handler, Inventory inventory, Component title) {
        // 176x274 fits plan, X/Y/Z coordinate inputs, 3 command rows, 27-slot storage, and player inventory cleanly (inventoryLabelY = 274 - 94 = 180)
        super(handler, inventory, title, 176, 274);
    }

    private static EditBox createCoordBox(net.minecraft.client.gui.Font font, int bx, int by, int bw, String label, int initialValue) {
        EditBox box = new EditBox(font, bx, by, bw, 14, Component.literal(label));
        box.setMaxLength(7);
        box.setFilter(s -> s.isEmpty() || s.matches("-?\\d{0,7}"));
        box.setValue(String.valueOf(initialValue));
        return box;
    }

    private int parseCoord(EditBox box, int fallback) {
        if (box == null) return fallback;
        String raw = box.getValue().trim();
        if (raw.isEmpty() || raw.equals("-")) return fallback;
        try {
            return Integer.parseInt(raw);
        } catch (NumberFormatException ignored) {
            return fallback;
        }
    }

    private BlockPos parseTargetOrigin() {
        BlockPos fallback = (this.minecraft != null && this.minecraft.player != null)
            ? this.minecraft.player.blockPosition()
            : BlockPos.ZERO;
        int tx = parseCoord(xInput, fallback.getX());
        int ty = Math.max(-64, Math.min(319, parseCoord(yInput, fallback.getY())));
        int tz = parseCoord(zInput, fallback.getZ());
        return new BlockPos(tx, ty, tz);
    }

    @Override
    protected void init() {
        super.init();
        int x = this.leftPos;
        int y = this.topPos;

        BlockPos playerPos = (this.minecraft != null && this.minecraft.player != null)
            ? this.minecraft.player.blockPosition()
            : BlockPos.ZERO;

        // Row 1: Blueprint selector (exact tiers matching BlueprintRegistry)
        this.addRenderableWidget(
            Button.builder(Component.literal("Plan: " + BLUEPRINT_LABELS[blueprintIndex]), btn -> {
                blueprintIndex = (blueprintIndex + 1) % BLUEPRINT_IDS.length;
                btn.setMessage(Component.literal("Plan: " + BLUEPRINT_LABELS[blueprintIndex]));
            }).bounds(x + 8, y + 18, 160, 16).build()
        );

        // Row 2: Target X / Y / Z coordinate inputs + "Here" quick-fill button
        int prevX = parseCoord(xInput, playerPos.getX());
        int prevY = parseCoord(yInput, playerPos.getY());
        int prevZ = parseCoord(zInput, playerPos.getZ());
        xInput = createCoordBox(this.font, x + 15, y + 37, 34, "X", prevX);
        yInput = createCoordBox(this.font, x + 59, y + 37, 26, "Y", prevY);
        zInput = createCoordBox(this.font, x + 95, y + 37, 34, "Z", prevZ);
        this.addRenderableWidget(xInput);
        this.addRenderableWidget(yInput);
        this.addRenderableWidget(zInput);

        this.addRenderableWidget(
            Button.builder(Component.literal("Here"), btn -> {
                if (this.minecraft != null && this.minecraft.player != null) {
                    BlockPos pos = this.minecraft.player.blockPosition();
                    xInput.setValue(String.valueOf(pos.getX()));
                    yInput.setValue(String.valueOf(pos.getY()));
                    zInput.setValue(String.valueOf(pos.getZ()));
                }
            }).bounds(x + 132, y + 37, 36, 14).build()
        );

        // Row 3: Facing direction, Check Site (range + footprint + overlap), Guide Book
        this.addRenderableWidget(
            Button.builder(Component.literal("Dir: " + DIRECTIONS[directionIndex]), btn -> {
                directionIndex = (directionIndex + 1) % DIRECTIONS.length;
                btn.setMessage(Component.literal("Dir: " + DIRECTIONS[directionIndex]));
            }).bounds(x + 8, y + 54, 44, 16).build()
        );

        this.addRenderableWidget(
            Button.builder(Component.literal("Check Site"), btn ->
                ClientPlayNetworking.send(new ModPayloads.CheckLocationC2S(
                    this.menu.entityId,
                    BLUEPRINT_IDS[blueprintIndex],
                    parseTargetOrigin(),
                    DIRECTIONS[directionIndex]
                ))
            ).bounds(x + 55, y + 54, 66, 16).build()
        );

        this.addRenderableWidget(
            Button.builder(Component.literal("Guide"), btn -> {
                if (this.minecraft != null) {
                    this.minecraft.gui.setScreen(new BuilderGuideScreen());
                }
            }).bounds(x + 124, y + 54, 44, 16).build()
        );

        // Row 4: Recruit closest Builder, Start Build (uses typed X/Y/Z & Dir), Cancel & Refund
        this.addRenderableWidget(
            Button.builder(Component.literal("Recruit"), btn ->
                ClientPlayNetworking.send(new ModPayloads.RecruitNearestC2S(this.menu.entityId))
            ).bounds(x + 8, y + 72, 46, 16).build()
        );

        this.addRenderableWidget(
            Button.builder(Component.literal("Start Build"), btn ->
                ClientPlayNetworking.send(new ModPayloads.StartOrderC2S(
                    this.menu.entityId,
                    BLUEPRINT_IDS[blueprintIndex],
                    parseTargetOrigin(),
                    DIRECTIONS[directionIndex]
                ))
            ).bounds(x + 57, y + 72, 62, 16).build()
        );

        this.addRenderableWidget(
            Button.builder(Component.literal("Cancel"), btn ->
                ClientPlayNetworking.send(new ModPayloads.CancelOrderC2S(this.menu.entityId))
            ).bounds(x + 122, y + 72, 46, 16).build()
        );

        // Row 5: Materials Checklist (or Creative free status) & Dismiss All crew
        this.addRenderableWidget(
            Button.builder(Component.literal("Materials"), btn ->
                ClientPlayNetworking.send(new ModPayloads.ShowMaterialsC2S(
                    this.menu.entityId,
                    BLUEPRINT_IDS[blueprintIndex]
                ))
            ).bounds(x + 8, y + 90, 80, 16).build()
        );

        this.addRenderableWidget(
            Button.builder(Component.literal("Dismiss All"), btn ->
                ClientPlayNetworking.send(new ModPayloads.DismissCrewC2S(this.menu.entityId))
            ).bounds(x + 91, y + 90, 77, 16).build()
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

        // Coordinate labels beside X/Y/Z input boxes
        graphics.text(this.font, "X", x + 8, y + 40, 0xFF245075, false);
        graphics.text(this.font, "Y", x + 52, y + 40, 0xFF245075, false);
        graphics.text(this.font, "Z", x + 88, y + 40, 0xFF245075, false);

        // Live storage & mode status header right above the 27-slot Foreman inventory
        int used = this.menu.getOccupiedSlotCount();
        boolean full = this.menu.isStorageFull();
        boolean creative = this.minecraft != null && this.minecraft.player != null && this.minecraft.player.isCreative();
        String modeTag = creative ? " | Creative" : " | Survival";
        String storageLabel = full
            ? "FULL (27/27)" + modeTag
            : "Storage: " + used + "/27" + modeTag;
        graphics.text(this.font, storageLabel, x + 8, y + 108, full ? 0xFFB23A2A : 0xFF245075, false);

        // Foreman 27-slot Material Storage bevel frames (matches slots 0..26 at x+8, y+118)
        for (int row = 0; row < 3; row++) {
            for (int col = 0; col < 9; col++) {
                drawSlotFrame(graphics, x + 7 + col * 18, y + 117 + row * 18);
            }
        }

        // Player Inventory bevel frames (matches 3x9 at y+190 and hotbar at y+248)
        for (int row = 0; row < 3; row++) {
            for (int col = 0; col < 9; col++) {
                drawSlotFrame(graphics, x + 7 + col * 18, y + 189 + row * 18);
            }
        }
        for (int col = 0; col < 9; col++) {
            drawSlotFrame(graphics, x + 7 + col * 18, y + 247);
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
