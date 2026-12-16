import { useEffect, useState } from 'react';
import { Maximize, Minimize, RotateCcw, Volume2, VolumeX, X } from 'lucide-react';
import type {
  CameraViewMode,
  GameSettings,
  ScreenShakeLevel,
  TouchControlsMode,
} from '../game/settings';
import { sound } from '../game/sound';

interface SettingsModalProps {
  open: boolean;
  settings: GameSettings;
  isFullscreen: boolean;
  zone2CheckpointUnlocked: boolean;
  onUpdateSettings: (patch: Partial<GameSettings>) => void;
  onToggleFullscreen: () => void;
  onResetCheckpoint: () => void;
  onClose: () => void;
}

export function SettingsModal({
  open,
  settings,
  isFullscreen,
  zone2CheckpointUnlocked,
  onUpdateSettings,
  onToggleFullscreen,
  onResetCheckpoint,
  onClose,
}: SettingsModalProps) {
  const [confirmReset, setConfirmReset] = useState(false);

  useEffect(() => {
    if (!open) setConfirmReset(false);
  }, [open]);

  if (!open) return null;
  const isAr = settings.language === 'ar';

  const shakeOptions: { value: ScreenShakeLevel; labelEn: string; labelAr: string }[] = [
    { value: 'off', labelEn: 'Off', labelAr: 'إيقاف' },
    { value: 'normal', labelEn: 'Normal', labelAr: 'عادي' },
    { value: 'high', labelEn: 'High', labelAr: 'قوي' },
  ];

  const cameraOptions: { value: CameraViewMode; labelEn: string; labelAr: string }[] = [
    { value: 'normal', labelEn: 'Normal', labelAr: 'قياسي' },
    { value: 'wide', labelEn: 'Wide', labelAr: 'واسع' },
  ];

  const touchOptions: { value: TouchControlsMode; labelEn: string; labelAr: string }[] = [
    { value: 'auto', labelEn: 'Auto', labelAr: 'تلقائي' },
    { value: 'on', labelEn: 'On', labelAr: 'تشغيل' },
    { value: 'off', labelEn: 'Off', labelAr: 'إيقاف' },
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
        aria-label={isAr ? 'الإعدادات' : 'Settings'}
        className="w-full max-w-xl max-h-[88dvh] flex flex-col gothic-panel border border-[#524370] pixel-frame overflow-hidden"
      >
        {/* Header */}
        <div className="px-5 py-4 flex items-center justify-between gap-3 border-b border-[#2e2542]">
          <div>
            <h2 className="font-pixel text-base sm:text-lg tracking-wider text-amber-200">
              {isAr ? 'الإعدادات' : 'SETTINGS'}
            </h2>
            <p className="mt-0.5 text-xs text-[#a69bb8]">
              {isAr ? 'تُحفظ التغييرات تلقائياً' : 'All changes apply immediately and are saved'}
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

        {/* Settings Body */}
        <div className="flex-1 overflow-y-auto custom-scroll px-5 py-4 space-y-5">
          {/* AUDIO SECTION */}
          <section className="space-y-3.5">
            <div className="flex items-center justify-between">
              <h3 className="font-pixel text-xs tracking-[0.14em] uppercase text-amber-300/90">
                {isAr ? 'الصوت' : 'AUDIO'}
              </h3>
              <span className="text-[11px] font-mono-num text-[#9e92b5]">
                {settings.masterMuted
                  ? isAr
                    ? 'مكتوم'
                    : 'Muted'
                  : `${settings.musicVolume}% · ${settings.sfxVolume}%`}
              </span>
            </div>

            {/* Music Volume */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <label
                htmlFor="settings-music-vol"
                className="text-sm font-medium text-[#f2ebe0]"
              >
                {isAr ? 'مستوى الموسيقى' : 'Music Volume'}
              </label>
              <div className="flex items-center gap-3 sm:w-56">
                <input
                  id="settings-music-vol"
                  type="range"
                  min={0}
                  max={100}
                  step={5}
                  value={settings.musicVolume}
                  onChange={(e) =>
                    onUpdateSettings({ musicVolume: Number(e.target.value), masterMuted: false })
                  }
                  className="game-slider flex-1 cursor-pointer"
                />
                <span className="w-10 text-end text-xs font-mono-num text-amber-200">
                  {settings.musicVolume}%
                </span>
              </div>
            </div>

            {/* SFX Volume */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <label htmlFor="settings-sfx-vol" className="text-sm font-medium text-[#f2ebe0]">
                {isAr ? 'المؤثرات الصوتية' : 'SFX Volume'}
              </label>
              <div className="flex items-center gap-3 sm:w-56">
                <input
                  id="settings-sfx-vol"
                  type="range"
                  min={0}
                  max={100}
                  step={5}
                  value={settings.sfxVolume}
                  onChange={(e) => {
                    onUpdateSettings({ sfxVolume: Number(e.target.value), masterMuted: false });
                    sound.playMenuMove();
                  }}
                  className="game-slider flex-1 cursor-pointer"
                />
                <span className="w-10 text-end text-xs font-mono-num text-amber-200">
                  {settings.sfxVolume}%
                </span>
              </div>
            </div>

            {/* Voice / Dialogue & Master Mute Toggles */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
              <button
                type="button"
                role="switch"
                aria-checked={settings.voiceEnabled}
                onClick={() => {
                  sound.playMenuMove();
                  onUpdateSettings({ voiceEnabled: !settings.voiceEnabled });
                }}
                className={`h-10 px-3.5 border flex items-center justify-between gap-2 text-xs sm:text-sm font-medium transition-colors cursor-pointer ${
                  settings.voiceEnabled
                    ? 'border-amber-400/75 bg-[#231934] text-amber-100'
                    : 'border-[#352c4a] bg-[#130f1e] text-[#9f93b5]'
                }`}
              >
                <span>{isAr ? 'الحوارات والأصوات' : 'Voice & Dialogue'}</span>
                <span className="font-mono-num text-xs font-bold">
                  {settings.voiceEnabled ? (isAr ? 'مفعّل' : 'ON') : isAr ? 'متوقف' : 'OFF'}
                </span>
              </button>

              <button
                type="button"
                role="switch"
                aria-checked={settings.masterMuted}
                onClick={() => {
                  const nextMuted = !settings.masterMuted;
                  onUpdateSettings({ masterMuted: nextMuted });
                  if (!nextMuted) sound.playMenuMove();
                }}
                className={`h-10 px-3.5 border flex items-center justify-between gap-2 text-xs sm:text-sm font-medium transition-colors cursor-pointer ${
                  settings.masterMuted
                    ? 'border-rose-400/75 bg-[#2b1420] text-rose-200'
                    : 'border-[#352c4a] bg-[#130f1e] text-[#e8dff2]'
                }`}
              >
                <span className="flex items-center gap-2">
                  {settings.masterMuted ? (
                    <VolumeX className="w-4 h-4 text-rose-300" />
                  ) : (
                    <Volume2 className="w-4 h-4 text-amber-300" />
                  )}
                  <span>{isAr ? 'كتم شامل' : 'Master Mute'}</span>
                </span>
                <span className="font-mono-num text-xs font-bold">
                  {settings.masterMuted ? (isAr ? 'مكتوم' : 'MUTED') : isAr ? 'نشط' : 'ACTIVE'}
                </span>
              </button>
            </div>
          </section>

          <div className="gothic-divider" />

          {/* DISPLAY & GAMEPLAY SECTION */}
          <section className="space-y-3.5">
            <h3 className="font-pixel text-xs tracking-[0.14em] uppercase text-amber-300/90">
              {isAr ? 'العرض واللعب' : 'DISPLAY & GAMEPLAY'}
            </h3>

            {/* Screen Shake */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <span className="text-sm font-medium text-[#f2ebe0]">
                {isAr ? 'اهتزاز الشاشة' : 'Screen Shake'}
              </span>
              <div className="grid grid-cols-3 gap-1.5 sm:w-56">
                {shakeOptions.map((opt) => {
                  const active = settings.screenShake === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => {
                        sound.playMenuMove();
                        onUpdateSettings({ screenShake: opt.value });
                      }}
                      className={`h-10 px-2 border text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                        active
                          ? 'border-amber-400 bg-[#281d3a] text-amber-200'
                          : 'border-[#352c4a] bg-[#130f1e] text-[#a69bb8] hover:text-[#f2ebe0]'
                      }`}
                    >
                      {isAr ? opt.labelAr : opt.labelEn}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Camera View */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <span className="text-sm font-medium text-[#f2ebe0]">
                {isAr ? 'منظور الكاميرا' : 'Camera View'}
              </span>
              <div className="grid grid-cols-2 gap-1.5 sm:w-56">
                {cameraOptions.map((opt) => {
                  const active = settings.cameraView === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => {
                        sound.playMenuMove();
                        onUpdateSettings({ cameraView: opt.value });
                      }}
                      className={`h-10 px-3 border text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                        active
                          ? 'border-amber-400 bg-[#281d3a] text-amber-200'
                          : 'border-[#352c4a] bg-[#130f1e] text-[#a69bb8] hover:text-[#f2ebe0]'
                      }`}
                    >
                      {isAr ? opt.labelAr : opt.labelEn}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Touch Controls */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <span className="text-sm font-medium text-[#f2ebe0]">
                {isAr ? 'أزرار اللمس' : 'Touch Controls'}
              </span>
              <div className="grid grid-cols-3 gap-1.5 sm:w-56">
                {touchOptions.map((opt) => {
                  const active = settings.touchControlsMode === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => {
                        sound.playMenuMove();
                        onUpdateSettings({ touchControlsMode: opt.value });
                      }}
                      className={`h-10 px-2 border text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                        active
                          ? 'border-amber-400 bg-[#281d3a] text-amber-200'
                          : 'border-[#352c4a] bg-[#130f1e] text-[#a69bb8] hover:text-[#f2ebe0]'
                      }`}
                    >
                      {isAr ? opt.labelAr : opt.labelEn}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* CRT & Fullscreen */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-0.5">
              <button
                type="button"
                role="switch"
                aria-checked={settings.crtScanlines}
                onClick={() => {
                  sound.playMenuMove();
                  onUpdateSettings({ crtScanlines: !settings.crtScanlines });
                }}
                className={`h-10 px-3.5 border flex items-center justify-between gap-2 text-xs sm:text-sm font-medium transition-colors cursor-pointer ${
                  settings.crtScanlines
                    ? 'border-amber-400/75 bg-[#231934] text-amber-100'
                    : 'border-[#352c4a] bg-[#130f1e] text-[#9f93b5]'
                }`}
              >
                <span>{isAr ? 'خطوط CRT الكلاسيكية' : 'CRT Scanlines'}</span>
                <span className="font-mono-num text-xs font-bold">
                  {settings.crtScanlines ? (isAr ? 'مفعّل' : 'ON') : isAr ? 'متوقف' : 'OFF'}
                </span>
              </button>

              <button
                type="button"
                onClick={onToggleFullscreen}
                className="h-10 px-3.5 border border-[#493b66] bg-[#1a1428] hover:border-amber-400 text-[#f2ebe0] flex items-center justify-between gap-2 text-xs sm:text-sm font-medium transition-colors cursor-pointer"
              >
                <span className="flex items-center gap-2">
                  {isFullscreen ? (
                    <Minimize className="w-4 h-4 text-amber-300" />
                  ) : (
                    <Maximize className="w-4 h-4 text-amber-300" />
                  )}
                  <span>{isAr ? 'ملء الشاشة' : 'Fullscreen'}</span>
                </span>
                <span className="font-mono-num text-xs text-amber-200">
                  {isFullscreen ? (isAr ? 'نشط' : 'ON') : isAr ? 'تفعيل' : 'OFF'}
                </span>
              </button>
            </div>
          </section>

          <div className="gothic-divider" />

          {/* LANGUAGE & SAVE DATA */}
          <section className="space-y-3.5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <span className="text-sm font-medium text-[#f2ebe0]">
                {isAr ? 'اللغة' : 'Language'}
              </span>
              <div className="grid grid-cols-2 gap-1.5 sm:w-56">
                <button
                  type="button"
                  onClick={() => {
                    sound.playMenuMove();
                    onUpdateSettings({ language: 'en' });
                  }}
                  className={`h-10 px-3 border text-xs font-semibold transition-colors cursor-pointer ${
                    settings.language === 'en'
                      ? 'border-amber-400 bg-[#281d3a] text-amber-200'
                      : 'border-[#352c4a] bg-[#130f1e] text-[#a69bb8] hover:text-[#f2ebe0]'
                  }`}
                >
                  English
                </button>
                <button
                  type="button"
                  onClick={() => {
                    sound.playMenuMove();
                    onUpdateSettings({ language: 'ar' });
                  }}
                  className={`h-10 px-3 border text-xs font-semibold transition-colors cursor-pointer ${
                    settings.language === 'ar'
                      ? 'border-amber-400 bg-[#281d3a] text-amber-200'
                      : 'border-[#352c4a] bg-[#130f1e] text-[#a69bb8] hover:text-[#f2ebe0]'
                  }`}
                >
                  العربية
                </button>
              </div>
            </div>

            {/* Save Data / Reset Checkpoint */}
            <div className="pt-1 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <div>
                <div className="text-sm font-medium text-[#f2ebe0]">
                  {isAr ? 'بيانات الحفظ' : 'Save Data'}
                </div>
                <div className="text-[11px] text-[#9c90b2]">
                  {zone2CheckpointUnlocked
                    ? isAr
                      ? 'نقطة حفظ الزعيم النهائي (التنين) مفعّلة'
                      : 'Zone 2 Final Boss checkpoint is unlocked'
                    : isAr
                      ? 'لا توجد نقطة حفظ حالياً'
                      : 'No checkpoint currently saved'}
                </div>
              </div>

              {!confirmReset ? (
                <button
                  type="button"
                  disabled={!zone2CheckpointUnlocked}
                  onClick={() => {
                    sound.playMenuMove();
                    setConfirmReset(true);
                  }}
                  className="h-10 px-3.5 border border-rose-500/60 bg-[#24121b] hover:border-rose-400 disabled:opacity-40 disabled:cursor-not-allowed text-rose-200 text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>{isAr ? 'مسح نقطة الحفظ' : 'Reset Checkpoint'}</span>
                </button>
              ) : (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      sound.playMenuConfirm();
                      onResetCheckpoint();
                      setConfirmReset(false);
                    }}
                    className="h-10 px-3 border border-rose-400 bg-rose-700 hover:bg-rose-600 text-white text-xs font-bold cursor-pointer whitespace-nowrap"
                  >
                    {isAr ? 'تأكيد المسح' : 'Confirm Reset'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      sound.playMenuBack();
                      setConfirmReset(false);
                    }}
                    className="h-10 px-3 border border-[#473b61] bg-[#181226] text-[#d5cae6] text-xs font-semibold cursor-pointer whitespace-nowrap"
                  >
                    {isAr ? 'إلغاء' : 'Cancel'}
                  </button>
                </div>
              )}
            </div>
          </section>
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t border-[#2a213d] flex items-center justify-end bg-[#0c0914]/70">
          <button
            type="button"
            onClick={() => {
              sound.playMenuBack();
              onClose();
            }}
            className="h-10 px-5 border border-amber-400/75 bg-[#251a33] hover:bg-[#332446] text-amber-100 text-xs sm:text-sm font-semibold cursor-pointer whitespace-nowrap"
          >
            {isAr ? 'تم' : 'Done'}
          </button>
        </div>
      </div>
    </div>
  );
}
