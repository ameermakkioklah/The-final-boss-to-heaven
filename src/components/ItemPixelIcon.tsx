import type { EquipItem, ShieldType, WeaponType } from '../game/types';

interface ItemPixelIconProps {
  item: EquipItem | null;
  className?: string;
}

export function WeaponPixelSvg({
  weapon,
  className = 'w-7 h-7',
}: {
  weapon: WeaponType;
  className?: string;
}) {
  switch (weapon) {
    case 'katana':
      return (
        <svg viewBox="0 0 16 16" shapeRendering="crispEdges" className={`${className} pixelated shrink-0`} aria-hidden="true">
          <rect x="12" y="1" width="2" height="2" fill="#e0f2fe" />
          <rect x="10" y="3" width="3" height="2" fill="#bae6fd" />
          <rect x="8" y="5" width="3" height="2" fill="#7dd3fc" />
          <rect x="6" y="7" width="3" height="2" fill="#38bdf8" />
          <rect x="5" y="9" width="2" height="2" fill="#0284c7" />
          <rect x="4" y="10" width="4" height="1" fill="#fbbf24" />
          <rect x="3" y="11" width="2" height="2" fill="#991b1b" />
          <rect x="2" y="13" width="2" height="2" fill="#450a0a" />
        </svg>
      );
    case 'daggers':
      return (
        <svg viewBox="0 0 16 16" shapeRendering="crispEdges" className={`${className} pixelated shrink-0`} aria-hidden="true">
          <rect x="3" y="2" width="2" height="2" fill="#ccfbf1" />
          <rect x="4" y="4" width="2" height="3" fill="#5eead4" />
          <rect x="5" y="7" width="2" height="2" fill="#14b8a6" />
          <rect x="4" y="9" width="4" height="1" fill="#facc15" />
          <rect x="5" y="10" width="2" height="3" fill="#52525b" />
          <rect x="11" y="3" width="2" height="2" fill="#ccfbf1" />
          <rect x="10" y="5" width="2" height="3" fill="#2dd4bf" />
          <rect x="9" y="8" width="2" height="2" fill="#0d9488" />
          <rect x="8" y="10" width="4" height="1" fill="#facc15" />
          <rect x="9" y="11" width="2" height="3" fill="#3f3f46" />
        </svg>
      );
    case 'broadsword':
      return (
        <svg viewBox="0 0 16 16" shapeRendering="crispEdges" className={`${className} pixelated shrink-0`} aria-hidden="true">
          <rect x="11" y="1" width="3" height="3" fill="#f8fafc" />
          <rect x="9" y="3" width="3" height="3" fill="#e2e8f0" />
          <rect x="7" y="5" width="3" height="3" fill="#cbd5e1" />
          <rect x="5" y="7" width="3" height="3" fill="#94a3b8" />
          <rect x="3" y="8" width="6" height="2" fill="#f59e0b" />
          <rect x="3" y="10" width="2" height="3" fill="#78350f" />
          <rect x="2" y="12" width="2" height="2" fill="#fbbf24" />
        </svg>
      );
    case 'spear':
      return (
        <svg viewBox="0 0 16 16" shapeRendering="crispEdges" className={`${className} pixelated shrink-0`} aria-hidden="true">
          <rect x="12" y="1" width="3" height="2" fill="#fef08a" />
          <rect x="10" y="2" width="3" height="3" fill="#fde047" />
          <rect x="9" y="4" width="2" height="2" fill="#f59e0b" />
          <rect x="8" y="6" width="2" height="2" fill="#dc2626" />
          <rect x="6" y="8" width="2" height="2" fill="#92400e" />
          <rect x="4" y="10" width="2" height="2" fill="#78350f" />
          <rect x="2" y="12" width="2" height="2" fill="#78350f" />
          <rect x="1" y="14" width="2" height="1" fill="#451a03" />
        </svg>
      );
    case 'axe':
      return (
        <svg viewBox="0 0 16 16" shapeRendering="crispEdges" className={`${className} pixelated shrink-0`} aria-hidden="true">
          <rect x="7" y="1" width="5" height="2" fill="#fdba74" />
          <rect x="8" y="3" width="6" height="4" fill="#f97316" />
          <rect x="12" y="3" width="2" height="4" fill="#fff7ed" />
          <rect x="7" y="5" width="3" height="3" fill="#c2410c" />
          <rect x="6" y="7" width="2" height="2" fill="#92400e" />
          <rect x="4" y="9" width="2" height="2" fill="#78350f" />
          <rect x="2" y="11" width="2" height="3" fill="#451a03" />
        </svg>
      );
    case 'mace':
      return (
        <svg viewBox="0 0 16 16" shapeRendering="crispEdges" className={`${className} pixelated shrink-0`} aria-hidden="true">
          <rect x="10" y="1" width="2" height="2" fill="#f5d0fe" />
          <rect x="8" y="2" width="6" height="6" fill="#7e22ce" />
          <rect x="9" y="3" width="4" height="4" fill="#a855f7" />
          <rect x="13" y="4" width="2" height="2" fill="#f5d0fe" />
          <rect x="7" y="4" width="2" height="2" fill="#e9d5ff" />
          <rect x="10" y="7" width="2" height="2" fill="#e9d5ff" />
          <rect x="6" y="8" width="2" height="2" fill="#64748b" />
          <rect x="4" y="10" width="2" height="2" fill="#475569" />
          <rect x="2" y="12" width="2" height="2" fill="#334155" />
        </svg>
      );
  }
}

export function ShieldPixelSvg({
  shield,
  className = 'w-7 h-7',
}: {
  shield: ShieldType;
  className?: string;
}) {
  switch (shield) {
    case 'iron_buckler':
      return (
        <svg viewBox="0 0 16 16" shapeRendering="crispEdges" className={`${className} pixelated shrink-0`} aria-hidden="true">
          <rect x="4" y="2" width="8" height="12" fill="#475569" />
          <rect x="3" y="4" width="10" height="8" fill="#64748b" />
          <rect x="4" y="3" width="8" height="10" fill="#94a3b8" />
          <rect x="5" y="4" width="6" height="8" fill="#cbd5e1" />
          <rect x="7" y="6" width="2" height="4" fill="#38bdf8" />
          <rect x="6" y="7" width="4" height="2" fill="#7dd3fc" />
        </svg>
      );
    case 'spiked_shield':
      return (
        <svg viewBox="0 0 16 16" shapeRendering="crispEdges" className={`${className} pixelated shrink-0`} aria-hidden="true">
          <rect x="7" y="1" width="2" height="2" fill="#fda4af" />
          <rect x="2" y="6" width="2" height="2" fill="#fda4af" />
          <rect x="12" y="6" width="2" height="2" fill="#fda4af" />
          <rect x="4" y="3" width="8" height="9" fill="#881337" />
          <rect x="5" y="4" width="6" height="7" fill="#e11d48" />
          <rect x="5" y="11" width="6" height="2" fill="#9f1239" />
          <rect x="7" y="13" width="2" height="2" fill="#fda4af" />
          <rect x="7" y="6" width="2" height="3" fill="#fef08a" />
        </svg>
      );
    case 'obsidian_tower':
      return (
        <svg viewBox="0 0 16 16" shapeRendering="crispEdges" className={`${className} pixelated shrink-0`} aria-hidden="true">
          <rect x="3" y="1" width="10" height="14" fill="#1e1b4b" />
          <rect x="4" y="2" width="8" height="12" fill="#3b0764" />
          <rect x="5" y="3" width="6" height="10" fill="#581c87" />
          <rect x="4" y="2" width="8" height="1" fill="#c084fc" />
          <rect x="4" y="13" width="8" height="1" fill="#c084fc" />
          <rect x="7" y="4" width="2" height="8" fill="#e879f9" />
          <rect x="6" y="6" width="4" height="2" fill="#f5d0fe" />
        </svg>
      );
  }
}

export function ItemPixelIcon({ item, className = 'w-7 h-7' }: ItemPixelIconProps) {
  if (!item) {
    return (
      <div
        className={`${className} border border-dashed border-[#473d61] bg-[#0e0a17]/70 flex items-center justify-center text-[10px] font-mono-num text-[#6f648a]`}
      >
        --
      </div>
    );
  }
  if (item.kind === 'weapon' && item.weapon) {
    return <WeaponPixelSvg weapon={item.weapon} className={className} />;
  }
  if (item.kind === 'shield' && item.shield) {
    return <ShieldPixelSvg shield={item.shield} className={className} />;
  }
  return null;
}
