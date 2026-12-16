import {
  TIER_COLORS,
  TIER_ROMAN,
  getEquipDisplayPower,
  getEquipName,
} from '../game/equipment';
import type { ConnectedControllerInfo } from '../game/gamepad';
import type { EquipItem, Language } from '../game/types';
import { ItemPixelIcon } from './ItemPixelIcon';

interface EquipmentHudProps {
  lang: Language;
  slots: [EquipItem, EquipItem | null];
  activeAttackSlot: 0 | 1;
  slotCooldowns: [number, number];
  comboStep: number;
  connectedController: ConnectedControllerInfo | null;
  onTriggerSlot1: () => void;
  onTriggerSlot2: () => void;
}

export function EquipmentHud({
  lang,
  slots,
  activeAttackSlot,
  slotCooldowns,
  comboStep,
  connectedController,
  onTriggerSlot1,
  onTriggerSlot2,
}: EquipmentHudProps) {
  const isAr = lang === 'ar';

  const slotBindings: [string, string] = connectedController
    ? connectedController.family === 'playstation'
      ? ['□ / R1', 'L1 / L2']
      : ['X / RB', 'LB / LT']
    : ['LMB · J', 'RMB · Q'];

  const renderSlot = (slotIdx: 0 | 1) => {
    const item = slots[slotIdx];
    const cd = slotCooldowns[slotIdx];
    const isActiveWeapon = item?.kind === 'weapon' && activeAttackSlot === slotIdx;
    const tierStyle = item ? TIER_COLORS[item.tier] : null;
    const label = item ? getEquipName(item, lang) : isAr ? 'فارغ' : 'Empty';
    const power = item ? getEquipDisplayPower(item) : 0;

    return (
      <button
        key={slotIdx}
        type="button"
        onPointerDown={(e) => {
          e.stopPropagation();
          if (slotIdx === 0) onTriggerSlot1();
          else onTriggerSlot2();
        }}
        className={`relative w-[132px] sm:w-[148px] px-2 py-1.5 bg-[#120e1e]/94 border-2 pixel-frame text-left transition-transform duration-100 active:translate-y-0.5 cursor-pointer touch-none overflow-hidden ${
          isActiveWeapon
            ? 'shadow-[0_0_12px_rgba(251,191,36,0.28)]'
            : ''
        }`}
        style={{
          borderColor:
            isActiveWeapon && item
              ? '#fbbf24'
              : tierStyle
                ? tierStyle.border
                : '#3f3557',
        }}
      >
        {/* Sleek bottom-to-top vertical cooldown sweep (never obscures item name) */}
        {cd > 0 && (
          <div
            aria-hidden="true"
            className="absolute inset-x-0 bottom-0 bg-[#06040d]/58 border-t border-amber-300/65 pointer-events-none z-10 transition-[height] duration-75"
            style={{
              height: `${Math.min(100, Math.max(12, Math.round((cd / (item?.kind === 'shield' ? 0.72 : 0.45)) * 100)))}%`,
            }}
          />
        )}

        <div className="relative z-20 flex items-center justify-between gap-1 text-[9px] font-mono-num uppercase tracking-wider text-[#a69bb8]">
          <span>{slotIdx === 0 ? 'SLOT 1' : 'SLOT 2'}</span>
          {cd > 0 ? (
            <span className="px-1 bg-[#140c24]/95 border border-amber-300/80 text-amber-200 font-bold tabular-nums leading-tight">
              {cd.toFixed(1)}s
            </span>
          ) : (
            <span className="text-amber-200/90 font-semibold">{slotBindings[slotIdx]}</span>
          )}
        </div>

        <div className="mt-1 flex items-center gap-2 min-w-0">
          <div
            className="w-8 h-8 flex items-center justify-center border bg-[#0b0814] shrink-0"
            style={{ borderColor: tierStyle ? tierStyle.border : '#332948' }}
          >
            <ItemPixelIcon item={item} className="w-6 h-6" />
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-1">
              <span className="text-[11px] font-bold text-[#f4efe6] truncate leading-tight">
                {label}
              </span>
              {item && tierStyle && (
                <span
                  className="font-pixel text-[10px] font-bold shrink-0"
                  style={{ color: tierStyle.text }}
                >
                  {TIER_ROMAN[item.tier]}
                </span>
              )}
            </div>

            <div className="mt-0.5 flex items-center justify-between gap-1 text-[10px] font-mono-num tabular-nums">
              {item ? (
                <>
                  <span className="text-[#a69bb8]">
                    {item.kind === 'weapon'
                      ? isAr
                        ? `ضرر ${power}`
                        : `DMG ${power}`
                      : isAr
                        ? `رد ${power}`
                        : `CTR ${power}`}
                  </span>
                  {item.kind === 'weapon' && isActiveWeapon && comboStep > 0 && (
                    <span className="text-amber-300 font-bold">{comboStep}/3</span>
                  )}
                  {item.kind === 'shield' && (
                    <span className="text-sky-300 font-semibold">
                      {isAr ? 'درع' : 'SHD'}
                    </span>
                  )}
                </>
              ) : (
                <span className="text-[#6d6185]">{isAr ? 'التقط عتاداً' : 'Find loot'}</span>
              )}
            </div>
          </div>
        </div>
      </button>
    );
  };

  return (
    <div dir="ltr" className="flex items-end gap-1.5 sm:gap-2 pointer-events-auto">
      {renderSlot(0)}
      {renderSlot(1)}
    </div>
  );
}
