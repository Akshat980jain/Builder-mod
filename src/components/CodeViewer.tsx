import { useMemo, useState } from 'react';
import { Check, Copy, Download, FileCode2, FileJson, FileText, Search } from 'lucide-react';
import { downloadSingleFile } from '../modgen/projectBuilder';
import { ModFileCategory, ModFileEntry } from '../modgen/types';

interface CodeViewerProps {
  files: ModFileEntry[];
  onDownloadZip: () => void;
  downloadingZip: boolean;
}

const CATEGORY_ORDER: ModFileCategory[] = [
  'Gradle & Config',
  'Entrypoints & Registry',
  'Mixins',
  'Blueprints & Rotation',
  'Roster & AI',
  'GUI & Networking',
  'Assets & Guide JSON',
];

function fileIcon(language: ModFileEntry['language']) {
  if (language === 'java') return <FileCode2 className="w-3.5 h-3.5 text-[#16794B] shrink-0" />;
  if (language === 'json') return <FileJson className="w-3.5 h-3.5 text-[#A85D17] shrink-0" />;
  return <FileText className="w-3.5 h-3.5 text-[#54605A] shrink-0" />;
}

export function CodeViewer({ files, onDownloadZip, downloadingZip }: CodeViewerProps) {
  const [search, setSearch] = useState('');
  const [selectedPath, setSelectedPath] = useState<string>(
    files.find((f) => f.path.endsWith('VillagerEntityRendererMixin.java'))?.path ??
      files[0]?.path ??
      ''
  );
  const [copied, setCopied] = useState(false);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return files;
    return files.filter(
      (f) =>
        f.path.toLowerCase().includes(q) ||
        f.description.toLowerCase().includes(q) ||
        f.category.toLowerCase().includes(q)
    );
  }, [files, search]);

  const grouped = useMemo(() => {
    const map = new Map<ModFileCategory, ModFileEntry[]>();
    for (const cat of CATEGORY_ORDER) {
      const items = filtered.filter((f) => f.category === cat);
      if (items.length > 0) map.set(cat, items);
    }
    return map;
  }, [filtered]);

  const activeFile = files.find((f) => f.path === selectedPath) ?? filtered[0] ?? files[0];
  const lines = useMemo(() => (activeFile ? activeFile.content.split('\n') : []), [activeFile]);

  const handleCopy = async () => {
    if (!activeFile) return;
    try {
      await navigator.clipboard.writeText(activeFile.content);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      // Ignore clipboard failure
    }
  };

  return (
    <div className="max-w-[1360px] mx-auto px-6 py-7 space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#E2E7E4] pb-5">
        <div className="space-y-1">
          <p className="text-xs font-mono-num text-[#5A6660]">
            Java 25 · Fabric Loom 1.17.1 · {files.length} Source &amp; JSON Files (+ bundled PNG skins in ZIP)
          </p>
          <h1 className="font-display text-3xl font-bold tracking-tight text-[#111815]">
            Code &amp; Mixins Inspector
          </h1>
          <p className="text-sm text-[#54605A] max-w-2xl">
            Browse every Java class, Fabric Mixin, Gradle script, Blueprint JSON, and Patchouli Guide Book entry bundled into the mod project.
          </p>
        </div>

        <button
          type="button"
          onClick={onDownloadZip}
          disabled={downloadingZip}
          className="px-4 py-2 text-sm font-semibold text-white bg-[#16794B] hover:bg-[#12633D] disabled:opacity-60 rounded-lg inline-flex items-center gap-2 transition-colors whitespace-nowrap"
        >
          <Download className="w-4 h-4" />
          {downloadingZip ? 'Packing ZIP…' : 'Download Full Mod ZIP'}
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left File Tree */}
        <aside className="lg:col-span-4 xl:col-span-3 bg-white border border-[#E2E7E4] rounded-xl overflow-hidden flex flex-col max-h-[70vh]">
          <div className="p-3 border-b border-[#E2E7E4]">
            <label className="relative block">
              <Search className="w-3.5 h-3.5 text-[#75827C] absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Filter files…"
                className="w-full pl-8 pr-3 py-1.5 text-xs bg-[#F6F8F7] border border-[#DCE3DF] rounded-md text-[#111815] focus:outline-none focus:border-[#16794B]"
              />
            </label>
          </div>

          <div className="overflow-y-auto p-2 space-y-3">
            {Array.from(grouped.entries()).map(([cat, items]) => (
              <div key={cat} className="space-y-0.5">
                <p className="px-2 py-1 text-[11px] font-semibold uppercase tracking-wider text-[#6A7670]">
                  {cat}
                </p>
                {items.map((item) => {
                  const fileName = item.path.split('/').pop() ?? item.path;
                  const active = activeFile?.path === item.path;
                  return (
                    <button
                      key={item.path}
                      type="button"
                      onClick={() => setSelectedPath(item.path)}
                      className={`w-full text-left px-2.5 py-1.5 rounded-md text-xs flex items-center gap-2 transition-colors ${
                        active
                          ? 'bg-[#E9F5EE] text-[#115E3A] font-semibold'
                          : 'text-[#2C3732] hover:bg-[#F3F6F4]'
                      }`}
                    >
                      {fileIcon(item.language)}
                      <span className="truncate">{fileName}</span>
                    </button>
                  );
                })}
              </div>
            ))}
            {grouped.size === 0 && (
              <p className="text-xs text-[#6A7670] px-3 py-4">No files match "{search}".</p>
            )}
          </div>
        </aside>

        {/* Right Code Viewer */}
        <section className="lg:col-span-8 xl:col-span-9 bg-white border border-[#E2E7E4] rounded-xl overflow-hidden flex flex-col max-h-[70vh]">
          {activeFile && (
            <>
              <div className="px-4 py-3 bg-[#F7F9F8] border-b border-[#E2E7E4] flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs font-mono-num font-semibold text-[#111815] truncate">
                    {activeFile.path}
                  </p>
                  <p className="text-xs text-[#5A6660] mt-0.5">{activeFile.description}</p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={handleCopy}
                    className="px-2.5 py-1.5 text-xs font-medium text-[#1E2824] bg-white hover:bg-[#EEF2F0] border border-[#D4DDD8] rounded-md inline-flex items-center gap-1.5"
                  >
                    {copied ? <Check className="w-3.5 h-3.5 text-[#16794B]" /> : <Copy className="w-3.5 h-3.5" />}
                    {copied ? 'Copied' : 'Copy'}
                  </button>
                  <button
                    type="button"
                    onClick={() => downloadSingleFile(activeFile)}
                    className="px-2.5 py-1.5 text-xs font-medium text-[#1E2824] bg-white hover:bg-[#EEF2F0] border border-[#D4DDD8] rounded-md inline-flex items-center gap-1.5"
                  >
                    <Download className="w-3.5 h-3.5" />
                    File
                  </button>
                </div>
              </div>

              <div className="overflow-auto bg-[#131917] text-[#E6ECE9] font-mono-num text-[12.5px] leading-6 flex-1">
                <table className="w-full border-collapse">
                  <tbody>
                    {lines.map((line, i) => (
                      <tr key={i} className="hover:bg-[#1C2522]">
                        <td className="select-none text-right pr-4 pl-3 text-[#65756E] w-12 align-top">
                          {i + 1}
                        </td>
                        <td className="pr-5 whitespace-pre align-top">{line || ' '}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </section>
      </div>
    </div>
  );
}
