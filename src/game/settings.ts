import type { Language } from './types';

export type ScreenShakeLevel = 'off' | 'normal' | 'high';
export type CameraViewMode = 'normal' | 'wide';
export type TouchControlsMode = 'auto' | 'on' | 'off';

export interface GameSettings {
  musicVolume: number; // 0 - 100
  sfxVolume: number; // 0 - 100
  voiceEnabled: boolean;
  masterMuted: boolean;
  crtScanlines: boolean;
  screenShake: ScreenShakeLevel;
  cameraView: CameraViewMode;
  touchControlsMode: TouchControlsMode;
  language: Language;
}

export const SETTINGS_STORAGE_KEY = 'tfbth_game_settings_v1';

export const DEFAULT_GAME_SETTINGS: GameSettings = {
  musicVolume: 75,
  sfxVolume: 85,
  voiceEnabled: true,
  masterMuted: false,
  crtScanlines: true,
  screenShake: 'normal',
  cameraView: 'normal',
  touchControlsMode: 'auto',
  language: 'en',
};

function clampVolume(value: unknown, fallback: number): number {
  if (typeof value !== 'number' || Number.isNaN(value)) return fallback;
  return Math.max(0, Math.min(100, Math.round(value)));
}

export function getScreenShakeScale(level: ScreenShakeLevel): number {
  switch (level) {
    case 'off':
      return 0;
    case 'high':
      return 1.65;
    case 'normal':
    default:
      return 1;
  }
}

export function loadGameSettings(): GameSettings {
  try {
    const raw = window.localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_GAME_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<GameSettings>;
    return {
      musicVolume: clampVolume(parsed.musicVolume, DEFAULT_GAME_SETTINGS.musicVolume),
      sfxVolume: clampVolume(parsed.sfxVolume, DEFAULT_GAME_SETTINGS.sfxVolume),
      voiceEnabled:
        typeof parsed.voiceEnabled === 'boolean'
          ? parsed.voiceEnabled
          : DEFAULT_GAME_SETTINGS.voiceEnabled,
      masterMuted:
        typeof parsed.masterMuted === 'boolean'
          ? parsed.masterMuted
          : DEFAULT_GAME_SETTINGS.masterMuted,
      crtScanlines:
        typeof parsed.crtScanlines === 'boolean'
          ? parsed.crtScanlines
          : DEFAULT_GAME_SETTINGS.crtScanlines,
      screenShake:
        parsed.screenShake === 'off' ||
        parsed.screenShake === 'normal' ||
        parsed.screenShake === 'high'
          ? parsed.screenShake
          : DEFAULT_GAME_SETTINGS.screenShake,
      cameraView:
        parsed.cameraView === 'normal' || parsed.cameraView === 'wide'
          ? parsed.cameraView
          : DEFAULT_GAME_SETTINGS.cameraView,
      touchControlsMode:
        parsed.touchControlsMode === 'auto' ||
        parsed.touchControlsMode === 'on' ||
        parsed.touchControlsMode === 'off'
          ? parsed.touchControlsMode
          : DEFAULT_GAME_SETTINGS.touchControlsMode,
      language: parsed.language === 'ar' || parsed.language === 'en' ? parsed.language : 'en',
    };
  } catch {
    return { ...DEFAULT_GAME_SETTINGS };
  }
}

export function saveGameSettings(settings: GameSettings): void {
  try {
    window.localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage quota errors
  }
}
