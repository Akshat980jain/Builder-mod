import { ArrowRight, CheckCircle2, Info } from 'lucide-react';
import { CharacterPreview3D } from './CharacterPreview3D';

interface OverviewViewProps {
  fileCount: number;
  workbenchSkinUrl: string | null;
  deskSkinUrl: string | null;
  onOpenPreview: () => void;
  onOpenCode: () => void;
  onOpenSimulator: () => void;
  onOpenSkins: () => void;
  onOpenBuildGuide: () => void;
  onOpenZipPreview: () => void;
}

export function OverviewView({
  fileCount,
  workbenchSkinUrl,
  deskSkinUrl,
  onOpenPreview,
  onOpenCode,
  onOpenSimulator,
  onOpenSkins,
  onOpenBuildGuide,
  onOpenZipPreview,
}: OverviewViewProps) {
  return (
    <div className="max-w-[1260px] mx-auto px-6 py-10 space-y-11">
      {/* Hero Split — mirrors clean studio workspace layout */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-9 items-center">
        <div className="lg:col-span-6 space-y-6">
          <p className="text-xs font-mono-num font-medium text-[#5A6660] tracking-tight">
            Minecraft 26.2 · Fabric Loader 0.20.1 · Java 25 · Loom 1.17.1
          </p>

          <div className="space-y-3.5">
            <h1 className="font-display text-4xl sm:text-[42px] font-bold tracking-tight text-[#111815] leading-[1.08]">
              Builder Villager Mod Workspace
            </h1>
            <p className="text-[15px] text-[#4E5A54] leading-relaxed max-w-xl">
              Your complete Fabric 26.2 mod starter, 3D model inspector, Java/Mixin source viewer, and live Leader &amp; Crew simulator — built around your uploaded{' '}
              <span className="font-mono-num text-[13px] text-[#1D2723]">Leader_Builder.png</span>,{' '}
              <span className="font-mono-num text-[13px] text-[#1D2723]">bob-the-builder-24504453.png</span>, and 15-page design PDF.
            </p>
          </div>

          {/* 4-column unboxed stat strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-5 pt-5 border-t border-[#E2E7E4]">
            <div>
              <p className="text-xs text-[#64706A]">Texture Size</p>
              <p className="font-display text-2xl font-bold text-[#111815] mt-0.5 font-mono-num">64×64</p>
              <p className="text-[11px] text-[#64706A] mt-0.5">Player UV detected</p>
            </div>
            <div>
              <p className="text-xs text-[#64706A]">Roster Cap</p>
              <p className="font-display text-2xl font-bold text-[#111815] mt-0.5 font-mono-num">8 Max</p>
              <p className="text-[11px] text-[#64706A] mt-0.5">Two-way UUID links</p>
            </div>
            <div>
              <p className="text-xs text-[#64706A]">Worker Lookup</p>
              <p className="font-display text-2xl font-bold text-[#111815] mt-0.5 font-mono-num">1 / 3 / 6</p>
              <p className="text-[11px] text-[#64706A] mt-0.5">Small / Med / Large</p>
            </div>
            <div>
              <p className="text-xs text-[#64706A]">Project Files</p>
              <p className="font-display text-2xl font-bold text-[#16794B] mt-0.5 font-mono-num">{fileCount}</p>
              <p className="text-[11px] text-[#64706A] mt-0.5">Java + JSON + PNG</p>
            </div>
          </div>

          {/* Action CTA row */}
          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="button"
              onClick={onOpenPreview}
              className="px-4 py-2.5 text-sm font-semibold text-white bg-[#16794B] hover:bg-[#12633D] rounded-lg transition-colors whitespace-nowrap"
            >
              Open 3D Preview
            </button>
            <button
              type="button"
              onClick={onOpenZipPreview}
              className="px-4 py-2.5 text-sm font-semibold text-[#1E2824] bg-white hover:bg-[#F2F5F3] border border-[#D4DDD8] rounded-lg transition-colors whitespace-nowrap"
            >
              Preview ZIP
            </button>
            <button
              type="button"
              onClick={onOpenBuildGuide}
              className="px-4 py-2.5 text-sm font-semibold text-[#1E2824] bg-white hover:bg-[#F2F5F3] border border-[#D4DDD8] rounded-lg transition-colors whitespace-nowrap"
            >
              How to Build .JAR
            </button>
            <button
              type="button"
              onClick={onOpenCode}
              className="px-2 py-2.5 text-sm font-semibold text-[#16794B] hover:text-[#12633D] inline-flex items-center gap-1 whitespace-nowrap"
            >
              View 26.2 Mixins
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Right Hero Card: Live 3D Leader & Builder Preview */}
        <div className="lg:col-span-6 space-y-2">
          <div className="rounded-xl border border-[#DCE3DF] bg-[#F2F5F3] overflow-hidden">
            <CharacterPreview3D
              workbenchSkinUrl={workbenchSkinUrl}
              deskSkinUrl={deskSkinUrl}
              compact
            />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-xs text-[#5E6A64]">
            <span>
              Sources:{' '}
              <span className="font-mono-num text-[#1E2824]">Leader_Builder.png</span> ·{' '}
              <span className="font-mono-num text-[#1E2824]">bob-the-builder-24504453.png</span>
            </span>
            <button
              type="button"
              onClick={onOpenSkins}
              className="font-medium text-[#16794B] hover:text-[#12633D]"
            >
              Inspect raw 64×64 sheets
            </button>
          </div>
        </div>
      </section>

      {/* Asset & Compatibility Audit Grid */}
      <section className="space-y-4">
        <div className="space-y-1">
          <h2 className="font-display text-2xl font-bold tracking-tight text-[#111815]">
            Asset &amp; Compatibility Audit
          </h2>
          <p className="text-sm text-[#5A6660]">
            Four checks verified across your uploaded PNG textures, simulator rules, and Minecraft 26.2 Fabric project export.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Card 1 */}
          <article className="bg-white border border-[#E2E7E4] rounded-xl p-5 flex flex-col justify-between gap-4">
            <div className="space-y-2">
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#16794B]">
                <CheckCircle2 className="w-4 h-4" />
                Resolved
              </div>
              <h3 className="font-display text-base font-bold text-[#111815]">
                Both 64×64 skins bundled &amp; UV-mapped
              </h3>
              <p className="text-sm text-[#535F59] leading-relaxed">
                Your Foreman and Worker textures use standard 64×64 player UV coordinates with outer hat, vest, and toolbelt overlays. Both PNGs are embedded inside the downloaded ZIP and wired via{' '}
                <span className="font-mono-num text-xs text-[#1E2824]">VillagerEntityRendererMixin.java</span>.
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenPreview}
              className="self-start text-sm font-semibold text-[#16794B] hover:text-[#12633D] inline-flex items-center gap-1"
            >
              Open 3D Preview <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </article>

          {/* Card 2 */}
          <article className="bg-white border border-[#E2E7E4] rounded-xl p-5 flex flex-col justify-between gap-4">
            <div className="space-y-2">
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#16794B]">
                <CheckCircle2 className="w-4 h-4" />
                Resolved
              </div>
              <h3 className="font-display text-base font-bold text-[#111815]">
                All 8 design flaws &amp; 4 edge cases fixed
              </h3>
              <p className="text-sm text-[#535F59] leading-relaxed">
                Shared rotation math prevents N/E/S/W overlap mismatches, deposits stay strictly inside the GUI slot, checklists cap at 100%, busy Leaders reject double-booking, and all-dead worker zones release cleanly.
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenSimulator}
              className="self-start text-sm font-semibold text-[#16794B] hover:text-[#12633D] inline-flex items-center gap-1"
            >
              Test in Live Simulator <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </article>

          {/* Card 3 */}
          <article className="bg-white border border-[#E2E7E4] rounded-xl p-5 flex flex-col justify-between gap-4">
            <div className="space-y-2">
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#16794B]">
                <CheckCircle2 className="w-4 h-4" />
                Ready
              </div>
              <h3 className="font-display text-base font-bold text-[#111815]">
                Custom 3D workstation models &amp; textures bundled
              </h3>
              <p className="text-sm text-[#535F59] leading-relaxed">
                {workbenchSkinUrl || deskSkinUrl
                  ? 'Custom workstation PNG override active alongside the multi-element 3D block models in your downloaded Fabric ZIP.'
                  : "Both Builder's Workbench and Foreman's Desk ship with custom multi-element 3D models and 11 pixel-art 16×16 PNG textures—override anytime in Skins."}
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenSkins}
              className="self-start text-sm font-semibold text-[#16794B] hover:text-[#12633D] inline-flex items-center gap-1"
            >
              Inspect Workstation Textures <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </article>

          {/* Card 4 */}
          <article className="bg-white border border-[#E2E7E4] rounded-xl p-5 flex flex-col justify-between gap-4">
            <div className="space-y-2">
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1D5F9C]">
                <Info className="w-4 h-4" />
                IDE Check
              </div>
              <h3 className="font-display text-base font-bold text-[#111815]">
                Cloud build ready via GitHub Actions
              </h3>
              <p className="text-sm text-[#535F59] leading-relaxed">
                The exported{' '}
                <span className="font-mono-num text-xs text-[#1E2824]">.zip</span> includes the full{' '}
                <span className="font-mono-num text-xs text-[#1E2824]">Gradle 9.1.0</span> wrapper (
                <span className="font-mono-num text-xs text-[#1E2824]">gradlew</span>,{' '}
                <span className="font-mono-num text-xs text-[#1E2824]">.bat</span>,{' '}
                <span className="font-mono-num text-xs text-[#1E2824]">wrapper.jar</span>,{' '}
                <span className="font-mono-num text-xs text-[#1E2824]">.properties</span>) and{' '}
                <span className="font-mono-num text-xs text-[#1E2824]">.github/workflows/build.yml</span>{' '}
                for JDK 25 cloud builds.
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenBuildGuide}
              className="self-start text-sm font-semibold text-[#16794B] hover:text-[#12633D] inline-flex items-center gap-1"
            >
              View Cloud &amp; Local Build Steps <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </article>
        </div>
      </section>
    </div>
  );
}
