import {
  SHIELD_PROFILES,
  TIER_COLORS,
  TIER_ROMAN,
  canEquipInSlot,
  getEquipDesc,
  getEquipDisplayPower,
  getEquipName,
  getEquipWeightClass,
} from '../game/equipment';
import type { EquipItem, GroundLootSnapshot, Language } from '../game/types';
import { ItemPixelIcon } from './ItemPixelIcon';

interface LootCompareCardProps {
  lang: Language;
  nearbyLoot: GroundLootSnapshot;
  slots: [EquipItem, EquipItem | null];
  expanded: boolean;
  onEquipSlot: (slotIndex: 0 | 1) => void;
  onDismiss: () => void;
}

export function LootCompareCard({
  lang,
  nearbyLoot,
  slots,
  expanded,
  onEquipSlot,
  onDismiss,
}: LootCompareCardProps) {
  const isAr = lang === 'ar';
  const incoming = nearbyLoot.item;
  const tierStyle = TIER_COLORS[incoming.tier];
  const incomingPower = getEquipDisplayPower(incoming);
  const weightClass = getEquipWeightClass(incoming);

  const weightLabel =
    incoming.kind === 'shield'
      ? isAr
        ? 'درع دفاعي'
        : 'Shield'
      : weightClass === 'light'
        ? isAr
          ? 'خفيف · سريع'
          : 'Light · Fast'
        : weightClass === 'balanced'
          ? isAr
            ? 'متوسط · متوازن'
            : 'Balanced'
          : isAr
            ? 'ثقيل · كاسر دروع'
            : 'Heavy · Guard Break';

  const canSlot1 = canEquipInSlot(slots, 0, incoming);
  const canSlot2 = canEquipInSlot(slots, 1, incoming);

  const renderSlotButton = (slotIdx: 0 | 1, allowed: boolean) => {
    const equipped = slots[slotIdx];
    const eqPower = equipped ? getEquipDisplayPower(equipped) : 0;
    const comparable = equipped && equipped.kind === incoming.kind;
    const diff = comparable ? incomingPower - eqPower : null;

    return (
      <button
        key={slotIdx}
        type="button"
        disabled={!allowed}
        onPointerDown={(e) => {
          e.stopPropagation();
          if (allowed) onEquipSlot(slotIdx);
        }}
        className={`flex-1 min-w-0 px-2.5 py-2 border-2 text-left transition-colors cursor-pointer touch-none disabled:opacity-45 disabled:cursor-not-allowed ${
          allowed
            ? expanded
              ? 'border-amber-300 bg-[#251b38] hover:bg-[#33244c]'
              : 'border-[#5a4b7a] bg-[#1a132a] hover:border-amber-300'
            : 'border-rose-900/70 bg-[#1a0d16]'
        }`}
      >
        <div className="flex items-center justify-between gap-1 text-[10px] font-mono-num">
          <span className="font-bold text-amber-300">
            [{slotIdx + 1}] {isAr ? `الخانة ${slotIdx + 1}` : `Slot ${slotIdx + 1}`}
          </span>
          {diff !== null && allowed && (
            <span
              className={`font-bold tabular-nums ${
                diff > 0 ? 'text-emerald-400' : diff < 0 ? 'text-rose-400' : 'text-[#9e92b5]'
              }`}
            >
              {diff > 0 ? `+${diff}` : diff < 0 ? `${diff}` : '='}
            </span>
          )}
        </div>

        <div className="mt-1 flex items-center gap-1.5 min-w-0">
          <ItemPixelIcon item={equipped} className="w-5 h-5" />
          <div className="min-w-0 flex-1">
            <div className="text-[11px] font-semibold text-[#e8dff2] truncate">
              {!allowed
                ? isAr
                  ? 'لا يمكن درعان معاً'
                  : 'Need 1 Weapon'
                : equipped
                  ? `${getEquipName(equipped, lang)} ${TIER_ROMAN[equipped.tier]}`
                  : isAr
                    ? 'خانة فارغة'
                    : 'Empty Slot'}
            </div>
            {allowed && equipped && (
              <div className="text-[9px] font-mono-num tabular-nums text-[#a69bb8]">
                {equipped.kind === 'weapon'
                  ? `${isAr ? 'ضرر' : 'DMG'} ${eqPower}`
                  : `${isAr ? 'رد' : 'CTR'} ${eqPower}`}
              </div>
            )}
          </div>
        </div>
      </button>
    );
  };

  return (
    <div
      dir={isAr ? 'rtl' : 'ltr'}
      className="self-center w-full max-w-[360px] pointer-events-auto"
    >
      <div
        className="bg-[#120d1e]/96 border-2 p-2.5 pixel-frame shadow-[0_14px_34px_rgba(0,0,0,0.82)]"
        style={{ borderColor: tierStyle.border }}
      >
        {/* Incoming Item Header */}
        <div className="flex items-center gap-2.5">
          <div
            className="w-10 h-10 flex items-center justify-center border-2 bg-[#0a0712] shrink-0"
            style={{ borderColor: tierStyle.border }}
          >
            <ItemPixelIcon item={incoming} className="w-8 h-8" />
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-2">
              <span className="font-bold text-xs sm:text-sm text-[#f8fafc] truncate">
                {getEquipName(incoming, lang)}
              </span>
              <span
                className="font-pixel text-xs font-bold shrink-0"
                style={{ color: tierStyle.text }}
              >
                {TIER_ROMAN[incoming.tier]}
              </span>
            </div>

            <div className="mt-0.5 flex items-center justify-between gap-2 text-[10px] font-mono-num">
              <span className="text-[#b8accf]">{weightLabel}</span>
              <span className="font-bold tabular-nums text-amber-200">
                {incoming.kind === 'weapon'
                  ? `${isAr ? 'الضرر' : 'DMG'}: ${incomingPower}`
                  : `${isAr ? 'رد الصد' : 'COUNTER'}: ${incomingPower}`}
              </span>
            </div>
          </div>
        </div>

        {/* Shield Secondary Stats or Weapon Trait */}
        <p className="mt-1.5 text-[11px] text-[#c7bddb] leading-snug">
          {getEquipDesc(incoming, lang)}
          {incoming.kind === 'shield' && incoming.shield && (
            <span className="font-mono-num text-sky-300 mx-1.5">
              ({Math.round(SHIELD_PROFILES[incoming.shield].parryWindowSec * 1000)}ms
              {SHIELD_PROFILES[incoming.shield].blockReduction > 0
                ? ` · ${Math.round(SHIELD_PROFILES[incoming.shield].blockReduction * 100)}% BLK`
                : ''}
              )
            </span>
          )}
        </p>

        {/* Slot 1 / Slot 2 Comparison & Replace Actions */}
        <div dir="ltr" className="mt-2 flex items-stretch gap-2">
          {renderSlotButton(0, canSlot1)}
          {renderSlotButton(1, canSlot2)}
        </div>

        {/* Footer Controls Hint */}
        <div className="mt-1.5 flex items-center justify-between gap-2 text-[10px] font-mono-num text-[#9e92b5]">
          <span>
            {isAr
              ? 'اضغط 1 أو 2 للاستبدال الفوري · E للتبديل'
              : 'Press [1] or [2] to Equip · [E] Quick-Swap'}
          </span>
          {expanded && (
            <button
              type="button"
              onPointerDown={(e) => {
                e.stopPropagation();
                onDismiss();
              }}
              className="px-1.5 py-0.5 border border-[#4a3e66] text-[#d5cbe8] hover:border-amber-300 cursor-pointer"
            >
              Esc
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
