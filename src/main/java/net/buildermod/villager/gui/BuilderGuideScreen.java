package net.buildermod.villager.gui;

import net.minecraft.client.gui.GuiGraphicsExtractor;
import net.minecraft.client.gui.components.Button;
import net.minecraft.client.gui.screens.Screen;
import net.minecraft.network.chat.Component;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.item.Items;
import net.buildermod.villager.registry.ModBlocks;

public final class BuilderGuideScreen extends Screen {
    private static final int BOOK_W = 368;
    private static final int BOOK_H = 226;

    // Blueprint & Brass palette matching the Builder's Guide reference cover
    private static final int COL_COVER_BLUE = 0xFF245075;
    private static final int COL_COVER_DARK = 0xFF193852;
    private static final int COL_BRASS = 0xFFDFB252;
    private static final int COL_AMBER = 0xFFE49A28;
    private static final int COL_PARCHMENT_LEFT = 0xFFEFE6D2;
    private static final int COL_PARCHMENT_RIGHT = 0xFFFAF5E9;
    private static final int COL_SPINE = 0xFFB9A47D;
    private static final int COL_INK_TITLE = 0xFF1D3E5B;
    private static final int COL_INK_BODY = 0xFF383228;
    private static final int COL_ACCENT_BRICK = 0xFFB2553A;
    private static final int COL_RIBBON_GOLD = 0xFFF4BE2D;
    private static final int COL_RIBBON_EDGE = 0xFFE2761B;
    private static final int COL_LEATHER = 0xFF6F4124;

    private static final String[] PAGE_TITLES = {
        "00 Introduction",
        "01 Workbenches",
        "02 Guide Recipe",
        "03 Make a Builder",
        "04 Recruit a Crew",
        "05 Materials",
        "06 Build Orders",
        "07 Build Rules"
    };

    private int page = 0;

    public BuilderGuideScreen() {
        super(Component.literal("Builder's Guide"));
    }

    @Override
    protected void init() {
        int left = (this.width - BOOK_W) / 2;
        int top = (this.height - BOOK_H) / 2;

        // Previous / Next page buttons at bottom of the right parchment page
        this.addRenderableWidget(Button.builder(Component.literal("< Prev"), btn -> {
            if (page > 0) page--;
        }).bounds(left + 148, top + BOOK_H - 30, 58, 18).build());

        this.addRenderableWidget(Button.builder(Component.literal("Next >"), btn -> {
            if (page < PAGE_TITLES.length - 1) page++;
        }).bounds(left + BOOK_W - 76, top + BOOK_H - 30, 58, 18).build());

        // Clickable left-page Table of Contents entries (8 compact rows)
        for (int i = 0; i < PAGE_TITLES.length; i++) {
            final int idx = i;
            this.addRenderableWidget(Button.builder(Component.literal(PAGE_TITLES[i]), btn -> page = idx)
                .bounds(left + 18, top + 34 + i * 20, 114, 18).build());
        }
    }

    @Override
    public void extractBackground(GuiGraphicsExtractor graphics, int mouseX, int mouseY, float delta) {
        super.extractBackground(graphics, mouseX, mouseY, delta);

        int x = (this.width - BOOK_W) / 2;
        int y = (this.height - BOOK_H) / 2;

        // Outer Blueprint-Blue cover board + dark edge
        graphics.fill(x - 2, y - 2, x + BOOK_W + 2, y + BOOK_H + 2, COL_COVER_DARK);
        graphics.fill(x, y, x + BOOK_W, y + BOOK_H, COL_COVER_BLUE);

        // Brass L-corner brackets
        drawCornerBrackets(graphics, x, y, BOOK_W, BOOK_H);

        // Hanging golden-orange ribbon bookmark on bottom-left edge
        graphics.fill(x + 42, y + BOOK_H, x + 56, y + BOOK_H + 14, COL_RIBBON_EDGE);
        graphics.fill(x + 45, y + BOOK_H, x + 53, y + BOOK_H + 11, COL_RIBBON_GOLD);

        // Right leather clasp tab with hazard stripes
        graphics.fill(x + BOOK_W, y + BOOK_H / 2 - 20, x + BOOK_W + 8, y + BOOK_H / 2 + 20, COL_LEATHER);
        for (int s = 0; s < 5; s++) {
            graphics.fill(x + BOOK_W + 2, y + BOOK_H / 2 - 14 + s * 6, x + BOOK_W + 6, y + BOOK_H / 2 - 11 + s * 6,
                s % 2 == 0 ? 0xFFF2BC2C : 0xFF1E2124);
        }

        // Amber inner trim & open parchment pages
        graphics.fill(x + 8, y + 8, x + BOOK_W - 8, y + BOOK_H - 8, COL_AMBER);
        graphics.fill(x + 11, y + 11, x + 138, y + BOOK_H - 11, COL_PARCHMENT_LEFT);
        graphics.fill(x + 138, y + 11, x + 140, y + BOOK_H - 11, COL_SPINE);
        graphics.fill(x + 140, y + 11, x + BOOK_W - 11, y + BOOK_H - 11, COL_PARCHMENT_RIGHT);

        // Left Contents heading
        graphics.text(this.font, "Contents", x + 22, y + 19, COL_INK_TITLE, false);

        // Right Page Header & Body
        int rx = x + 150;
        int ry = y + 18;
        graphics.text(this.font, "PAGE " + (page + 1) + " / " + PAGE_TITLES.length, rx, ry, COL_ACCENT_BRICK, false);
        graphics.text(this.font, PAGE_TITLES[page], rx, ry + 11, COL_INK_TITLE, false);
        graphics.fill(rx, ry + 22, x + BOOK_W - 20, ry + 23, 0xFFD9C6A0);

        switch (page) {
            case 0 -> renderIntroPage(graphics, rx, ry + 30, mouseX, mouseY);
            case 1 -> renderWorkbenchRecipesPage(graphics, rx, ry + 29, mouseX, mouseY);
            case 2 -> renderGuideRecipePage(graphics, rx, ry + 30, mouseX, mouseY);
            case 3 -> renderMakeBuilderPage(graphics, rx, ry + 30, mouseX, mouseY);
            case 4 -> renderRecruitCrewPage(graphics, rx, ry + 30, mouseX, mouseY);
            case 5 -> renderTextPage(graphics, rx, ry + 32, new String[]{
                "Right-click a Builder or Foreman to",
                "open the unified Build-Order GUI.",
                "",
                "Move items ONLY via the Deposit Slot",
                "(no raw right-click item handing).",
                "",
                "Unneeded items are rejected. Surplus",
                "stays saved; checklist caps at 100%."
            });
            case 6 -> renderTextPage(graphics, rx, ry + 32, new String[]{
                "1. Pick blueprint (Housing/Farm/Util).",
                "2. Set X/Z coords or Use My Position.",
                "3. Choose N, E, S, or W facing.",
                "4. Press Check Location (validates",
                "   range, rotated box & overlap).",
                "5. Fill checklist (skipped in Creative).",
                "6. Press Start — or Cancel to refund!"
            });
            case 7 -> renderTextPage(graphics, rx, ry + 32, new String[]{
                "Tiers: Small=1, Medium=3, Large=6.",
                "Closest idle linked Builders walk to",
                "site and split the longest axis into",
                "parallel zones (max 8 per crew).",
                "",
                "Worker dies: zone stops, others finish.",
                "Leader dies: job freezes, reserved",
                "items drop & crew unlinks safely."
            });
        }
    }

    @Override
    public void extractRenderState(GuiGraphicsExtractor graphics, int mouseX, int mouseY, float delta) {
        super.extractRenderState(graphics, mouseX, mouseY, delta);
    }

    private void renderIntroPage(GuiGraphicsExtractor graphics, int rx, int ry, int mouseX, int mouseY) {
        renderTextPage(graphics, rx, ry, new String[]{
            "Welcome to the Builder Villager Mod!",
            "Builders construct blueprints block by",
            "block. Foremen lead crews of up to 8.",
            "",
            "Starter block — Builder's Workbench:"
        });
        ItemStack[] wb = {
            new ItemStack(Items.OAK_PLANKS), new ItemStack(Items.OAK_PLANKS), ItemStack.EMPTY,
            new ItemStack(Items.COBBLESTONE), new ItemStack(Items.COBBLESTONE), ItemStack.EMPTY,
            ItemStack.EMPTY, ItemStack.EMPTY, ItemStack.EMPTY
        };
        drawCraftingGrid(graphics, rx, ry + 64, wb, new ItemStack(ModBlocks.BUILDERS_WORKBENCH_ITEM), mouseX, mouseY);
    }

    private void renderWorkbenchRecipesPage(GuiGraphicsExtractor graphics, int rx, int ry, int mouseX, int mouseY) {
        graphics.text(this.font, "Builder's Workbench (Builder Job)", rx, ry, COL_INK_TITLE, false);
        ItemStack[] wb = {
            new ItemStack(Items.OAK_PLANKS), new ItemStack(Items.OAK_PLANKS), ItemStack.EMPTY,
            new ItemStack(Items.COBBLESTONE), new ItemStack(Items.COBBLESTONE), ItemStack.EMPTY,
            ItemStack.EMPTY, ItemStack.EMPTY, ItemStack.EMPTY
        };
        drawCraftingGrid(graphics, rx, ry + 11, wb, new ItemStack(ModBlocks.BUILDERS_WORKBENCH_ITEM), mouseX, mouseY);

        int y2 = ry + 72;
        graphics.text(this.font, "Foreman's Desk (Leader Job)", rx, y2, COL_INK_TITLE, false);
        ItemStack[] desk = {
            new ItemStack(Items.PAPER), new ItemStack(Items.PAPER), new ItemStack(Items.PAPER),
            ItemStack.EMPTY, new ItemStack(Items.LECTERN), ItemStack.EMPTY,
            new ItemStack(Items.DARK_OAK_PLANKS), new ItemStack(Items.DARK_OAK_PLANKS), new ItemStack(Items.DARK_OAK_PLANKS)
        };
        drawCraftingGrid(graphics, rx, y2 + 11, desk, new ItemStack(ModBlocks.FOREMANS_DESK_ITEM), mouseX, mouseY);
    }

    private void renderGuideRecipePage(GuiGraphicsExtractor graphics, int rx, int ry, int mouseX, int mouseY) {
        graphics.text(this.font, "Builder's Guide (Replacement)", rx, ry, COL_INK_TITLE, false);
        ItemStack[] guide = {
            ItemStack.EMPTY, new ItemStack(Items.OAK_PLANKS), ItemStack.EMPTY,
            new ItemStack(Items.BRICK), new ItemStack(Items.BOOK), new ItemStack(Items.BRICK),
            ItemStack.EMPTY, new ItemStack(Items.OAK_PLANKS), ItemStack.EMPTY
        };
        drawCraftingGrid(graphics, rx, ry + 14, guide, new ItemStack(ModBlocks.BUILDER_GUIDE_BOOK), mouseX, mouseY);

        renderTextPage(graphics, rx, ry + 80, new String[]{
            "Granted automatically the first time",
            "you place a Builder's Workbench.",
            "",
            "Craft another copy anytime using",
            "2 Oak Planks, 2 Bricks, and 1 Book."
        });
    }

    private void renderMakeBuilderPage(GuiGraphicsExtractor graphics, int rx, int ry, int mouseX, int mouseY) {
        graphics.text(this.font, "Stage A: Make a Builder Worker", rx, ry, COL_INK_TITLE, false);
        renderTextPage(graphics, rx, ry + 13, new String[]{
            "1. Place a Builder's Workbench.",
            "2. Bring an unemployed villager",
            "   within 48 blocks (max 1 per block).",
            "3. During work hours, green sparkles",
            "   appear — villager equips outfit.",
            "4. Right-click to open Build GUI.",
            "",
            "Ignored? Check: not a nitwit, no",
            "prior trades, daytime, unclaimed."
        });
        drawSlot(graphics, rx + 4, ry + 119, new ItemStack(ModBlocks.BUILDERS_WORKBENCH_ITEM), mouseX, mouseY);
        graphics.text(this.font, "-> Builder Worker", rx + 26, ry + 123, COL_INK_BODY, false);
    }

    private void renderRecruitCrewPage(GuiGraphicsExtractor graphics, int rx, int ry, int mouseX, int mouseY) {
        graphics.text(this.font, "Stage B: Foreman & Crew Roster", rx, ry, COL_INK_TITLE, false);
        renderTextPage(graphics, rx, ry + 13, new String[]{
            "1. Place a Foreman's Desk near an",
            "   unemployed villager -> Foreman.",
            "2. Right-click Foreman -> Roster GUI.",
            "3. Press 'Recruit Builder', then click",
            "   any free Builder worker to link.",
            "4. Cap: 8 Builders per Foreman (one",
            "   Foreman each). Use Dismiss to",
            "   unlink cleanly without harm."
        });
        drawSlot(graphics, rx + 4, ry + 119, new ItemStack(ModBlocks.FOREMANS_DESK_ITEM), mouseX, mouseY);
        graphics.text(this.font, "-> Manages up to 8", rx + 26, ry + 123, COL_INK_BODY, false);
    }

    private void renderTextPage(GuiGraphicsExtractor graphics, int rx, int ry, String[] lines) {
        int lineY = ry;
        for (String line : lines) {
            graphics.text(this.font, line, rx, lineY, COL_INK_BODY, false);
            lineY += 12;
        }
    }

    /** Draws an authentic Minecraft beveled 3×3 crafting table UI with real ItemStack rendering & tooltips. */
    private void drawCraftingGrid(GuiGraphicsExtractor graphics, int x, int y, ItemStack[] pattern, ItemStack output, int mouseX, int mouseY) {
        graphics.fill(x - 3, y - 3, x + 114, y + 57, 0xFFC6C6C6);
        for (int r = 0; r < 3; r++) {
            for (int c = 0; c < 3; c++) {
                drawSlot(graphics, x + c * 18, y + r * 18, pattern[r * 3 + c], mouseX, mouseY);
            }
        }
        graphics.text(this.font, "->", x + 62, y + 22, 0xFF505050, false);
        drawSlot(graphics, x + 84, y + 18, output, mouseX, mouseY);
    }

    private void drawSlot(GuiGraphicsExtractor graphics, int sx, int sy, ItemStack stack, int mouseX, int mouseY) {
        graphics.fill(sx, sy, sx + 18, sy + 18, 0xFF373737);
        graphics.fill(sx + 1, sy + 1, sx + 18, sy + 18, 0xFFFFFFFF);
        graphics.fill(sx + 1, sy + 1, sx + 17, sy + 17, 0xFF8B8B8B);
        if (!stack.isEmpty()) {
            graphics.item(stack, sx + 1, sy + 1);
            if (mouseX >= sx && mouseX <= sx + 18 && mouseY >= sy && mouseY <= sy + 18) {
                graphics.setTooltipForNextFrame(this.font, stack, mouseX, mouseY);
            }
        }
    }

    private void drawCornerBrackets(GuiGraphicsExtractor graphics, int x, int y, int w, int h) {
        int l = 16;
        int t = 4;
        graphics.fill(x, y, x + l, y + t, COL_BRASS);
        graphics.fill(x, y, x + t, y + l, COL_BRASS);
        graphics.fill(x + w - l, y, x + w, y + t, COL_BRASS);
        graphics.fill(x + w - t, y, x + w, y + l, COL_BRASS);
        graphics.fill(x, y + h - t, x + l, y + h, COL_BRASS);
        graphics.fill(x, y + h - l, x + t, y + h, COL_BRASS);
        graphics.fill(x + w - l, y + h - t, x + w, y + h, COL_BRASS);
        graphics.fill(x + w - t, y + h - l, x + w, y + h, COL_BRASS);
    }

    @Override
    public boolean isPauseScreen() {
        return false;
    }
}
