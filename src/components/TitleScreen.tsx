import { Code2, Globe, Maximize, Minimize, UserCheck } from 'lucide-react';
import type { ConnectedControllerInfo } from '../game/gamepad';
import { sound } from '../game/sound';
import type { Language } from '../game/types';
import type { ActivePlayerSession } from '../services/leaderboard';

export type TitleMenuActionId =
  | 'continue'
  | 'new_game'
  | 'controls'
  | 'settings'
  | 'leaderboard';

export interface TitleMenuOption {
  id: TitleMenuActionId;
  label: string;
  sublabel?: string;
  accent?: 'gold' | 'crimson' | 'default';
}

interface TitleScreenProps {
  lang: Language;
  zone2CheckpointUnlocked: boolean;
  selectedIndex: number;
  onSelectIndex: (idx: number) => void;
  onTriggerAction: (action: TitleMenuActionId) => void;
  activeSession: ActivePlayerSession | null;
  connectedController: ConnectedControllerInfo | null;
  isFullscreen: boolean;
  onOpenProfile: () => void;
  onToggleFullscreen: () => void;
  onOpenCodePanel: () => void;
}

const EMBER_MOTES = [
  { left: '12%', bottom: '8%', size: 3, dur: '6.8s', delay: '0s', color: '#fbbf24' },
  { left: '24%', bottom: '14%', size: 2, dur: '8.2s', delay: '1.3s', color: '#f97316' },
  { left: '38%', bottom: '6%', size: 2, dur: '7.4s', delay: '2.7s', color: '#ef4444' },
  { left: '61%', bottom: '10%', size: 3, dur: '6.4s', delay: '0.8s', color: '#fde68a' },
  { left: '74%', bottom: '16%', size: 2, dur: '7.9s', delay: '2.1s', color: '#f97316' },
  { left: '86%', bottom: '9%', size: 3, dur: '6.9s', delay: '3.4s', color: '#fbbf24' },
  { left: '19%', bottom: '22%', size: 2, dur: '9.1s', delay: '4.1s', color: '#fca5a5' },
  { left: '81%', bottom: '20%', size: 2, dur: '8.6s', delay: '1.7s', color: '#fde68a' },
];

export function getTitleMenuOptions(
  lang: Language,
  zone2CheckpointUnlocked: boolean,
): TitleMenuOption[] {
  const isAr = lang === 'ar';
  const items: TitleMenuOption[] = [];

  if (zone2CheckpointUnlocked) {
    items.push({
      id: 'continue',
      label: isAr ? 'متابعة' : 'CONTINUE',
      sublabel: isAr
        ? 'نقطة الحفظ: الزعيم النهائي — التنين المدرع'
        : 'Checkpoint: Zone 2 — Armored Wyvern',
      accent: 'gold',
    });
  }

  items.push(
    {
      id: 'new_game',
      label: isAr ? 'لعبة جديدة' : 'NEW GAME',
      sublabel: zone2CheckpointUnlocked
        ? isAr
          ? 'المنطقة الأولى: السراديب الملعونة'
          : 'Zone 1: The Cursed Depths'
        : undefined,
      accent: zone2CheckpointUnlocked ? 'default' : 'crimson',
    },
    {
      id: 'controls',
      label: isAr ? 'التحكم' : 'CONTROLS',
    },
    {
      id: 'settings',
      label: isAr ? 'الإعدادات' : 'SETTINGS',
    },
    {
      id: 'leaderboard',
      label: isAr ? 'الترتيب العالمي' : 'LEADERBOARD',
    },
  );

  return items;
}

function PixelEmblemCrest() {
  return (
    <svg
      viewBox="0 0 64 24"
      className="w-24 sm:w-28 h-9 sm:h-10 pixelated mx-auto drop-shadow-[0_3px_10px_rgba(245,158,11,0.35)]"
      aria-hidden="true"
    >
      {/* Etched Gothic Winged Sword Crest */}
      <rect x="30" y="1" width="4" height="2" fill="#fde68a" />
      <rect x="31" y="3" width="2" height="14" fill="#e2e8f0" />
      <rect x="30" y="5" width="1" height="9" fill="#94a3b8" />
      <rect x="26" y="13" width="12" height="2" fill="#d99b38" />
      <rect x="29" y="15" width="6" height="2" fill="#92400e" />
      <rect x="30" y="17" width="4" height="4" fill="#5c3c28" />
      <rect x="29" y="21" width="6" height="2" fill="#fbbf24" />
      {/* Left Crimson-Gold Wing Accent */}
      <rect x="14" y="10" width="10" height="2" fill="#991b1b" />
      <rect x="18" y="8" width="8" height="2" fill="#dc2626" />
      <rect x="22" y="6" width="5" height="2" fill="#f59e0b" />
      <rect x="8" y="12" width="8" height="1" fill="#7f1d1d" />
      {/* Right Crimson-Gold Wing Accent */}
      <rect x="40" y="10" width="10" height="2" fill="#991b1b" />
      <rect x="38" y="8" width="8" height="2" fill="#dc2626" />
      <rect x="37" y="6" width="5" height="2" fill="#f59e0b" />
      <rect x="48" y="12" width="8" height="1" fill="#7f1d1d" />
    </svg>
  );
}

function PixelSelectorBlade({ flip = false }: { flip?: boolean }) {
  return (
    <svg
      viewBox="0 0 12 10"
      className={`w-3.5 h-3 pixelated shrink-0 ${flip ? 'scale-x-[-1]' : ''}`}
      aria-hidden="true"
    >
      <rect x="1" y="4" width="3" height="2" fill="#f59e0b" />
      <rect x="4" y="2" width="2" height="6" fill="#fde68a" />
      <rect x="6" y="3" width="3" height="4" fill="#fffbeb" />
      <rect x="9" y="4" width="2" height="2" fill="#ffffff" />
    </svg>
  );
}

export function TitleScreen({
  lang,
  zone2CheckpointUnlocked,
  selectedIndex,
  onSelectIndex,
  onTriggerAction,
  activeSession,
  connectedController,
  isFullscreen,
  onOpenProfile,
  onToggleFullscreen,
  onOpenCodePanel,
}: TitleScreenProps) {
  const isAr = lang === 'ar';
  const options = getTitleMenuOptions(lang, zone2CheckpointUnlocked);

  const navHint = connectedController
    ? connectedController.family === 'playstation'
      ? isAr
        ? '↑↓ تنقّل · ✕ اختيار · ○ رجوع'
        : '↑↓ Navigate · ✕ Select · ○ Back'
      : isAr
        ? '↑↓ تنقّل · A اختيار · B رجوع'
        : '↑↓ Navigate · A Select · B Back'
    : isAr
      ? 'W / S أو ↑↓ للتنقل · Enter للاختيار · الماوس أو يد التحكم'
      : 'W / S or ↑↓ Navigate · Enter Select · Mouse & Controller Ready';

  return (
    <div
      dir={isAr ? 'rtl' : 'ltr'}
      className="absolute inset-0 z-20 flex flex-col justify-between overflow-hidden title-vignette px-4 py-4 sm:px-7 sm:py-5"
    >
      {/* Subtle Torchlight Atmospheric Glows */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-24 left-[12%] w-80 h-80 rounded-full torch-aura"
        style={{
          background:
            'radial-gradient(circle, rgba(220, 68, 42, 0.22) 0%, rgba(180, 83, 9, 0.08) 46%, transparent 72%)',
        }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-20 right-[10%] w-96 h-96 rounded-full torch-aura"
        style={{
          animationDelay: '1.8s',
          background:
            'radial-gradient(circle, rgba(245, 158, 11, 0.16) 0%, rgba(153, 27, 27, 0.08) 48%, transparent 72%)',
        }}
      />

      {/* Drifting Foreground Ash & Ember Motes */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        {EMBER_MOTES.map((mote, i) => (
          <span
            key={i}
            className="ember-mote absolute block"
            style={
              {
                left: mote.left,
                bottom: mote.bottom,
                width: `${mote.size}px`,
                height: `${mote.size}px`,
                backgroundColor: mote.color,
                boxShadow: `0 0 6px ${mote.color}`,
                '--ember-dur': mote.dur,
                '--ember-delay': mote.delay,
              } as React.CSSProperties
            }
          />
        ))}
      </div>

      {/* Top Perimeter Bar: Compact Player Profile + Quiet Corner Icons */}
      <div className="relative z-10 flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => {
            sound.playMenuConfirm();
            onOpenProfile();
          }}
          className="group min-h-10 px-3 py-1.5 bg-[#0c0914]/78 hover:bg-[#171226]/92 border border-[#4a3c63]/70 hover:border-amber-400/80 transition-colors duration-150 flex items-center gap-2.5 cursor-pointer whitespace-nowrap shrink-0"
        >
          {activeSession?.mode === 'online' ? (
            <Globe className="w-4 h-4 text-sky-300 shrink-0" />
          ) : (
            <UserCheck className="w-4 h-4 text-amber-300 shrink-0" />
          )}
          <span className="text-xs sm:text-sm font-semibold text-[#f4efe6] max-w-[140px] truncate">
            {activeSession
              ? activeSession.playerName
              : isAr
                ? 'ملف اللاعب'
                : 'Player Profile'}
          </span>
          <span className="text-[11px] font-mono-num text-[#a69bb8] hidden sm:inline">
            ·{' '}
            {activeSession?.mode === 'online'
              ? isAr
                ? 'عالمي'
                : 'Online'
              : isAr
                ? 'محلي'
                : 'Local'}
          </span>
        </button>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              sound.playMenuConfirm();
              onOpenCodePanel();
            }}
            aria-label={isAr ? 'عرض كود C++' : 'View C++ Source'}
            title={isAr ? 'كود C++' : 'C++ Source Code'}
            className="h-10 w-10 flex items-center justify-center bg-[#0c0914]/78 hover:bg-[#171226]/92 border border-[#4a3c63]/70 hover:border-amber-400/80 text-[#c9bedc] hover:text-amber-200 transition-colors duration-150 cursor-pointer"
          >
            <Code2 className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={onToggleFullscreen}
            aria-label={
              isFullscreen
                ? isAr
                  ? 'خروج من ملء الشاشة'
                  : 'Exit Fullscreen'
                : isAr
                  ? 'ملء الشاشة'
                  : 'Fullscreen'
            }
            title={
              isFullscreen
                ? isAr
                  ? 'خروج من ملء الشاشة'
                  : 'Exit Fullscreen'
                : isAr
                  ? 'ملء الشاشة'
                  : 'Fullscreen'
            }
            className="h-10 w-10 flex items-center justify-center bg-[#0c0914]/78 hover:bg-[#171226]/92 border border-[#4a3c63]/70 hover:border-amber-400/80 text-[#c9bedc] hover:text-amber-200 transition-colors duration-150 cursor-pointer"
          >
            {isFullscreen ? (
              <Minimize className="w-4 h-4" />
            ) : (
              <Maximize className="w-4 h-4" />
            )}
          </button>
        </div>
      </div>

      {/* Center Stage: Iconic Title Emblem + Minimalist Vertical Game Menu */}
      <div className="relative z-10 flex flex-col items-center justify-center text-center my-auto py-2">
        <PixelEmblemCrest />

        <h1
          className="mt-2.5 font-pixel text-2xl sm:text-4xl md:text-5xl font-bold tracking-[0.06em] text-transparent bg-clip-text bg-gradient-to-b from-[#fffaf0] via-[#f6d794] to-[#c77d32] drop-shadow-[0_4px_0_#140a14] px-2 max-w-3xl leading-tight"
          style={{ textWrap: 'balance' }}
        >
          {isAr ? 'ذا فاينل بوس تو هافن' : 'THE FINAL BOSS TO HEAVEN'}
        </h1>

        <div className="mt-2.5 w-48 sm:w-72 gothic-divider" />

        <p className="mt-2 text-xs sm:text-sm tracking-[0.08em] text-[#d5c8e3]/90 drop-shadow-[0_2px_4px_rgba(0,0,0,0.85)]">
          {isAr
            ? 'اخترق السراديب الملعونة · واجه التنين المدرع'
            : 'ASCEND THE CURSED DEPTHS · VANQUISH THE WYVERN'}
        </p>

        {/* Vertical Indie Dark-Fantasy Game Menu */}
        <nav
          aria-label={isAr ? 'القائمة الرئيسية' : 'Main Menu'}
          className="mt-6 sm:mt-8 w-full max-w-[340px] flex flex-col items-stretch gap-1"
        >
          {options.map((item, idx) => {
            const isSelected = idx === selectedIndex;
            const isGoldAccent = item.accent === 'gold';
            const isCrimsonAccent = item.accent === 'crimson';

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
                className={`group relative min-h-11 px-4 py-2 flex flex-col items-center justify-center transition-all duration-150 cursor-pointer outline-none ${
                  isSelected
                    ? 'bg-gradient-to-r from-transparent via-[#1c142a]/85 to-transparent'
                    : 'bg-transparent hover:bg-gradient-to-r hover:from-transparent hover:via-[#161022]/60 hover:to-transparent'
                }`}
              >
                {/* Etched active glow hairline */}
                <span
                  aria-hidden="true"
                  className={`pointer-events-none absolute inset-x-6 bottom-0 h-[1px] transition-opacity duration-150 ${
                    isSelected ? 'opacity-100' : 'opacity-0'
                  } ${
                    isGoldAccent
                      ? 'bg-gradient-to-r from-transparent via-amber-300 to-transparent'
                      : isCrimsonAccent
                        ? 'bg-gradient-to-r from-transparent via-rose-400 to-transparent'
                        : 'bg-gradient-to-r from-transparent via-amber-400/80 to-transparent'
                  }`}
                />

                <div className="flex items-center justify-center gap-3">
                  <span
                    className={`transition-opacity duration-150 ${
                      isSelected ? 'opacity-100 menu-cursor-glide' : 'opacity-0'
                    }`}
                  >
                    <PixelSelectorBlade flip={isAr} />
                  </span>

                  <span
                    className={`font-pixel text-sm sm:text-base tracking-[0.1em] whitespace-nowrap transition-colors duration-150 drop-shadow-[0_2px_0_#0b0712] ${
                      isSelected
                        ? isGoldAccent
                          ? 'text-amber-200'
                          : isCrimsonAccent
                            ? 'text-[#ffede6]'
                            : 'text-[#fff7e6]'
                        : isGoldAccent
                          ? 'text-amber-300/85'
                          : 'text-[#c2b5d4]/85'
                    }`}
                  >
                    {item.label}
                  </span>

                  <span
                    className={`transition-opacity duration-150 ${
                      isSelected ? 'opacity-100 menu-cursor-glide' : 'opacity-0'
                    }`}
                  >
                    <PixelSelectorBlade flip={!isAr} />
                  </span>
                </div>

                {item.sublabel && (
                  <span
                    className={`mt-0.5 text-[11px] font-medium tracking-wide whitespace-nowrap transition-colors duration-150 ${
                      isSelected
                        ? isGoldAccent
                          ? 'text-amber-300/95'
                          : 'text-[#d8cbe8]'
                        : 'text-[#a295b5]/80'
                    }`}
                  >
                    {item.sublabel}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      {/* Quiet Single-Line Bottom Navigation Cue */}
      <div className="relative z-10 flex items-center justify-center">
        <p className="text-[11px] sm:text-xs font-mono-num text-[#bdb0cf]/85 tracking-wide text-center drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]">
          {navHint}
          {connectedController ? ` · ${connectedController.shortLabel}` : ''}
        </p>
      </div>
    </div>
  );
}
