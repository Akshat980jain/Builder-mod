import { useEffect, useState } from 'react';
import { getGuideItemIconDataUrl } from '../modgen/bookTextures';
import { BUILDER_SKIN_URL, LEADER_SKIN_URL } from '../three/mcSkin';

export type McItemId =
  | 'oak_planks'
  | 'dark_oak_planks'
  | 'cobblestone'
  | 'paper'
  | 'lectern'
  | 'brick'
  | 'book'
  | 'builders_workbench'
  | 'foremans_desk'
  | 'builder_guide';

export const MC_ITEM_LABELS: Record<McItemId, string> = {
  oak_planks: 'Oak Planks',
  dark_oak_planks: 'Dark Oak Planks',
  cobblestone: 'Cobblestone',
  paper: 'Paper',
  lectern: 'Lectern',
  brick: 'Brick',
  book: 'Book',
  builders_workbench: "Builder's Workbench",
  foremans_desk: "Foreman's Desk",
  builder_guide: "Builder's Guide",
};

interface MinecraftItemSpriteProps {
  item: McItemId;
  size?: number;
}

/** Crisp pixel-art Minecraft item & block icons matching the real in-game look. */
export function MinecraftItemSprite({ item, size = 32 }: MinecraftItemSpriteProps) {
  const [guideIcon, setGuideIcon] = useState<string | null>(null);

  useEffect(() => {
    if (item === 'builder_guide') {
      setGuideIcon(getGuideItemIconDataUrl());
    }
  }, [item]);

  if (item === 'builder_guide' && guideIcon) {
    return (
      <img
        src={guideIcon}
        alt={MC_ITEM_LABELS[item]}
        width={size}
        height={size}
        className="pixelated block"
        style={{ width: size, height: size }}
      />
    );
  }

  return (
    <svg
      viewBox="0 0 16 16"
      width={size}
      height={size}
      className="block pixelated"
      style={{ shapeRendering: 'crispEdges', width: size, height: size }}
      aria-label={MC_ITEM_LABELS[item]}
      role="img"
    >
      {item === 'oak_planks' && (
        <>
          <rect x="1" y="1" width="14" height="14" fill="#A9824D" />
          <rect x="1" y="1" width="14" height="3" fill="#B9915A" />
          <rect x="1" y="4" width="14" height="1" fill="#7D5C32" />
          <rect x="1" y="5" width="14" height="3" fill="#B28B55" />
          <rect x="1" y="8" width="14" height="1" fill="#7D5C32" />
          <rect x="1" y="9" width="14" height="3" fill="#C19A63" />
          <rect x="1" y="12" width="14" height="1" fill="#7D5C32" />
          <rect x="1" y="13" width="14" height="2" fill="#A67F4B" />
          <rect x="5" y="1" width="1" height="3" fill="#7D5C32" />
          <rect x="11" y="5" width="1" height="3" fill="#7D5C32" />
          <rect x="4" y="9" width="1" height="3" fill="#7D5C32" />
          <rect x="9" y="13" width="1" height="2" fill="#7D5C32" />
        </>
      )}

      {item === 'dark_oak_planks' && (
        <>
          <rect x="1" y="1" width="14" height="14" fill="#462F1B" />
          <rect x="1" y="1" width="14" height="3" fill="#543820" />
          <rect x="1" y="4" width="14" height="1" fill="#2E1E10" />
          <rect x="1" y="5" width="14" height="3" fill="#4B321C" />
          <rect x="1" y="8" width="14" height="1" fill="#2E1E10" />
          <rect x="1" y="9" width="14" height="3" fill="#5B3D24" />
          <rect x="1" y="12" width="14" height="1" fill="#2E1E10" />
          <rect x="1" y="13" width="14" height="2" fill="#422C19" />
          <rect x="6" y="1" width="1" height="3" fill="#2E1E10" />
          <rect x="10" y="5" width="1" height="3" fill="#2E1E10" />
          <rect x="5" y="9" width="1" height="3" fill="#2E1E10" />
        </>
      )}

      {item === 'cobblestone' && (
        <>
          <rect x="1" y="1" width="14" height="14" fill="#5D5E5E" />
          <rect x="2" y="2" width="4" height="3" fill="#8C8D8D" />
          <rect x="7" y="2" width="7" height="4" fill="#7C7D7D" />
          <rect x="8" y="2" width="5" height="2" fill="#9A9B9B" />
          <rect x="2" y="6" width="5" height="4" fill="#838484" />
          <rect x="2" y="6" width="3" height="2" fill="#A0A1A1" />
          <rect x="8" y="7" width="6" height="3" fill="#747575" />
          <rect x="2" y="11" width="7" height="3" fill="#797A7A" />
          <rect x="3" y="11" width="4" height="1" fill="#999A9A" />
          <rect x="10" y="11" width="4" height="3" fill="#8C8D8D" />
        </>
      )}

      {item === 'paper' && (
        <>
          <rect x="3" y="1" width="10" height="14" fill="#B8B3A6" />
          <rect x="4" y="2" width="8" height="12" fill="#F2EFE7" />
          <rect x="9" y="2" width="3" height="3" fill="#D5D0C3" />
          <rect x="5" y="5" width="6" height="1" fill="#D1CCC0" />
          <rect x="5" y="7" width="6" height="1" fill="#D1CCC0" />
          <rect x="5" y="9" width="5" height="1" fill="#D1CCC0" />
          <rect x="5" y="11" width="4" height="1" fill="#D1CCC0" />
        </>
      )}

      {item === 'lectern' && (
        <>
          {/* Sloped lectern top */}
          <rect x="2" y="2" width="12" height="4" fill="#B58B52" />
          <rect x="3" y="1" width="10" height="2" fill="#C79E63" />
          <rect x="3" y="5" width="10" height="1" fill="#7D5A2E" />
          {/* Pedestal post */}
          <rect x="6" y="6" width="4" height="7" fill="#9B7340" />
          <rect x="6" y="6" width="1" height="7" fill="#BA9055" />
          <rect x="9" y="6" width="1" height="7" fill="#735128" />
          {/* Base slab */}
          <rect x="3" y="12" width="10" height="3" fill="#8A6434" />
          <rect x="3" y="12" width="10" height="1" fill="#B58B52" />
        </>
      )}

      {item === 'brick' && (
        <>
          <rect x="2" y="5" width="12" height="7" fill="#7B3525" />
          <rect x="3" y="4" width="10" height="1" fill="#B85B43" />
          <rect x="2" y="5" width="12" height="2" fill="#C8684D" />
          <rect x="3" y="6" width="4" height="1" fill="#DF8164" />
          <rect x="2" y="7" width="12" height="4" fill="#9E452F" />
          <rect x="2" y="11" width="12" height="1" fill="#6F2D1E" />
        </>
      )}

      {item === 'book' && (
        <>
          <rect x="3" y="2" width="10" height="12" fill="#5A331C" />
          <rect x="4" y="3" width="8" height="9" fill="#8B512D" />
          <rect x="3" y="2" width="2" height="12" fill="#462614" />
          <rect x="4" y="11" width="9" height="3" fill="#E6DFC8" />
          <rect x="4" y="13" width="9" height="1" fill="#C5BBA0" />
          <rect x="6" y="5" width="4" height="1" fill="#B47649" />
        </>
      )}

      {item === 'builders_workbench' && (
        <>
          {/* 3D isometric oak & stone workbench block */}
          <rect x="1" y="1" width="14" height="14" fill="#3D2B19" />
          <rect x="2" y="2" width="12" height="4" fill="#BC9259" />
          {/* Saw & blueprint mat on top */}
          <rect x="3" y="3" width="5" height="2" fill="#2A5E8A" />
          <rect x="9" y="3" width="4" height="1" fill="#C9D3DA" />
          <rect x="10" y="4" width="2" height="1" fill="#7D4C25" />
          {/* Front wooden cabinet + cobble base */}
          <rect x="2" y="6" width="12" height="5" fill="#9D723E" />
          <rect x="4" y="7" width="3" height="3" fill="#6E4D28" />
          <rect x="9" y="7" width="3" height="3" fill="#6E4D28" />
          <rect x="2" y="11" width="12" height="3" fill="#7F8182" />
          <rect x="3" y="12" width="4" height="1" fill="#9E9F9F" />
          <rect x="9" y="12" width="4" height="1" fill="#666767" />
        </>
      )}

      {item === 'foremans_desk' && (
        <>
          {/* Dark oak & blueprint desk with lectern lip */}
          <rect x="1" y="1" width="14" height="14" fill="#291B10" />
          <rect x="2" y="2" width="12" height="4" fill="#5D3E23" />
          {/* Open blueprint scroll & gold seal on top */}
          <rect x="3" y="3" width="8" height="2" fill="#E8E1CF" />
          <rect x="4" y="3" width="5" height="1" fill="#2A608D" />
          <rect x="11" y="3" width="2" height="2" fill="#E8B235" />
          {/* Front desk drawers with brass handles */}
          <rect x="2" y="6" width="12" height="8" fill="#4B311C" />
          <rect x="3" y="7" width="4" height="3" fill="#3B2514" />
          <rect x="9" y="7" width="4" height="3" fill="#3B2514" />
          <rect x="4" y="8" width="2" height="1" fill="#DDA946" />
          <rect x="10" y="8" width="2" height="1" fill="#DDA946" />
          <rect x="3" y="11" width="10" height="2" fill="#2B5E8A" />
        </>
      )}
    </svg>
  );
}

/** Tiny cropped head portrait straight from the user's real 64×64 Minecraft skin PNG! */
export function SkinHeadAvatar({
  role,
  size = 44,
}: {
  role: 'unemployed' | 'builder' | 'leader';
  size?: number;
}) {
  if (role === 'unemployed') {
    return (
      <svg
        viewBox="0 0 8 8"
        width={size}
        height={size}
        className="pixelated rounded border border-[#5B4F3B]/50 shrink-0"
        style={{ shapeRendering: 'crispEdges', width: size, height: size }}
        aria-label="Unemployed villager"
      >
        <rect x="0" y="0" width="8" height="8" fill="#BD8B72" />
        <rect x="0" y="0" width="8" height="1" fill="#9E6E58" />
        <rect x="1" y="2" width="6" height="1" fill="#5A3927" />
        <rect x="1" y="3" width="2" height="1" fill="#253624" />
        <rect x="5" y="3" width="2" height="1" fill="#253624" />
        <rect x="2" y="3" width="1" height="1" fill="#E8ECE8" />
        <rect x="5" y="3" width="1" height="1" fill="#E8ECE8" />
        <rect x="3" y="4" width="2" height="3" fill="#A16F58" />
        <rect x="3" y="6" width="2" height="1" fill="#825641" />
      </svg>
    );
  }

  const src = role === 'leader' ? LEADER_SKIN_URL : BUILDER_SKIN_URL;
  // Crop face region (8,8 -> 16,16) of a 64×64 player skin via CSS background!
  const scale = size / 8;
  return (
    <div
      role="img"
      aria-label={role === 'leader' ? 'Foreman (Leader) villager' : 'Builder villager'}
      className="pixelated rounded border border-[#5B4F3B]/50 shrink-0"
      style={{
        width: size,
        height: size,
        backgroundImage: `url(${src})`,
        backgroundSize: `${64 * scale}px ${64 * scale}px`,
        backgroundPosition: `-${8 * scale}px -${8 * scale}px`,
        backgroundRepeat: 'no-repeat',
        imageRendering: 'pixelated',
      }}
    />
  );
}

interface CraftingRecipeCardProps {
  title: string;
  subtitle: string;
  pattern: Array<McItemId | null>; // 9 entries (3x3)
  output: McItemId;
  count?: number;
  note?: string;
}

/** Authentic Minecraft beveled Crafting Table GUI widget (`#C6C6C6` panel, `#8B8B8B` recessed slots). */
export function CraftingRecipeCard({
  title,
  subtitle,
  pattern,
  output,
  count = 1,
  note,
}: CraftingRecipeCardProps) {
  const [hovered, setHovered] = useState<McItemId | null>(null);

  return (
    <div
      className="rounded-md p-3.5 space-y-2.5"
      style={{
        backgroundColor: '#C6C6C6',
        boxShadow: 'inset 2px 2px 0 #FFFFFF, inset -2px -2px 0 #555555, 0 2px 0 #3A342A',
      }}
    >
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="font-mono-num text-[13px] font-bold text-[#2F2F2F] leading-tight">
            {title}
          </p>
          <p className="text-[11px] text-[#4E4E4E] leading-tight mt-0.5">{subtitle}</p>
        </div>
        {hovered && (
          <span className="px-1.5 py-0.5 text-[10px] font-mono-num font-semibold bg-[#1B1328] text-[#FBF2FF] border border-[#512F8A] rounded-sm whitespace-nowrap">
            {MC_ITEM_LABELS[hovered]}
          </span>
        )}
      </div>

      {/* 3x3 Crafting Grid -> Arrow -> Output Slot */}
      <div className="flex items-center justify-between gap-2">
        <div className="grid grid-cols-3 gap-0.5">
          {pattern.map((item, idx) => (
            <div
              key={idx}
              onMouseEnter={() => item && setHovered(item)}
              onMouseLeave={() => setHovered(null)}
              title={item ? MC_ITEM_LABELS[item] : 'Empty slot'}
              className="w-10 h-10 flex items-center justify-center transition-colors hover:brightness-110"
              style={{
                backgroundColor: '#8B8B8B',
                boxShadow: 'inset 2px 2px 0 #373737, inset -2px -2px 0 #FFFFFF',
              }}
            >
              {item && <MinecraftItemSprite item={item} size={30} />}
            </div>
          ))}
        </div>

        {/* Classic Minecraft Crafting Arrow */}
        <svg viewBox="0 0 24 16" width={28} height={18} className="shrink-0" aria-hidden="true">
          <path d="M2 6h12V2l8 6-8 6v-4H2V6z" fill="#6F6F6F" />
          <path d="M2 6h12v1H2V6z" fill="#8E8E8E" />
        </svg>

        {/* Big Output Slot */}
        <div
          onMouseEnter={() => setHovered(output)}
          onMouseLeave={() => setHovered(null)}
          title={`${MC_ITEM_LABELS[output]} ×${count}`}
          className="relative w-14 h-14 flex items-center justify-center shrink-0 hover:brightness-110"
          style={{
            backgroundColor: '#8B8B8B',
            boxShadow: 'inset 2px 2px 0 #373737, inset -2px -2px 0 #FFFFFF',
          }}
        >
          <MinecraftItemSprite item={output} size={38} />
          {count > 1 && (
            <span className="absolute bottom-0.5 right-1 font-mono-num text-xs font-bold text-white drop-shadow">
              {count}
            </span>
          )}
        </div>
      </div>

      {/* Ingredient Summary */}
      <div className="flex flex-wrap gap-x-3 gap-y-1 text-[10.5px] font-mono-num text-[#3D3D3D] pt-0.5">
        {Array.from(new Set(pattern.filter((p): p is McItemId => Boolean(p)))).map((id) => {
          const qty = pattern.filter((x) => x === id).length;
          return (
            <span key={id} className="whitespace-nowrap">
              {qty}× {MC_ITEM_LABELS[id]}
            </span>
          );
        })}
      </div>
      {note && <p className="text-[10.5px] text-[#3F3A32] leading-snug">{note}</p>}
    </div>
  );
}
