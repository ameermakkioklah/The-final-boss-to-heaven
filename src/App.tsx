import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import {
  Clock,
  Globe,
  Maximize,
  Minimize,
  Pause,
  RotateCcw,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { ControlsModal, CONTROLS_TABS, type ControlsTabId } from './components/ControlsModal';
import { CppCodePanel } from './components/CppCodePanel';
import { DialogueBox } from './components/DialogueBox';
import { DungeonMinimap } from './components/DungeonMinimap';
import { EquipmentHud } from './components/EquipmentHud';
import { LeaderboardPortal } from './components/LeaderboardPortal';
import { LootCompareCard } from './components/LootCompareCard';
import {
  getPauseMenuOptions,
  PauseMenu,
  type PauseMenuActionId,
} from './components/PauseMenu';
import { PlayerRegistrationModal } from './components/PlayerRegistrationModal';
import { SettingsModal } from './components/SettingsModal';
import {
  getTitleMenuOptions,
  TitleScreen,
  type TitleMenuActionId,
} from './components/TitleScreen';
import { TouchControls } from './components/TouchControls';
import { auth, googleProvider, googleSwitchAccountProvider } from './firebase';
import type { DialogueCue } from './game/cutscene';
import { PixelBattleEngine } from './game/engine';
import { createStarterLoadout, getEquipDisplayPower, getEquipName, TIER_ROMAN } from './game/equipment';
import { GamepadManager, type ConnectedControllerInfo } from './game/gamepad';
import { bossMusic } from './game/music';
import {
  getScreenShakeScale,
  loadGameSettings,
  saveGameSettings,
  type GameSettings,
} from './game/settings';
import { sound } from './game/sound';
import {
  BATTLE_CONFIG,
  type BattleSummary,
  type CombatEvent,
  type GameState,
  type HudSnapshot,
} from './game/types';
import { cutsceneVoice } from './game/voice';
import {
  fetchOnlinePlayerProfile,
  formatDurationMs,
  generateLocalPlayerId,
  loadActiveSession,
  loadLocalMatches,
  loadLocalProfile,
  recordLocalMatchOutcome,
  recordOnlineMatchOutcome,
  registerOrUpdateOnlinePlayer,
  saveActiveSession,
  saveLocalProfile,
  sortLeaderboardPlayers,
  subscribeLeaderboard,
  subscribeRecentMatches,
  type ActivePlayerSession,
  type MatchRunRecord,
  type PlayerProfileRecord,
} from './services/leaderboard';

const ZONE2_CHECKPOINT_STORAGE_KEY = 'dragonFinalBossCheckpointUnlocked';

function loadZone2CheckpointUnlocked(): boolean {
  try {
    return window.localStorage.getItem(ZONE2_CHECKPOINT_STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
}

function saveZone2CheckpointUnlocked(unlocked: boolean): void {
  try {
    if (unlocked) {
      window.localStorage.setItem(ZONE2_CHECKPOINT_STORAGE_KEY, 'true');
    } else {
      window.localStorage.removeItem(ZONE2_CHECKPOINT_STORAGE_KEY);
    }
  } catch {
    // Ignore storage quota errors
  }
}

const COPY = {
  ar: {
    dir: 'rtl' as const,
    brand: 'ذا فاينل بوس تو هافن',
    swapBtn: 'تبديل الجانبين',
    expandBtn: 'تكبير اللعبة',
    collapseBtn: 'إظهار الترتيب',
    boardPaneBtn: 'الترتيب المباشر',
    codePaneBtn: 'كود C++',
    crtBtn: 'CRT',
    fullscreenBtn: 'فول سكرين',
    exitFullscreenBtn: 'خروج',
    registerPlayerBtn: 'تسجيل لاعب',
    gamePaneLabel: 'لعبة HTML5 ثنائية الأبعاد',
    titleName: 'The Final Boss to Heaven',
    startBtn: 'ابدأ المعركة',
    playingAsLabel: (name: string) => `تلعب باسم: ${name}`,
    controlsHint:
      'A/D حركة · W/Space قفز · S انقضاض · J/نقر هجوم · Q/كلك يمين صد · Shift دحرجة · E التقاط · H علاج · يد Xbox / PS4 / PS5',
    psControlsHint:
      'يد التحكم (PlayStation): عصا/أسهم حركة · ✕ قفز · ↓ انقضاض · □ أو R1 هجوم · L1/L2 صد · ○ دحرجة · △ التقاط · R2/↑ علاج · Options إيقاف',
    xboxControlsHint:
      'يد التحكم (Xbox): عصا/أسهم حركة · A قفز · ↓ انقضاض · X أو RB هجوم · LB/LT صد · B دحرجة · Y التقاط · RT/↑ علاج · Menu إيقاف',
    warriorName: 'المحارب',
    dragonName: 'التنين المدرع',
    stunnedTag: 'مذهول!',
    fakeoutTag: 'ينهض...',
    phase2Tag: 'المرحلة النارية 2!',
    awakenedTag: 'صحوة اللهب!',
    furiousTag: 'التنين غاضب!',
    lastDanceTag: 'الرقصة الأخيرة!',
    attackBtn: 'هجوم',
    parryBtn: 'صد',
    healBtn: 'علاج',
    dashBtn: 'دحرجة',
    weaponLabel: {
      broadsword: 'سيف عريض',
      daggers: 'خناجر توأم',
      spear: 'رمح حربي',
      axe: 'فأس قتالي',
      katana: 'كاتانا',
      mace: 'مطرقة شائكة',
    },
    openChestPrompt: 'اضغط E لفتح صندوق الغنائم',
    tripleJumpTag: '3 قفزات',
    noHealsLeft: '0/5 فارغ',
    shieldTag: 'درع',
    ready: 'جاهز',
    dmgLabel: 'الضرر',
    hpLabel: 'HP',
    pausedTitle: 'اللعبة متوقفة',
    resumeBtn: 'استئناف',
    restartBtn: 'إعادة المعركة',
    replayIntroBtn: 'إعادة مشهد البداية',
    titleMenuBtn: 'القائمة الرئيسية',
    warriorWins: 'فاز المحارب! (الانتصار النهائي)',
    dragonWins: 'فاز التنين! (هزيمة)',
    timeStat: 'المدة',
    dealtStat: 'الضرر المُوجّه',
    critsStat: 'ضربات حرجة',
    parriesStat: 'صد مثالي',
    recordedOnlineTag: 'تم تسجيل النتيجة في الترتيب العالمي المباشر',
    recordedLocalTag: 'تم حفظ النتيجة محلياً لهذه الجلسة',
    syncResultOnlineBtn: 'سجّل بحساب Google لحفظ نقاطك عالمياً',
    playAgain: 'العب مجدداً',
    readyLog: 'تقدّم شرقاً عبر السراديب نحو NightBorne، صدّ بـ Q وتدحرج بـ Shift — 5 علاجات لكل مرحلة!',
    warriorAttacksLog: (hp: number, dmg: number, crit: boolean) =>
      crit
        ? `ضربة حرجة (-${dmg}!) ضد التنين (HP: ${hp})`
        : `المحارب يصيب التنين (-${dmg}) (HP: ${hp})`,
    warriorParryLog: 'صد مثالي! تم إذهال الزعيم!',
    warriorHealsLog: (hp: number, chargesLeft: number) =>
      `المحارب يعالج +${BATTLE_CONFIG.warriorHeal}! (HP: ${hp} · المتبقي ${chargesLeft}/5)`,
    dragonAttacksLog: (hp: number, dmg: number) => `التنين يصيب المحارب (-${dmg})! (HP: ${hp})`,
    lootDropLog: (name: string) => `سقطت غنيمة: ${name}! اضغط 1 أو 2 لتجهيزها`,
    chestOpenedLog: (name: string) => `فُتح الصندوق! عثرت على ${name}`,
    itemEquippedLog: (name: string, slot: number) => `تم تجهيز ${name} في الخانة ${slot}!`,
    shieldBlockLog: (reduced: number) => `حجب الدرع الثقيل ${reduced} ضرر!`,
    cannotDualShieldLog: 'لا يمكنك حمل درعين معاً — أبقِ سلاحاً واحداً على الأقل!',
    fakeoutLog: 'تحطم التنين على الأرض... لكنه ينهض بنيران المرحلة الثانية!',
    phase2Log: 'انفجار المرحلة الثانية! التنين عاد بـ 1500 HP — فُتح القفز الثلاثي!',
    awakeningLog: 'صحوة المحارب! عاد بـ 500 HP وهالة نارية خارقة!',
    furiousLog: 'زأر التنين بغضب عارم وزادت قوته وسرعته!',
    lastDanceLog: 'الرقصة الأخيرة! التنين يطلق كامل طاقته الـ 20!',
    pauseAria: 'إيقاف مؤقت',
    muteAria: 'كتم أو تشغيل الصوت',
    dragonSlainName: 'سقط التنين',
    dungeonWalkEastTag: 'اعبر شرقاً نحو المعبد →',
    dungeonDepthsTag: 'السراديب الملعونة',
    stage1Badge: 'المنطقة 1 · السراديب',
    stage2Badge: 'المنطقة 2 · الزعيم النهائي',
    ascentGateReadyTag: 'بوابة الصعود مفتوحة →',
    ascentGatePrompt: 'اضغط E للصعود إلى الزعيم النهائي — التنين المدرع',
    biomeName: {
      arena: 'ساحة التنين المدرع (الزعيم النهائي)',
      ramparts: 'الأسوار المحطمة',
      catacombs: 'سراديب السموم',
      forge: 'مصهر الحمم والقاعات السوداء',
      sanctum: 'معبد حارس الظلام',
    },
    nightborneName: 'NightBorne — حارس الظلام',
    nightbornePhase2Tag: 'غضب الظلام 2!',
    poisonedTag: 'مسموم!',
    enemiesSlainLabel: (slain: number, total: number) => `الأعداء: ${slain}/${total}`,
    shrinePrompt: 'اضغط E للاستراحة عند الموقد القديم',
    healShrinePrompt: 'اضغط E للاستراحة وتعبئة العلاج عند المزار',
    returnZone1GatePrompt: 'اضغط E للعودة للمنطقة الأولى (السراديب و NightBorne)',
    checkpointBannerTitle: 'تم حفظ نقطة التقدم — بوابة التنين (الزعيم النهائي)',
    continueZone2Btn: 'متابعة إلى الزعيم النهائي — التنين (نقطة الحفظ)',
    replayZone1Btn: 'إعادة من المنطقة الأولى (السراديب و NightBorne)',
    returnZone1PauseBtn: 'العودة للمنطقة الأولى (السراديب و NightBorne)',
    viewSummaryBtn: 'ملخص النصر',
    retryZone1Btn: 'إعادة المنطقة الأولى (السراديب)',
    retryDragonBtn: 'إعادة قتال التنين (نقطة الحفظ)',
    restartFullRunBtn: 'العودة للمنطقة الأولى (السراديب و NightBorne)',
    zone1DefeatTitle: 'سقط المحارب في الأعماق',
    zone2DefeatTitle: 'سقط المحارب في الأعماق',
    nightborneVictoryTitle: 'سقط حارس الظلام! فُتحت بوابة السماء',
    zone1EnterLog: 'دخلت المنطقة الأولى — الأسوار المحطمة! شق طريقك نحو حارس الظلام NightBorne.',
    zone2EnterLog: 'دخلت الأعماق السفلية — شق طريقك نحو معبد NightBorne!',
    ascentGateOpenLog: 'سقط NightBorne! فُتحت بوابة الصعود شرق المعبد وتم حفظ نقطة التنين!',
    ascendToDragonLog: 'صعدت إلى المنطقة الثانية — الزعيم النهائي: التنين المدرع!',
    shrineRestLog: 'استراحة عند المزار — امتلأت الصحة والعلاجات!',
    checkpointSavedLog: 'تم حفظ نقطة التقدم — بوابة التنين (الزعيم النهائي)!',
    returnZone1Log: 'عدت إلى المنطقة الأولى — السراديب وحارس الظلام NightBorne!',
    hazardPoisonLog: (dmg: number) => `السم القاتل يُصيب المحارب (-${dmg})!`,
    hazardLavaLog: (dmg: number) => `حمم بركانية! ضرر حارق (-${dmg})!`,
    enemySlainLog: (name: string) => `تم القضاء على ${name}!`,
    nightborneStartLog: 'انغلقت بوابة المعبد! حارس الظلام NightBorne يستيقظ!',
    nightbornePhase2Log: 'المرحلة الثانية! حارس الظلام يطلق موجات الفراغ البنفسجية!',
    nightborneDefeatedLog: 'سقط NightBorne! اتجه شرقاً نحو بوابة الصعود للزعيم النهائي!',
    rarePickupLog: (found: number, total: number, hpGained: number) =>
      `تم العثور على قارورة دم نادرة (${found}/${total})! (+${hpGained} HP و+1 علاج)`,
    enemyGuardLog: (name: string) => `${name} صدّ ضربتك بدرعه! اكسر دفاعه بسلاح ثقيل!`,
    nightborneGongLog: 'دقّ جرس الجنازة! غرق المعبد في ظلام دامس!',
    nightborneSitupLog: 'ينهض NightBorne من الموت بصرخة الفراغ!',
    boundEscapePrompt: 'سلاسل الجحيم! اضغط دحرجة (Shift) بسرعة للتحرر!',
    rareRelicsLabel: (found: number, total: number) => `قوارير نادرة: ${found}/${total}`,
  },
  en: {
    dir: 'ltr' as const,
    brand: 'THE FINAL BOSS TO HEAVEN',
    swapBtn: 'Swap Sides',
    expandBtn: 'Expand Game',
    collapseBtn: 'Show Sidebar',
    boardPaneBtn: 'Live Board',
    codePaneBtn: 'C++ Code',
    crtBtn: 'CRT',
    fullscreenBtn: 'Fullscreen',
    exitFullscreenBtn: 'Exit',
    registerPlayerBtn: 'Register Name',
    gamePaneLabel: 'HTML5 2D Pixel Game',
    titleName: 'The Final Boss to Heaven',
    startBtn: 'Start Battle',
    playingAsLabel: (name: string) => `Playing as: ${name}`,
    controlsHint:
      'A/D Move · W/Space Jump · S Dive Slam · J/Click Combo · Q/Right-Click Parry · Shift Roll · E Pickup · H Heal · Xbox / PS4 / PS5 Ready',
    psControlsHint:
      'PlayStation Controller: Stick/D-Pad Move · ✕ Jump · ↓ Slam · □/R1 Combo · L1/L2 Parry · ○ Roll · △ Pickup · R2/↑ Heal · Options Pause',
    xboxControlsHint:
      'Xbox Controller: Stick/D-Pad Move · A Jump · ↓ Slam · X/RB Combo · LB/LT Parry · B Roll · Y Pickup · RT/↑ Heal · Menu Pause',
    warriorName: 'Warrior',
    dragonName: 'Armored Wyvern',
    stunnedTag: 'STUNNED!',
    fakeoutTag: 'AWAKENING!',
    phase2Tag: 'INFERNAL PHASE 2!',
    awakenedTag: 'FLAME AWAKENED!',
    furiousTag: 'FURIOUS RAGE!',
    lastDanceTag: 'THE LAST DANCE!',
    attackBtn: 'Combo',
    parryBtn: 'Parry',
    healBtn: 'Heal',
    dashBtn: 'Roll',
    weaponLabel: {
      broadsword: 'Broadsword',
      daggers: 'Twin Daggers',
      spear: 'Spear',
      axe: 'Battle Axe',
      katana: 'Katana',
      mace: 'Heavy Mace',
    },
    openChestPrompt: 'Press E to Open Loot Chest',
    tripleJumpTag: '3x JUMP',
    noHealsLeft: '0/5 EMPTY',
    shieldTag: 'SHIELD',
    ready: 'READY',
    dmgLabel: 'DMG',
    hpLabel: 'HP',
    pausedTitle: 'Paused',
    resumeBtn: 'Resume',
    restartBtn: 'Restart Battle',
    replayIntroBtn: 'Replay Intro Cutscene',
    titleMenuBtn: 'Title Screen',
    warriorWins: 'Warrior Wins! (Grand Final Victory)',
    dragonWins: 'Dragon Wins! (Defeat)',
    timeStat: 'Time',
    dealtStat: 'Damage Dealt',
    critsStat: 'Critical Hits',
    parriesStat: 'Perfect Parries',
    recordedOnlineTag: 'Synced to Live Global Leaderboard',
    recordedLocalTag: 'Recorded in Local Session Feed',
    syncResultOnlineBtn: 'Sign in with Google to Sync Globally',
    playAgain: 'Play Again',
    readyLog: 'Advance east through the Cursed Depths toward NightBorne, parry with Q & roll with Shift — 5 heals per stage!',
    warriorAttacksLog: (hp: number, dmg: number, crit: boolean) =>
      crit
        ? `CRITICAL HIT (-${dmg}!) on Dragon (HP: ${hp})`
        : `Warrior hits Dragon (-${dmg}) (HP: ${hp})`,
    warriorParryLog: 'PERFECT PARRY! Boss stunned!',
    warriorHealsLog: (hp: number, chargesLeft: number) =>
      `Warrior heals +${BATTLE_CONFIG.warriorHeal}! (HP: ${hp} · ${chargesLeft}/5 left)`,
    dragonAttacksLog: (hp: number, dmg: number) => `Dragon hits Warrior (-${dmg})! (HP: ${hp})`,
    lootDropLog: (name: string) => `Loot dropped: ${name}! Press [1] or [2] to equip`,
    chestOpenedLog: (name: string) => `Chest opened! Found ${name}`,
    itemEquippedLog: (name: string, slot: number) => `Equipped ${name} in Slot ${slot}!`,
    shieldBlockLog: (reduced: number) => `Tower Shield blocked ${reduced} DMG!`,
    cannotDualShieldLog: 'Cannot equip 2 shields — keep at least 1 weapon!',
    fakeoutLog: 'The Wyvern crashes to the ground... then awakens in Infernal Fire!',
    phase2Log: 'INFERNAL PHASE 2 (1500 HP)! Triple Jump unlocked!',
    awakeningLog: 'SECOND WIND! Warrior rises in flames (500 HP)!',
    furiousLog: 'THE WYVERN ROARS IN FURY! Boss power & speed surged!',
    lastDanceLog: 'THE LAST DANCE! All 20 Apex Wyvern moves unleashed!',
    pauseAria: 'Pause game',
    muteAria: 'Toggle sound',
    dragonSlainName: 'Dragon Slain',
    dungeonWalkEastTag: 'Advance East →',
    dungeonDepthsTag: 'The Cursed Depths',
    stage1Badge: 'ZONE 1 · DEPTHS',
    stage2Badge: 'ZONE 2 · FINAL BOSS',
    ascentGateReadyTag: 'Ascent Gate Open →',
    ascentGatePrompt: 'Press E to Ascend to the Final Boss — Armored Wyvern',
    biomeName: {
      arena: 'Armored Wyvern Arena (Final Boss)',
      ramparts: 'Shattered Ramparts',
      catacombs: 'Toxic Catacombs',
      forge: 'Magma Forge & Obsidian Halls',
      sanctum: 'Sanctum of the NightBorne',
    },
    nightborneName: 'NightBorne — Void Warden',
    nightbornePhase2Tag: 'VOID WRATH II!',
    poisonedTag: 'POISONED!',
    enemiesSlainLabel: (slain: number, total: number) => `Slain: ${slain}/${total}`,
    shrinePrompt: 'Press E to Rest at the Ancient Brazier',
    healShrinePrompt: 'Press E to Rest & Refill Heals at Shrine',
    returnZone1GatePrompt: 'Press E to Return to Zone 1 (Depths & NightBorne)',
    checkpointBannerTitle: 'CHECKPOINT SAVED — FINAL BOSS GATE (DRAGON)',
    continueZone2Btn: 'Continue — Final Boss: Dragon (Checkpoint)',
    replayZone1Btn: 'Replay Zone 1 (Depths & NightBorne)',
    returnZone1PauseBtn: 'Return to Zone 1 (Depths & NightBorne)',
    viewSummaryBtn: 'Victory Summary',
    retryZone1Btn: 'Retry Zone 1 (Depths)',
    retryDragonBtn: 'Retry — Final Boss: Dragon',
    restartFullRunBtn: 'Return to Zone 1 (Depths & NightBorne)',
    zone1DefeatTitle: 'Fallen in the Depths',
    zone2DefeatTitle: 'Fallen in the Depths',
    nightborneVictoryTitle: 'NightBorne Defeated! Ascent Gate Opened',
    zone1EnterLog: 'Entered Zone 1 — Shattered Ramparts! Fight east toward NightBorne.',
    zone2EnterLog: 'Entered the Cursed Depths — fight east toward the Sanctum!',
    ascentGateOpenLog: 'NightBorne defeated! Eastern Ascent Gate opened & Dragon Checkpoint saved!',
    ascendToDragonLog: 'Ascended to Zone 2 — Final Boss: The Armored Wyvern!',
    shrineRestLog: 'Rested at Shrine — HP & heals refilled!',
    checkpointSavedLog: 'CHECKPOINT SAVED — FINAL BOSS GATE (DRAGON)!',
    returnZone1Log: 'Returned to Zone 1 — The Cursed Depths & NightBorne!',
    hazardPoisonLog: (dmg: number) => `Toxic Sludge burns the Warrior (-${dmg})!`,
    hazardLavaLog: (dmg: number) => `Molten Lava! Heavy burn damage (-${dmg})!`,
    enemySlainLog: (name: string) => `Slain ${name}!`,
    nightborneStartLog: 'The Sanctum Gate seals! NightBorne emerges from the void!',
    nightbornePhase2Log: 'PHASE 2! NightBorne unleashes purple void shockwaves!',
    nightborneDefeatedLog: 'NightBorne vanquished! Head east to the glowing Ascent Gate!',
    rarePickupLog: (found: number, total: number, hpGained: number) =>
      `Found Rare Blood Relic (${found}/${total})! +${hpGained} HP & +1 Flask`,
    enemyGuardLog: (name: string) => `${name} blocked your strike! Use a heavy weapon to break guard!`,
    nightborneGongLog: 'THE FUNERAL GONG TOLLS! Pitch darkness engulfs the Sanctum!',
    nightborneSitupLog: 'NIGHTBORNE SITS UP FROM DEATH! The Undertaker refuses to fall!',
    boundEscapePrompt: "HELL'S GATE BIND! MASH ROLL (SHIFT) TO BREAK FREE!",
    rareRelicsLabel: (found: number, total: number) => `Relics: ${found}/${total}`,
  },
};

function WarriorPixelIcon() {
  return (
    <svg viewBox="0 0 16 16" className="w-5 h-5 pixelated shrink-0" aria-hidden="true">
      <rect x="5" y="1" width="6" height="3" fill="#fff4d6" />
      <rect x="4" y="2" width="2" height="3" fill="#b4bfe0" />
      <rect x="5" y="4" width="6" height="3" fill="#ffd2ab" />
      <rect x="6" y="5" width="1" height="1" fill="#1b102b" />
      <rect x="9" y="5" width="1" height="1" fill="#1b102b" />
      <rect x="4" y="7" width="8" height="3" fill="#fff4d6" />
      <rect x="3" y="9" width="3" height="5" fill="#4ba39f" />
      <rect x="5" y="10" width="6" height="4" fill="#a86c43" />
      <rect x="7" y="11" width="2" height="1" fill="#ffd25a" />
    </svg>
  );
}

function DragonPixelIcon({ phase2 = false }: { phase2?: boolean }) {
  return (
    <svg viewBox="0 0 16 16" className="w-5 h-5 pixelated shrink-0" aria-hidden="true">
      <rect x="2" y="1" width="2" height="4" fill={phase2 ? '#1d0b24' : '#32154f'} />
      <rect x="12" y="1" width="2" height="4" fill={phase2 ? '#1d0b24' : '#32154f'} />
      <rect x="3" y="4" width="10" height="6" fill={phase2 ? '#cf2144' : '#fff1d4'} />
      <rect x="4" y="5" width="2" height="1" fill={phase2 ? '#ff9e3b' : '#8a4cf0'} />
      <rect x="10" y="5" width="2" height="1" fill={phase2 ? '#ff9e3b' : '#8a4cf0'} />
      <rect x="5" y="6" width="2" height="2" fill={phase2 ? '#fff08a' : '#75f5ff'} />
      <rect x="9" y="6" width="2" height="2" fill={phase2 ? '#fff08a' : '#75f5ff'} />
      <rect x="4" y="10" width="8" height="4" fill={phase2 ? '#632036' : '#d4bfd1'} />
      <rect x="6" y="11" width="4" height="3" fill={phase2 ? '#ff7b24' : '#75f5ff'} />
      <rect x="7" y="11" width="2" height="2" fill="#fff7d6" />
    </svg>
  );
}

function NightBornePixelIcon({ phase2 = false }: { phase2?: boolean }) {
  return (
    <svg viewBox="0 0 16 16" className="w-5 h-5 pixelated shrink-0" aria-hidden="true">
      <rect x="3" y="1" width="2" height="4" fill={phase2 ? '#f0abfc' : '#a855f7'} />
      <rect x="11" y="1" width="2" height="4" fill={phase2 ? '#f0abfc' : '#a855f7'} />
      <rect x="4" y="4" width="8" height="6" fill="#170b2b" />
      <rect x="5" y="6" width="2" height="2" fill={phase2 ? '#ffffff' : '#e879f9'} />
      <rect x="9" y="6" width="2" height="2" fill={phase2 ? '#ffffff' : '#e879f9'} />
      <rect x="3" y="10" width="10" height="4" fill="#2e1065" />
      <rect x="6" y="10" width="4" height="3" fill={phase2 ? '#e879f9' : '#9333ea'} />
      <rect x="13" y="5" width="2" height="8" fill={phase2 ? '#f5d0fe' : '#c084fc'} />
    </svg>
  );
}



function formatCombatEvent(
  event: CombatEvent,
  t: typeof COPY.ar | typeof COPY.en,
  lang: 'ar' | 'en',
): string {
  switch (event.type) {
    case 'ready':
      return t.readyLog;
    case 'warrior_attack':
      return t.warriorAttacksLog(event.hp, event.dmg, event.crit);
    case 'warrior_parry':
      return t.warriorParryLog;
    case 'warrior_heal':
      return t.warriorHealsLog(event.hp, event.chargesLeft);
    case 'dragon_attack':
      return t.dragonAttacksLog(event.hp, event.dmg);
    case 'loot_drop':
      return t.lootDropLog(`${getEquipName(event.item, lang)} ${TIER_ROMAN[event.item.tier]}`);
    case 'chest_opened':
      return t.chestOpenedLog(`${getEquipName(event.item, lang)} ${TIER_ROMAN[event.item.tier]}`);
    case 'item_equipped':
      return t.itemEquippedLog(
        `${getEquipName(event.item, lang)} ${TIER_ROMAN[event.item.tier]}`,
        event.slot + 1,
      );
    case 'shield_block':
      return t.shieldBlockLog(event.dmgReduced);
    case 'cannot_dual_shield':
      return t.cannotDualShieldLog;
    case 'dragon_fakeout':
      return t.fakeoutLog;
    case 'dragon_phase2':
      return t.phase2Log;
    case 'warrior_awakening':
      return t.awakeningLog;
    case 'dragon_furious':
      return t.furiousLog;
    case 'last_dance':
      return t.lastDanceLog;
    case 'zone1_enter':
      return t.zone1EnterLog;
    case 'zone2_enter':
      return t.zone2EnterLog;
    case 'ascent_gate_open':
      return t.ascentGateOpenLog;
    case 'ascend_to_dragon':
      return t.ascendToDragonLog;
    case 'shrine_rest':
      return t.shrineRestLog;
    case 'hazard_poison':
      return t.hazardPoisonLog(event.dmg);
    case 'hazard_lava':
      return t.hazardLavaLog(event.dmg);
    case 'enemy_slain':
      return t.enemySlainLog(event.enemyName);
    case 'nightborne_start':
      return t.nightborneStartLog;
    case 'nightborne_phase2':
      return t.nightbornePhase2Log;
    case 'nightborne_defeated':
      return t.nightborneDefeatedLog;
    case 'checkpoint_saved':
      return t.checkpointSavedLog;
    case 'return_zone1':
      return t.returnZone1Log;
    case 'rare_pickup':
      return t.rarePickupLog(event.found, event.total, event.hpGained);
    case 'enemy_guard':
      return t.enemyGuardLog(event.enemyName ?? 'Enemy');
    case 'nightborne_gong':
      return t.nightborneGongLog;
    case 'nightborne_situp':
      return t.nightborneSitupLog;
  }
}

export default function App() {
  const fullscreenRootRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const gameStageRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<PixelBattleEngine | null>(null);
  const usedNativeFullscreenRef = useRef(false);

  const [settings, setSettings] = useState<GameSettings>(() => loadGameSettings());
  const lang = settings.language;
  const muted = settings.masterMuted;
  const crtEnabled = settings.crtScanlines;

  const [isFullscreen, setIsFullscreen] = useState(false);
  const [gameState, setGameState] = useState<GameState>('TITLE');
  const [activeModal, setActiveModal] = useState<
    'none' | 'controls' | 'settings' | 'leaderboard' | 'code'
  >('none');
  const [controlsTab, setControlsTab] = useState<ControlsTabId>('keyboard');
  const [titleMenuIndex, setTitleMenuIndex] = useState(0);
  const [pauseMenuIndex, setPauseMenuIndex] = useState(0);
  const [zone2CheckpointUnlocked, setZone2CheckpointUnlocked] = useState<boolean>(() =>
    loadZone2CheckpointUnlocked(),
  );
  const [connectedController, setConnectedController] = useState<ConnectedControllerInfo | null>(
    null,
  );
  const hasTouchedRef = useRef(false);
  const [isTouchLayout, setIsTouchLayout] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return window.matchMedia?.('(pointer: coarse) and (hover: none)').matches ?? false;
  });

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const updateTouchLayout = () => {
      const touchOnly = window.matchMedia?.('(pointer: coarse) and (hover: none)').matches ?? false;
      setIsTouchLayout(hasTouchedRef.current || touchOnly);
    };
    const onFirstTouch = () => {
      hasTouchedRef.current = true;
      setIsTouchLayout(true);
    };
    const mq = window.matchMedia?.('(pointer: coarse) and (hover: none)');
    mq?.addEventListener?.('change', updateTouchLayout);
    window.addEventListener('touchstart', onFirstTouch, { passive: true, once: true });
    return () => {
      mq?.removeEventListener?.('change', updateTouchLayout);
      window.removeEventListener('touchstart', onFirstTouch);
    };
  }, []);

  // Player Identity & Online Sync State (no arrival popup hijacking Title Screen)
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [activeSession, setActiveSession] = useState<ActivePlayerSession | null>(() =>
    loadActiveSession(),
  );
  const [regModalOpen, setRegModalOpen] = useState(false);
  const [isRegistering, setIsRegistering] = useState(false);
  const [regError, setRegError] = useState<string | null>(null);
  const [regNotice, setRegNotice] = useState<string | null>(null);

  // Live Firestore Leaderboard & Local Session State
  const [onlinePlayers, setOnlinePlayers] = useState<PlayerProfileRecord[]>([]);
  const [onlineMatches, setOnlineMatches] = useState<MatchRunRecord[]>([]);
  const [localProfile, setLocalProfile] = useState<PlayerProfileRecord | null>(() =>
    loadLocalProfile(),
  );
  const [localMatches, setLocalMatches] = useState<MatchRunRecord[]>(() => loadLocalMatches());
  const [boardLoading, setBoardLoading] = useState(true);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [isSubmittingMatch, setIsSubmittingMatch] = useState(false);

  const [dialogueCue, setDialogueCue] = useState<DialogueCue | null>(null);

  const [hud, setHud] = useState<HudSnapshot>({
    warriorHp: BATTLE_CONFIG.warriorBaseHp,
    warriorMaxHp: BATTLE_CONFIG.warriorBaseHp,
    warriorShield: 0,
    warriorAwakened: false,
    warriorPoisoned: false,
    healCharges: BATTLE_CONFIG.maxHealCharges,
    maxHealCharges: BATTLE_CONFIG.maxHealCharges,
    dragonHp: BATTLE_CONFIG.dragonMaxHp,
    dragonMaxHp: BATTLE_CONFIG.dragonMaxHp,
    healCooldown: 0,
    dashCooldown: 0,
    parryCooldown: 0,
    comboStep: 0,
    weapon: 'katana',
    slots: createStarterLoadout(1),
    activeAttackSlot: 0,
    slotCooldowns: [0, 0],
    nearbyLoot: null,
    lootPromptExpanded: false,
    nearChest: false,
    minimap: null,
    maxJumps: 2,
    dragonStunned: false,
    dragonPhase2: false,
    dragonTransforming: false,
    dragonFurious: false,
    stage: 1,
    ascentGateOpen: false,
    nearAscentGate: false,
    dragonDefeated: false,
    inDungeon: true,
    zone2Biome: 'ramparts',
    nearOverlookShrine: false,
    nearHealShrine: false,
    nearReturnToZone1Gate: false,
    zone2CheckpointLit: loadZone2CheckpointUnlocked(),
    zone2CheckpointBannerActive: false,
    zone2EnemiesSlain: 0,
    zone2EnemiesTotal: 55,
    nightborneActive: false,
    nightborneHp: BATTLE_CONFIG.nightborneMaxHp,
    nightborneMaxHp: BATTLE_CONFIG.nightborneMaxHp,
    nightbornePhase2: false,
    nightborneStunned: false,
    nightborneDefeated: false,
    warriorBound: false,
    rarePickupsFound: 0,
    rarePickupsTotal: 4,
    nightborneMoveLabel: null,
    lastDanceCinematic: false,
    lastDanceBannerActive: false,
    lastDanceMode: false,
    cutsceneActive: false,
    battleTimeMs: 0,
    battleTimerPaused: false,
    lastEvent: { type: 'ready' },
  });

  const [summary, setSummary] = useState<BattleSummary>({
    winner: null,
    durationSec: 0,
    durationMs: 0,
    damageDealt: 0,
    damageTaken: 0,
    totalHealed: 0,
    attacksLanded: 0,
    critsLanded: 0,
    parriesLanded: 0,
  });

  const t = COPY[lang];

  // Guard against onAuthStateChanged / reconciliation racing with manual callsign submission
  const isManualAuthFlowRef = useRef(false);
  const preferAccountPickerRef = useRef(false);
  const [popupAuthIssue, setPopupAuthIssue] = useState(false);

  // Subscribe to Firebase Auth state & auto-restore existing Firestore player profile
  useEffect(() => {
    let active = true;
    const unsub = onAuthStateChanged(auth, (user) => {
      setFirebaseUser(user);
      if (!user || isManualAuthFlowRef.current) return;
      void fetchOnlinePlayerProfile(user.uid)
        .then((profile) => {
          if (!active || !profile || isManualAuthFlowRef.current) return;
          const restored: ActivePlayerSession = {
            playerId: profile.uid,
            playerName: profile.playerName,
            mode: 'online',
          };
          saveActiveSession(restored);
          setActiveSession(restored);
          setRegNotice(null);
          setRegError(null);
          setRegModalOpen(false);
        })
        .catch(() => {
          // Handled during explicit sign-in if network or rules fail
        });
    });
    return () => {
      active = false;
      unsub();
    };
  }, []);

  // Subscribe to real-time Firestore Leaderboard & Recent Matches Feed
  useEffect(() => {
    let playersReady = false;
    let matchesReady = false;
    const markReady = () => {
      if (playersReady && matchesReady) setBoardLoading(false);
    };

    const unsubPlayers = subscribeLeaderboard(
      (players) => {
        setOnlinePlayers(players);
        setSyncError(null);
        playersReady = true;
        markReady();
      },
      (err) => {
        try {
          const parsed = JSON.parse(err.message) as { error?: string };
          setSyncError(parsed?.error || err.message);
        } catch {
          setSyncError(err.message);
        }
        playersReady = true;
        markReady();
      },
    );

    const unsubMatches = subscribeRecentMatches(
      (matches) => {
        setOnlineMatches(matches);
        setSyncError(null);
        matchesReady = true;
        markReady();
      },
      (err) => {
        try {
          const parsed = JSON.parse(err.message) as { error?: string };
          setSyncError(parsed?.error || err.message);
        } catch {
          setSyncError(err.message);
        }
        matchesReady = true;
        markReady();
      },
    );

    return () => {
      unsubPlayers();
      unsubMatches();
    };
  }, []);

  // Reconcile signed-in user's existing Firestore profile into activeSession
  useEffect(() => {
    if (!firebaseUser || isManualAuthFlowRef.current) return;
    const matched = onlinePlayers.find((p) => p.uid === firebaseUser.uid);
    if (matched) {
      setActiveSession((prev) => {
        if (
          prev &&
          prev.mode === 'online' &&
          prev.playerId === matched.uid &&
          prev.playerName === matched.playerName
        ) {
          return prev;
        }
        const next: ActivePlayerSession = {
          playerId: matched.uid,
          playerName: matched.playerName,
          mode: 'online',
        };
        saveActiveSession(next);
        return next;
      });
      setRegModalOpen(false);
    }
  }, [firebaseUser, onlinePlayers]);

  // Combined Leaderboard & Feed (includes local session record clearly tagged when in local mode)
  const displayedPlayers = useMemo(() => {
    if (activeSession?.mode === 'local' && localProfile && localProfile.uid === activeSession.playerId) {
      const merged = [localProfile, ...onlinePlayers.filter((p) => p.uid !== localProfile.uid)];
      return sortLeaderboardPlayers(merged);
    }
    return onlinePlayers;
  }, [activeSession, localProfile, onlinePlayers]);

  const displayedMatches = useMemo(() => {
    if (activeSession?.mode === 'local' && localMatches.length > 0) {
      return [...localMatches, ...onlineMatches]
        .sort((a, b) => b.createdAtMs - a.createdAtMs)
        .slice(0, 30);
    }
    return onlineMatches;
  }, [activeSession, localMatches, onlineMatches]);

  // Keep latest match-recording handler in refs so canvas engine callbacks never see stale state
  const recordMatchOutcomeRef = useRef<(battleSummary: BattleSummary) => void>(() => {});
  recordMatchOutcomeRef.current = (battleSummary: BattleSummary) => {
    if (
      !activeSession ||
      (battleSummary.winner !== 'warrior' && battleSummary.winner !== 'dragon')
    ) {
      return;
    }

    if (activeSession.mode === 'online' && auth.currentUser) {
      setIsSubmittingMatch(true);
      setSyncError(null);
      void recordOnlineMatchOutcome({
        uid: auth.currentUser.uid,
        playerName: activeSession.playerName,
        summary: battleSummary,
      })
        .catch((err) => {
          const raw = err instanceof Error ? err.message : 'Failed to sync match result.';
          try {
            const parsed = JSON.parse(raw) as { error?: string };
            setSyncError(parsed?.error || raw);
          } catch {
            setSyncError(raw);
          }
        })
        .finally(() => {
          setIsSubmittingMatch(false);
        });
    } else {
      const updated = recordLocalMatchOutcome(activeSession, battleSummary);
      setLocalProfile(updated.profile);
      setLocalMatches(updated.matches);
    }
  };

  const handleBattleEndRef = useRef<(battleSummary: BattleSummary) => void>(() => {});
  handleBattleEndRef.current = (battleSummary: BattleSummary) => {
    setSummary(battleSummary);
    setGameState('GAME_OVER');
    if (battleSummary.winner === 'dragon') {
      recordMatchOutcomeRef.current(battleSummary);
    }
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const engine = new PixelBattleEngine(canvas, {
      onHudUpdate: (snapshot) => {
        setHud(snapshot);
      },
      onDragonVictory: (battleSummary) => {
        setSummary(battleSummary);
        recordMatchOutcomeRef.current(battleSummary);
      },
      onZone2CheckpointUnlocked: () => {
        saveZone2CheckpointUnlocked(true);
        setZone2CheckpointUnlocked(true);
      },
      onBattleEnd: (battleSummary) => {
        handleBattleEndRef.current(battleSummary);
      },
      onDialogueChange: (cue) => {
        setDialogueCue(cue);
      },
    });
    engine.setZone2CheckpointUnlocked(loadZone2CheckpointUnlocked());
    const initialSettings = loadGameSettings();
    engine.setScreenShakeScale(getScreenShakeScale(initialSettings.screenShake));
    engine.setCameraViewMode(initialSettings.cameraView);
    engineRef.current = engine;
    engine.start();
    cutsceneVoice.preloadCutsceneVoices();
    return () => {
      cutsceneVoice.stopSpeech();
      bossMusic.stop();
      engine.stop();
      engineRef.current = null;
    };
  }, []);

  // Persist & apply real GameSettings to audio engines and pixel engine
  useEffect(() => {
    saveGameSettings(settings);
    bossMusic.setVolume(settings.musicVolume / 100);
    bossMusic.setMuted(settings.masterMuted);
    sound.setVolume(settings.sfxVolume / 100);
    sound.setMuted(settings.masterMuted);
    cutsceneVoice.setEnabled(settings.voiceEnabled);
    cutsceneVoice.setMuted(settings.masterMuted);
    engineRef.current?.setScreenShakeScale(getScreenShakeScale(settings.screenShake));
    engineRef.current?.setCameraViewMode(settings.cameraView);
  }, [settings]);

  // Clamp menu indices whenever available options change
  useEffect(() => {
    const count = getTitleMenuOptions(lang, zone2CheckpointUnlocked).length;
    setTitleMenuIndex((prev) => Math.max(0, Math.min(count - 1, prev)));
  }, [lang, zone2CheckpointUnlocked]);

  useEffect(() => {
    if (gameState === 'PAUSED') {
      setPauseMenuIndex(0);
    }
  }, [gameState]);

  useEffect(() => {
    const engine = engineRef.current;
    if (!engine) return;
    engine.setTitleMode(gameState === 'TITLE');
    engine.setPaused(gameState === 'PAUSED');
    if (gameState !== 'PLAYING') {
      cutsceneVoice.stopSpeech();
    }
    if (gameState === 'PAUSED') {
      bossMusic.setPaused(true);
    } else if (gameState === 'PLAYING') {
      bossMusic.setPaused(false);
    } else {
      bossMusic.stop();
    }
  }, [gameState]);

  useEffect(() => {
    bossMusic.setDucked(Boolean(dialogueCue));
  }, [dialogueCue]);

  useEffect(() => {
    if (gameState !== 'PLAYING') return;
    if (hud.warriorHp <= 0) {
      bossMusic.setIntensity('ending');
    } else if (hud.stage === 1) {
      if (hud.nightborneDefeated) {
        bossMusic.setIntensity('zone2_explore');
      } else if (hud.nightborneActive) {
        bossMusic.setIntensity(hud.nightbornePhase2 ? 'nightborne_phase2' : 'nightborne');
      } else {
        bossMusic.setIntensity('zone2_explore');
      }
    } else {
      if (hud.dragonDefeated || (hud.dragonHp <= 0 && !hud.dragonTransforming)) {
        bossMusic.setIntensity('ending');
      } else if (hud.cutsceneActive) {
        bossMusic.setIntensity('intro');
      } else if (hud.lastDanceMode || hud.lastDanceCinematic) {
        bossMusic.setIntensity('last_dance');
      } else if (hud.dragonPhase2 || hud.dragonTransforming) {
        bossMusic.setIntensity('phase2');
      } else {
        bossMusic.setIntensity('combat');
      }
    }
  }, [
    gameState,
    hud.stage,
    hud.cutsceneActive,
    hud.dragonDefeated,
    hud.dragonHp,
    hud.warriorHp,
    hud.dragonTransforming,
    hud.lastDanceMode,
    hud.lastDanceCinematic,
    hud.dragonPhase2,
    hud.nightborneActive,
    hud.nightbornePhase2,
    hud.nightborneDefeated,
  ]);

  const formatAuthActionError = useCallback(
    (err: unknown): string => {
      const raw = err instanceof Error ? err.message : 'Unable to complete Google sign-in.';
      if (raw.includes('auth/unauthorized-domain')) {
        const host = typeof window !== 'undefined' ? window.location.hostname : 'this domain';
        return lang === 'ar'
          ? `هذا النطاق (${host}) غير مضاف في النطاقات المصرح بها بـ Firebase Auth. أضفه في Firebase Console -> Authentication -> Settings -> Authorized domains، أو العب محلياً مؤقتاً.`
          : `Domain "${host}" is not authorized in Firebase Auth yet. Add "${host}" under Firebase Console -> Authentication -> Settings -> Authorized domains (project: solar-canyon-qbcxw).`;
      }
      if (
        raw.includes('auth/popup-closed-by-user') ||
        raw.includes('auth/cancelled-popup-request')
      ) {
        return lang === 'ar'
          ? 'تم إغلاق نافذة تسجيل الدخول قبل إكمال العملية. إذا كنت تستخدم الموبايل أو متصفحاً مدمجاً، اسمح بالنوافذ المنبثقة أو افتح اللعبة في تبويب متصفح خارجي (Chrome/Safari) وحاول مجدداً.'
          : 'Sign-in window was closed before completing authentication. On mobile or embedded browsers, allow popups or open the game in your main browser tab (Chrome/Safari) and try again.';
      }
      if (
        raw.includes('auth/popup-blocked') ||
        raw.includes('auth/web-storage-unsupported') ||
        raw.includes('auth/operation-not-supported-in-this-environment')
      ) {
        return lang === 'ar'
          ? 'المتصفح منع نافذة تسجيل الدخول المنبثقة. يرجى السماح بالنوافذ المنبثقة أو فتح اللعبة في متصفح Chrome/Safari خارجي والمحاولة مجدداً.'
          : 'Browser blocked the sign-in popup. Allow popups for this site or open the game in an external browser tab and try again.';
      }
      try {
        const parsed = JSON.parse(raw) as {
          error?: string;
          operationType?: string;
          path?: string;
          authInfo?: { userId?: string | null; emailVerified?: boolean | null };
        };
        if (parsed?.error) {
          if (parsed.error.toLowerCase().includes('insufficient permissions')) {
            const detail = [parsed.operationType, parsed.path].filter(Boolean).join(' ');
            const verifiedHint =
              parsed.authInfo?.emailVerified === false
                ? lang === 'ar'
                  ? ' (البريد الإلكتروني للحساب غير موثق)'
                  : ' (Account email is not verified)'
                : '';
            return detail ? `${parsed.error} [${detail}]${verifiedHint}` : parsed.error;
          }
          return parsed.error;
        }
        return raw;
      } catch {
        return raw;
      }
    },
    [lang],
  );

  const ensureVerifiedAuthToken = useCallback(
    async (user: User): Promise<void> => {
      try {
        await user.reload();
      } catch {
        // Ignore transient reload error and proceed to token refresh
      }
      await user.getIdToken(true);
      const isGoogleProvider = user.providerData.some(
        (p) => p.providerId === 'google.com',
      );
      if (!user.emailVerified && !isGoogleProvider) {
        throw new Error(
          lang === 'ar'
            ? 'هذا الحساب غير موثّق البريد الإلكتروني. يرجى تسجيل الدخول بحساب Google موثّق.'
            : 'This account email is not verified. Please sign in with a verified Google account.',
        );
      }
    },
    [lang],
  );

  const signInWithGooglePopup = useCallback(async (): Promise<User> => {
    if (auth.currentUser) {
      return auth.currentUser;
    }
    const provider = preferAccountPickerRef.current
      ? googleSwitchAccountProvider
      : googleProvider;
    try {
      const cred = await signInWithPopup(auth, provider);
      preferAccountPickerRef.current = false;
      setPopupAuthIssue(false);
      return cred.user;
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      const isPopupClosure =
        msg.includes('auth/popup-closed-by-user') ||
        msg.includes('auth/cancelled-popup-request');
      if (isPopupClosure) {
        // Mobile Safari/Chrome COOP sometimes reports popup closure right as OAuth token settles
        await new Promise((resolve) => setTimeout(resolve, 350));
        await auth.authStateReady();
        if (auth.currentUser) {
          preferAccountPickerRef.current = false;
          setPopupAuthIssue(false);
          return auth.currentUser;
        }
      }
      if (
        isPopupClosure ||
        msg.includes('auth/popup-blocked') ||
        msg.includes('auth/web-storage-unsupported') ||
        msg.includes('auth/operation-not-supported-in-this-environment')
      ) {
        setPopupAuthIssue(true);
      }
      throw err;
    }
  }, []);

  const handleGoogleSignInRestore = useCallback(async () => {
    if (isManualAuthFlowRef.current) return;
    isManualAuthFlowRef.current = true;
    setIsRegistering(true);
    setRegError(null);
    setRegNotice(null);
    setPopupAuthIssue(false);
    try {
      const user = await signInWithGooglePopup();
      await ensureVerifiedAuthToken(user);
      const existing = await fetchOnlinePlayerProfile(user.uid);
      if (existing) {
        const restored: ActivePlayerSession = {
          playerId: existing.uid,
          playerName: existing.playerName,
          mode: 'online',
        };
        saveActiveSession(restored);
        setActiveSession(restored);
        setRegModalOpen(false);
      } else {
        setRegNotice(
          lang === 'ar'
            ? 'تم ربط حساب Google! اختر اسم المحارب أدناه لحفظ ملفك الجديد.'
            : 'Google account connected! Choose a Warrior Callsign below to create your new profile.',
        );
      }
    } catch (err) {
      setRegError(formatAuthActionError(err));
    } finally {
      isManualAuthFlowRef.current = false;
      setIsRegistering(false);
    }
  }, [ensureVerifiedAuthToken, formatAuthActionError, lang, signInWithGooglePopup]);

  const handleGoogleSignOut = useCallback(async () => {
    setIsRegistering(true);
    setRegError(null);
    setRegNotice(null);
    setPopupAuthIssue(false);
    try {
      preferAccountPickerRef.current = true;
      await signOut(auth);
      saveActiveSession(null);
      setActiveSession(null);
    } catch (err) {
      const raw = err instanceof Error ? err.message : 'Unable to sign out.';
      setRegError(raw);
    } finally {
      setIsRegistering(false);
    }
  }, []);

  const handleOnlineRegister = useCallback(
    async (cleanedName: string) => {
      if (isManualAuthFlowRef.current) return;
      isManualAuthFlowRef.current = true;
      setIsRegistering(true);
      setRegError(null);
      setRegNotice(null);
      setPopupAuthIssue(false);
      try {
        const user = await signInWithGooglePopup();
        await ensureVerifiedAuthToken(user);
        const savedName = await registerOrUpdateOnlinePlayer(
          user.uid,
          cleanedName,
          onlinePlayers,
        );
        const session: ActivePlayerSession = {
          playerId: user.uid,
          playerName: savedName,
          mode: 'online',
        };
        saveActiveSession(session);
        setActiveSession(session);
        setRegModalOpen(false);
      } catch (err) {
        setRegError(formatAuthActionError(err));
      } finally {
        isManualAuthFlowRef.current = false;
        setIsRegistering(false);
      }
    },
    [ensureVerifiedAuthToken, formatAuthActionError, onlinePlayers, signInWithGooglePopup],
  );

  const handleLocalRegister = useCallback(
    (cleanedName: string) => {
      const existingId =
        activeSession?.mode === 'local' ? activeSession.playerId : generateLocalPlayerId();
      const session: ActivePlayerSession = {
        playerId: existingId,
        playerName: cleanedName,
        mode: 'local',
      };
      const now = Date.now();
      const currentLocal =
        localProfile && localProfile.uid === existingId
          ? {
              ...localProfile,
              playerName: cleanedName,
              playerNameLower: cleanedName.toLowerCase(),
              updatedAtMs: now,
            }
          : {
              uid: existingId,
              playerName: cleanedName,
              playerNameLower: cleanedName.toLowerCase(),
              dragonKills: 0,
              matchesPlayed: 0,
              wins: 0,
              losses: 0,
              bestTimeMs: null,
              lastOutcome: 'none' as const,
              lastDurationMs: 0,
              createdAtMs: now,
              updatedAtMs: now,
              isLocal: true,
            };
      saveActiveSession(session);
      saveLocalProfile(currentLocal);
      setActiveSession(session);
      setLocalProfile(currentLocal);
      setRegError(null);
      setRegModalOpen(false);
    },
    [activeSession, localProfile],
  );

  const updateSettings = useCallback((patch: Partial<GameSettings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      if (patch.masterMuted === false && prev.masterMuted) {
        cutsceneVoice.unlock();
      }
      return next;
    });
  }, []);

  const toggleMute = useCallback(() => {
    setSettings((prev) => {
      const nextMuted = !prev.masterMuted;
      if (!nextMuted) {
        cutsceneVoice.unlock();
        sound.setMuted(false);
        sound.playMenuMove();
      }
      return { ...prev, masterMuted: nextMuted };
    });
  }, []);

  const toggleLang = useCallback(() => {
    sound.playMenuMove();
    setSettings((prev) => ({
      ...prev,
      language: prev.language === 'ar' ? 'en' : 'ar',
    }));
  }, []);

  const handleResetCheckpoint = useCallback(() => {
    saveZone2CheckpointUnlocked(false);
    setZone2CheckpointUnlocked(false);
    engineRef.current?.setZone2CheckpointUnlocked(false);
    setTitleMenuIndex(0);
  }, []);

  const openControlsModal = useCallback(() => {
    const defaultTab: ControlsTabId = connectedController
      ? connectedController.family === 'playstation'
        ? 'playstation'
        : 'xbox'
      : isTouchLayout
        ? 'touch'
        : 'keyboard';
    setControlsTab(defaultTab);
    setActiveModal('controls');
  }, [connectedController, isTouchLayout]);

  const ensureSessionForPlay = useCallback(() => {
    if (activeSession) return;
    handleLocalRegister(lang === 'ar' ? 'المحارب' : 'Warrior');
  }, [activeSession, handleLocalRegister, lang]);

  const toggleFullscreen = useCallback(() => {
    sound.playUiTick();
    setIsFullscreen((prev) => {
      const next = !prev;
      const doc = document as Document & {
        webkitFullscreenElement?: Element | null;
        webkitExitFullscreen?: () => Promise<void> | void;
      };
      const target = fullscreenRootRef.current as (HTMLDivElement & {
        webkitRequestFullscreen?: () => Promise<void> | void;
      }) | null;

      if (next) {
        try {
          if (target?.requestFullscreen) {
            void Promise.resolve(target.requestFullscreen()).catch(() => {});
          } else if (target?.webkitRequestFullscreen) {
            void Promise.resolve(target.webkitRequestFullscreen()).catch(() => {});
          }
        } catch {
          // Fallback in-viewport fullscreen remains active
        }
      } else {
        usedNativeFullscreenRef.current = false;
        try {
          if (doc.fullscreenElement && doc.exitFullscreen) {
            void Promise.resolve(doc.exitFullscreen()).catch(() => {});
          } else if (doc.webkitFullscreenElement && doc.webkitExitFullscreen) {
            void Promise.resolve(doc.webkitExitFullscreen()).catch(() => {});
          }
        } catch {
          // Ignore exit errors
        }
      }

      window.requestAnimationFrame(() => {
        gameStageRef.current?.focus({ preventScroll: true });
      });
      return next;
    });
  }, []);

  useEffect(() => {
    const onFullscreenChange = () => {
      const doc = document as Document & { webkitFullscreenElement?: Element | null };
      const activeEl = doc.fullscreenElement || doc.webkitFullscreenElement || null;
      if (activeEl) {
        usedNativeFullscreenRef.current = true;
        setIsFullscreen(true);
      } else if (usedNativeFullscreenRef.current) {
        usedNativeFullscreenRef.current = false;
        setIsFullscreen(false);
      }
    };

    document.addEventListener('fullscreenchange', onFullscreenChange);
    document.addEventListener('webkitfullscreenchange', onFullscreenChange);
    return () => {
      document.removeEventListener('fullscreenchange', onFullscreenChange);
      document.removeEventListener('webkitfullscreenchange', onFullscreenChange);
    };
  }, []);

  // Start or replay Stage 1: The Cursed Depths & NightBorne (Gatekeeper Boss)
  const startZone1Depths = useCallback(() => {
    ensureSessionForPlay();
    cutsceneVoice.unlock();
    sound.playMenuConfirm();
    setActiveModal('none');
    setDialogueCue(null);
    engineRef.current?.startZone1Depths();
    bossMusic.start('zone2_explore');
    setSummary({
      winner: null,
      durationSec: 0,
      durationMs: 0,
      damageDealt: 0,
      damageTaken: 0,
      totalHealed: 0,
      attacksLanded: 0,
      critsLanded: 0,
      parriesLanded: 0,
    });
    setGameState('PLAYING');
    window.requestAnimationFrame(() => {
      gameStageRef.current?.focus({ preventScroll: true });
    });
  }, [ensureSessionForPlay]);

  // Start, continue, or retry Stage 2: Grand Final Boss — Armored Wyvern Dragon
  const startZone2Dragon = useCallback(
    (forceReplayIntro = false) => {
      ensureSessionForPlay();
      cutsceneVoice.unlock();
      sound.playMenuConfirm();
      setActiveModal('none');
      setDialogueCue(null);
      cutsceneVoice.preloadCutsceneVoices();
      engineRef.current?.startZone2DragonBoss(forceReplayIntro === true);
      const initialPhase = engineRef.current?.getCutscenePhase();
      const initialMusicMode =
        initialPhase && initialPhase !== 'COMBAT' && initialPhase !== 'IDLE'
          ? 'intro'
          : 'combat';
      bossMusic.start(initialMusicMode);
      setSummary({
        winner: null,
        durationSec: 0,
        durationMs: 0,
        damageDealt: 0,
        damageTaken: 0,
        totalHealed: 0,
        attacksLanded: 0,
        critsLanded: 0,
        parriesLanded: 0,
      });
      setGameState('PLAYING');
      window.requestAnimationFrame(() => {
        gameStageRef.current?.focus({ preventScroll: true });
      });
    },
    [ensureSessionForPlay],
  );

  const retryZone1 = useCallback(() => {
    ensureSessionForPlay();
    cutsceneVoice.unlock();
    sound.playMenuConfirm();
    setActiveModal('none');
    setDialogueCue(null);
    engineRef.current?.retryZone1();
    bossMusic.start('zone2_explore');
    setSummary((prev) => ({ ...prev, winner: null }));
    setGameState('PLAYING');
    window.requestAnimationFrame(() => {
      gameStageRef.current?.focus({ preventScroll: true });
    });
  }, [ensureSessionForPlay]);

  const returnToTitle = useCallback(() => {
    sound.playMenuBack();
    cutsceneVoice.stopSpeech();
    bossMusic.stop();
    setActiveModal('none');
    setDialogueCue(null);
    engineRef.current?.setTitleMode(true);
    setTitleMenuIndex(0);
    setSummary({
      winner: null,
      durationSec: 0,
      durationMs: 0,
      damageDealt: 0,
      damageTaken: 0,
      totalHealed: 0,
      attacksLanded: 0,
      critsLanded: 0,
      parriesLanded: 0,
    });
    setGameState('TITLE');
  }, []);

  const handleTitleAction = useCallback(
    (action: TitleMenuActionId) => {
      switch (action) {
        case 'continue':
          startZone2Dragon(false);
          break;
        case 'new_game':
          startZone1Depths();
          break;
        case 'controls':
          openControlsModal();
          break;
        case 'settings':
          setActiveModal('settings');
          break;
        case 'leaderboard':
          setActiveModal('leaderboard');
          break;
      }
    },
    [openControlsModal, startZone1Depths, startZone2Dragon],
  );

  const handlePauseAction = useCallback(
    (action: PauseMenuActionId) => {
      switch (action) {
        case 'resume':
          setGameState('PLAYING');
          break;
        case 'controls':
          openControlsModal();
          break;
        case 'settings':
          setActiveModal('settings');
          break;
        case 'continue_final_boss':
          startZone2Dragon(false);
          break;
        case 'return_zone1':
          startZone1Depths();
          break;
        case 'restart':
          if (hud.stage === 1) retryZone1();
          else startZone2Dragon(false);
          break;
        case 'replay_intro':
          startZone2Dragon(true);
          break;
        case 'main_menu':
          returnToTitle();
          break;
      }
    },
    [hud.stage, openControlsModal, returnToTitle, retryZone1, startZone1Depths, startZone2Dragon],
  );

  const moveActiveMenu = useCallback(
    (delta: -1 | 1) => {
      if (activeModal !== 'none') return;
      if (gameState === 'TITLE') {
        const len = getTitleMenuOptions(lang, zone2CheckpointUnlocked).length;
        setTitleMenuIndex((prev) => (prev + delta + len) % len);
        sound.playMenuMove();
      } else if (gameState === 'PAUSED') {
        const len = getPauseMenuOptions(lang, hud.stage, zone2CheckpointUnlocked).length;
        setPauseMenuIndex((prev) => (prev + delta + len) % len);
        sound.playMenuMove();
      }
    },
    [activeModal, gameState, hud.stage, lang, zone2CheckpointUnlocked],
  );

  const shiftActiveOverlayHorizontal = useCallback(
    (delta: -1 | 1) => {
      if (activeModal === 'controls') {
        setControlsTab((prev) => {
          const idx = CONTROLS_TABS.indexOf(prev);
          return CONTROLS_TABS[(idx + delta + CONTROLS_TABS.length) % CONTROLS_TABS.length];
        });
        sound.playMenuMove();
      }
    },
    [activeModal],
  );

  const confirmActiveMenu = useCallback(() => {
    if (activeModal !== 'none') return;
    if (gameState === 'TITLE') {
      const options = getTitleMenuOptions(lang, zone2CheckpointUnlocked);
      const chosen = options[titleMenuIndex] ?? options[0];
      if (chosen) {
        sound.playMenuConfirm();
        handleTitleAction(chosen.id);
      }
    } else if (gameState === 'PAUSED') {
      const options = getPauseMenuOptions(lang, hud.stage, zone2CheckpointUnlocked);
      const chosen = options[pauseMenuIndex] ?? options[0];
      if (chosen) {
        sound.playMenuConfirm();
        handlePauseAction(chosen.id);
      }
    }
  }, [
    activeModal,
    gameState,
    handlePauseAction,
    handleTitleAction,
    hud.stage,
    lang,
    pauseMenuIndex,
    titleMenuIndex,
    zone2CheckpointUnlocked,
  ]);

  const backActiveMenu = useCallback(() => {
    if (activeModal !== 'none') {
      sound.playMenuBack();
      setActiveModal('none');
      return;
    }
    if (gameState === 'PAUSED') {
      sound.playMenuBack();
      setGameState('PLAYING');
    }
  }, [activeModal, gameState]);

  // Physical e.code controls (guarded when registration modal or text input is active)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (regModalOpen) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)
      ) {
        if (e.code === 'Escape' && activeModal !== 'none') {
          e.preventDefault();
          sound.playMenuBack();
          setActiveModal('none');
        }
        return;
      }

      cutsceneVoice.unlock();
      const code = e.code;

      if (code === 'KeyM' && activeModal === 'none') {
        e.preventDefault();
        toggleMute();
        return;
      }

      if (activeModal !== 'none') {
        if (code === 'Escape') {
          e.preventDefault();
          sound.playMenuBack();
          setActiveModal('none');
        } else if (activeModal === 'controls') {
          if (code === 'ArrowLeft' || code === 'KeyA') {
            e.preventDefault();
            shiftActiveOverlayHorizontal(-1);
          } else if (code === 'ArrowRight' || code === 'KeyD') {
            e.preventDefault();
            shiftActiveOverlayHorizontal(1);
          }
        }
        return;
      }

      if (gameState === 'TITLE') {
        if (code === 'ArrowUp' || code === 'KeyW') {
          e.preventDefault();
          moveActiveMenu(-1);
        } else if (code === 'ArrowDown' || code === 'KeyS') {
          e.preventDefault();
          moveActiveMenu(1);
        } else if (code === 'Enter' || code === 'NumpadEnter' || code === 'Space') {
          e.preventDefault();
          if (!e.repeat) confirmActiveMenu();
        }
        return;
      }

      if (gameState === 'PAUSED') {
        if (code === 'Escape') {
          e.preventDefault();
          sound.playMenuBack();
          setGameState('PLAYING');
        } else if (code === 'ArrowUp' || code === 'KeyW') {
          e.preventDefault();
          moveActiveMenu(-1);
        } else if (code === 'ArrowDown' || code === 'KeyS') {
          e.preventDefault();
          moveActiveMenu(1);
        } else if (code === 'Enter' || code === 'NumpadEnter' || code === 'Space') {
          e.preventDefault();
          if (!e.repeat) confirmActiveMenu();
        }
        return;
      }

      if (gameState === 'GAME_OVER') {
        if (code === 'Enter' || code === 'NumpadEnter' || code === 'Space') {
          e.preventDefault();
          if (summary.winner === 'dragon') {
            startZone2Dragon(false);
          } else if (summary.winner === 'zone1_defeat' || summary.winner === 'zone2_defeat') {
            retryZone1();
          } else {
            startZone1Depths();
          }
        }
        return;
      }

      if (code === 'Escape') {
        e.preventDefault();
        if (hud.lootPromptExpanded) {
          engineRef.current?.dismissLootPrompt();
          sound.playMenuBack();
          return;
        }
        sound.playMenuMove();
        setGameState('PAUSED');
        return;
      }

      if (gameState !== 'PLAYING') return;
      const engine = engineRef.current;
      if (!engine) return;

      if (code === 'KeyA' || code === 'ArrowLeft') {
        e.preventDefault();
        engine.setMoveLeft(true);
      } else if (code === 'KeyD' || code === 'ArrowRight') {
        e.preventDefault();
        engine.setMoveRight(true);
      } else if (code === 'KeyS' || code === 'ArrowDown') {
        e.preventDefault();
        engine.setDownHeld(true);
      } else if (code === 'KeyW' || code === 'ArrowUp' || code === 'Space') {
        e.preventDefault();
        if (!e.repeat) engine.triggerJump();
      } else if (code === 'Digit1') {
        e.preventDefault();
        if (!e.repeat) {
          if (hud.nearbyLoot && hud.lootPromptExpanded) engine.equipNearbyLootToSlot(0);
          else engine.triggerSlot1();
        }
      } else if (code === 'Digit2') {
        e.preventDefault();
        if (!e.repeat) {
          if (hud.nearbyLoot && hud.lootPromptExpanded) engine.equipNearbyLootToSlot(1);
          else engine.triggerSlot2();
        }
      } else if (code === 'KeyJ' || code === 'KeyF' || code === 'KeyZ') {
        e.preventDefault();
        if (!e.repeat) engine.triggerSlot1();
      } else if (code === 'KeyQ') {
        e.preventDefault();
        if (!e.repeat) engine.triggerSlot2();
      } else if (code === 'KeyE') {
        e.preventDefault();
        if (!e.repeat) engine.triggerInteract();
      } else if (code === 'KeyH' || code === 'KeyK') {
        e.preventDefault();
        if (!e.repeat) engine.triggerHeal();
      } else if (
        code === 'ShiftLeft' ||
        code === 'ShiftRight' ||
        code === 'KeyL' ||
        code === 'KeyX'
      ) {
        e.preventDefault();
        if (!e.repeat) engine.triggerDash();
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      const code = e.code;
      const engine = engineRef.current;
      if (!engine) return;
      if (code === 'KeyA' || code === 'ArrowLeft') {
        engine.setMoveLeft(false);
      } else if (code === 'KeyD' || code === 'ArrowRight') {
        engine.setMoveRight(false);
      } else if (code === 'KeyS' || code === 'ArrowDown') {
        engine.setDownHeld(false);
      } else if (code === 'KeyW' || code === 'ArrowUp' || code === 'Space') {
        engine.setJumpHeld(false);
      }
    };

    const onBlur = () => {
      engineRef.current?.clearHeldInputs();
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, [
    activeModal,
    confirmActiveMenu,
    gameState,
    hud.lootPromptExpanded,
    hud.nearbyLoot,
    moveActiveMenu,
    regModalOpen,
    retryZone1,
    shiftActiveOverlayHorizontal,
    startZone1Depths,
    startZone2Dragon,
    summary.winner,
    toggleMute,
  ]);

  // Gamepad API Support (Xbox, PS4 DualShock 4, PS5 DualSense & Generic USB/Bluetooth Controllers)
  const gamepadManagerRef = useRef<GamepadManager | null>(null);
  const gamepadHandlersRef = useRef({
    isBlocked: () => regModalOpen,
    isMenuOverlayOpen: () => activeModal !== 'none',
    getGameState: () => gameState,
    isCutsceneActive: () => hud.cutsceneActive,
    onMoveLeft: (held: boolean) => engineRef.current?.setMoveLeft(held),
    onMoveRight: (held: boolean) => engineRef.current?.setMoveRight(held),
    onDownHeld: (held: boolean) => engineRef.current?.setDownHeld(held),
    onJumpPress: () => engineRef.current?.triggerJump(),
    onJumpRelease: () => engineRef.current?.setJumpHeld(false),
    onAttack: () => engineRef.current?.triggerAttack(),
    onParry: () => engineRef.current?.triggerParry(),
    onDash: () => engineRef.current?.triggerDash(),
    onHeal: () => engineRef.current?.triggerHeal(),
    onInteract: () => engineRef.current?.triggerInteract(),
    onTogglePause: () => {
      sound.playMenuMove();
      setGameState((prev) => (prev === 'PLAYING' ? 'PAUSED' : prev === 'PAUSED' ? 'PLAYING' : prev));
    },
    onSkipCutscene: () => engineRef.current?.skipCutscene(),
    onStartOrConfirm: () => startZone1Depths(),
    onRestartBattle: () => startZone1Depths(),
    onReturnToTitle: () => returnToTitle(),
    onMenuUp: () => moveActiveMenu(-1),
    onMenuDown: () => moveActiveMenu(1),
    onMenuLeft: () => shiftActiveOverlayHorizontal(-1),
    onMenuRight: () => shiftActiveOverlayHorizontal(1),
    onMenuConfirm: () => confirmActiveMenu(),
    onMenuBack: () => backActiveMenu(),
    onConnectionChange: (info: ConnectedControllerInfo | null) => setConnectedController(info),
  });

  gamepadHandlersRef.current = {
    isBlocked: () => regModalOpen,
    isMenuOverlayOpen: () => activeModal !== 'none',
    getGameState: () => gameState,
    isCutsceneActive: () => hud.cutsceneActive,
    onMoveLeft: (held: boolean) => engineRef.current?.setMoveLeft(held),
    onMoveRight: (held: boolean) => engineRef.current?.setMoveRight(held),
    onDownHeld: (held: boolean) => engineRef.current?.setDownHeld(held),
    onJumpPress: () => engineRef.current?.triggerJump(),
    onJumpRelease: () => engineRef.current?.setJumpHeld(false),
    onAttack: () => {
      if (hud.lootPromptExpanded && hud.nearbyLoot) {
        engineRef.current?.equipNearbyLootToSlot(0);
      } else {
        engineRef.current?.triggerSlot1();
      }
    },
    onParry: () => {
      if (hud.lootPromptExpanded && hud.nearbyLoot) {
        engineRef.current?.equipNearbyLootToSlot(1);
      } else {
        engineRef.current?.triggerSlot2();
      }
    },
    onDash: () => {
      if (hud.lootPromptExpanded) {
        engineRef.current?.dismissLootPrompt();
      } else {
        engineRef.current?.triggerDash();
      }
    },
    onHeal: () => engineRef.current?.triggerHeal(),
    onInteract: () => engineRef.current?.triggerInteract(),
    onTogglePause: () => {
      sound.playMenuMove();
      setGameState((prev) => (prev === 'PLAYING' ? 'PAUSED' : prev === 'PAUSED' ? 'PLAYING' : prev));
    },
    onSkipCutscene: () => engineRef.current?.skipCutscene(),
    onStartOrConfirm: () => {
      if (gameState === 'GAME_OVER') {
        if (summary.winner === 'dragon') {
          startZone2Dragon(false);
        } else if (summary.winner === 'zone1_defeat' || summary.winner === 'zone2_defeat') {
          retryZone1();
        } else {
          startZone1Depths();
        }
      } else if (gameState === 'TITLE') {
        confirmActiveMenu();
      } else {
        startZone1Depths();
      }
    },
    onRestartBattle: () => {
      if (gameState === 'GAME_OVER' && summary.winner === 'dragon') {
        startZone2Dragon(false);
      } else if (
        gameState === 'GAME_OVER' &&
        (summary.winner === 'zone1_defeat' || summary.winner === 'zone2_defeat')
      ) {
        retryZone1();
      } else if (hud.stage === 2) {
        startZone2Dragon(false);
      } else {
        startZone1Depths();
      }
    },
    onReturnToTitle: () => returnToTitle(),
    onMenuUp: () => moveActiveMenu(-1),
    onMenuDown: () => moveActiveMenu(1),
    onMenuLeft: () => shiftActiveOverlayHorizontal(-1),
    onMenuRight: () => shiftActiveOverlayHorizontal(1),
    onMenuConfirm: () => confirmActiveMenu(),
    onMenuBack: () => backActiveMenu(),
    onConnectionChange: (info: ConnectedControllerInfo | null) => setConnectedController(info),
  };

  useEffect(() => {
    const manager = new GamepadManager({
      isBlocked: () => gamepadHandlersRef.current.isBlocked(),
      isMenuOverlayOpen: () => gamepadHandlersRef.current.isMenuOverlayOpen(),
      getGameState: () => gamepadHandlersRef.current.getGameState(),
      isCutsceneActive: () => gamepadHandlersRef.current.isCutsceneActive(),
      onMoveLeft: (held) => gamepadHandlersRef.current.onMoveLeft(held),
      onMoveRight: (held) => gamepadHandlersRef.current.onMoveRight(held),
      onDownHeld: (held) => gamepadHandlersRef.current.onDownHeld(held),
      onJumpPress: () => gamepadHandlersRef.current.onJumpPress(),
      onJumpRelease: () => gamepadHandlersRef.current.onJumpRelease(),
      onAttack: () => gamepadHandlersRef.current.onAttack(),
      onParry: () => gamepadHandlersRef.current.onParry(),
      onDash: () => gamepadHandlersRef.current.onDash(),
      onHeal: () => gamepadHandlersRef.current.onHeal(),
      onInteract: () => gamepadHandlersRef.current.onInteract(),
      onTogglePause: () => gamepadHandlersRef.current.onTogglePause(),
      onSkipCutscene: () => gamepadHandlersRef.current.onSkipCutscene(),
      onStartOrConfirm: () => gamepadHandlersRef.current.onStartOrConfirm(),
      onRestartBattle: () => gamepadHandlersRef.current.onRestartBattle(),
      onReturnToTitle: () => gamepadHandlersRef.current.onReturnToTitle(),
      onMenuUp: () => gamepadHandlersRef.current.onMenuUp(),
      onMenuDown: () => gamepadHandlersRef.current.onMenuDown(),
      onMenuLeft: () => gamepadHandlersRef.current.onMenuLeft(),
      onMenuRight: () => gamepadHandlersRef.current.onMenuRight(),
      onMenuConfirm: () => gamepadHandlersRef.current.onMenuConfirm(),
      onMenuBack: () => gamepadHandlersRef.current.onMenuBack(),
      onConnectionChange: (info) => gamepadHandlersRef.current.onConnectionChange(info),
    });
    gamepadManagerRef.current = manager;
    manager.start();
    return () => {
      manager.stop();
      gamepadManagerRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (gameState !== 'PLAYING' || regModalOpen || activeModal !== 'none') {
      gamepadManagerRef.current?.releaseMovementHolds();
    }
  }, [activeModal, gameState, regModalOpen]);

  const lastRumbledEventRef = useRef<CombatEvent>(hud.lastEvent);
  useEffect(() => {
    if (hud.lastEvent === lastRumbledEventRef.current) return;
    lastRumbledEventRef.current = hud.lastEvent;
    if (gameState !== 'PLAYING' || !connectedController) return;
    const manager = gamepadManagerRef.current;
    if (!manager) return;

    switch (hud.lastEvent.type) {
      case 'warrior_attack':
        manager.rumble(hud.lastEvent.crit ? 110 : 55, hud.lastEvent.crit ? 0.55 : 0.2, hud.lastEvent.crit ? 0.65 : 0.25);
        break;
      case 'warrior_parry':
        manager.rumble(120, 0.5, 0.75);
        break;
      case 'dragon_attack':
        manager.rumble(140, 0.45, 0.8);
        break;
      case 'dragon_phase2':
      case 'warrior_awakening':
      case 'last_dance':
      case 'nightborne_start':
      case 'nightborne_phase2':
      case 'nightborne_defeated':
      case 'ascent_gate_open':
      case 'ascend_to_dragon':
        manager.rumble(220, 0.75, 0.95);
        break;
      case 'hazard_lava':
        manager.rumble(150, 0.55, 0.85);
        break;
    }
  }, [connectedController, gameState, hud.lastEvent]);

  const warriorBarPct = Math.min(100, Math.round((hud.warriorHp / Math.max(1, hud.warriorMaxHp)) * 100));
  const dragonBarPct = Math.min(100, Math.round((hud.dragonHp / Math.max(1, hud.dragonMaxHp)) * 100));
  const nightborneBarPct = Math.min(
    100,
    Math.round((hud.nightborneHp / Math.max(1, hud.nightborneMaxHp)) * 100),
  );
  const isOverhealed = hud.warriorHp > hud.warriorMaxHp;
  const battleLog = formatCombatEvent(hud.lastEvent, t, lang);
  const activeWinner = gameState === 'GAME_OVER' ? summary.winner : null;

  const isFullBleedStage = isFullscreen || settings.cameraView === 'wide';

  return (
    <div
      ref={fullscreenRootRef}
      dir={t.dir}
      className={
        isFullscreen
          ? 'fixed inset-0 z-40 h-dvh w-screen overflow-hidden flex flex-col bg-[#07050c] text-[#f4efe6] select-none'
          : 'h-dvh w-screen overflow-hidden flex flex-col bg-[#07050c] text-[#f4efe6] select-none'
      }
    >
      {/* Full-Viewport Dark-Fantasy Game Stage */}
      <main
        className={`flex-1 min-h-0 w-full flex items-center justify-center ${
          isFullBleedStage ? 'p-0' : 'p-0 sm:p-2.5 md:p-3.5'
        }`}
      >
        <section
          aria-label={t.gamePaneLabel}
          className={`relative w-full h-full flex flex-col overflow-hidden bg-[#09070f] ${
            isFullBleedStage
              ? 'border-0'
              : 'max-w-[1440px] border-0 sm:border border-[#332948] shadow-[0_24px_80px_rgba(0,0,0,0.85)]'
          }`}
        >
          {/* Isolated 60Hz Fixed-Timestep Pixel-Art Arena */}
          <div
            ref={gameStageRef}
            tabIndex={0}
            className="relative flex-1 min-h-0 flex items-center justify-center bg-[#09070f] outline-none touch-none"
            onContextMenu={(e) => {
              if (gameState === 'PLAYING' && activeModal === 'none') {
                e.preventDefault();
              }
            }}
            onPointerDown={(e) => {
              cutsceneVoice.unlock();
              gameStageRef.current?.focus({ preventScroll: true });
              if (gameState === 'PLAYING' && activeModal === 'none' && e.pointerType !== 'touch') {
                if (e.button === 0) {
                  engineRef.current?.triggerSlot1();
                } else if (e.button === 2) {
                  engineRef.current?.triggerSlot2();
                }
              }
            }}
          >
            <canvas
              ref={canvasRef}
              className={`w-full h-full pixelated ${
                isFullBleedStage ? 'object-contain' : 'object-contain'
              }`}
              aria-label="The Final Boss to Heaven pixel game stage"
            />

            {/* Optional Subtle Retro CRT Scanlines */}
            {crtEnabled && (
              <div
                aria-hidden="true"
                className="retro-scanlines absolute inset-0 z-[5] pointer-events-none opacity-45"
              />
            )}

            {/* ATMOSPHERIC DARK-FANTASY TITLE SCREEN */}
            {gameState === 'TITLE' && (
              <TitleScreen
                lang={lang}
                zone2CheckpointUnlocked={zone2CheckpointUnlocked}
                selectedIndex={titleMenuIndex}
                onSelectIndex={setTitleMenuIndex}
                onTriggerAction={handleTitleAction}
                activeSession={activeSession}
                connectedController={connectedController}
                isFullscreen={isFullscreen}
                onOpenProfile={() => {
                  setRegError(null);
                  setRegModalOpen(true);
                }}
                onToggleFullscreen={toggleFullscreen}
                onOpenCodePanel={() => setActiveModal('code')}
              />
            )}

            {/* THE LAST DANCE CLIMAX BANNER OVERLAY */}
            {gameState === 'PLAYING' && hud.lastDanceBannerActive && (
              <div
                dir="ltr"
                className="absolute inset-0 z-20 flex flex-col items-center justify-center pointer-events-none px-4"
              >
                <div className="w-full max-w-2xl flex flex-col items-center text-center">
                  <div className="w-3/4 h-[2px] bg-gradient-to-r from-transparent via-amber-400 to-transparent shadow-[0_0_14px_rgba(251,191,36,0.9)]" />
                  <h2
                    className="my-2 sm:my-3 font-pixel text-3xl sm:text-5xl md:text-6xl font-black tracking-[0.14em] uppercase text-transparent bg-clip-text bg-gradient-to-b from-[#fff7cc] via-[#fbbf24] to-[#dc2626] drop-shadow-[0_4px_0_#1a0505] select-none animate-pulse"
                    style={{
                      WebkitTextStroke: '1.5px #2a0707',
                      filter: 'drop-shadow(0 0 18px rgba(239,68,68,0.85))',
                    }}
                  >
                    THE LAST DANCE
                  </h2>
                  <div className="w-3/4 h-[2px] bg-gradient-to-r from-transparent via-red-500 to-transparent shadow-[0_0_14px_rgba(239,68,68,0.9)]" />
                </div>
              </div>
            )}

            {/* POST-DRAGON ZONE 2 CHECKPOINT SAVED BANNER */}
            {gameState === 'PLAYING' && hud.zone2CheckpointBannerActive && (
              <div className="absolute inset-x-0 top-16 sm:top-20 z-20 flex justify-center pointer-events-none px-4">
                <div className="px-5 py-2.5 bg-[#120e1e]/94 border-2 border-amber-300 pixel-frame shadow-[0_0_24px_rgba(251,191,36,0.45)] text-center">
                  <div className="w-full h-[1px] bg-gradient-to-r from-transparent via-amber-300 to-transparent mb-1.5" />
                  <p className="font-pixel text-xs sm:text-base font-bold tracking-wider text-amber-200 drop-shadow-[0_2px_0_#140b18]">
                    {t.checkpointBannerTitle}
                  </p>
                  <div className="w-full h-[1px] bg-gradient-to-r from-transparent via-amber-400 to-transparent mt-1.5" />
                </div>
              </div>
            )}

            {/* CUTSCENE SUBTITLES & DYNAMIC BOSS BANTER */}
            {gameState === 'PLAYING' && (
              <DialogueBox
                cue={dialogueCue}
                cutsceneLocked={hud.cutsceneActive}
                onSkipCutscene={() => engineRef.current?.skipCutscene()}
              />
            )}

            {/* ACTIVE GAMEPLAY HUD */}
            {gameState !== 'TITLE' && (
              <div
                className={`absolute inset-0 z-10 flex flex-col justify-between pointer-events-none p-2.5 sm:p-4 transition-opacity duration-200 ${
                  hud.lastDanceCinematic || hud.cutsceneActive ? 'opacity-15' : 'opacity-100'
                }`}
              >
                {/* Top Perimeter Status Clusters */}
                <div
                  dir="ltr"
                  className="grid grid-cols-[1fr_auto_1fr] items-start gap-2 sm:gap-3 w-full"
                >
                  {/* Left Column: Warrior HP + Compact Combat Timer */}
                  <div className="flex flex-col items-start gap-1.5 max-w-[245px] w-full">
                    <div
                      className={`w-full bg-[#161124]/92 border-2 px-2.5 py-1.5 pixel-frame ${
                        hud.warriorPoisoned
                          ? 'border-lime-400 shadow-[0_0_8px_rgba(132,204,22,0.45)]'
                          : hud.warriorAwakened
                            ? 'border-amber-400'
                            : 'border-[#473d61]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1.5">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <WarriorPixelIcon />
                          <span className="font-bold text-xs text-[#f4efe6] truncate">
                            {activeSession?.playerName || t.warriorName}
                          </span>
                        </div>
                        <span
                          className={`text-[10px] font-mono-num whitespace-nowrap ${
                            hud.warriorPoisoned
                              ? 'text-lime-300 font-bold animate-pulse'
                              : hud.warriorAwakened
                                ? 'text-amber-300 font-bold'
                                : 'text-sky-300'
                          }`}
                        >
                          {hud.warriorPoisoned
                            ? t.poisonedTag
                            : hud.warriorAwakened
                              ? `${t.awakenedTag} · ${t.tripleJumpTag}`
                              : hud.maxJumps >= 3
                                ? t.tripleJumpTag
                                : `${t.dmgLabel}: ${hud.slots?.[0] ? getEquipDisplayPower(hud.slots[0]) : BATTLE_CONFIG.warriorDmg}`}
                        </span>
                      </div>

                      <div className="mt-1 h-3 w-full bg-[#0c0914] border border-[#3a3152] p-0.5 flex gap-0.5">
                        <div
                          className={`h-full transition-all duration-150 ${
                            hud.warriorPoisoned
                              ? 'bg-gradient-to-r from-lime-500 via-emerald-400 to-lime-300'
                              : hud.warriorAwakened
                                ? 'bg-gradient-to-r from-orange-500 via-amber-400 to-yellow-300'
                                : isOverhealed
                                  ? 'bg-emerald-400'
                                  : warriorBarPct <= 30
                                    ? 'bg-rose-500'
                                    : 'bg-emerald-500'
                          }`}
                          style={{ width: `${warriorBarPct}%` }}
                        />
                      </div>

                      <div className="mt-1 flex items-center justify-between text-[11px] font-mono-num gap-1.5">
                        <span
                          className={
                            hud.warriorAwakened
                              ? 'text-amber-200 font-bold'
                              : isOverhealed
                                ? 'text-emerald-300 font-bold'
                                : 'text-[#e5dcf0]'
                          }
                        >
                          {t.hpLabel}: {hud.warriorHp}/{hud.warriorMaxHp}
                          {hud.warriorShield > 0 && (
                            <span className="ml-1 text-amber-300 font-bold">
                              +{hud.warriorShield}
                            </span>
                          )}
                        </span>
                        <div
                          className="flex items-center gap-0.5"
                          aria-label={`Heal charges ${hud.healCharges} of ${hud.maxHealCharges}`}
                        >
                          {Array.from({ length: hud.maxHealCharges }).map((_, idx) => {
                            const filled = idx < hud.healCharges;
                            return (
                              <span
                                key={idx}
                                className={`inline-block w-2 h-2.5 border ${
                                  filled
                                    ? 'bg-emerald-400 border-emerald-200'
                                    : 'bg-[#0c0914] border-[#3a3152]'
                                }`}
                              />
                            );
                          })}
                          <span
                            className={`ml-1 text-[10px] font-bold ${
                              hud.healCharges > 0 ? 'text-emerald-300' : 'text-rose-400'
                            }`}
                          >
                            {hud.healCharges}/{hud.maxHealCharges}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Compact Side Battle Timer */}
                    {!hud.cutsceneActive && (
                      <div
                        className={`inline-flex items-center gap-1.5 bg-[#130f1f]/90 border px-2 py-0.5 pixel-frame text-[11px] font-mono-num tabular-nums transition-colors duration-150 ${
                          hud.battleTimerPaused
                            ? 'border-[#3a3152] text-[#9e92b5]'
                            : 'border-[#473d61] text-amber-200'
                        }`}
                        aria-label="Combat timer"
                      >
                        <Clock
                          className={`w-3 h-3 shrink-0 ${
                            hud.battleTimerPaused ? 'text-[#7c7096]' : 'text-amber-400'
                          }`}
                        />
                        <span>
                          {(() => {
                            const totalTenths = Math.floor(hud.battleTimeMs / 100);
                            const tenths = totalTenths % 10;
                            const totalSec = Math.floor(totalTenths / 10);
                            const mins = Math.floor(totalSec / 60);
                            const secs = totalSec % 60;
                            return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${tenths}`;
                          })()}
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Center Pause, Quick In-Game Options & Compact Log */}
                  <div className="flex flex-col items-center gap-1">
                    <div className="flex items-center gap-1 pointer-events-auto">
                      <button
                        type="button"
                        onClick={() => {
                          sound.playUiTick();
                          setGameState((prev) => (prev === 'PLAYING' ? 'PAUSED' : 'PLAYING'));
                        }}
                        aria-label={t.pauseAria}
                        className="h-8 w-8 flex items-center justify-center border-2 border-[#473d61] bg-[#161124]/92 hover:border-amber-400 text-[#f4efe6] transition-colors duration-150 cursor-pointer"
                      >
                        <Pause className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={toggleMute}
                        aria-label={t.muteAria}
                        className="h-8 w-8 flex items-center justify-center border-2 border-[#473d61] bg-[#161124]/92 hover:border-amber-400 text-[#f4efe6] transition-colors duration-150 cursor-pointer"
                      >
                        {muted ? (
                          <VolumeX className="w-3.5 h-3.5" />
                        ) : (
                          <Volume2 className="w-3.5 h-3.5" />
                        )}
                      </button>
                      {isFullscreen && (
                        <button
                          type="button"
                          onClick={toggleLang}
                          className="h-8 px-2 border-2 border-[#473d61] bg-[#161124]/92 hover:border-amber-400 text-[10px] font-pixel text-[#f4efe6] transition-colors duration-150 cursor-pointer whitespace-nowrap"
                        >
                          {lang === 'ar' ? 'EN' : 'عربي'}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={toggleFullscreen}
                        aria-label={isFullscreen ? t.exitFullscreenBtn : t.fullscreenBtn}
                        className="h-8 w-8 flex items-center justify-center border-2 border-[#473d61] bg-[#161124]/92 hover:border-amber-400 text-amber-200 transition-colors duration-150 cursor-pointer"
                      >
                        {isFullscreen ? (
                          <Minimize className="w-3.5 h-3.5" />
                        ) : (
                          <Maximize className="w-3.5 h-3.5" />
                        )}
                      </button>
                    </div>
                    <div className="hidden xl:block bg-[#130f1f]/90 border border-[#473d61] px-2.5 py-0.5 text-center text-[11px] text-[#e8dff2] max-w-[240px] truncate">
                      {battleLog}
                    </div>
                  </div>

                  {/* Zone 1 Biome & NightBorne Gatekeeper HUD vs Zone 2 Final Boss (Armored Wyvern) HUD */}
                  {hud.stage === 1 ? (
                    <div className="flex flex-col items-end gap-1.5 justify-self-end w-full max-w-[265px]">
                      {hud.nightborneActive && !hud.nightborneDefeated ? (
                        <div
                          className={`bg-[#140a24]/94 border-2 px-2.5 py-1.5 pixel-frame w-full ${
                            hud.nightbornePhase2
                              ? 'border-fuchsia-400 shadow-[0_0_14px_rgba(192,132,252,0.55)]'
                              : 'border-purple-500 shadow-[0_0_10px_rgba(147,51,234,0.4)]'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-1.5">
                            <span
                              className={`text-[10px] font-mono-num whitespace-nowrap ${
                                hud.nightborneStunned
                                  ? 'text-amber-300 font-bold'
                                  : hud.nightbornePhase2
                                    ? 'text-fuchsia-300 font-bold animate-pulse'
                                    : 'text-purple-300'
                              }`}
                            >
                              {hud.nightborneStunned
                                ? t.stunnedTag
                                : hud.nightbornePhase2
                                  ? t.nightbornePhase2Tag
                                  : 'ZONE 1 BOSS'}
                            </span>
                            <div className="flex items-center gap-1.5 min-w-0">
                              <span className="font-bold text-xs text-purple-100 truncate">
                                {t.nightborneName}
                              </span>
                              <NightBornePixelIcon phase2={hud.nightbornePhase2} />
                            </div>
                          </div>

                          <div className="mt-1 h-3 w-full bg-[#090414] border border-purple-700/80 p-0.5">
                            <div
                              className={`h-full transition-all duration-100 ml-auto ${
                                hud.nightborneStunned
                                  ? 'bg-amber-400'
                                  : hud.nightbornePhase2
                                    ? 'bg-gradient-to-r from-fuchsia-400 via-purple-500 to-violet-700'
                                    : 'bg-gradient-to-r from-purple-400 via-violet-600 to-indigo-700'
                              }`}
                              style={{ width: `${nightborneBarPct}%` }}
                            />
                          </div>

                          <div className="mt-0.5 flex items-center justify-between text-[11px] font-mono-num">
                            <span className="text-purple-300/80">/ {hud.nightborneMaxHp}</span>
                            <span className="text-purple-100">
                              {t.hpLabel}: {hud.nightborneHp}
                            </span>
                          </div>
                        </div>
                      ) : (
                        <div
                          className={`px-2.5 py-1.5 pixel-frame w-full pointer-events-auto border-2 ${
                            hud.ascentGateOpen
                              ? 'bg-[#21180b]/94 border-amber-300 shadow-[0_0_14px_rgba(251,191,36,0.4)]'
                              : hud.zone2Biome === 'forge'
                                ? 'bg-[#21100c]/92 border-orange-500/75'
                                : hud.zone2Biome === 'sanctum'
                                  ? 'bg-[#170c26]/92 border-purple-400/75'
                                  : hud.zone2Biome === 'catacombs'
                                    ? 'bg-[#0b1f1a]/92 border-emerald-400/70'
                                    : 'bg-[#0e1b24]/92 border-teal-500/65'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span
                              className={`text-[11px] font-bold truncate ${
                                hud.ascentGateOpen
                                  ? 'text-amber-200'
                                  : hud.zone2Biome === 'forge'
                                    ? 'text-orange-200'
                                    : hud.zone2Biome === 'sanctum'
                                      ? 'text-purple-200'
                                      : hud.zone2Biome === 'catacombs'
                                        ? 'text-emerald-200'
                                        : 'text-teal-200'
                              }`}
                            >
                              {t.biomeName[hud.zone2Biome]}
                            </span>
                            <span
                              className={`text-[9px] font-mono-num font-bold px-1.5 py-0.5 border whitespace-nowrap shrink-0 ${
                                hud.ascentGateOpen
                                  ? 'border-amber-300/80 bg-amber-500/20 text-amber-200 animate-pulse'
                                  : 'border-teal-400/50 bg-[#0d1820] text-teal-200'
                              }`}
                            >
                              {hud.ascentGateOpen ? t.ascentGateReadyTag : t.stage1Badge}
                            </span>
                          </div>
                          <div className="mt-1 flex items-center justify-between gap-2 text-[10px] font-mono-num text-[#b8ccd6]">
                            <span className="truncate">
                              {t.enemiesSlainLabel(hud.zone2EnemiesSlain, hud.zone2EnemiesTotal)}
                            </span>
                            <span className="text-rose-300 shrink-0 font-bold">
                              {t.rareRelicsLabel(hud.rarePickupsFound, hud.rarePickupsTotal)}
                            </span>
                          </div>
                        </div>
                      )}

                      {/* Dead Cells Corner Minimap (Zone 1 Exploration) */}
                      {hud.minimap && !hud.cutsceneActive && (
                        <DungeonMinimap lang={lang} minimap={hud.minimap} />
                      )}
                    </div>
                  ) : (
                    <div
                      className={`bg-[#161124]/92 border-2 px-2.5 py-1.5 pixel-frame max-w-[255px] justify-self-end w-full ${
                        hud.dragonTransforming
                          ? 'border-amber-400'
                          : hud.lastDanceMode
                            ? 'border-amber-300 shadow-[0_0_10px_rgba(239,68,68,0.5)]'
                            : hud.dragonFurious
                              ? 'border-red-500'
                              : hud.dragonPhase2
                                ? 'border-[#ea580c]'
                                : 'border-amber-400/70'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1.5">
                        <span
                          className={`text-[10px] font-mono-num whitespace-nowrap ${
                            hud.dragonTransforming
                              ? 'text-amber-300 font-bold animate-pulse'
                              : hud.dragonStunned
                                ? 'text-amber-300 font-bold'
                                : hud.lastDanceMode
                                  ? 'text-amber-300 font-bold animate-pulse'
                                  : hud.dragonFurious
                                    ? 'text-red-400 font-bold animate-pulse'
                                    : hud.dragonPhase2
                                      ? 'text-orange-300 font-bold'
                                      : 'text-amber-200 font-bold'
                          }`}
                        >
                          {hud.dragonTransforming
                            ? t.fakeoutTag
                            : hud.dragonStunned
                              ? t.stunnedTag
                              : hud.lastDanceMode
                                ? `${t.lastDanceTag} (${BATTLE_CONFIG.dragonLastDanceDmg})`
                                : hud.dragonFurious
                                  ? t.furiousTag
                                  : hud.dragonPhase2
                                    ? `${t.phase2Tag} (${BATTLE_CONFIG.dragonPhase2Dmg})`
                                    : t.stage2Badge}
                        </span>
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span className="font-bold text-xs text-[#f4efe6] truncate">
                            {t.dragonName}
                          </span>
                          <DragonPixelIcon phase2={hud.dragonPhase2 || hud.dragonTransforming} />
                        </div>
                      </div>

                      <div className="mt-1 h-3 w-full bg-[#0c0914] border border-[#3a3152] p-0.5">
                        <div
                          className={`h-full transition-all duration-100 ml-auto ${
                            hud.dragonTransforming
                              ? 'bg-gradient-to-r from-amber-300 via-orange-500 to-red-500'
                              : hud.dragonStunned
                                ? 'bg-amber-400'
                                : hud.lastDanceMode
                                  ? 'bg-gradient-to-r from-yellow-300 via-red-600 to-rose-700'
                                  : hud.dragonFurious
                                    ? 'bg-gradient-to-r from-red-600 via-orange-500 to-amber-300'
                                    : hud.dragonPhase2
                                      ? 'bg-[#ea580c]'
                                      : 'bg-[#7c3aed]'
                          }`}
                          style={{ width: `${dragonBarPct}%` }}
                        />
                      </div>

                      <div className="mt-0.5 flex items-center justify-between text-[11px] font-mono-num">
                        <span className="text-[#9e92b5]">/ {hud.dragonMaxHp}</span>
                        <span className="text-[#e5dcf0]">
                          {t.hpLabel}: {hud.dragonHp}
                        </span>
                      </div>
                    </div>
                  )}
                </div>

                {/* NightBorne Undertaker Signature Move Callout + Hell's Gate Bind Escape Banner */}
                {gameState === 'PLAYING' && hud.nightborneActive && hud.nightborneMoveLabel && (
                  <div className="self-center pointer-events-none">
                    <div className="px-4 py-1 border-2 border-fuchsia-400/90 bg-[#140724]/92 pixel-frame shadow-[0_0_18px_rgba(192,132,252,0.6)]">
                      <span className="font-pixel text-[11px] sm:text-xs font-bold tracking-widest uppercase text-fuchsia-200">
                        {hud.nightborneMoveLabel}
                      </span>
                    </div>
                  </div>
                )}

                {gameState === 'PLAYING' && hud.warriorBound && (
                  <div className="self-center pointer-events-none">
                    <div className="px-4 py-1.5 border-2 border-fuchsia-300 bg-[#240736]/95 pixel-frame animate-pulse shadow-[0_0_20px_rgba(232,121,249,0.75)]">
                      <span className="font-pixel text-xs sm:text-sm font-black tracking-wide text-white">
                        {t.boundEscapePrompt}
                      </span>
                    </div>
                  </div>
                )}

                {/* Stage 1 Eastern Ascent Gate to Heaven / Final Boss Interactive Prompt */}
                {gameState === 'PLAYING' && hud.stage === 1 && hud.nearAscentGate && (
                  <div className="self-center pointer-events-auto">
                    <button
                      type="button"
                      onPointerDown={(e) => {
                        e.stopPropagation();
                        sound.playUiTick();
                        engineRef.current?.ascendToDragonFinalBoss();
                      }}
                      className="px-4 py-2 border-2 border-amber-300 bg-[#2b1d0c]/95 hover:bg-[#3d2911] text-amber-100 shadow-[0_0_22px_rgba(251,191,36,0.55)] text-xs sm:text-sm font-bold pixel-frame cursor-pointer whitespace-nowrap animate-pulse"
                    >
                      {t.ascentGatePrompt}
                    </button>
                  </div>
                )}

                {/* Stage 2 Optional Far-West Return-to-Zone-1 Archway Interactive Prompt */}
                {gameState === 'PLAYING' && hud.stage === 2 && hud.nearReturnToZone1Gate && (
                  <div className="self-center pointer-events-auto">
                    <button
                      type="button"
                      onPointerDown={(e) => {
                        e.stopPropagation();
                        engineRef.current?.triggerInteract();
                      }}
                      className="px-3.5 py-1.5 border-2 border-teal-400 bg-[#0d222b]/94 hover:border-amber-300 text-teal-100 shadow-[0_0_14px_rgba(45,212,191,0.45)] text-xs font-bold pixel-frame cursor-pointer whitespace-nowrap"
                    >
                      {t.returnZone1GatePrompt}
                    </button>
                  </div>
                )}

                {/* Dead Cells Loot Chest Prompt & Ground Loot Comparison Card */}
                {gameState === 'PLAYING' && hud.stage === 1 && hud.nearChest && !hud.nearbyLoot && (
                  <div className="self-center pointer-events-auto">
                    <button
                      type="button"
                      onPointerDown={(e) => {
                        e.stopPropagation();
                        engineRef.current?.triggerInteract();
                      }}
                      className="px-4 py-1.5 border-2 border-amber-300 bg-[#261a0c]/95 hover:bg-[#382610] text-amber-100 shadow-[0_0_16px_rgba(251,191,36,0.42)] text-xs font-bold pixel-frame cursor-pointer whitespace-nowrap"
                    >
                      {t.openChestPrompt}
                    </button>
                  </div>
                )}

                {gameState === 'PLAYING' && hud.stage === 1 && hud.nearbyLoot && !hud.cutsceneActive && (
                  hud.lootPromptExpanded ? (
                    <div className="pointer-events-auto absolute inset-0 z-30 flex items-center justify-center bg-black/55 backdrop-blur-[2px]">
                      <div className="flex flex-col items-center gap-2">
                        <div className="px-3 py-1 rounded bg-amber-500/20 border border-amber-400/50 text-amber-200 text-xs font-bold tracking-wide">
                          {lang === 'ar'
                            ? 'اللعبة متوقفة مؤقتاً · اضغط 1 أو 2 للتبديل · اضغط E للإغلاق'
                            : 'GAME PAUSED · Press 1 or 2 to Swap · Press E to Close'}
                        </div>
                        <LootCompareCard
                          lang={lang}
                          nearbyLoot={hud.nearbyLoot}
                          slots={hud.slots}
                          expanded={true}
                          onEquipSlot={(slotIdx) => engineRef.current?.equipNearbyLootToSlot(slotIdx)}
                          onDismiss={() => engineRef.current?.dismissLootPrompt()}
                        />
                      </div>
                    </div>
                  ) : (
                    <div className="pointer-events-none absolute bottom-24 left-1/2 -translate-x-1/2 z-20 px-3 py-1.5 rounded-lg bg-[#0d0b14]/90 border border-amber-400/60 text-amber-200 text-xs font-bold shadow-lg">
                      {lang === 'ar'
                        ? 'اضغط E لفحص وتبديل السلاح (إيقاف مؤقت)'
                        : 'Press E to Inspect & Swap Gear (Pauses Game)'}
                    </div>
                  )
                )}

                {/* Bottom Direct-Control Pads & Dead Cells 2-Slot Equipment HUD */}
                {isTouchLayout ? (
                  <div className="flex flex-col gap-1.5 w-full">
                    <div className="flex justify-start px-1">
                      <EquipmentHud
                        lang={lang}
                        slots={hud.slots}
                        activeAttackSlot={hud.activeAttackSlot}
                        slotCooldowns={hud.slotCooldowns}
                        comboStep={hud.comboStep}
                        connectedController={connectedController}
                        onTriggerSlot1={() => engineRef.current?.triggerSlot1()}
                        onTriggerSlot2={() => engineRef.current?.triggerSlot2()}
                      />
                    </div>
                    <TouchControls
                      lang={lang}
                      hud={hud}
                      disabled={hud.cutsceneActive || hud.lastDanceCinematic || gameState !== 'PLAYING'}
                      onMoveLeft={(held) => engineRef.current?.setMoveLeft(held)}
                      onMoveRight={(held) => engineRef.current?.setMoveRight(held)}
                      onDownHeld={(held) => engineRef.current?.setDownHeld(held)}
                      onJumpPress={() => engineRef.current?.triggerJump()}
                      onJumpRelease={() => engineRef.current?.setJumpHeld(false)}
                      onAttack={() => engineRef.current?.triggerSlot1()}
                      onParry={() => engineRef.current?.triggerSlot2()}
                      onDash={() => engineRef.current?.triggerDash()}
                      onHeal={() => engineRef.current?.triggerHeal()}
                      onInteract={() => engineRef.current?.triggerInteract()}
                    />
                  </div>
                ) : (
                  <div
                    dir="ltr"
                    className="flex items-end justify-between gap-2 w-full pointer-events-none"
                  >
                    {/* Bottom-Left: Authentic Dead Cells 2-Slot Equipment Loadout */}
                    <EquipmentHud
                      lang={lang}
                      slots={hud.slots}
                      activeAttackSlot={hud.activeAttackSlot}
                      slotCooldowns={hud.slotCooldowns}
                      comboStep={hud.comboStep}
                      connectedController={connectedController}
                      onTriggerSlot1={() => engineRef.current?.triggerSlot1()}
                      onTriggerSlot2={() => engineRef.current?.triggerSlot2()}
                    />

                    {/* Bottom-Right: Compact Roll & Heal Utility Controls */}
                    <div className="flex items-center gap-1.5 justify-end pointer-events-auto">
                      <button
                        type="button"
                        disabled={hud.dashCooldown > 0}
                        onPointerDown={(e) => {
                          e.stopPropagation();
                          engineRef.current?.triggerDash();
                        }}
                        className="h-10 sm:h-11 px-3 border-2 border-sky-400/80 bg-[#183354]/92 hover:bg-[#214570] active:translate-y-0.5 disabled:opacity-50 text-sky-100 font-bold text-xs flex flex-col items-center justify-center pixel-frame cursor-pointer touch-none whitespace-nowrap"
                      >
                        <span>{t.dashBtn}</span>
                        <span className="font-mono-num tabular-nums text-[9px] text-sky-300">
                          {hud.dashCooldown > 0
                            ? `${hud.dashCooldown.toFixed(1)}s`
                            : connectedController
                              ? connectedController.family === 'playstation'
                                ? '○'
                                : 'B'
                              : 'SHIFT'}
                        </span>
                      </button>

                      <button
                        type="button"
                        disabled={hud.healCooldown > 0 || hud.healCharges <= 0}
                        onPointerDown={(e) => {
                          e.stopPropagation();
                          engineRef.current?.triggerHeal();
                        }}
                        className="h-10 sm:h-11 px-3 border-2 border-[#6ee7b7] bg-[#167a56]/92 hover:bg-[#1b9167] active:translate-y-0.5 disabled:opacity-45 disabled:border-[#4b5563] disabled:bg-[#1f2937]/80 text-white font-bold text-xs flex flex-col items-center justify-center pixel-frame cursor-pointer touch-none whitespace-nowrap"
                      >
                        <span>{t.healBtn} (+{BATTLE_CONFIG.warriorHeal})</span>
                        <span className="font-mono-num tabular-nums text-[9px] text-emerald-100">
                          {hud.healCharges <= 0
                            ? t.noHealsLeft
                            : hud.healCooldown > 0
                              ? `${hud.healCooldown.toFixed(1)}s`
                              : connectedController
                                ? connectedController.family === 'playstation'
                                  ? `${hud.healCharges}/${hud.maxHealCharges} · R2`
                                  : `${hud.healCharges}/${hud.maxHealCharges} · RT`
                                : `${hud.healCharges}/${hud.maxHealCharges} · H`}
                        </span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* UNIFIED DARK-FANTASY PAUSE MENU */}
            {gameState === 'PAUSED' && (
              <PauseMenu
                lang={lang}
                stage={hud.stage}
                zone2CheckpointUnlocked={zone2CheckpointUnlocked}
                selectedIndex={pauseMenuIndex}
                onSelectIndex={setPauseMenuIndex}
                onTriggerAction={handlePauseAction}
              />
            )}

            {/* VICTORY / GAME OVER MODAL */}
            {gameState === 'GAME_OVER' && (
              <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#09070f]/84 p-4">
                <div
                  className={`w-full max-w-sm bg-[#181326] border-2 p-5 pixel-frame text-center ${
                    summary.winner === 'warrior'
                      ? 'border-amber-300 shadow-[0_0_28px_rgba(251,191,36,0.45)]'
                      : summary.winner === 'nightborne_victory'
                        ? 'border-purple-400 shadow-[0_0_24px_rgba(168,85,247,0.45)]'
                        : summary.winner === 'zone1_defeat' || summary.winner === 'zone2_defeat'
                          ? 'border-rose-500/80'
                          : 'border-[#6a5a91]'
                  }`}
                >
                  <div className="flex justify-center items-center gap-2 mb-2">
                    {summary.winner === 'nightborne_victory' ? (
                      <>
                        <WarriorPixelIcon />
                        <NightBornePixelIcon phase2 />
                      </>
                    ) : summary.winner === 'zone1_defeat' || summary.winner === 'zone2_defeat' ? (
                      hud.nightborneActive ? (
                        <NightBornePixelIcon phase2={hud.nightbornePhase2} />
                      ) : (
                        <WarriorPixelIcon />
                      )
                    ) : summary.winner === 'warrior' ? (
                      <>
                        <WarriorPixelIcon />
                        <DragonPixelIcon phase2 />
                      </>
                    ) : (
                      <DragonPixelIcon phase2={hud.dragonPhase2} />
                    )}
                  </div>

                  <h2
                    className={`font-pixel text-lg sm:text-xl font-bold ${
                      summary.winner === 'nightborne_victory'
                        ? 'text-purple-300'
                        : summary.winner === 'warrior'
                          ? 'text-amber-300'
                          : 'text-rose-400'
                    }`}
                  >
                    {summary.winner === 'nightborne_victory'
                      ? t.nightborneVictoryTitle
                      : summary.winner === 'zone1_defeat' || summary.winner === 'zone2_defeat'
                        ? t.zone1DefeatTitle
                        : summary.winner === 'warrior'
                          ? t.warriorWins
                          : t.dragonWins}
                  </h2>

                  {summary.winner === 'nightborne_victory' ||
                  summary.winner === 'zone1_defeat' ||
                  summary.winner === 'zone2_defeat' ? (
                    <p className="mt-1 text-[11px] font-mono-num text-purple-200/90">
                      {t.biomeName[hud.zone2Biome]} ·{' '}
                      {t.enemiesSlainLabel(hud.zone2EnemiesSlain, hud.zone2EnemiesTotal)}
                    </p>
                  ) : (
                    activeSession && (
                      <p className="mt-1 text-[11px] font-mono-num text-[#cbbfe0]">
                        {activeSession.playerName} ·{' '}
                        {activeSession.mode === 'online' ? t.recordedOnlineTag : t.recordedLocalTag}
                      </p>
                    )
                  )}

                  <div className="mt-4 grid grid-cols-2 gap-2 text-xs">
                    <div className="bg-[#110d1b] border border-[#3a3152] px-2.5 py-1.5">
                      <div className="text-[#9e92b5]">{t.timeStat}</div>
                      <div className="font-mono-num text-base font-bold text-[#f4efe6]">
                        {formatDurationMs(summary.durationMs || summary.durationSec * 1000)}
                      </div>
                    </div>
                    <div className="bg-[#110d1b] border border-[#3a3152] px-2.5 py-1.5">
                      <div className="text-[#9e92b5]">{t.dealtStat}</div>
                      <div className="font-mono-num text-base font-bold text-amber-300">
                        {summary.damageDealt}
                      </div>
                    </div>
                    <div className="bg-[#110d1b] border border-[#3a3152] px-2.5 py-1.5">
                      <div className="text-[#9e92b5]">{t.critsStat}</div>
                      <div className="font-mono-num text-base font-bold text-yellow-300">
                        {summary.critsLanded}
                      </div>
                    </div>
                    <div className="bg-[#110d1b] border border-[#3a3152] px-2.5 py-1.5">
                      <div className="text-[#9e92b5]">{t.parriesStat}</div>
                      <div className="font-mono-num text-base font-bold text-sky-300">
                        {summary.parriesLanded}
                      </div>
                    </div>
                  </div>

                  {activeSession?.mode === 'local' &&
                    (summary.winner === 'warrior' || summary.winner === 'dragon') && (
                      <button
                        type="button"
                        onClick={() => {
                          setRegError(null);
                          setRegModalOpen(true);
                        }}
                        className="mt-3 w-full h-9 px-3 border border-amber-400/70 bg-[#2a1d18] hover:bg-[#38251e] text-amber-200 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <Globe className="w-3.5 h-3.5 text-amber-300" />
                        <span>{t.syncResultOnlineBtn}</span>
                      </button>
                    )}

                  <div className="mt-4 flex flex-col sm:flex-row gap-2.5 justify-center flex-wrap">
                    {summary.winner === 'zone1_defeat' || summary.winner === 'zone2_defeat' ? (
                      <>
                        <button
                          type="button"
                          onClick={retryZone1}
                          className="h-11 px-5 border-2 border-teal-300 bg-[#0f766e] hover:bg-[#115e59] text-white font-bold text-sm flex items-center justify-center gap-2 pixel-frame transition-colors duration-150 cursor-pointer whitespace-nowrap"
                        >
                          <RotateCcw className="w-4 h-4" />
                          <span>{t.retryZone1Btn}</span>
                        </button>
                        {zone2CheckpointUnlocked && (
                          <button
                            type="button"
                            onClick={() => startZone2Dragon(false)}
                            className="h-11 px-4 border-2 border-amber-400/75 bg-[#2a1514] hover:border-amber-300 text-amber-100 font-bold text-xs transition-colors duration-150 cursor-pointer whitespace-nowrap"
                          >
                            {t.continueZone2Btn}
                          </button>
                        )}
                      </>
                    ) : summary.winner === 'dragon' ? (
                      <>
                        <button
                          type="button"
                          onClick={() => startZone2Dragon(false)}
                          className="h-11 px-5 border-2 border-amber-300 bg-[#d9483b] hover:bg-[#eb594b] text-white font-bold text-sm flex items-center justify-center gap-2 pixel-frame transition-colors duration-150 cursor-pointer whitespace-nowrap"
                        >
                          <RotateCcw className="w-4 h-4" />
                          <span>{t.retryDragonBtn}</span>
                        </button>
                        <button
                          type="button"
                          onClick={startZone1Depths}
                          className="h-11 px-4 border-2 border-teal-400/70 bg-[#0e242e] hover:border-amber-300 text-teal-100 font-bold text-xs transition-colors duration-150 cursor-pointer whitespace-nowrap"
                        >
                          {t.returnZone1PauseBtn}
                        </button>
                      </>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => startZone2Dragon(false)}
                          className="h-11 px-5 border-2 border-amber-300 bg-[#d9483b] hover:bg-[#eb594b] text-white font-bold text-sm flex items-center justify-center gap-2 pixel-frame transition-colors duration-150 cursor-pointer whitespace-nowrap"
                        >
                          <RotateCcw className="w-4 h-4" />
                          <span>{t.retryDragonBtn}</span>
                        </button>
                        <button
                          type="button"
                          onClick={startZone1Depths}
                          className="h-11 px-4 border-2 border-teal-400/70 bg-[#0e242e] hover:border-amber-300 text-teal-100 font-bold text-xs transition-colors duration-150 cursor-pointer whitespace-nowrap"
                        >
                          {t.replayZone1Btn}
                        </button>
                      </>
                    )}

                    <button
                      type="button"
                      onClick={returnToTitle}
                      className="h-11 px-4 border-2 border-[#473d61] bg-[#241c38] hover:border-amber-400 text-[#f4efe6] font-bold text-sm transition-colors duration-150 cursor-pointer whitespace-nowrap"
                    >
                      {t.titleMenuBtn}
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        </section>
      </main>

      {/* Controls Overlay Modal */}
      <ControlsModal
        open={activeModal === 'controls'}
        lang={lang}
        activeTab={controlsTab}
        onChangeTab={setControlsTab}
        onClose={() => setActiveModal('none')}
      />

      {/* Persisted Settings Overlay Modal */}
      <SettingsModal
        open={activeModal === 'settings'}
        settings={settings}
        isFullscreen={isFullscreen}
        zone2CheckpointUnlocked={zone2CheckpointUnlocked}
        onUpdateSettings={updateSettings}
        onToggleFullscreen={toggleFullscreen}
        onResetCheckpoint={handleResetCheckpoint}
        onClose={() => setActiveModal('none')}
      />

      {/* Global Leaderboard Overlay Modal */}
      {activeModal === 'leaderboard' && (
        <div
          dir={t.dir}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#06040b]/84 backdrop-blur-[2px] p-3 sm:p-6"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              sound.playMenuBack();
              setActiveModal('none');
            }
          }}
        >
          <div className="relative w-full max-w-2xl h-[82dvh] flex flex-col gothic-panel border border-[#524370] pixel-frame overflow-hidden">
            <div className="px-4 py-3 flex items-center justify-between gap-2 border-b border-[#2e2542] bg-[#100c1b]">
              <h2 className="font-pixel text-sm sm:text-base tracking-wider text-amber-200">
                {lang === 'ar' ? 'الترتيب العالمي' : 'GLOBAL LEADERBOARD'}
              </h2>
              <button
                type="button"
                onClick={() => {
                  sound.playMenuBack();
                  setActiveModal('none');
                }}
                aria-label={lang === 'ar' ? 'إغلاق' : 'Close'}
                className="h-9 w-9 flex items-center justify-center border border-[#473b61] bg-[#181226] hover:border-amber-400 text-[#e8dff2] transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 min-h-0 overflow-hidden">
              <LeaderboardPortal
                lang={lang}
                activeSession={activeSession}
                players={displayedPlayers}
                recentMatches={displayedMatches}
                loading={boardLoading}
                syncError={syncError}
                isSubmittingMatch={isSubmittingMatch}
                onOpenRegistration={() => {
                  setRegError(null);
                  setRegModalOpen(true);
                }}
                onUpgradeToOnline={() => {
                  setRegError(null);
                  setRegModalOpen(true);
                }}
              />
            </div>
          </div>
        </div>
      )}

      {/* Optional C++ Source Reference Modal */}
      {activeModal === 'code' && (
        <div
          dir={t.dir}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#06040b]/84 backdrop-blur-[2px] p-3 sm:p-6"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              sound.playMenuBack();
              setActiveModal('none');
            }
          }}
        >
          <div className="relative w-full max-w-3xl h-[82dvh] flex flex-col gothic-panel border border-[#524370] pixel-frame overflow-hidden">
            <div className="px-4 py-3 flex items-center justify-between gap-2 border-b border-[#2e2542] bg-[#100c1b]">
              <h2 className="font-pixel text-sm sm:text-base tracking-wider text-sky-200">
                {lang === 'ar' ? 'كود C++ المرجعي' : 'C++ REFERENCE CODE'}
              </h2>
              <button
                type="button"
                onClick={() => {
                  sound.playMenuBack();
                  setActiveModal('none');
                }}
                aria-label={lang === 'ar' ? 'إغلاق' : 'Close'}
                className="h-9 w-9 flex items-center justify-center border border-[#473b61] bg-[#181226] hover:border-amber-400 text-[#e8dff2] transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 min-h-0 overflow-hidden">
              <CppCodePanel lang={lang} lastEvent={hud.lastEvent} winner={activeWinner} />
            </div>
          </div>
        </div>
      )}

      {/* Player Registration / Profile Modal */}
      <PlayerRegistrationModal
        open={regModalOpen}
        lang={lang}
        initialName={activeSession?.playerName || ''}
        isGoogleSignedIn={Boolean(firebaseUser)}
        currentUid={firebaseUser?.uid || null}
        googleEmail={firebaseUser?.email || null}
        existingPlayers={onlinePlayers}
        canDismiss
        isSubmitting={isRegistering}
        submitError={regError}
        popupAuthIssue={popupAuthIssue}
        infoNotice={regNotice}
        onGoogleSignInRestore={handleGoogleSignInRestore}
        onGoogleSignOut={handleGoogleSignOut}
        onSubmitOnline={handleOnlineRegister}
        onSubmitLocal={handleLocalRegister}
        onClose={() => {
          setRegNotice(null);
          setRegError(null);
          setPopupAuthIssue(false);
          setRegModalOpen(false);
        }}
      />
    </div>
  );
}
