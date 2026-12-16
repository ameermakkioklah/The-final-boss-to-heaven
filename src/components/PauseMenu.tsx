import { sound } from '../game/sound';
import type { Language } from '../game/types';

export type PauseMenuActionId =
  | 'resume'
  | 'controls'
  | 'settings'
  | 'continue_final_boss'
  | 'return_zone1'
  | 'restart'
  | 'replay_intro'
  | 'main_menu';

export interface PauseMenuOption {
  id: PauseMenuActionId;
  label: string;
  accent?: 'gold' | 'teal' | 'default';
}

export function getPauseMenuOptions(
  lang: Language,
  stage: 1 | 2,
  zone2CheckpointUnlocked: boolean,
): PauseMenuOption[] {
  const isAr = lang === 'ar';
  const items: PauseMenuOption[] = [
    { id: 'resume', label: isAr ? 'استئناف' : 'RESUME', accent: 'gold' },
    { id: 'controls', label: isAr ? 'التحكم' : 'CONTROLS' },
    { id: 'settings', label: isAr ? 'الإعدادات' : 'SETTINGS' },
  ];

  if (stage === 1 && zone2CheckpointUnlocked) {
    items.push({
      id: 'continue_final_boss',
      label: isAr ? 'متابعة إلى التنين (نقطة الحفظ)' : 'CONTINUE — FINAL BOSS',
      accent: 'gold',
    });
  }

  if (stage === 2) {
    items.push({
      id: 'return_zone1',
      label: isAr ? 'العودة للمنطقة الأولى' : 'RETURN TO ZONE 1',
      accent: 'teal',
    });
  }

  items.push({
    id: 'restart',
    label:
      stage === 1
        ? isAr
          ? 'إعادة المنطقة الأولى'
          : 'RESTART ZONE 1'
        : isAr
          ? 'إعادة قتال التنين'
          : 'RESTART FINAL BOSS',
  });

  if (stage === 2) {
    items.push({
      id: 'replay_intro',
      label: isAr ? 'إعادة مشهد البداية' : 'REPLAY INTRO',
    });
  }

  items.push({
    id: 'main_menu',
    label: isAr ? 'القائمة الرئيسية' : 'MAIN MENU',
  });

  return items;
}

interface PauseMenuProps {
  lang: Language;
  stage: 1 | 2;
  zone2CheckpointUnlocked: boolean;
  selectedIndex: number;
  onSelectIndex: (idx: number) => void;
  onTriggerAction: (action: PauseMenuActionId) => void;
}

function PixelPauseCursor({ flip = false }: { flip?: boolean }) {
  return (
    <svg
      viewBox="0 0 12 10"
      className={`w-3 h-2.5 pixelated shrink-0 ${flip ? 'scale-x-[-1]' : ''}`}
      aria-hidden="true"
    >
      <rect x="1" y="4" width="3" height="2" fill="#f59e0b" />
      <rect x="4" y="2" width="2" height="6" fill="#fde68a" />
      <rect x="6" y="3" width="3" height="4" fill="#fffbeb" />
      <rect x="9" y="4" width="2" height="2" fill="#ffffff" />
    </svg>
  );
}

export function PauseMenu({
  lang,
  stage,
  zone2CheckpointUnlocked,
  selectedIndex,
  onSelectIndex,
  onTriggerAction,
}: PauseMenuProps) {
  const isAr = lang === 'ar';
  const options = getPauseMenuOptions(lang, stage, zone2CheckpointUnlocked);

  return (
    <div
      dir={isAr ? 'rtl' : 'ltr'}
      className="absolute inset-0 z-30 flex items-center justify-center bg-[#06040b]/82 backdrop-blur-[2px] p-4"
    >
      <div className="w-full max-w-sm gothic-panel border border-[#524370] pixel-frame px-6 py-7 text-center">
        <h2 className="font-pixel text-xl sm:text-2xl tracking-[0.14em] text-amber-200 drop-shadow-[0_3px_0_#120916]">
          {isAr ? 'توقف مؤقت' : 'PAUSED'}
        </h2>
        <div className="mt-2.5 mx-auto w-36 gothic-divider" />
        <p className="mt-2 text-[11px] font-mono-num text-[#a69bb8]">
          {stage === 1
            ? isAr
              ? 'المنطقة 1 · السراديب الملعونة'
              : 'Zone 1 · The Cursed Depths'
            : isAr
              ? 'المنطقة 2 · الزعيم النهائي'
              : 'Zone 2 · Armored Wyvern'}
        </p>

        <nav
          aria-label={isAr ? 'قائمة الإيقاف المؤقت' : 'Pause Menu'}
          className="mt-5 flex flex-col items-stretch gap-1"
        >
          {options.map((item, idx) => {
            const isSelected = idx === selectedIndex;
            return (
              <button
                key={item.id}
                type="button"
                onMouseEnter={() => {
                  if (selectedIndex !== idx) {
                    onSelectIndex(idx);
                    sound.playMenuMove();
                  }
                }}
                onFocus={() => {
                  if (selectedIndex !== idx) {
                    onSelectIndex(idx);
                  }
                }}
                onClick={() => {
                  sound.playMenuConfirm();
                  onTriggerAction(item.id);
                }}
                className={`relative min-h-10 px-3 py-2 flex items-center justify-center gap-2.5 transition-colors duration-150 cursor-pointer outline-none ${
                  isSelected
                    ? 'bg-gradient-to-r from-transparent via-[#251b38]/90 to-transparent'
                    : 'bg-transparent hover:bg-gradient-to-r hover:from-transparent hover:via-[#1b142b]/65 hover:to-transparent'
                }`}
              >
                <span
                  aria-hidden="true"
                  className={`pointer-events-none absolute inset-x-5 bottom-0 h-[1px] transition-opacity duration-150 ${
                    isSelected ? 'opacity-100' : 'opacity-0'
                  } ${
                    item.accent === 'teal'
                      ? 'bg-gradient-to-r from-transparent via-teal-400 to-transparent'
                      : 'bg-gradient-to-r from-transparent via-amber-400/85 to-transparent'
                  }`}
                />

                <span
                  className={`transition-opacity duration-150 ${
                    isSelected ? 'opacity-100 menu-cursor-glide' : 'opacity-0'
                  }`}
                >
                  <PixelPauseCursor flip={isAr} />
                </span>

                <span
                  className={`font-pixel text-xs sm:text-sm tracking-[0.08em] whitespace-nowrap transition-colors duration-150 ${
                    isSelected
                      ? item.accent === 'gold'
                        ? 'text-amber-200'
                        : item.accent === 'teal'
                          ? 'text-teal-200'
                          : 'text-[#fff7e6]'
                      : item.accent === 'teal'
                        ? 'text-teal-300/80'
                        : 'text-[#beb1d1]/85'
                  }`}
                >
                  {item.label}
                </span>

                <span
                  className={`transition-opacity duration-150 ${
                    isSelected ? 'opacity-100 menu-cursor-glide' : 'opacity-0'
                  }`}
                >
                  <PixelPauseCursor flip={!isAr} />
                </span>
              </button>
            );
          })}
        </nav>

        <p className="mt-5 text-[11px] font-mono-num text-[#8f82a6]">
          {isAr ? '↑↓ تنقّل · Enter اختيار · Esc استئناف' : '↑↓ Navigate · Enter Select · Esc Resume'}
        </p>
      </div>
    </div>
  );
}
