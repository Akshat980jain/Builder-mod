import { useEffect, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Download,
  Lock,
  Unlock,
} from 'lucide-react';
import { getGuideItemIconDataUrl } from '../modgen/bookTextures';
import { BUILD_ORDER_STEPS, GUIDE_CATEGORIES, KNOWN_FLAWS_TABLE } from '../sim/guideData';
import { GuideBook3D } from './GuideBook3D';
import {
  CraftingRecipeCard,
  MinecraftItemSprite,
  SkinHeadAvatar,
} from './MinecraftItemSprite';

interface GuideBookViewProps {
  hasCompletedSoloBuild: boolean;
}

const REFERENCE_COVER_URL =
  '/assets/aistudio/Gemini_Generated_Image_68a4caa06f42e2b5_544e5ff4.png';

const COVER_PALETTE = [
  { name: 'Blueprint', hex: '#275A84' },
  { name: 'Amber', hex: '#F2B92C' },
  { name: 'Brass', hex: '#D2A24B' },
  { name: 'Brick', hex: '#B2553A' },
  { name: 'Walnut', hex: '#6F4124' },
  { name: 'Parchment', hex: '#EFE7D3' },
];

type ReaderPageId = 'intro' | 'recipes' | string;

interface PageItem {
  id: ReaderPageId;
  numberLabel: string;
  title: string;
  subtitle: string;
  gatedBySoloBuild?: boolean;
}

const READER_PAGES: PageItem[] = [
  {
    id: 'intro',
    numberLabel: '00',
    title: 'Introduction & Overview',
    subtitle: 'What this mod adds and how to start',
  },
  {
    id: 'recipes',
    numberLabel: '★',
    title: 'Workbench & Book Recipes',
    subtitle: 'In-game crafting table grids',
  },
  {
    id: 'workers',
    numberLabel: '→',
    title: 'Make Workers & Crews',
    subtitle: 'Step-by-step villager job & recruiting guide',
  },
  ...GUIDE_CATEGORIES.map((c) => ({
    id: c.id,
    numberLabel: `0${c.number}`,
    title: c.title,
    subtitle: c.subtitle,
    gatedBySoloBuild: c.gatedBySoloBuild,
  })),
];

export function GuideBookView({ hasCompletedSoloBuild }: GuideBookViewProps) {
  const [gatingEnabled, setGatingEnabled] = useState(false);
  const [activePageId, setActivePageId] = useState<ReaderPageId>('intro');
  const [subTab, setSubTab] = useState<'book' | 'flaws' | 'order'>('book');
  const [book3DOpen, setBook3DOpen] = useState(false);
  const [itemIconUrl, setItemIconUrl] = useState<string | null>(null);

  useEffect(() => {
    setItemIconUrl(getGuideItemIconDataUrl());
  }, []);

  const activeIndex = Math.max(
    0,
    READER_PAGES.findIndex((p) => p.id === activePageId)
  );
  const activePage = READER_PAGES[activeIndex] ?? READER_PAGES[0];
  const activeCategory = GUIDE_CATEGORIES.find((c) => c.id === activePageId) ?? null;

  const isPageLocked =
    gatingEnabled && Boolean(activePage.gatedBySoloBuild) && !hasCompletedSoloBuild;

  const handleDownloadIcon = () => {
    if (!itemIconUrl) return;
    const a = document.createElement('a');
    a.href = itemIconUrl;
    a.download = 'builder_guide.png';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  return (
    <div className="max-w-6xl mx-auto px-6 py-8 space-y-8">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[#E2E7E4] pb-5">
        <div className="space-y-1">
          <p className="text-xs font-mono-num text-[#5A6660]">
            Section 14 · Native In-Game Java Screen + Patchouli JSON · Custom 32×32 Icon
          </p>
          <h1 className="font-display text-3xl font-bold tracking-tight text-[#111815]">
            Builder&apos;s Guide Book
          </h1>
          <p className="text-sm text-[#54605A] max-w-2xl">
            Exact visual preview of the in-game book: mod introduction, actual Minecraft crafting table recipes for both workbenches and the guide, and step-by-step villager job assignment.
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-[#E9EFEA] rounded-lg shrink-0">
          {(
            [
              ['book', 'Open Book'],
              ['flaws', 'Flaws & Fixes'],
              ['order', 'Build Order'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setSubTab(id)}
              className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                subTab === id
                  ? 'bg-white text-[#111815] shadow-sm'
                  : 'text-[#54605A] hover:text-[#111815]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Cover Design Showcase: Reference Cover + 32×32 Item Icon + Interactive 3D Book */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-5 bg-white border border-[#E2E7E4] rounded-xl p-5 flex flex-col justify-between gap-5">
          <div className="flex items-start gap-4">
            <div className="w-32 sm:w-36 shrink-0 rounded-lg overflow-hidden border border-[#24323E] bg-[#14191D]">
              <img
                src={REFERENCE_COVER_URL}
                alt="Builder's Guide reference cover design"
                className="w-full h-auto block"
              />
            </div>

            <div className="space-y-2.5 min-w-0">
              <p className="text-[11px] font-mono-num uppercase tracking-wider text-[#A8621E] font-semibold">
                Reference Cover
              </p>
              <h2 className="font-display text-lg font-bold text-[#111815] leading-snug">
                Blueprint &amp; Brass Edition
              </h2>
              <p className="text-xs text-[#54605A] leading-relaxed">
                Bundled into the Java mod as a native <span className="font-mono-num text-[#111815]">BuilderGuideScreen</span> (no Patchouli required) with real in-game crafting slots, plus matching Patchouli JSONs.
              </p>
            </div>
          </div>

          <div className="space-y-2">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#64706A]">
              Cover Color Palette
            </p>
            <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
              {COVER_PALETTE.map((swatch) => (
                <div key={swatch.hex} className="space-y-1">
                  <div
                    className="h-6 rounded border border-black/10"
                    style={{ backgroundColor: swatch.hex }}
                  />
                  <p className="text-[10px] font-medium text-[#2C3732] leading-tight">
                    {swatch.name}
                  </p>
                  <p className="text-[9px] font-mono-num text-[#6A7670] leading-tight">
                    {swatch.hex}
                  </p>
                </div>
              ))}
            </div>
          </div>

          <div className="pt-4 border-t border-[#E6ECE9] flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-12 h-12 rounded-md border border-[#C6CFC9] bg-[#8B8B8B]/20 flex items-center justify-center shrink-0">
                {itemIconUrl ? (
                  <img
                    src={itemIconUrl}
                    alt="32x32 Builder's Guide item icon"
                    className="w-10 h-10 pixelated"
                  />
                ) : null}
              </div>
              <div className="min-w-0">
                <p className="text-xs font-semibold text-[#111815] truncate">
                  builder_guide.png (32×32)
                </p>
                <p className="text-[11px] text-[#5A6660]">
                  Auto-bundled into the mod ZIP
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={handleDownloadIcon}
              disabled={!itemIconUrl}
              className="px-3 py-1.5 text-xs font-semibold text-[#1E2824] bg-white hover:bg-[#F2F5F3] border border-[#D4DDD8] rounded-md inline-flex items-center gap-1.5 shrink-0 disabled:opacity-50"
            >
              <Download className="w-3.5 h-3.5" />
              Icon PNG
            </button>
          </div>
        </div>

        <div className="lg:col-span-7">
          <GuideBook3D
            isOpen={book3DOpen}
            onToggleOpen={() => setBook3DOpen((v) => !v)}
            activeCategoryTitle={activePage.title}
          />
        </div>
      </section>

      {/* Full Physical Open-Book Binding matching the Reference Cover & In-Game Java GUI */}
      <section className="relative pt-2 pb-4">
        <div className="relative rounded-2xl bg-[#245075] p-3 sm:p-4 border-2 border-[#193852] shadow-xl">
          {/* Brass L-corner brackets */}
          <div className="pointer-events-none absolute top-1.5 left-1.5 w-6 h-6 border-t-4 border-l-4 border-[#DFB252] rounded-tl-md" />
          <div className="pointer-events-none absolute top-1.5 right-1.5 w-6 h-6 border-t-4 border-r-4 border-[#DFB252] rounded-tr-md" />
          <div className="pointer-events-none absolute bottom-1.5 left-1.5 w-6 h-6 border-b-4 border-l-4 border-[#DFB252] rounded-bl-md" />
          <div className="pointer-events-none absolute bottom-1.5 right-1.5 w-6 h-6 border-b-4 border-r-4 border-[#DFB252] rounded-br-md" />

          {/* Hanging Golden-Orange Notched Ribbon Bookmark */}
          <div
            aria-hidden="true"
            className="pointer-events-none hidden sm:flex flex-col items-center absolute -bottom-6 left-16 z-20"
          >
            <div
              className="w-7 h-10 border-x-2 border-[#C86416]"
              style={{
                background: 'linear-gradient(90deg, #E2761B 0%, #F4BE2D 35%, #F4BE2D 65%, #E2761B 100%)',
                clipPath: 'polygon(0 0, 100% 0, 100% 100%, 50% 72%, 0 100%)',
              }}
            />
          </div>

          {/* Right Hazard-Stripe Clasp Tab */}
          <div
            aria-hidden="true"
            className="pointer-events-none hidden md:flex items-center absolute -right-2.5 top-1/2 -translate-y-1/2 z-20 bg-[#6F4124] border-2 border-[#4B2914] rounded-r-md px-1 py-4 shadow-md"
          >
            <div
              className="w-2.5 h-10 rounded-sm border border-[#1B1D20]"
              style={{
                background:
                  'repeating-linear-gradient(-45deg, #F2BC2C, #F2BC2C 5px, #1E2124 5px, #1E2124 10px)',
              }}
            />
          </div>

          <div className="rounded-xl border-2 border-[#E49A28] bg-[#D6C7A8] p-1 sm:p-1.5">
            {subTab === 'book' && (
              <div className="grid grid-cols-1 lg:grid-cols-12 rounded-lg overflow-hidden bg-[#F5EEE0] border border-[#BCA984]">
                {/* Left Parchment Page: Table of Contents */}
                <aside className="lg:col-span-4 bg-[#EFE6D2] lg:border-r-2 lg:border-[#B9A47D] flex flex-col">
                  <div className="px-5 py-4 border-b border-[#D2C2A1] flex items-center justify-between gap-2 bg-[#E8DCC2]">
                    <div className="flex items-center gap-2">
                      <BookOpen className="w-4 h-4 text-[#A85D17]" />
                      <span className="font-display font-bold text-sm text-[#1F2A32]">
                        Contents
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setGatingEnabled((v) => !v)}
                      className="text-[11px] font-semibold text-[#5E4A2A] hover:text-[#1F2A32] flex items-center gap-1"
                    >
                      {gatingEnabled ? (
                        <Lock className="w-3 h-3 text-[#A85D17]" />
                      ) : (
                        <Unlock className="w-3 h-3" />
                      )}
                      {gatingEnabled ? 'Gating On' : 'Preview Gate'}
                    </button>
                  </div>

                  <nav className="divide-y divide-[#DDD0B4] flex-1" aria-label="Guide book pages">
                    {READER_PAGES.map((page) => {
                      const locked =
                        gatingEnabled &&
                        Boolean(page.gatedBySoloBuild) &&
                        !hasCompletedSoloBuild;
                      const active = page.id === activePage.id;
                      return (
                        <button
                          key={page.id}
                          type="button"
                          onClick={() => setActivePageId(page.id)}
                          className={`w-full text-left px-5 py-3 transition-colors flex items-start justify-between gap-2.5 ${
                            active
                              ? 'bg-[#FAF4E8] text-[#225077]'
                              : 'hover:bg-[#F6EFE0] text-[#2B261E]'
                          }`}
                        >
                          <div className="min-w-0">
                            <p
                              className={`text-[13px] font-bold leading-snug ${
                                active ? 'text-[#225077]' : 'text-[#242019]'
                              }`}
                            >
                              <span
                                className={`font-mono-num mr-1.5 ${
                                  active ? 'text-[#D6741A]' : 'text-[#8C6D3B]'
                                }`}
                              >
                                {page.numberLabel}
                              </span>
                              {page.title}
                            </p>
                            <p className="text-[11px] text-[#645945] mt-0.5 leading-snug">
                              {page.subtitle}
                            </p>
                          </div>
                          {locked && (
                            <Lock className="w-3.5 h-3.5 text-[#A85D17] shrink-0 mt-1" />
                          )}
                        </button>
                      );
                    })}
                  </nav>
                </aside>

                {/* Right Parchment Page */}
                <article className="lg:col-span-8 bg-[#FAF5E9] p-6 sm:p-8 flex flex-col justify-between gap-6">
                  <div className="space-y-6">
                    <header className="border-b-2 border-[#D9C6A0] pb-4 space-y-1.5">
                      <p className="text-xs font-mono-num font-semibold uppercase tracking-wider text-[#B2553A]">
                        Page {activeIndex + 1} of {READER_PAGES.length} · Builder&apos;s Guide
                      </p>
                      <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#1D3E5B]">
                        {activePage.title}
                      </h2>
                      <p className="text-sm text-[#5C513E]">{activePage.subtitle}</p>
                    </header>

                    {isPageLocked ? (
                      <div className="py-14 text-center space-y-3">
                        <div className="w-12 h-12 rounded-full bg-[#EFE3C8] border border-[#C99B4B] flex items-center justify-center mx-auto">
                          <Lock className="w-6 h-6 text-[#A85D17]" />
                        </div>
                        <h3 className="font-display text-lg font-bold text-[#1D3E5B]">
                          Complete a Solo Build to Unlock Leaders &amp; Crews
                        </h3>
                        <p className="text-sm text-[#5C513E] max-w-md mx-auto">
                          When progression gating is enabled, Chapter 6 stays clasped shut until you complete one solo Builder order in the simulator (or in-game).
                        </p>
                      </div>
                    ) : activePage.id === 'intro' ? (
                      <div className="space-y-6">
                        <div className="space-y-2.5">
                          <h3 className="font-display text-lg font-bold text-[#202428]">
                            Welcome to the Builder Villager Mod
                          </h3>
                          <p className="text-sm text-[#383228] leading-relaxed">
                            This standalone Minecraft 26.2 Fabric mod adds two dedicated villager professions—<strong>Builders</strong> who construct blueprints block by block, and <strong>Foremen (Leaders)</strong> who manage persistent crews of up to 8 Builders and split large sites into parallel zones.
                          </p>
                          <p className="text-sm text-[#383228] leading-relaxed">
                            Inside Minecraft, right-clicking the <strong>Builder&apos;s Guide</strong> item opens this exact blueprint-and-brass book screen via <span className="font-mono-num text-xs text-[#225077]">BuilderGuideScreen.java</span>, displaying real in-game crafting slots with <span className="font-mono-num text-xs">ItemStack</span> icons—no external mod required.
                          </p>
                        </div>

                        {/* Quick Mod Highlights Grid */}
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                          <div className="rounded-lg bg-[#EFE6D2] border border-[#D4C3A0] p-3.5 space-y-2">
                            <div className="flex items-center gap-2.5">
                              <MinecraftItemSprite item="builders_workbench" size={30} />
                              <span className="text-xs font-bold text-[#1D3E5B]">Builder&apos;s Workbench</span>
                            </div>
                            <p className="text-[11px] text-[#544A39] leading-snug">
                              Job-site block for solo Builders. Max 1 claimant per workbench.
                            </p>
                          </div>
                          <div className="rounded-lg bg-[#EFE6D2] border border-[#D4C3A0] p-3.5 space-y-2">
                            <div className="flex items-center gap-2.5">
                              <MinecraftItemSprite item="foremans_desk" size={30} />
                              <span className="text-xs font-bold text-[#1D3E5B]">Foreman&apos;s Desk</span>
                            </div>
                            <p className="text-[11px] text-[#544A39] leading-snug">
                              Job-site block for Leaders who command up to 8 linked Builders.
                            </p>
                          </div>
                          <div className="rounded-lg bg-[#EFE6D2] border border-[#D4C3A0] p-3.5 space-y-2">
                            <div className="flex items-center gap-2.5">
                              <MinecraftItemSprite item="builder_guide" size={30} />
                              <span className="text-xs font-bold text-[#1D3E5B]">Builder&apos;s Guide</span>
                            </div>
                            <p className="text-[11px] text-[#544A39] leading-snug">
                              Auto-granted on your first Workbench, or craft anytime if lost.
                            </p>
                          </div>
                        </div>

                        {/* Inline Quick Recipe Preview */}
                        <div className="space-y-2.5">
                          <div className="flex items-center justify-between">
                            <h3 className="font-display text-base font-bold text-[#202428]">
                              Starter Recipe: Builder&apos;s Workbench
                            </h3>
                            <button
                              type="button"
                              onClick={() => setActivePageId('recipes')}
                              className="text-xs font-semibold text-[#245075] hover:underline inline-flex items-center gap-1"
                            >
                              See all 3 recipes <ArrowRight className="w-3.5 h-3.5" />
                            </button>
                          </div>
                          <CraftingRecipeCard
                            title="Builder's Workbench"
                            subtitle="Shaped 2×2 · Assigns Builder Profession"
                            pattern={[
                              'oak_planks', 'oak_planks', null,
                              'cobblestone', 'cobblestone', null,
                              null, null, null,
                            ]}
                            output="builders_workbench"
                            note="Hover any slot to view its exact Minecraft item name."
                          />
                        </div>
                      </div>
                    ) : activePage.id === 'recipes' ? (
                      <div className="space-y-5">
                        <p className="text-sm text-[#383228] leading-relaxed">
                          Exact crafting recipes rendered in the classic Minecraft Crafting Table UI. Every recipe below matches the exported JSON under <span className="font-mono-num text-xs text-[#225077]">data/builder_villager/recipe/</span> and the live <span className="font-mono-num text-xs text-[#225077]">BuilderGuideScreen.java</span> item slots.
                        </p>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          <CraftingRecipeCard
                            title="Builder's Workbench"
                            subtitle="Shaped · Builder Job Site"
                            pattern={[
                              'oak_planks', 'oak_planks', null,
                              'cobblestone', 'cobblestone', null,
                              null, null, null,
                            ]}
                            output="builders_workbench"
                            note="Grants the Builder's Guide book automatically on first placement."
                          />
                          <CraftingRecipeCard
                            title="Foreman's Desk"
                            subtitle="Shaped · Leader Job Site"
                            pattern={[
                              'paper', 'paper', 'paper',
                              null, 'lectern', null,
                              'dark_oak_planks', 'dark_oak_planks', 'dark_oak_planks',
                            ]}
                            output="foremans_desk"
                            note="Unlocks the Leader (Foreman) profession and 8-Builder roster."
                          />
                        </div>

                        <CraftingRecipeCard
                          title="Builder's Guide"
                          subtitle="Shaped · Replacement Field Manual"
                          pattern={[
                            null, 'oak_planks', null,
                            'brick', 'book', 'brick',
                            null, 'oak_planks', null,
                          ]}
                          output="builder_guide"
                          note="Craft another copy anytime if your original guide book is lost."
                        />
                      </div>
                    ) : activePage.id === 'workers' ? (
                      <div className="space-y-5">
                        <p className="text-sm text-[#383228] leading-relaxed">
                          Follow these two stages to turn any eligible unemployed villager into a working <strong>Builder</strong> and link them onto a <strong>Foreman&apos;s</strong> crew. The exact same steps appear inside the native Java <strong>Builder&apos;s Guide</strong> (Pages 4 &amp; 5) and Patchouli JSON entries.
                        </p>

                        {/* Stage A: Unemployed -> Builder Worker */}
                        <div className="rounded-lg bg-[#EFE6D2] border border-[#D4C3A0] p-4 space-y-3">
                          <div className="flex items-baseline justify-between gap-2">
                            <p className="text-xs font-bold text-[#1D3E5B] font-mono-num">
                              Stage A · Turn an Unemployed Villager into a Builder Worker
                            </p>
                            <button
                              type="button"
                              onClick={() => setActivePageId('recipes')}
                              className="text-[11px] font-semibold text-[#245075] hover:underline whitespace-nowrap"
                            >
                              Workbench Recipe →
                            </button>
                          </div>

                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <div className="flex flex-col items-center gap-1.5 text-center w-24">
                              <div className="w-13 h-13 rounded-md bg-[#8B8B8B] flex items-center justify-center" style={{ boxShadow: 'inset 2px 2px 0 #373737, inset -2px -2px 0 #FFFFFF' }}>
                                <MinecraftItemSprite item="builders_workbench" size={34} />
                              </div>
                              <span className="text-[10.5px] font-semibold text-[#2B251C] leading-tight">
                                1. Place Workbench on flat ground
                              </span>
                            </div>
                            <ArrowRight className="w-4 h-4 mt-4 text-[#8C6D3B] shrink-0" />
                            <div className="flex flex-col items-center gap-1.5 text-center w-24">
                              <div className="w-13 h-13 rounded-md bg-[#C6C6C6] flex items-center justify-center" style={{ boxShadow: 'inset 2px 2px 0 #FFFFFF, inset -2px -2px 0 #555555' }}>
                                <SkinHeadAvatar role="unemployed" size={36} />
                              </div>
                              <span className="text-[10.5px] font-semibold text-[#2B251C] leading-tight">
                                2. Keep unemployed villager in 48 blocks
                              </span>
                            </div>
                            <ArrowRight className="w-4 h-4 mt-4 text-[#8C6D3B] shrink-0" />
                            <div className="flex flex-col items-center gap-1.5 text-center w-24">
                              <div className="w-13 h-13 rounded-md bg-[#C6C6C6] flex items-center justify-center" style={{ boxShadow: 'inset 2px 2px 0 #FFFFFF, inset -2px -2px 0 #555555' }}>
                                <SkinHeadAvatar role="builder" size={36} />
                              </div>
                              <span className="text-[10.5px] font-semibold text-[#1B603F] leading-tight">
                                3. Green sparkles → Builder worker
                              </span>
                            </div>
                            <ArrowRight className="w-4 h-4 mt-4 text-[#8C6D3B] shrink-0" />
                            <div className="flex flex-col items-center gap-1.5 text-center w-24">
                              <div className="w-13 h-13 rounded-md bg-[#245075] text-[#F2C65A] flex items-center justify-center text-[10px] font-mono-num font-bold leading-tight text-center p-1 border border-[#DFB252]">
                                RIGHT CLICK
                              </div>
                              <span className="text-[10.5px] font-semibold text-[#2B251C] leading-tight">
                                4. Open solo Build-Order GUI
                              </span>
                            </div>
                          </div>
                        </div>

                        {/* Stage B: Assign Foreman & Recruit Workers */}
                        <div className="rounded-lg bg-[#EFE6D2] border border-[#D4C3A0] p-4 space-y-3">
                          <div className="flex items-baseline justify-between gap-2">
                            <p className="text-xs font-bold text-[#A85D17] font-mono-num">
                              Stage B · Assign a Foreman &amp; Recruit Workers (Cap: 8)
                            </p>
                            <span className="text-[11px] font-mono-num text-[#6D5A39]">
                              1 Foreman per worker
                            </span>
                          </div>

                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <div className="flex flex-col items-center gap-1.5 text-center w-24">
                              <div className="w-13 h-13 rounded-md bg-[#8B8B8B] flex items-center justify-center" style={{ boxShadow: 'inset 2px 2px 0 #373737, inset -2px -2px 0 #FFFFFF' }}>
                                <MinecraftItemSprite item="foremans_desk" size={34} />
                              </div>
                              <span className="text-[10.5px] font-semibold text-[#2B251C] leading-tight">
                                1. Place Foreman&apos;s Desk
                              </span>
                            </div>
                            <ArrowRight className="w-4 h-4 mt-4 text-[#8C6D3B] shrink-0" />
                            <div className="flex flex-col items-center gap-1.5 text-center w-24">
                              <div className="w-13 h-13 rounded-md bg-[#C6C6C6] flex items-center justify-center" style={{ boxShadow: 'inset 2px 2px 0 #FFFFFF, inset -2px -2px 0 #555555' }}>
                                <SkinHeadAvatar role="leader" size={36} />
                              </div>
                              <span className="text-[10.5px] font-semibold text-[#A85D17] leading-tight">
                                2. Unemployed claims → Foreman
                              </span>
                            </div>
                            <ArrowRight className="w-4 h-4 mt-4 text-[#8C6D3B] shrink-0" />
                            <div className="flex flex-col items-center gap-1.5 text-center w-28">
                              <div className="w-13 h-13 rounded-md bg-[#1D5F9C] text-[#FAF5E9] flex items-center justify-center text-[10px] font-mono-num font-bold leading-tight text-center p-1 border border-[#DFB252]">
                                RECRUIT BUILDER
                              </div>
                              <span className="text-[10.5px] font-semibold text-[#2B251C] leading-tight">
                                3. Click free Builder workers
                              </span>
                            </div>
                            <ArrowRight className="w-4 h-4 mt-4 text-[#8C6D3B] shrink-0" />
                            <div className="flex flex-col items-center gap-1.5 text-center w-24">
                              <div className="w-13 h-13 rounded-md bg-[#1B603F] text-[#FAF5E9] flex items-center justify-center text-[10px] font-mono-num font-bold leading-tight text-center p-1 border border-[#DFB252]">
                                UP TO 8
                              </div>
                              <span className="text-[10.5px] font-semibold text-[#2B251C] leading-tight">
                                4. Start splits site into parallel zones
                              </span>
                            </div>
                          </div>
                        </div>

                        {/* Troubleshooting Callout */}
                        <div className="rounded-md border border-[#D4A042] bg-[#F4E6C5] px-4 py-3 space-y-1.5 text-xs text-[#4A2D10]">
                          <p className="font-bold text-[#66390F]">If a villager ignores the workstation, check these four things:</p>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1 leading-relaxed">
                            <span>· Must have no prior trades (locked villagers keep old jobs).</span>
                            <span>· Nitwits (green-robed villagers) never claim any profession.</span>
                            <span>· Job claiming runs only during daytime villager work hours.</span>
                            <span>· Max 1 villager per block, within a 48-block POI search radius.</span>
                          </div>
                        </div>
                      </div>
                    ) : activeCategory ? (
                      <div className="space-y-6">
                        {/* Visual Villager Job Assignment Diagram for Category 1 & Category 6 */}
                        {(activeCategory.id === 'profession' || activeCategory.id === 'leaders') && (
                          <div className="rounded-lg bg-[#EFE6D2] border border-[#D4C3A0] p-4 space-y-3">
                            <p className="text-xs font-bold uppercase tracking-wider text-[#A85D17] font-mono-num">
                              How to Assign {activeCategory.id === 'leaders' ? 'a Foreman (Leader)' : 'a Builder'} Job in Minecraft
                            </p>
                            <div className="flex flex-wrap items-center justify-between gap-3">
                              <div className="flex flex-col items-center gap-1.5 text-center w-24">
                                <div className="w-14 h-14 rounded-md bg-[#8B8B8B] flex items-center justify-center" style={{ boxShadow: 'inset 2px 2px 0 #373737, inset -2px -2px 0 #FFFFFF' }}>
                                  <MinecraftItemSprite
                                    item={activeCategory.id === 'leaders' ? 'foremans_desk' : 'builders_workbench'}
                                    size={38}
                                  />
                                </div>
                                <span className="text-[10.5px] font-semibold text-[#2B251C] leading-tight">
                                  1. Place {activeCategory.id === 'leaders' ? "Foreman's Desk" : 'Workbench'}
                                </span>
                              </div>

                              <ArrowRight className="w-4 h-4 text-[#8C6D3B] shrink-0" />

                              <div className="flex flex-col items-center gap-1.5 text-center w-24">
                                <div className="w-14 h-14 rounded-md bg-[#C6C6C6] flex items-center justify-center" style={{ boxShadow: 'inset 2px 2px 0 #FFFFFF, inset -2px -2px 0 #555555' }}>
                                  <SkinHeadAvatar role="unemployed" size={40} />
                                </div>
                                <span className="text-[10.5px] font-semibold text-[#2B251C] leading-tight">
                                  2. Unemployed villager nearby
                                </span>
                              </div>

                              <ArrowRight className="w-4 h-4 text-[#8C6D3B] shrink-0" />

                              <div className="flex flex-col items-center gap-1.5 text-center w-24">
                                <div className="w-14 h-14 rounded-md bg-[#C6C6C6] flex items-center justify-center" style={{ boxShadow: 'inset 2px 2px 0 #FFFFFF, inset -2px -2px 0 #555555' }}>
                                  <SkinHeadAvatar
                                    role={activeCategory.id === 'leaders' ? 'leader' : 'builder'}
                                    size={40}
                                  />
                                </div>
                                <span className="text-[10.5px] font-semibold text-[#1B603F] leading-tight">
                                  3. Claims POI → {activeCategory.id === 'leaders' ? 'Foreman' : 'Builder'}!
                                </span>
                              </div>

                              <ArrowRight className="w-4 h-4 text-[#8C6D3B] shrink-0" />

                              <div className="flex flex-col items-center gap-1.5 text-center w-28">
                                <div className="w-14 h-14 rounded-md bg-[#245075] text-[#F2C65A] flex items-center justify-center text-[10px] font-mono-num font-bold leading-tight text-center p-1 border border-[#DFB252]">
                                  RIGHT CLICK
                                </div>
                                <span className="text-[10.5px] font-semibold text-[#2B251C] leading-tight">
                                  4. Opens unified Build-Order GUI
                                </span>
                              </div>
                            </div>

                            <div className="pt-2 border-t border-[#D8C7A2] flex items-center justify-between gap-2 text-[11px] text-[#5B4F3B]">
                              <span>POI search radius: 48 blocks · Max claimants: 1 per block</span>
                              <button
                                type="button"
                                onClick={() => setActivePageId('recipes')}
                                className="font-semibold text-[#245075] hover:underline whitespace-nowrap"
                              >
                                View Recipe →
                              </button>
                            </div>
                          </div>
                        )}

                        {activeCategory.entries.map((entry) => (
                          <section key={entry.id} className="space-y-2.5">
                            <h3 className="font-display text-lg font-bold text-[#202428]">
                              {entry.title}
                            </h3>
                            <p className="text-sm font-semibold text-[#255A84]">
                              {entry.summary}
                            </p>
                            {entry.paragraphs.map((p, idx) => (
                              <p
                                key={idx}
                                className="text-sm text-[#383228] leading-relaxed max-w-[68ch]"
                              >
                                {p}
                              </p>
                            ))}
                            {entry.keyRule && (
                              <div className="rounded-md border border-[#D4A042] bg-[#F4E6C5] px-4 py-2.5 text-xs font-semibold text-[#66390F]">
                                Key rule: {entry.keyRule}
                              </div>
                            )}
                          </section>
                        ))}
                      </div>
                    ) : null}
                  </div>

                  {/* Page-Turn Footer */}
                  <footer className="pt-4 border-t border-[#DFCFAB] flex items-center justify-between gap-4 text-xs font-semibold">
                    <button
                      type="button"
                      disabled={activeIndex === 0}
                      onClick={() => setActivePageId(READER_PAGES[Math.max(0, activeIndex - 1)].id)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md border border-[#CBB68E] bg-[#F2E9D4] hover:bg-[#E7DABF] text-[#2B251C] disabled:opacity-40"
                    >
                      <ChevronLeft className="w-3.5 h-3.5" />
                      Previous
                    </button>
                    <span className="font-mono-num text-[#74654A]">
                      Page {activeIndex + 1} / {READER_PAGES.length}
                    </span>
                    <button
                      type="button"
                      disabled={activeIndex === READER_PAGES.length - 1}
                      onClick={() =>
                        setActivePageId(
                          READER_PAGES[Math.min(READER_PAGES.length - 1, activeIndex + 1)].id
                        )
                      }
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md border border-[#245075] bg-[#245075] hover:bg-[#1C3F5D] text-[#FAF3E4] disabled:opacity-40"
                    >
                      Next
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </footer>
                </article>
              </div>
            )}

            {subTab === 'flaws' && (
              <div className="rounded-lg overflow-hidden bg-[#FAF5E9] border border-[#BCA984] overflow-x-auto">
                <div className="px-6 py-4 border-b border-[#D8C7A2] bg-[#EFE6D2]">
                  <h2 className="font-display text-xl font-bold text-[#1D3E5B]">
                    Known Design Flaws &amp; Fixes Adopted
                  </h2>
                  <p className="text-xs text-[#645945] mt-0.5">
                    Every safeguard engineered into the Builder &amp; Leader build-order system.
                  </p>
                </div>
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-[#D8C7A2] bg-[#F3EBD8] text-xs font-semibold text-[#5C513E]">
                      <th className="py-3 px-5 w-12">#</th>
                      <th className="py-3 px-5">Flaw Identified in Design Review</th>
                      <th className="py-3 px-5">Fix Adopted in Simulator &amp; Mod</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E4D8BE]">
                    {KNOWN_FLAWS_TABLE.map((row) => (
                      <tr key={row.id}>
                        <td className="py-3 px-5 font-mono-num text-[#B2553A] font-semibold">
                          {row.id}
                        </td>
                        <td className="py-3 px-5 text-[#2B261E]">{row.flaw}</td>
                        <td className="py-3 px-5 text-[#1B603F] font-medium">{row.fix}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {subTab === 'order' && (
              <div className="rounded-lg overflow-hidden bg-[#FAF5E9] border border-[#BCA984] divide-y divide-[#E4D8BE]">
                <div className="px-6 py-4 bg-[#EFE6D2]">
                  <h2 className="font-display text-xl font-bold text-[#1D3E5B]">
                    Recommended Implementation Order
                  </h2>
                  <p className="text-xs text-[#645945] mt-0.5">
                    11 sequential milestones from Blueprint Registry to in-game Field Guide.
                  </p>
                </div>
                {BUILD_ORDER_STEPS.map((step, idx) => (
                  <div key={idx} className="px-6 py-3.5 flex items-baseline gap-4 text-sm">
                    <span className="font-mono-num font-bold text-[#255A84] w-7 shrink-0">
                      {String(idx + 1).padStart(2, '0')}
                    </span>
                    <span className="text-[#2B261E]">{step}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
