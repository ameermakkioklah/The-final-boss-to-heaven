import { Gamepad2, Keyboard, Smartphone, X } from 'lucide-react';
import { sound } from '../game/sound';
import type { Language } from '../game/types';

export type ControlsTabId = 'keyboard' | 'playstation' | 'xbox' | 'touch';

export const CONTROLS_TABS: ControlsTabId[] = ['keyboard', 'playstation', 'xbox', 'touch'];

interface ControlsModalProps {
  open: boolean;
  lang: Language;
  activeTab: ControlsTabId;
  onChangeTab: (tab: ControlsTabId) => void;
  onClose: () => void;
}

interface ControlBindingRow {
  actionEn: string;
  actionAr: string;
  noteEn?: string;
  noteAr?: string;
  keys: {
    keyboard: string[];
    playstation: string[];
    xbox: string[];
    touch: string[];
  };
}

const CONTROL_ROWS: ControlBindingRow[] = [
  {
    actionEn: 'Move Left / Right',
    actionAr: 'الحركة يميناً ويساراً',
    keys: {
      keyboard: ['A / D', '← / →'],
      playstation: ['L-Stick', 'D-Pad ◀ ▶'],
      xbox: ['L-Stick', 'D-Pad ◀ ▶'],
      touch: ['Left D-Pad'],
    },
  },
  {
    actionEn: 'Jump / Double Jump',
    actionAr: 'قفز / قفز مزدوج',
    noteEn: 'Triple jump unlocks in Wyvern Phase 2',
    noteAr: 'القفز الثلاثي يُفتح في المرحلة الثانية للتنين',
    keys: {
      keyboard: ['W', 'Space', '↑'],
      playstation: ['✕ Cross'],
      xbox: ['A'],
      touch: ['Jump Button'],
    },
  },
  {
    actionEn: 'Drop / Dive Slam',
    actionAr: 'نزول / ضربة انقضاض',
    noteEn: 'Drop through ledges or slam mid-air',
    noteAr: 'النزول عبر المنصات أو الانقضاض من الهواء',
    keys: {
      keyboard: ['S', '↓'],
      playstation: ['L-Stick ↓', 'D-Pad ▼'],
      xbox: ['L-Stick ↓', 'D-Pad ▼'],
      touch: ['Slam / Down'],
    },
  },
  {
    actionEn: 'Slot 1 (Primary Weapon)',
    actionAr: 'الخانة 1 (السلاح الأساسي)',
    noteEn: '3-hit weighted combo with timing window',
    noteAr: 'كومبو من 3 ضربات بوزن وتوقيت دقيق',
    keys: {
      keyboard: ['Left Click', 'J', 'F / Z'],
      playstation: ['□ Square', 'R1'],
      xbox: ['X', 'RB'],
      touch: ['Attack Pad'],
    },
  },
  {
    actionEn: 'Slot 2 (Shield / 2nd Weapon)',
    actionAr: 'الخانة 2 (درع أو سلاح ثانٍ)',
    noteEn: 'Parry/Block with Shield or swing 2nd Weapon',
    noteAr: 'صدّ وحماية بالدرع أو هجوم بالسلاح الثاني',
    keys: {
      keyboard: ['Right Click', 'Q'],
      playstation: ['L1', 'L2'],
      xbox: ['LB', 'LT'],
      touch: ['Slot 2 Pad'],
    },
  },
  {
    actionEn: 'Equip Ground Loot (Slot 1 / 2)',
    actionAr: 'تجهيز الغنائم (خانة 1 / 2)',
    noteEn: 'Swap nearby weapon or shield into Slot 1 or 2',
    noteAr: 'استبدل السلاح أو الدرع القريب في الخانة 1 أو 2',
    keys: {
      keyboard: ['1 / 2', 'E'],
      playstation: ['△ + □ / L1'],
      xbox: ['Y + X / LB'],
      touch: ['Tap Slot 1 / 2'],
    },
  },
  {
    actionEn: 'Dodge Roll',
    actionAr: 'دحرجة تفادي',
    noteEn: 'Grants brief invulnerability frames',
    noteAr: 'تمنح لحظات مناعة ضد الهجمات',
    keys: {
      keyboard: ['Shift', 'L', 'X'],
      playstation: ['○ Circle'],
      xbox: ['B'],
      touch: ['Roll Pad'],
    },
  },
  {
    actionEn: 'Open Chest / Interact / Gate',
    actionAr: 'فتح صندوق / تفاعل / بوابة',
    noteEn: 'Chests, ground loot, shrines & Ascent Gate',
    noteAr: 'الصناديق، الغنائم، المزارات، وبوابة الصعود',
    keys: {
      keyboard: ['E'],
      playstation: ['△ Triangle'],
      xbox: ['Y'],
      touch: ['Interact Pad'],
    },
  },
  {
    actionEn: 'Heal Flask',
    actionAr: 'قارورة العلاج',
    noteEn: '5 charges per stage (+rare blood relics)',
    noteAr: '5 شحنات لكل مرحلة (+قوارير نادرة)',
    keys: {
      keyboard: ['H', 'K'],
      playstation: ['R2', 'D-Pad ▲'],
      xbox: ['RT', 'D-Pad ▲'],
      touch: ['Heal Pad'],
    },
  },
  {
    actionEn: 'Pause / Mute Audio',
    actionAr: 'إيقاف مؤقت / كتم الصوت',
    keys: {
      keyboard: ['Esc', 'M'],
      playstation: ['Options'],
      xbox: ['Menu'],
      touch: ['Top Pause Icon'],
    },
  },
];

export function ControlsModal({
  open,
  lang,
  activeTab,
  onChangeTab,
  onClose,
}: ControlsModalProps) {
  if (!open) return null;
  const isAr = lang === 'ar';

  const tabMeta: { id: ControlsTabId; label: string; icon: 'kb' | 'pad' | 'touch' }[] = [
    { id: 'keyboard', label: isAr ? 'لوحة المفاتيح' : 'Keyboard', icon: 'kb' },
    { id: 'playstation', label: 'PlayStation', icon: 'pad' },
    { id: 'xbox', label: 'Xbox', icon: 'pad' },
    { id: 'touch', label: isAr ? 'اللمس' : 'Touch', icon: 'touch' },
  ];

  return (
    <div
      dir={isAr ? 'rtl' : 'ltr'}
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#06040b]/84 backdrop-blur-[2px] p-3 sm:p-6"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          sound.playMenuBack();
          onClose();
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={isAr ? 'التحكم' : 'Controls'}
        className="w-full max-w-2xl max-h-[88dvh] flex flex-col gothic-panel border border-[#524370] pixel-frame overflow-hidden"
      >
        {/* Header */}
        <div className="px-5 py-4 flex items-center justify-between gap-3 border-b border-[#2e2542]">
          <div>
            <h2 className="font-pixel text-base sm:text-lg tracking-wider text-amber-200">
              {isAr ? 'دليل التحكم' : 'CONTROLS'}
            </h2>
            <p className="mt-0.5 text-xs text-[#a69bb8]">
              {isAr
                ? 'استخدم ← / → للتبديل بين أجهزة التحكم · Esc للإغلاق'
                : 'Use ← / → to switch tabs · Esc or Back to close'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              sound.playMenuBack();
              onClose();
            }}
            aria-label={isAr ? 'إغلاق' : 'Close'}
            className="h-10 w-10 flex items-center justify-center border border-[#473b61] bg-[#181226] hover:border-amber-400 text-[#e8dff2] transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Device Tabs */}
        <div
          role="tablist"
          className="px-5 pt-3 pb-2 flex items-center gap-1.5 overflow-x-auto border-b border-[#251e36]"
        >
          {tabMeta.map((tab) => {
            const active = tab.id === activeTab;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  sound.playMenuMove();
                  onChangeTab(tab.id);
                }}
                className={`h-10 px-3.5 text-xs sm:text-sm font-semibold flex items-center gap-2 border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'border-amber-400/90 bg-[#261c38] text-amber-200'
                    : 'border-[#332948] bg-[#130f1e] text-[#a69bb8] hover:text-[#f2ebe0] hover:border-[#514270]'
                }`}
              >
                {tab.icon === 'kb' ? (
                  <Keyboard className="w-3.5 h-3.5 shrink-0" />
                ) : tab.icon === 'touch' ? (
                  <Smartphone className="w-3.5 h-3.5 shrink-0" />
                ) : (
                  <Gamepad2 className="w-3.5 h-3.5 shrink-0" />
                )}
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Bindings Grid */}
        <div className="flex-1 overflow-y-auto custom-scroll px-5 py-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1">
            {CONTROL_ROWS.map((row) => {
              const badges = row.keys[activeTab];
              return (
                <div
                  key={row.actionEn}
                  className="py-2.5 border-b border-[#241d34] flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-[#f2ebe0] leading-snug">
                      {isAr ? row.actionAr : row.actionEn}
                    </div>
                    {(row.noteEn || row.noteAr) && (
                      <div className="text-[11px] text-[#9c90b2] leading-snug mt-0.5">
                        {isAr ? row.noteAr : row.noteEn}
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5 flex-wrap justify-end shrink-0">
                    {badges.map((badge) => (
                      <kbd
                        key={badge}
                        className={`px-2 py-1 text-[11px] font-mono-num font-semibold border whitespace-nowrap ${
                          activeTab === 'playstation'
                            ? 'border-sky-400/50 bg-[#121c30] text-sky-200'
                            : activeTab === 'xbox'
                              ? 'border-emerald-400/50 bg-[#10241c] text-emerald-200'
                              : activeTab === 'touch'
                                ? 'border-purple-400/50 bg-[#201432] text-purple-200'
                                : 'border-[#5a4b7a] bg-[#1b152b] text-amber-100 shadow-[inset_0_-2px_0_rgba(0,0,0,0.45)]'
                        }`}
                      >
                        {badge}
                      </kbd>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t border-[#2a213d] flex items-center justify-between gap-3 bg-[#0c0914]/70">
          <span className="text-[11px] font-mono-num text-[#9e92b5]">
            {isAr
              ? 'تدعم اللعبة أيدي PlayStation و Xbox تلقائياً عند التوصيل'
              : 'PlayStation & Xbox controllers work plug-and-play'}
          </span>
          <button
            type="button"
            onClick={() => {
              sound.playMenuBack();
              onClose();
            }}
            className="h-10 px-5 border border-amber-400/75 bg-[#251a33] hover:bg-[#332446] text-amber-100 text-xs sm:text-sm font-semibold cursor-pointer whitespace-nowrap"
          >
            {isAr ? 'رجوع' : 'Back'}
          </button>
        </div>
      </div>
    </div>
  );
}
