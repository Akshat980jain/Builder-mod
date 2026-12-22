import { useEffect, useState } from 'react';
import { Download, RotateCcw, Upload } from 'lucide-react';
import {
  WORKSTATION_TEXTURE_SPECS,
  getWorkstationTextureDataUrl,
} from '../modgen/workstationTextures';
import { BLUEPRINT_REGISTRY, TIER_RECOMMENDED_WORKERS } from '../sim/blueprints';
import { BUILDER_SKIN_URL, LEADER_SKIN_URL } from '../three/mcSkin';
import { CharacterPreview3D } from './CharacterPreview3D';

interface SkinsViewProps {
  workbenchSkinUrl: string | null;
  deskSkinUrl: string | null;
  onUploadWorkbenchSkin: (dataUrl: string | null) => void;
  onUploadDeskSkin: (dataUrl: string | null) => void;
}

function readImageAsDataUrl(file: File, cb: (url: string) => void) {
  const reader = new FileReader();
  reader.onload = () => {
    if (typeof reader.result === 'string') cb(reader.result);
  };
  reader.readAsDataURL(file);
}

function downloadDataUrl(url: string, fileName: string) {
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}

export function SkinsView({
  workbenchSkinUrl,
  deskSkinUrl,
  onUploadWorkbenchSkin,
  onUploadDeskSkin,
}: SkinsViewProps) {
  const [defaultTexUrls, setDefaultTexUrls] = useState<Record<string, string>>({});

  useEffect(() => {
    const next: Record<string, string> = {};
    for (const spec of WORKSTATION_TEXTURE_SPECS) {
      const url = getWorkstationTextureDataUrl(spec.id);
      if (url) next[spec.id] = url;
    }
    setDefaultTexUrls(next);
  }, []);

  const wbSpecs = WORKSTATION_TEXTURE_SPECS.filter((s) => s.block === 'builders_workbench');
  const deskSpecs = WORKSTATION_TEXTURE_SPECS.filter((s) => s.block === 'foremans_desk');

  const exportData = BLUEPRINT_REGISTRY.map((b) => ({
    id: b.id,
    displayName: b.displayName,
    category: b.category,
    tier: b.tier,
    recommendedWorkers: TIER_RECOMMENDED_WORKERS[b.tier],
    footprint: { width: b.width, length: b.length, height: b.height },
    frontFacing: b.frontFacing,
    isFarm: b.isFarm,
    materials: b.materials,
  }));

  return (
    <div className="max-w-6xl mx-auto px-6 py-8 space-y-8">
      <div className="border-b border-[#DDD6C8] pb-6 space-y-1.5">
        <p className="text-xs font-mono-num text-[#59615C]">
          64×64 Villager Skins · Custom 16×16 Block Textures · Live 3D Hot-Swap
        </p>
        <h1 className="font-display text-3xl font-semibold tracking-tight text-[#1F2421]">
          Skins &amp; Workstation Textures
        </h1>
        <p className="text-sm text-[#59615C] max-w-2xl">
          Both uploaded villager skins and the custom multi-element 3D workstation textures are bundled directly into the exported Minecraft 26.2 mod ZIP. Upload your own PNG anytime to override a built-in block face.
        </p>
      </div>

      {/* Live 3D Turntable Preview of Leader, Builder & Custom Workstations */}
      <CharacterPreview3D
        workbenchSkinUrl={workbenchSkinUrl}
        deskSkinUrl={deskSkinUrl}
        compact
      />

      {/* Uploaded Villager Skins */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="bg-white border border-[#DDD6C8] rounded-lg p-6 space-y-4">
          <div className="flex items-baseline justify-between gap-2">
            <div>
              <h2 className="font-display text-lg font-semibold text-[#1F2421]">Leader (Foreman) Skin</h2>
              <p className="text-xs text-[#59615C]">Leader_Builder_a7afc0f7.png · 64×64 RGBA</p>
            </div>
            <span className="text-xs font-semibold text-[#A85D17]">Loaded</span>
          </div>
          <div className="bg-[#EBE6DA] border border-[#DDD6C8] rounded-md p-6 flex items-center justify-center">
            <img
              src={LEADER_SKIN_URL}
              alt="Leader Foreman Minecraft skin texture sheet"
              className="w-52 h-52 pixelated"
              referrerPolicy="no-referrer"
            />
          </div>
          <p className="text-xs text-[#59615C] leading-relaxed">
            Applied to Foreman Aldric and Foreman Marta with full outer hat, jacket, sleeve, and belt overlay layers plus a rolled blueprint scroll in the right hand.
          </p>
        </div>

        <div className="bg-white border border-[#DDD6C8] rounded-lg p-6 space-y-4">
          <div className="flex items-baseline justify-between gap-2">
            <div>
              <h2 className="font-display text-lg font-semibold text-[#1F2421]">Builder Villager Skin</h2>
              <p className="text-xs text-[#59615C]">bob-the-builder-24504453.png · 64×64 RGBA</p>
            </div>
            <span className="text-xs font-semibold text-[#1D5F9C]">Loaded</span>
          </div>
          <div className="bg-[#EBE6DA] border border-[#DDD6C8] rounded-md p-6 flex items-center justify-center">
            <img
              src={BUILDER_SKIN_URL}
              alt="Builder Villager Minecraft skin texture sheet"
              className="w-52 h-52 pixelated"
              referrerPolicy="no-referrer"
            />
          </div>
          <p className="text-xs text-[#59615C] leading-relaxed">
            Applied to all 7 Builders in the village, mapping the hard hat brim and toolbelt overlay layers with an oak-and-iron mallet in the right hand.
          </p>
        </div>
      </div>

      {/* Built-in Custom 16×16 Block Textures + Optional Override Uploads */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-stretch">
        <div className="bg-white border border-[#DDD6C8] rounded-lg p-6 flex flex-col justify-between gap-4">
          <div className="space-y-4">
            <div className="flex items-baseline justify-between gap-2">
              <div>
                <h2 className="font-display text-lg font-semibold text-[#1F2421]">Builder’s Workbench Block</h2>
                <p className="text-xs text-[#59615C]">
                  {workbenchSkinUrl
                    ? 'Custom PNG upload active (overrides built-in faces)'
                    : 'Built-in 16×16 pixel-art oak, cobblestone, blueprint mat & iron vise'}
                </p>
              </div>
              <span className="text-xs font-semibold text-[#1D5F9C]">
                {workbenchSkinUrl ? 'Custom' : 'Bundled'}
              </span>
            </div>

            <div className="grid grid-cols-5 gap-2">
              {wbSpecs.map((spec) => {
                const src = defaultTexUrls[spec.id];
                return (
                  <button
                    key={spec.id}
                    type="button"
                    disabled={!src}
                    onClick={() => src && downloadDataUrl(src, spec.fileName)}
                    title={`Download ${spec.fileName}`}
                    className="group flex flex-col items-center gap-1.5 p-2 rounded-md border border-[#DDD6C8] bg-[#F5F2EA] hover:border-[#1D5F9C] transition-colors"
                  >
                    {src ? (
                      <img
                        src={src}
                        alt={`Builder's Workbench ${spec.faceLabel} texture`}
                        className="w-11 h-11 pixelated rounded-sm border border-[#1F2421]/10"
                      />
                    ) : (
                      <div className="w-11 h-11 rounded-sm bg-[#DDD6C8]" />
                    )}
                    <span className="text-[10px] font-medium text-[#4D5651] group-hover:text-[#1D5F9C] inline-flex items-center gap-0.5 whitespace-nowrap">
                      {spec.faceLabel.split(' ')[0]}
                      <Download className="w-2.5 h-2.5 opacity-50" />
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-3 pt-1">
            <div className="flex items-center gap-3">
              <label className="cursor-pointer inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-md bg-[#1D5F9C] hover:bg-[#174C7D] text-white transition-colors">
                <Upload className="w-3.5 h-3.5" />
                Override with PNG
                <input
                  type="file"
                  accept="image/png"
                  className="sr-only"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) readImageAsDataUrl(file, onUploadWorkbenchSkin);
                  }}
                />
              </label>
              {workbenchSkinUrl && (
                <button
                  type="button"
                  onClick={() => onUploadWorkbenchSkin(null)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-md border border-[#DDD6C8] hover:bg-[#EBE6DA] text-[#1F2421]"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Reset to Built-In
                </button>
              )}
            </div>
            {workbenchSkinUrl && (
              <img
                src={workbenchSkinUrl}
                alt="Custom Builder's Workbench texture"
                className="w-20 h-20 pixelated border border-[#DDD6C8] rounded bg-[#EBE6DA]"
              />
            )}
          </div>
        </div>

        <div className="bg-white border border-[#DDD6C8] rounded-lg p-6 flex flex-col justify-between gap-4">
          <div className="space-y-4">
            <div className="flex items-baseline justify-between gap-2">
              <div>
                <h2 className="font-display text-lg font-semibold text-[#1F2421]">Foreman’s Desk Block</h2>
                <p className="text-xs text-[#59615C]">
                  {deskSkinUrl
                    ? 'Custom PNG upload active (overrides built-in faces)'
                    : 'Built-in 16×16 dark oak, blueprint sheet, brass trim & glowing lantern'}
                </p>
              </div>
              <span className="text-xs font-semibold text-[#A85D17]">
                {deskSkinUrl ? 'Custom' : 'Bundled'}
              </span>
            </div>

            <div className="grid grid-cols-6 gap-2">
              {deskSpecs.map((spec) => {
                const src = defaultTexUrls[spec.id];
                return (
                  <button
                    key={spec.id}
                    type="button"
                    disabled={!src}
                    onClick={() => src && downloadDataUrl(src, spec.fileName)}
                    title={`Download ${spec.fileName}`}
                    className="group flex flex-col items-center gap-1.5 p-2 rounded-md border border-[#DDD6C8] bg-[#F5F2EA] hover:border-[#A85D17] transition-colors"
                  >
                    {src ? (
                      <img
                        src={src}
                        alt={`Foreman's Desk ${spec.faceLabel} texture`}
                        className="w-11 h-11 pixelated rounded-sm border border-[#1F2421]/10"
                      />
                    ) : (
                      <div className="w-11 h-11 rounded-sm bg-[#DDD6C8]" />
                    )}
                    <span className="text-[10px] font-medium text-[#4D5651] group-hover:text-[#A85D17] inline-flex items-center gap-0.5 whitespace-nowrap">
                      {spec.faceLabel.split(' ')[0]}
                      <Download className="w-2.5 h-2.5 opacity-50" />
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-3 pt-1">
            <div className="flex items-center gap-3">
              <label className="cursor-pointer inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-md bg-[#1D5F9C] hover:bg-[#174C7D] text-white transition-colors">
                <Upload className="w-3.5 h-3.5" />
                Override with PNG
                <input
                  type="file"
                  accept="image/png"
                  className="sr-only"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) readImageAsDataUrl(file, onUploadDeskSkin);
                  }}
                />
              </label>
              {deskSkinUrl && (
                <button
                  type="button"
                  onClick={() => onUploadDeskSkin(null)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-md border border-[#DDD6C8] hover:bg-[#EBE6DA] text-[#1F2421]"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Reset to Built-In
                </button>
              )}
            </div>
            {deskSkinUrl && (
              <img
                src={deskSkinUrl}
                alt="Custom Foreman's Desk texture"
                className="w-20 h-20 pixelated border border-[#DDD6C8] rounded bg-[#EBE6DA]"
              />
            )}
          </div>
        </div>
      </div>

      {/* Blueprint Registry JSON Preview */}
      <section className="space-y-2.5">
        <h2 className="font-display text-lg font-semibold text-[#1F2421]">
          Blueprint Registry Data Preview (Fabric JSON Schema)
        </h2>
        <pre className="bg-[#1F2421] text-[#E6E0D3] text-xs font-mono-num p-5 rounded-lg overflow-x-auto max-h-80">
          {JSON.stringify(exportData, null, 2)}
        </pre>
      </section>
    </div>
  );
}
