import { useState } from 'react';
import { Archive, Check, Cloud, Copy, Download, FileCode2, FileImage, FileJson, Terminal, X } from 'lucide-react';
import { BinaryAssetEntry } from '../modgen/projectBuilder';
import { ModFileEntry } from '../modgen/types';

interface ZipPreviewModalProps {
  mode: 'preview' | 'build' | null;
  files: ModFileEntry[];
  binaryAssets: BinaryAssetEntry[];
  onClose: () => void;
  onDownloadZip: () => void;
  onSwitchMode: (mode: 'preview' | 'build') => void;
  downloadingZip: boolean;
}

export function ZipPreviewModal({
  mode,
  files,
  binaryAssets,
  onClose,
  onDownloadZip,
  onSwitchMode,
  downloadingZip,
}: ZipPreviewModalProps) {
  const [buildTarget, setBuildTarget] = useState<'cloud' | 'local'>('cloud');
  const [copiedWorkflow, setCopiedWorkflow] = useState(false);

  if (!mode) return null;

  const totalCount = files.length + binaryAssets.length;
  const javaCount = files.filter((f) => f.language === 'java').length;
  const jsonCount = files.filter((f) => f.language === 'json').length;
  const wrapperAssets = binaryAssets.filter((a) => a.kind === 'wrapper');
  const textureAssets = binaryAssets.filter((a) => a.kind !== 'wrapper');
  const workflowFile = files.find((f) => f.path === '.github/workflows/build.yml');

  const handleCopyWorkflow = async () => {
    if (!workflowFile) return;
    try {
      await navigator.clipboard.writeText(workflowFile.content);
      setCopiedWorkflow(true);
      window.setTimeout(() => setCopiedWorkflow(false), 1600);
    } catch {
      // Ignore clipboard failure
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#111815]/45 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label={mode === 'preview' ? 'Preview ZIP Contents' : 'How to Build JAR'}
      onClick={onClose}
    >
      <div
        className="w-full max-w-3xl max-h-[85vh] bg-white rounded-xl border border-[#D7E0DB] shadow-xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="px-5 py-4 border-b border-[#E2E7E4] flex items-center justify-between gap-4 bg-[#F7F9F8]">
          <div className="flex items-center gap-2.5">
            {mode === 'preview' ? (
              <Archive className="w-5 h-5 text-[#16794B]" />
            ) : buildTarget === 'cloud' ? (
              <Cloud className="w-5 h-5 text-[#16794B]" />
            ) : (
              <Terminal className="w-5 h-5 text-[#16794B]" />
            )}
            <div>
              <h2 className="font-display text-lg font-bold text-[#111815] leading-tight">
                {mode === 'preview'
                  ? 'builder_villager-26.2-fabric.zip'
                  : 'How to Build Your Playable .JAR'}
              </h2>
              <p className="text-xs text-[#5A6660]">
                {mode === 'preview'
                  ? `${totalCount} files · ${javaCount} Java classes · ${jsonCount} JSON · ${textureAssets.length} PNG · ${wrapperAssets.length} Gradle wrapper`
                  : 'Cloud build via GitHub Actions (bundled Gradle 9.1.0 wrapper) or local JDK 25'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-1.5 rounded-md text-[#5A6660] hover:bg-[#E7EDE9] hover:text-[#111815]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Mode Switcher */}
        <div className="px-5 pt-3 border-b border-[#E2E7E4] flex gap-5 text-sm font-medium bg-white">
          <button
            type="button"
            onClick={() => onSwitchMode('preview')}
            className={`pb-2.5 border-b-2 transition-colors ${
              mode === 'preview'
                ? 'border-[#16794B] text-[#111815] font-semibold'
                : 'border-transparent text-[#5A6660] hover:text-[#111815]'
            }`}
          >
            Bundled Files ({totalCount})
          </button>
          <button
            type="button"
            onClick={() => onSwitchMode('build')}
            className={`pb-2.5 border-b-2 transition-colors ${
              mode === 'build'
                ? 'border-[#16794B] text-[#111815] font-semibold'
                : 'border-transparent text-[#5A6660] hover:text-[#111815]'
            }`}
          >
            Build .JAR Steps
          </button>
        </div>

        {/* Body */}
        {mode === 'preview' ? (
          <div className="overflow-y-auto flex-1 divide-y divide-[#EEF2F0]">
            {/* Bundled Gradle 9.1.0 Wrapper binaries */}
            {wrapperAssets.length > 0 && (
              <>
                <div className="px-5 py-2.5 bg-[#F9FBFA]">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-[#64706A]">
                    Bundled Gradle 9.1.0 Wrapper (Java 25 Ready)
                  </p>
                </div>
                {wrapperAssets.map((asset) => (
                  <div key={asset.path} className="px-5 py-2.5 flex items-center justify-between gap-4 text-xs">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Terminal className="w-4 h-4 text-[#16794B] shrink-0" />
                      <div className="min-w-0">
                        <p className="font-mono-num font-medium text-[#111815] truncate">{asset.path}</p>
                        <p className="text-[#5A6660]">{asset.label}</p>
                      </div>
                    </div>
                    <span className="text-[#5A6660] font-mono-num whitespace-nowrap">{asset.sizeNote}</span>
                  </div>
                ))}
              </>
            )}

            {/* PNG Assets */}
            <div className="px-5 py-2.5 bg-[#F9FBFA]">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#64706A]">
                Embedded PNG Textures
              </p>
            </div>
            {textureAssets.map((asset) => (
              <div key={asset.path} className="px-5 py-2.5 flex items-center justify-between gap-4 text-xs">
                <div className="flex items-center gap-2.5 min-w-0">
                  <FileImage className="w-4 h-4 text-[#1D5F9C] shrink-0" />
                  <div className="min-w-0">
                    <p className="font-mono-num font-medium text-[#111815] truncate">{asset.path}</p>
                    <p className="text-[#5A6660]">{asset.label}</p>
                  </div>
                </div>
                <span className="text-[#5A6660] font-mono-num whitespace-nowrap">{asset.sizeNote}</span>
              </div>
            ))}

            {/* Source & JSON files */}
            <div className="px-5 py-2.5 bg-[#F9FBFA]">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-[#64706A]">
                CI Workflow, Gradle, Java 25, Mixins &amp; JSON Resources
              </p>
            </div>
            {files.map((f) => (
              <div key={f.path} className="px-5 py-2 flex items-center justify-between gap-4 text-xs">
                <div className="flex items-center gap-2.5 min-w-0">
                  {f.language === 'java' ? (
                    <FileCode2 className="w-3.5 h-3.5 text-[#16794B] shrink-0" />
                  ) : f.language === 'yaml' ? (
                    <Cloud className="w-3.5 h-3.5 text-[#1D5F9C] shrink-0" />
                  ) : (
                    <FileJson className="w-3.5 h-3.5 text-[#A85D17] shrink-0" />
                  )}
                  <span className="font-mono-num text-[#1F2925] truncate">{f.path}</span>
                </div>
                <span className="text-[#6A7670] font-mono-num whitespace-nowrap">
                  {(f.content.length / 1024).toFixed(1)} KB
                </span>
              </div>
            ))}
          </div>
        ) : (
          <div className="overflow-y-auto flex-1 p-6 space-y-5 text-sm text-[#35403B]">
            {/* Cloud vs Local segmented toggle */}
            <div className="flex items-center justify-between gap-4 flex-wrap">
              <div className="inline-flex items-center gap-1 p-1 bg-[#EEF2F0] rounded-lg">
                <button
                  type="button"
                  onClick={() => setBuildTarget('cloud')}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                    buildTarget === 'cloud'
                      ? 'bg-white text-[#111815] shadow-sm'
                      : 'text-[#5A6660] hover:text-[#111815]'
                  }`}
                >
                  GitHub Actions Cloud
                </button>
                <button
                  type="button"
                  onClick={() => setBuildTarget('local')}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                    buildTarget === 'local'
                      ? 'bg-white text-[#111815] shadow-sm'
                      : 'text-[#5A6660] hover:text-[#111815]'
                  }`}
                >
                  Local Gradle + Speedups
                </button>
              </div>
              <span className="text-xs text-[#5A6660]">
                {buildTarget === 'cloud'
                  ? 'Free public repos · 2,000 min/mo private'
                  : 'Daemon, parallel & caching pre-enabled'}
              </span>
            </div>

            {buildTarget === 'cloud' ? (
              <div className="space-y-4">
                <p className="leading-relaxed">
                  The ZIP now bundles the full <strong className="text-[#111815]">Gradle 9.1.0 wrapper</strong> (
                  <span className="font-mono-num text-xs text-[#111815]">gradlew</span>,{' '}
                  <span className="font-mono-num text-xs text-[#111815]">gradlew.bat</span>,{' '}
                  <span className="font-mono-num text-xs text-[#111815]">gradle-wrapper.jar</span>, and{' '}
                  <span className="font-mono-num text-xs text-[#111815]">gradle-wrapper.properties</span>) alongside{' '}
                  <span className="font-mono-num text-xs text-[#111815]">.github/workflows/build.yml</span> configured for{' '}
                  <strong className="text-[#111815]">JDK 25 (Temurin)</strong>. Gradle 9.1.0 is required because Gradle 8.x and 9.0 do not support running on Java 25.
                </p>

                <ol className="space-y-3.5">
                  <li className="space-y-1">
                    <p className="font-semibold text-[#111815]">1. Push the extracted mod folder to GitHub</p>
                    <pre className="bg-[#131917] text-[#E6ECE9] rounded-lg p-3.5 text-xs font-mono-num overflow-x-auto leading-5">
{`git init
git add .
git commit -m "Add Builder Villager mod, Gradle wrapper, and CI build"
git branch -M main
git remote add origin https://github.com/<user>/<repo>.git
git push -u origin main`}
                    </pre>
                  </li>
                  <li className="space-y-1">
                    <p className="font-semibold text-[#111815]">2. Wait for the workflow (or trigger manually)</p>
                    <p className="text-xs text-[#54605A]">
                      Every push to <span className="font-mono-num">main</span> runs automatically—and{' '}
                      <span className="font-mono-num">workflow_dispatch</span> adds a <strong>Run workflow</strong> button in the Actions tab. Repeat runs reuse <span className="font-mono-num">~/.gradle/caches</span>.
                    </p>
                  </li>
                  <li className="space-y-1">
                    <p className="font-semibold text-[#111815]">3. Download your compiled .JAR artifact</p>
                    <p className="text-xs text-[#54605A]">
                      Go to <strong>Actions → latest run → Artifacts → mod-jar.zip</strong>. Unzip it and drop{' '}
                      <span className="font-mono-num text-[#111815]">builder_villager-1.0.0.jar</span> into your Minecraft 26.2 <span className="font-mono-num">mods/</span> folder alongside Fabric API.
                    </p>
                  </li>
                </ol>

                {workflowFile && (
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono-num text-xs font-semibold text-[#111815]">
                        .github/workflows/build.yml
                      </span>
                      <button
                        type="button"
                        onClick={handleCopyWorkflow}
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-md border border-[#DCE3DF] hover:bg-[#F2F5F3] text-[#1F2925]"
                      >
                        {copiedWorkflow ? <Check className="w-3.5 h-3.5 text-[#16794B]" /> : <Copy className="w-3.5 h-3.5" />}
                        {copiedWorkflow ? 'Copied' : 'Copy YAML'}
                      </button>
                    </div>
                    <pre className="bg-[#131917] text-[#E6ECE9] rounded-lg p-3.5 text-[11px] font-mono-num overflow-x-auto max-h-44 leading-4">
                      {workflowFile.content}
                    </pre>
                  </div>
                )}

                <div className="rounded-lg border border-[#D4E2DC] bg-[#F2F8F5] p-3.5 text-xs text-[#2B473A] leading-relaxed">
                  <strong>Other cloud options:</strong> <strong>GitHub Codespaces / Gitpod</strong> give you a full cloud dev environment with your repo cloned. <strong>Replit</strong> supports Java/Gradle too, though it is less suited to Fabric&apos;s toolchain.
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <p className="leading-relaxed">
                  Compile locally on your machine with <strong className="text-[#111815]">JDK 25</strong> using the bundled <strong className="text-[#111815]">Gradle 9.1.0 wrapper</strong> (no separate Gradle install required):
                </p>

                <ol className="space-y-3.5">
                  <li className="space-y-1">
                    <p className="font-semibold text-[#111815]">1. Install JDK 25</p>
                    <p className="text-xs text-[#54605A]">
                      Install Eclipse Temurin JDK 25 (Gradle 9.1.0 is pre-bundled inside the ZIP because Gradle 8.x/9.0 cannot run on Java 25).
                    </p>
                  </li>
                  <li className="space-y-1">
                    <p className="font-semibold text-[#111815]">2. Extract the downloaded ZIP</p>
                    <p className="text-xs text-[#54605A]">
                      Unzip <span className="font-mono-num">builder_villager-26.2-fabric.zip</span> into a clean folder and open a terminal inside it.
                    </p>
                  </li>
                  <li className="space-y-1.5">
                    <p className="font-semibold text-[#111815]">3. Run the bundled Gradle wrapper</p>
                    <pre className="bg-[#131917] text-[#E6ECE9] rounded-lg p-3.5 text-xs font-mono-num overflow-x-auto leading-5">
{`./gradlew build         # macOS / Linux
gradlew.bat build       # Windows`}
                    </pre>
                  </li>
                  <li className="space-y-1">
                    <p className="font-semibold text-[#111815]">4. Copy the .JAR into Minecraft&apos;s mods folder</p>
                    <p className="text-xs text-[#54605A]">
                      Take <span className="font-mono-num text-[#111815]">build/libs/builder_villager-1.0.0.jar</span> and place it alongside Fabric API inside your Minecraft 26.2 <span className="font-mono-num">mods/</span> folder.
                    </p>
                  </li>
                </ol>

                <div className="rounded-lg border border-[#D4E2DC] bg-[#F2F8F5] p-3.5 text-xs text-[#2B473A] space-y-1 leading-relaxed">
                  <p className="font-semibold">Local build speedups worth using:</p>
                  <p>· <span className="font-mono-num">org.gradle.daemon=true</span>, <span className="font-mono-num">org.gradle.parallel=true</span>, and <span className="font-mono-num">org.gradle.caching=true</span> are already set in <span className="font-mono-num">gradle.properties</span>.</p>
                  <p>· Pass <span className="font-mono-num">--offline</span> once dependencies are cached to skip remote checks.</p>
                  <p>· Avoid running <span className="font-mono-num">clean</span> unless necessary so Gradle reuses incremental outputs.</p>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Footer */}
        <div className="px-5 py-3.5 border-t border-[#E2E7E4] bg-[#F7F9F8] flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-2 text-xs font-semibold text-[#3C4742] hover:bg-[#E7EDE9] rounded-md"
          >
            Close
          </button>
          <button
            type="button"
            onClick={onDownloadZip}
            disabled={downloadingZip}
            className="px-4 py-2 text-xs font-semibold text-white bg-[#16794B] hover:bg-[#12633D] disabled:opacity-60 rounded-lg inline-flex items-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5" />
            {downloadingZip ? 'Packing ZIP…' : 'Download Mod ZIP'}
          </button>
        </div>
      </div>
    </div>
  );
}
