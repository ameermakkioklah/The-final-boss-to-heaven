import {
  CutsceneDirector,
  type CutscenePhase,
  type DialogueCue,
  lerp,
} from './cutscene';
import { sound, type DragonHitSource } from './sound';
import {
  drawDragonArticulated,
  type DragonPoseKind,
} from './dragonAnimator';
import {
  drawMartialHeroFrame,
  getGameSprites,
  getMartialHeroSpriteSheet,
  type GameSprites,
  type MartialHeroAnim,
  type PlayerSpriteSheet,
} from './sprites';
import {
  drawHeroBackGear,
  drawHeroEquippedGear,
  drawHeroWeaponSlashVfx,
  type HeroGearDrawOpts,
  type HeroGearPose,
} from './heroGearRenderer';
import {
  BATTLE_CONFIG,
  type BattleSummary,
  type CombatEvent,
  type EquipItem,
  type EquipTier,
  type GroundLootSnapshot,
  type HudSnapshot,
  type MinimapSnapshot,
  type ShieldType,
  type WeaponType,
  type WeaponWeightClass,
} from './types';
import {
  SHIELD_PROFILES,
  canEquipInSlot,
  createStarterLoadout,
  getTierMultiplier,
  rollRandomLootItem,
} from './equipment';
import { bossMusic } from './music';
import { cutsceneVoice } from './voice';
import {
  ARENA_HEIGHT,
  ARENA_SEAL_BLOCK,
  ARENA_WIDTH,
  DUNGEON_CHESTS,
  DUNGEON_CLIMBABLES,
  DUNGEON_ELEVATORS,
  DUNGEON_HAZARD_POOLS,
  DUNGEON_PLATFORMS,
  DUNGEON_SLOPES,
  DUNGEON_SOLID_BLOCKS,
  DUNGEON_PROPS,
  DUNGEON_WORLD_HEIGHT,
  DUNGEON_WORLD_WIDTH,
  NIGHTBORNE_SPAWN_X,
  SANCTUM_ASCENT_GATE,
  SANCTUM_BOSS_GATE,
  SANCTUM_FLOOR_Y,
  SANCTUM_MIN_X,
  SANCTUM_MAX_X,
  ZONE1_START_POS,
  ZONE2_CHECKPOINT_BRAZIER,
  ZONE2_RETURN_TO_DEPTHS_GATE,
  getSlopeYAt,
  getZone2BiomeAtX,
  pickRandomRarePickups,
  type ActiveRarePickup,
  type SolidBlock,
} from './dungeonMap';
import {
  drawDungeonGroundLoots,
  drawDungeonLootChests,
  drawDungeonParallaxBackdrop,
  drawDungeonSmolderingArena,
  drawDungeonWorld,
  getBridgeSagAt,
  getDungeonDepthFactor,
  renderDungeonEmissives,
  renderLootEmissives,
  type ActiveElevatorState,
  type ActiveGroundLootState,
  type ActiveLootChestState,
} from './dungeonRenderer';
import {
  DungeonEnemySystem,
  type EnemyUpdateCallbacks,
  type WarriorGrabPose,
} from './dungeonEnemies';

// Zoomed-out Dead Cells wide FOV (576x324 exact 16:9 native pixel buffer, +20% wider sightlines)
export const VIEW_WIDTH = 576;
export const VIEW_HEIGHT = 324;
export const WORLD_WIDTH = DUNGEON_WORLD_WIDTH;
export const WORLD_HEIGHT = DUNGEON_WORLD_HEIGHT;
const BASE_GROUND_Y = 292;
const FIXED_DT = 1 / 60;
const WARRIOR_FEET_OFFSET = 24;
const WYVERN_W = 80;
const WYVERN_H = 56;

interface Platform {
  x: number;
  y: number;
  w: number;
  oneWay: boolean;
}

const PLATFORMS: Platform[] = [
  { x: 16, y: 282, w: 224, oneWay: false },
  { x: 240, y: 288, w: 260, oneWay: false },
  { x: 500, y: 292, w: 360, oneWay: false },
  { x: 860, y: 286, w: 250, oneWay: false },
  { x: 1110, y: 278, w: 250, oneWay: false },
  { x: 88, y: 234, w: 136, oneWay: true },
  { x: 290, y: 192, w: 152, oneWay: true },
  { x: 492, y: 232, w: 124, oneWay: true },
  { x: 604, y: 162, w: 156, oneWay: true },
  { x: 744, y: 232, w: 124, oneWay: true },
  { x: 916, y: 190, w: 152, oneWay: true },
  { x: 1136, y: 228, w: 136, oneWay: true },
];

function getBaseFloorYAt(x: number): number {
  if (x < 240) return 282;
  if (x < 500) return 288;
  if (x < 860) return 292;
  if (x < 1110) return 286;
  return 278;
}

interface WeaponSpec {
  weightClass: WeaponWeightClass;
  moveSpeedMult: number;
  reach: number;
  height: number;
  offsetY: number;
  baseDmg: [number, number, number];
  critMult: number;
  windups: [number, number, number];
  actives: [number, number, number];
  recoveries: [number, number, number];
  postComboCooldown: number;
  hitstop: number;
  knockback: number;
  smearColor: string;
  arcSpan: number;
  isThrust?: boolean;
}

const WEAPON_SPECS: Record<WeaponType, WeaponSpec> = {
  broadsword: {
    weightClass: 'balanced',
    moveSpeedMult: 1.0,
    reach: 50,
    height: 44,
    offsetY: -22,
    baseDmg: [21, 24, 32],
    critMult: 1.5,
    windups: [0.132, 0.128, 0.155],
    actives: [0.085, 0.085, 0.105],
    recoveries: [0.135, 0.135, 0.215],
    postComboCooldown: 0.24,
    hitstop: 0.046,
    knockback: 12,
    smearColor: '#67e8f9',
    arcSpan: 18,
  },
  daggers: {
    weightClass: 'light',
    moveSpeedMult: 1.06,
    reach: 34,
    height: 36,
    offsetY: -16,
    baseDmg: [14, 16, 23],
    critMult: 1.85,
    windups: [0.072, 0.068, 0.086],
    actives: [0.064, 0.064, 0.082],
    recoveries: [0.084, 0.084, 0.145],
    postComboCooldown: 0.17,
    hitstop: 0.026,
    knockback: 6,
    smearColor: '#34d399',
    arcSpan: 13,
  },
  spear: {
    weightClass: 'balanced',
    moveSpeedMult: 1.0,
    reach: 68,
    height: 28,
    offsetY: -12,
    baseDmg: [20, 23, 30],
    critMult: 1.65,
    windups: [0.142, 0.138, 0.165],
    actives: [0.09, 0.09, 0.11],
    recoveries: [0.145, 0.145, 0.225],
    postComboCooldown: 0.25,
    hitstop: 0.046,
    knockback: 14,
    smearColor: '#93c5fd',
    arcSpan: 12,
    isThrust: true,
  },
  axe: {
    weightClass: 'heavy',
    moveSpeedMult: 0.85,
    reach: 56,
    height: 52,
    offsetY: -28,
    baseDmg: [35, 40, 54],
    critMult: 1.55,
    windups: [0.245, 0.255, 0.29],
    actives: [0.105, 0.105, 0.125],
    recoveries: [0.265, 0.275, 0.325],
    postComboCooldown: 0.34,
    hitstop: 0.074,
    knockback: 22,
    smearColor: '#f97316',
    arcSpan: 22,
  },
  katana: {
    weightClass: 'light',
    moveSpeedMult: 1.05,
    reach: 48,
    height: 40,
    offsetY: -20,
    baseDmg: [18, 21, 29],
    critMult: 1.72,
    windups: [0.09, 0.086, 0.11],
    actives: [0.075, 0.075, 0.095],
    recoveries: [0.105, 0.105, 0.172],
    postComboCooldown: 0.2,
    hitstop: 0.032,
    knockback: 9,
    smearColor: '#38bdf8',
    arcSpan: 18,
  },
  mace: {
    weightClass: 'heavy',
    moveSpeedMult: 0.82,
    reach: 52,
    height: 54,
    offsetY: -30,
    baseDmg: [34, 39, 52],
    critMult: 1.6,
    windups: [0.27, 0.28, 0.31],
    actives: [0.11, 0.11, 0.13],
    recoveries: [0.28, 0.29, 0.34],
    postComboCooldown: 0.36,
    hitstop: 0.078,
    knockback: 24,
    smearColor: '#fbbf24',
    arcSpan: 20,
  },
};

interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
  size: number;
  gravity: number;
  splats?: boolean;
}

interface SplatDecal {
  x: number;
  y: number;
  w: number;
  color: string;
  life: number;
}

interface GhostImage {
  x: number;
  y: number;
  facing: 1 | -1;
  anim: MartialHeroAnim;
  frame: number;
  tint: 'none' | 'cyan' | 'gold';
  life: number;
  maxLife: number;
}

interface WyvernTrail {
  x: number;
  y: number;
  facing: 1 | -1;
  infernal: boolean;
  life: number;
  maxLife: number;
}

interface FloatingText {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  scale: number;
  life: number;
}

interface CrystalShard {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  reflected: boolean;
  fiery: boolean;
  homing?: boolean;
}

interface SlashWave {
  x: number;
  y: number;
  vx: number;
  life: number;
  hitDone: boolean;
}

interface LightningStrike {
  x: number;
  delay: number;
  flashLife: number;
  struck: boolean;
}

interface FlamePatch {
  x: number;
  y: number;
  w: number;
  life: number;
  maxLife: number;
}

interface FlamePillar {
  x: number;
  y: number;
  warnTimer: number;
  activeTimer: number;
  hitDone: boolean;
}

interface EmberOrb {
  x: number;
  y: number;
  vx: number;
  vy: number;
  fuse: number;
  maxFuse: number;
}

interface BossWave {
  x: number;
  y: number;
  vx: number;
  life: number;
  fiery: boolean;
  tall?: boolean;
}

interface SlashSmear {
  active: boolean;
  x: number;
  y: number;
  facing: 1 | -1;
  comboStep: number;
  weapon: WeaponType;
  isCrit: boolean;
  life: number;
  maxLife: number;
}

interface Shockwave {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  life: number;
  maxLife: number;
  color: string;
}

interface CloakNode {
  x: number;
  y: number;
}

type WyvernAiState =
  | 'hover'
  | 'reposition_glide'
  | 'wing_vault'
  // Phase 1 (5 moves)
  | 'p1_swoop_windup'
  | 'p1_swoop_dive'
  | 'p1_tail_windup'
  | 'p1_tail_snap'
  | 'p1_shard_volley'
  | 'p1_gust_backstep'
  | 'p1_gust_dash'
  | 'p1_beam_windup'
  | 'p1_beam_sweep'
  // Phase 2 (10 moves)
  | 'p2_combo_windup'
  | 'p2_combo_strike'
  | 'p2_beam_windup'
  | 'p2_beam_sweep'
  | 'p2_feint_blink'
  | 'p2_blink_ambush'
  | 'p2_meteor_barrage'
  | 'p2_tail_windup'
  | 'p2_tail_double'
  | 'p2_slam_rise'
  | 'p2_slam_drop'
  | 'p2_vortex_pull'
  | 'p2_vortex_bite'
  | 'p2_ember_orbs'
  | 'p2_spiral_windup'
  | 'p2_spiral_charge'
  | 'p2_roar_nova_windup'
  | 'p2_roar_nova_dash'
  // Apex "Last Dance" Overdrive (Moves 11–20)
  | 'ld_triple_blink_windup'
  | 'ld_triple_blink_slash'
  | 'ld_xbeam_windup'
  | 'ld_xbeam_sweep'
  | 'ld_skyfall_rise'
  | 'ld_skyfall_crash'
  | 'ld_tailsaw_windup'
  | 'ld_tailsaw_spin'
  | 'ld_fake_stagger'
  | 'ld_bait_uppercut'
  | 'ld_wingclap_windup'
  | 'ld_wingclap_slam'
  | 'ld_triswoop_windup'
  | 'ld_triswoop_dive'
  | 'ld_matrix_windup'
  | 'ld_matrix_hold'
  | 'ld_phoenix_swarm'
  | 'ld_finisher_roar'
  | 'ld_finisher_blink'
  | 'ld_finisher_breath'
  | 'ld_finisher_tailslam'
  // Shared transition & status states
  | 'blink_fade'
  | 'death_fakeout'
  | 'transforming'
  | 'dragon_react'
  | 'last_dance_charge'
  | 'stunned'
  | 'recover'
  | 'defeated';

// Crisp 1:1 texel-dense 5x7 bitmap glyphs (zero mixel scaling!)
const PIXEL_GLYPHS_5X7: Record<string, string[]> = {
  '-': ['00000', '00000', '00000', '11110', '00000', '00000', '00000'],
  '+': ['00000', '00100', '00100', '11111', '00100', '00100', '00000'],
  '!': ['01100', '01100', '01100', '01100', '00000', '01100', '01100'],
  '0': ['01110', '10001', '10011', '10101', '11001', '10001', '01110'],
  '1': ['00100', '01100', '00100', '00100', '00100', '00100', '01110'],
  '2': ['01110', '10001', '00001', '00110', '01000', '10000', '11111'],
  '3': ['11110', '00001', '00001', '01110', '00001', '00001', '11110'],
  '4': ['00010', '00110', '01010', '10010', '11111', '00010', '00010'],
  '5': ['11111', '10000', '11110', '00001', '00001', '10001', '01110'],
  '6': ['01110', '10000', '11110', '10001', '10001', '10001', '01110'],
  '7': ['11111', '00001', '00010', '00100', '01000', '01000', '01000'],
  '8': ['01110', '10001', '10001', '01110', '10001', '10001', '01110'],
  '9': ['01110', '10001', '10001', '01111', '00001', '00010', '01100'],
};

// Crisp 1:1 texel-dense 7x9 bold bitmap glyphs for critical hits
const PIXEL_GLYPHS_7X9: Record<string, string[]> = {
  '-': ['0000000', '0000000', '0000000', '1111110', '1111110', '0000000', '0000000', '0000000', '0000000'],
  '+': ['0000000', '0011000', '0011000', '1111110', '1111110', '0011000', '0011000', '0000000', '0000000'],
  '!': ['0111000', '0111000', '0111000', '0111000', '0111000', '0010000', '0000000', '0111000', '0111000'],
  '0': ['0111110', '1100011', '1100011', '1100111', '1101011', '1110011', '1100011', '1100011', '0111110'],
  '1': ['0011000', '0111000', '1111000', '0011000', '0011000', '0011000', '0011000', '0011000', '1111110'],
  '2': ['0111110', '1100011', '0000011', '0000110', '0011100', '0110000', '1100000', '1100011', '1111111'],
  '3': ['1111110', '0000011', '0000011', '0011110', '0000011', '0000011', '0000011', '1100011', '0111110'],
  '4': ['0001100', '0011100', '0111100', '1101100', '1101100', '1111111', '0001100', '0001100', '0001100'],
  '5': ['1111111', '1100000', '1100000', '1111110', '0000011', '0000011', '0000011', '1100011', '0111110'],
  '6': ['0111110', '1100000', '1100000', '1111110', '1100011', '1100011', '1100011', '1100011', '0111110'],
  '7': ['1111111', '1100011', '0000011', '0000110', '0001100', '0011000', '0011000', '0011000', '0011000'],
  '8': ['0111110', '1100011', '1100011', '0111110', '1100011', '1100011', '1100011', '1100011', '0111110'],
  '9': ['0111110', '1100011', '1100011', '1100011', '0111111', '0000011', '0000011', '0000110', '0111100'],
};

interface EngineCallbacks {
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onBattleEnd: (summary: BattleSummary) => void;
  onDragonVictory?: (summary: BattleSummary) => void;
  onZone2CheckpointUnlocked?: () => void;
  onDialogueChange?: (cue: DialogueCue | null) => void;
  onCutscenePhaseChange?: (phase: CutscenePhase) => void;
}

export class PixelBattleEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private emissiveCanvas: HTMLCanvasElement;
  private emissiveCtx: CanvasRenderingContext2D;
  private bloomMidCanvas: HTMLCanvasElement;
  private bloomMidCtx: CanvasRenderingContext2D;
  private bloomCanvas: HTMLCanvasElement;
  private bloomCtx: CanvasRenderingContext2D;
  private lutNormal: Uint8Array;
  private lutInfernal: Uint8Array;
  private sprites: GameSprites;
  private playerSprite: PlayerSpriteSheet;
  private callbacks: EngineCallbacks;
  private cutscene: CutsceneDirector;
  private cutsceneBleedAccum = 0;
  private cutsceneDecapitated = false;
  private severedHeadX = 0;
  private severedHeadY = 0;
  private severedHeadVx = 0;
  private severedHeadVy = 0;
  private severedHeadGrounded = false;
  private cutsceneDevoured = false;

  private rafId: number | null = null;
  private loopActive = false;
  private lastTime = 0;
  private accumulator = 0;
  private elapsed = 0;
  private battleElapsed = 0;
  private paused = false;
  private titleMode = true;
  private battleEnded = false;
  private endDelayTimer = 0;
  private pendingWinner: 'warrior' | 'dragon' | 'zone1_defeat' | 'zone2_defeat' | 'nightborne_victory' | null = null;
  private activeStage: 1 | 2 = 1;
  private ascentGateOpen = false;
  private dragonDefeated = false;

  private camX = 120;
  private camY = 58;
  private camLookAheadX = 44;

  private heldLeft = false;
  private heldRight = false;
  private heldDown = false;
  private jumpHeld = false;
  private jumpBuffer = 0;
  private rollBuffer = 0;
  private attackBuffer = 0;
  private parryBuffer = 0;
  private healQueued = false;
  private dropThroughTimer = 0;

  private hitstopTimer = 0;
  private parrySlowMoTimer = 0;
  private chainSprings = new Map<string, { pos: number; vel: number }>();
  private chainSwayMap = new Map<string, number>();
  private biomeParticleAccum = 0;
  private shakeTimer = 0;
  private shakeDirX = 0;
  private shakeDirY = 0;
  private shakeMagnitude = 0;
  private screenShakeScale = 1;
  private cameraViewMode: 'normal' | 'wide' = 'normal';

  // Bearded 32x32 Warrior state
  private wX = 180;
  private wY = 274 - WARRIOR_FEET_OFFSET;
  private wVx = 0;
  private wVy = 0;
  private wFacing: 1 | -1 = 1;
  private wGrounded = true;
  private wCoyoteTimer = 0;
  private wAirJumpsLeft = 1;
  private wHp: number = BATTLE_CONFIG.warriorBaseHp;
  private wMaxHp: number = BATTLE_CONFIG.warriorBaseHp;
  private wShield = 0;
  private wAwakened = false;
  private wAwakenedRisen = false;
  private wAwakeningTimer = 0;
  private wWeapon: WeaponType = 'katana';
  private wDeathTimer = 0;

  // Dead Cells 2-Slot Equipment System (2 Weapons OR 1 Weapon + 1 Shield)
  private slots: [EquipItem, EquipItem | null] = createStarterLoadout(1);
  private activeAttackSlot: 0 | 1 = 0;
  private activeParryShield: ShieldType = 'iron_buckler';
  private activeParryTier: EquipTier = 1;
  private wGuardTailTimer = 0;
  private wGuardReduction = 0;
  private slotCooldowns: [number, number] = [0, 0];
  private pendingAttackSlot: 0 | 1 = 0;

  // Organic Exploration Chests, Ground Loot Drops & Zone 1 Fog-of-War Minimap
  private lootChests: ActiveLootChestState[] = [];
  private groundLoots: ActiveGroundLootState[] = [];
  private lootPromptExpanded = false;
  private lastNearbyLootId: string | null = null;
  private readonly minimapCols = 54;
  private readonly minimapRows = 10;
  private visitedCells: Set<number> = new Set();
  private visitedCellsArr: number[] = [];

  private lightningQueue: LightningStrike[] = [];
  private slashWaves: SlashWave[] = [];

  // Combat & Action state (Dead Cells / Blasphemous anti-spam WINDUP -> ACTIVE -> RECOVERY)
  private wComboStep = 0;
  private wComboWindow = 0;
  private wAttackPhase: 'none' | 'windup' | 'active' | 'recovery' = 'none';
  private wAttackPhaseTimer = 0;
  private wAttackWindupDur = 0.14;
  private wAttackActiveDur = 0.085;
  private wAttackRecoveryDur = 0.135;
  private wPostComboCooldown = 0;
  private wAttackTimer = 0;
  private wAttackDuration = 0.14;
  private wAttackCooldown = 0;
  private wAttackHitDone = false;
  private wDiveSlamming = false;

  private wParryTimer = 0;
  private wParryCooldown = 0;
  private wHealAnimTimer = 0;
  private wHealCooldown = 0;
  private wHealCharges: number = BATTLE_CONFIG.maxHealCharges;
  private flameBurnCooldown = 0;

  private wRollTimer = 0;
  private wRollCooldown = 0;
  private wGhostSpawnAccum = 0;
  private wRollDustCount = 0;
  private wRollBoltDone = false;

  private wHurtTimer = 0;
  private wFlashTimer = 0;
  private wInvulnTimer = 0;
  private wWalkClock = 0;
  private wClimbing = false;
  private wClimbCooldown = 0;
  private wOnElevatorId: string | null = null;
  private wToxicSplashAccum = 0;
  private elevators: ActiveElevatorState[] = [];

  // Zone 2 Overhaul State (Rare One-Time Pickups, Single Post-Dragon Checkpoint, Enemies & Undertaker NightBorne)
  private dungeonEnemies: DungeonEnemySystem = new DungeonEnemySystem();
  private rarePickups: ActiveRarePickup[] = pickRandomRarePickups(4);
  private wGrabPose: WarriorGrabPose | null = null;
  private wBindEscapeCount = 0;
  private wBrokeBindFlag = false;
  private zone2AwakeningResetDone = false;
  private zone2CheckpointX = ZONE2_CHECKPOINT_BRAZIER.x - 16;
  private zone2CheckpointY = ZONE2_CHECKPOINT_BRAZIER.y - WARRIOR_FEET_OFFSET;
  private zone2CheckpointLit = false;
  private zone2CheckpointBannerTimer = 0;
  private lastSafeX = ZONE2_CHECKPOINT_BRAZIER.x - 16;
  private lastSafeY = ZONE2_CHECKPOINT_BRAZIER.y - WARRIOR_FEET_OFFSET;
  private wPoisonTimer = 0;
  private wPoisonTickAccum = 0;
  private wHazardCooldown = 0;

  private cloakNodes: CloakNode[] = [];

  // Heavy Armored Dragon Boss -> Death Fake-out -> Infernal Phase 2 (1500 HP) -> Furious Mutual Power-up
  private dX = 460;
  private dY = 172;
  private dVx = 0;
  private dVy = 0;
  private dFacing: 1 | -1 = -1;
  private dHp: number = BATTLE_CONFIG.dragonMaxHp;
  private dMaxHp: number = BATTLE_CONFIG.dragonMaxHp;
  private dAiState: WyvernAiState = 'hover';
  private dAiTimer = 0.9;
  private dHoverTargetX = 460;
  private dHoverTargetY = 172;
  private dLastAttack = '';
  private dMoveHistory: string[] = [];
  private dQueuedChain: WyvernAiState | null = null;
  private dBlinkAfterMove: WyvernAiState = 'p2_blink_ambush';
  private dPhase2Triggered = false;
  private dFurious = false;
  private dReactRoared = false;
  private lastDanceMode = false;
  private lastDanceTimer = 0;
  private lastDanceVoicePlayed = false;
  private lastDanceRoarPlayed = false;
  private ldZoom = 1;
  private ldLetterbox = 0;
  private ldXBeamAngle2 = 0;
  private ldXBeamStart2 = 0;
  private ldXBeamEnd2 = 0;
  private ldXBeamHitDone = false;
  private ldSkyTargetX = 320;
  private ldSawSpinAccum = 0;
  private ldFinisherStep = 0;
  private dRecentHits = 0;
  private dHitDecayTimer = 0;
  private dPlayerCampTimer = 0;
  private dPlayerRollSpam = 0;
  private dPlayerRollDecay = 0;
  private dDwellTimer = 0;
  private dDwellAnchorX = 490;
  private dDwellAnchorY = 195;
  private dCornerCrowdTimer = 0;
  private dFlankSide: 1 | -1 = 1;
  private dGlideTime = 0;
  private dReboundTimer = 0;
  private dRecoverAnchorX = 460;
  private dVaultTargetX = 240;

  private dFeintDone = false;
  private dFakeoutLanded = false;
  private dTailHitDone = false;
  private dSwoopHitDone = false;
  private dDashHitDone = false;
  private dComboHitIndex = 0;
  private dComboHitDone = false;
  private dSpiralPass = 0;
  private dSpiralHitDone = false;
  private dBurstRemaining = 0;
  private dBurstTimer = 0;
  private dMeteorRemaining = 0;
  private dMeteorTimer = 0;
  private dBeamStartAngle = 0;
  private dBeamEndAngle = 0;
  private dBeamCurrentAngle = 0;
  private dBeamHitDone = false;
  private dBeamTickTimer = 0;
  private dFlameDropAccum = 0;
  private dBlinkTargetX = 320;
  private dBlinkTargetY = 166;
  private dHurtTimer = 0;
  private dFlashTimer = 0;
  private dWingFlakeAccum = 0;
  private dTailSparkAccum = 0;

  // Stats & HUD tracking
  private lastEvent: CombatEvent = { type: 'ready' };
  private damageDealt = 0;
  private damageTaken = 0;
  private totalHealed = 0;
  private attacksLanded = 0;
  private critsLanded = 0;
  private parriesLanded = 0;
  private hudSyncAccum = 0;

  // VFX & Hazard pools
  private shards: CrystalShard[] = [];
  private flamePatches: FlamePatch[] = [];
  private flamePillars: FlamePillar[] = [];
  private emberOrbs: EmberOrb[] = [];
  private bossWaves: BossWave[] = [];
  private particles: Particle[] = [];
  private splats: SplatDecal[] = [];
  private ghosts: GhostImage[] = [];
  private wyvernTrails: WyvernTrail[] = [];
  private shockwaves: Shockwave[] = [];
  private floatingTexts: FloatingText[] = [];
  private forestMotes: { x: number; y: number; speed: number; drift: number; color: string }[] = [];
  private slashSmear: SlashSmear = {
    active: false,
    x: 0,
    y: 0,
    facing: 1,
    comboStep: 1,
    weapon: 'broadsword',
    isCrit: false,
    life: 0,
    maxLife: 0.14,
  };

  constructor(canvas: HTMLCanvasElement, callbacks: EngineCallbacks) {
    this.canvas = canvas;
    this.canvas.width = VIEW_WIDTH;
    this.canvas.height = VIEW_HEIGHT;
    const context = canvas.getContext('2d', { willReadFrequently: true });
    if (!context) {
      throw new Error('Could not initialize 2D canvas context');
    }
    this.ctx = context;
    this.ctx.imageSmoothingEnabled = false;

    // Dedicated emissive & restrained optical bloom buffers
    this.emissiveCanvas = document.createElement('canvas');
    this.emissiveCanvas.width = VIEW_WIDTH;
    this.emissiveCanvas.height = VIEW_HEIGHT;
    const eCtx = this.emissiveCanvas.getContext('2d');
    if (!eCtx) throw new Error('Could not initialize emissive canvas context');
    this.emissiveCtx = eCtx;
    this.emissiveCtx.imageSmoothingEnabled = false;

    this.bloomMidCanvas = document.createElement('canvas');
    this.bloomMidCanvas.width = 72;
    this.bloomMidCanvas.height = 41;
    const bmCtx = this.bloomMidCanvas.getContext('2d');
    if (!bmCtx) throw new Error('Could not initialize bloom mid canvas context');
    this.bloomMidCtx = bmCtx;
    this.bloomMidCtx.imageSmoothingEnabled = true;
    this.bloomMidCtx.imageSmoothingQuality = 'low';

    this.bloomCanvas = document.createElement('canvas');
    this.bloomCanvas.width = 144;
    this.bloomCanvas.height = 81;
    const bCtx = this.bloomCanvas.getContext('2d');
    if (!bCtx) throw new Error('Could not initialize bloom canvas context');
    this.bloomCtx = bCtx;
    this.bloomCtx.imageSmoothingEnabled = true;
    this.bloomCtx.imageSmoothingQuality = 'low';

    // Precompute 17x17x17 3D Color Grading LUTs (cool indigo shadows, warm gold/cream highlights)
    this.lutNormal = this.buildColorGradingLut(false);
    this.lutInfernal = this.buildColorGradingLut(true);

    this.sprites = getGameSprites();
    this.playerSprite = getMartialHeroSpriteSheet();
    this.callbacks = callbacks;
    this.cutscene = new CutsceneDirector({
      onPhaseChange: (phase) => {
        this.callbacks.onCutscenePhaseChange?.(phase);
      },
      onVoiceRequest: (cue) => {
        cutsceneVoice.speakDialogue(cue, {
          onStarted: (cueId, durationSec) => {
            this.cutscene.notifyVoiceStarted(cueId, durationSec);
          },
          onEnded: (cueId) => {
            this.cutscene.notifyVoiceEnded(cueId);
          },
        });
      },
      onVoiceStop: () => {
        cutsceneVoice.stopSpeech();
      },
      onDialogueChange: (cue) => {
        this.callbacks.onDialogueChange?.(cue);
      },
      onSfxTrigger: (hook) => {
        cutsceneVoice.triggerSfx(hook);
      },
      onAmbushStrike: () => {
        this.wFacing = 1;
        this.wVx = -235;
        this.wVy = -145;
        this.wGrounded = false;
        this.wHurtTimer = 0.45;
        this.wFlashTimer = 0.14;
        this.hitstopTimer = 0.055;
        this.triggerDirectionalShake(-1, 0.35, 5.2, 0.28);
        this.spawnCrystalBurst(this.wX + 16, this.wY + 12, 18);
        this.spawnDustBurst(this.wX + 16, this.wY + WARRIOR_FEET_OFFSET, '#75f5ff');
      },
      onDragonDecapitate: () => {
        this.cutsceneDecapitated = true;
        this.wAttackPhase = 'active';
        this.wAttackDuration = 0.22;
        this.wAttackTimer = 0.22;
        this.wComboStep = 3;
        this.slashSmear = {
          active: true,
          x: this.wFacing === 1 ? this.wX + 20 : this.wX + 12,
          y: this.wY + 13,
          facing: this.wFacing,
          comboStep: 3,
          weapon: this.wWeapon,
          isCrit: true,
          life: 0.2,
          maxLife: 0.2,
        };
        const headX = this.dFacing === -1 ? this.dX + 8 : this.dX + WYVERN_W - 28;
        const headY = this.dY + 10;
        this.severedHeadX = headX;
        this.severedHeadY = headY;
        this.severedHeadVx = (this.dFacing === -1 ? -1 : 1) * 78;
        this.severedHeadVy = -142;
        this.severedHeadGrounded = false;
        this.hitstopTimer = 0.075;
        this.triggerDirectionalShake(this.wFacing, 0.5, 5.5, 0.3);
        this.spawnInfernalBurst(headX + 10, headY + 8, 28);
        this.shockwaves.push({
          x: headX + 10,
          y: headY + 8,
          radius: 6,
          maxRadius: 72,
          life: 0.32,
          maxLife: 0.32,
          color: '#ffd147',
        });
        sound.playVictory();
      },
      onDragonDevour: () => {
        this.cutsceneDevoured = true;
        const cx = this.wX + 16;
        const cy = this.wY + 18;
        this.hitstopTimer = 0.06;
        this.triggerDirectionalShake(0, 1, 5.0, 0.28);
        this.spawnInfernalBurst(cx, cy, 24);
        this.spawnDustBurst(cx, cy, '#dc2626');
        this.shockwaves.push({
          x: cx,
          y: cy,
          radius: 4,
          maxRadius: 48,
          life: 0.28,
          maxLife: 0.28,
          color: '#f03e52',
        });
      },
      onCombatStart: () => {
        this.wGrounded = true;
        this.wVx = 0;
        this.wVy = 0;
        this.wFacing = 1;
        this.wHurtTimer = 0;
        this.wY = getBaseFloorYAt(this.wX + 16) - WARRIOR_FEET_OFFSET;
        this.dX = 780;
        this.dY = 178;
        this.dVx = 0;
        this.dVy = 0;
        this.dFacing = -1;
        this.dAiState = 'reposition_glide';
        this.dAiTimer = 0.42;
        this.lastEvent = { type: 'ready' };
        this.emitHud();
      },
      onEndingComplete: (outcome) => {
        if (outcome === 'warrior') {
          this.finishDragonGrandVictory(true);
          return;
        }
        this.battleEnded = true;
        this.pendingWinner = outcome;
        this.endDelayTimer = 0.12;
        this.emitHud();
      },
    });

    this.initElevators();
    this.initCloak();

    const moteColors = ['#b7dce2', '#8cf274', '#9bc7d4', '#f5e8ba'];
    for (let i = 0; i < 64; i++) {
      this.forestMotes.push({
        x: Math.random() * ARENA_WIDTH,
        y: 60 + Math.random() * (ARENA_HEIGHT - 80),
        speed: 4 + Math.random() * 8,
        drift: Math.random() * Math.PI * 2,
        color: moteColors[i % moteColors.length],
      });
    }
  }

  private initElevators(): void {
    this.elevators = DUNGEON_ELEVATORS.map((spec) => ({
      id: spec.id,
      x: spec.x,
      y: spec.startY,
      prevY: spec.startY,
      w: spec.w,
      minY: spec.minY,
      maxY: spec.maxY,
      speed: spec.speed,
      dir: spec.dir,
    }));
  }

  private buildBattleSummary(
    winner: 'warrior' | 'dragon' | 'zone1_defeat' | 'zone2_defeat' | 'nightborne_victory'
  ): BattleSummary {
    return {
      winner,
      durationSec: Math.max(1, Math.round(this.battleElapsed)),
      durationMs: Math.max(1000, Math.round(this.battleElapsed * 1000)),
      damageDealt: this.damageDealt,
      damageTaken: this.damageTaken,
      totalHealed: this.totalHealed,
      attacksLanded: this.attacksLanded,
      critsLanded: this.critsLanded,
      parriesLanded: this.parriesLanded,
    };
  }

  private isDungeonActive(): boolean {
    return !this.titleMode && this.activeStage === 1;
  }

  private finishDragonGrandVictory(playSfx: boolean): void {
    this.dragonDefeated = true;
    this.dAiState = 'defeated';
    this.dVx = 0;
    this.dVy = 0;
    this.dY = getBaseFloorYAt(this.dX + WYVERN_W * 0.5) - WYVERN_H + 10;
    cutsceneVoice.stopSpeech();
    this.cutscene.resetToIdle();
    if (playSfx) {
      sound.playVictory();
    }

    const core = this.getDragonCoreCenter();
    this.spawnInfernalBurst(core.x, core.y, 44);
    this.spawnCrystalBurst(core.x, core.y, 28);
    this.shockwaves.push({
      x: core.x,
      y: core.y,
      radius: 10,
      maxRadius: 120,
      life: 0.45,
      maxLife: 0.45,
      color: '#fde047',
    });
    this.triggerDirectionalShake(0, 1, 6.0, 0.35);

    this.battleEnded = true;
    this.pendingWinner = 'warrior';
    this.endDelayTimer = 1.15;
    this.callbacks.onDragonVictory?.(this.buildBattleSummary('warrior'));
    this.emitHud();
  }

  public setZone2CheckpointUnlocked(unlocked: boolean): void {
    this.zone2CheckpointLit = unlocked;
  }

  public completeExploration(): void {
    if (this.battleEnded) return;
    this.clearHeldInputs();
    this.battleEnded = true;
    this.pendingWinner = null;
    this.callbacks.onBattleEnd(this.buildBattleSummary('warrior'));
  }

  /**
   * ZONE 1 (STAGE 1): Starts or retries a fresh run in The Cursed Depths (Shattered Ramparts -> NightBorne).
   * Warrior begins in normal non-awakened state (250 HP, 5 heals, double-jump).
   * Preserves any already-unlocked Final Boss (Dragon) Checkpoint!
   */
  public startZone1Depths(): void {
    const keepCheckpoint = this.zone2CheckpointLit;
    this.resetBattle(false);
    this.cutscene.resetToIdle();
    this.activeStage = 1;
    this.ascentGateOpen = false;
    this.dragonDefeated = false;
    this.zone2AwakeningResetDone = true;
    this.zone2CheckpointLit = keepCheckpoint;
    this.zone2CheckpointBannerTimer = 0;
    this.wGrabPose = null;
    this.wBindEscapeCount = 0;
    this.wBrokeBindFlag = false;
    this.rarePickups = pickRandomRarePickups(5);
    this.slots = createStarterLoadout(1);
    this.activeAttackSlot = 0;
    this.wWeapon = 'katana';
    this.slotCooldowns = [0, 0];
    this.wGuardTailTimer = 0;
    this.wGuardReduction = 0;
    this.initDungeonLootAndMinimap();

    const spawnX = ZONE1_START_POS.x - 16;
    const spawnY = ZONE1_START_POS.y - WARRIOR_FEET_OFFSET;
    this.zone2CheckpointX = spawnX;
    this.zone2CheckpointY = spawnY;
    this.wX = spawnX;
    this.wY = spawnY;
    this.wVx = 0;
    this.wVy = 0;
    this.wFacing = 1;
    this.wGrounded = true;
    this.wCoyoteTimer = 0.12;
    this.wAirJumpsLeft = 1;
    this.wMaxHp = BATTLE_CONFIG.warriorBaseHp;
    this.wHp = BATTLE_CONFIG.warriorBaseHp;
    this.wShield = 0;
    this.wAwakened = false;
    this.wAwakenedRisen = false;
    this.wAwakeningTimer = 0;
    this.wHealCharges = BATTLE_CONFIG.maxHealCharges;
    this.wInvulnTimer = 0.85;
    this.lastSafeX = spawnX;
    this.lastSafeY = spawnY;

    this.dungeonEnemies.reset();
    this.initElevators();
    this.markMinimapVisited(this.wX + 16, this.wY + WARRIOR_FEET_OFFSET);
    this.camLookAheadX = 48;
    this.camX = Math.max(1366, Math.min(WORLD_WIDTH - VIEW_WIDTH, this.wX - VIEW_WIDTH * 0.34));
    this.camY = Math.max(0, Math.min(WORLD_HEIGHT - VIEW_HEIGHT, this.wY - VIEW_HEIGHT * 0.52));
    this.initCloak();
    this.lastEvent = { type: 'zone1_enter' };
    this.emitHud();
  }

  /**
   * ZONE 2 (STAGE 2 — GRAND FINAL BOSS): Transitions directly into the Armored Wyvern Dragon Arena,
   * playing the dramatic intro cutscene (with skip option) and full multi-phase Dragon battle.
   */
  public startZone2DragonBoss(forceReplayIntro = false, preserveLoadout = false): void {
    const keepCheckpoint = this.zone2CheckpointLit;
    const keptSlots: [EquipItem, EquipItem | null] = preserveLoadout
      ? [this.slots[0], this.slots[1]]
      : createStarterLoadout(3);
    this.resetBattle(forceReplayIntro);
    this.slots = keptSlots;
    this.syncPrimaryWeaponFromSlots();
    this.activeStage = 2;
    this.ascentGateOpen = false;
    this.zone2CheckpointLit = keepCheckpoint;
    this.zone2CheckpointBannerTimer = 0;
    this.lastEvent = { type: 'ascend_to_dragon' };
    this.emitHud();
  }

  public ascendToDragonFinalBoss(): void {
    sound.playHealChime();
    this.startZone2DragonBoss(false, true);
  }

  public retryZone1(): void {
    this.startZone1Depths();
  }

  public startAtZone2Checkpoint(): void {
    this.startZone2DragonBoss(false, false);
  }

  public retryZone2(): void {
    this.startZone2DragonBoss(false, true);
  }

  public returnToZone1RefightDragon(): void {
    this.startZone1Depths();
  }

  private buildColorGradingLut(infernal: boolean): Uint8Array {
    const size = 17;
    const lut = new Uint8Array(size * size * size * 3);
    const sat = infernal ? 1.1 : 1.07;

    let ptr = 0;
    for (let bi = 0; bi < size; bi++) {
      const b0 = bi / 16;
      for (let gi = 0; gi < size; gi++) {
        const g0 = gi / 16;
        for (let ri = 0; ri < size; ri++) {
          const r0 = ri / 16;

          // Gentle filmic S-curve contrast without crushing shadows or clipping highlights
          const sr = r0 * 0.84 + r0 * r0 * (3 - 2 * r0) * 0.16;
          const sg = g0 * 0.84 + g0 * g0 * (3 - 2 * g0) * 0.16;
          const sb = b0 * 0.84 + b0 * b0 * (3 - 2 * b0) * 0.16;

          const lum = 0.2126 * sr + 0.7152 * sg + 0.0722 * sb;
          const sw = (1 - lum) * (1 - lum);
          const hw = lum * lum;

          // Hue-shifted shadow & highlight curves (cool indigo/plum shadows, warm gold/cream highs)
          let r = sr + (infernal ? 0.015 : -0.014) * sw + (infernal ? 0.042 : 0.028) * hw;
          let g = sg - 0.022 * sw + (infernal ? 0.014 : 0.018) * hw;
          let b = sb + (infernal ? 0.03 : 0.036) * sw - (infernal ? 0.026 : 0.014) * hw;

          // Restrained vibrancy polish
          const l2 = 0.2126 * r + 0.7152 * g + 0.0722 * b;
          r = l2 + (r - l2) * sat;
          g = l2 + (g - l2) * sat;
          b = l2 + (b - l2) * sat;

          lut[ptr++] = Math.max(0, Math.min(255, Math.round(r * 255)));
          lut[ptr++] = Math.max(0, Math.min(255, Math.round(g * 255)));
          lut[ptr++] = Math.max(0, Math.min(255, Math.round(b * 255)));
        }
      }
    }
    return lut;
  }

  private applyColorGradingLut(ctx: CanvasRenderingContext2D, lut: Uint8Array): void {
    let imgData: ImageData;
    try {
      imgData = ctx.getImageData(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
    } catch {
      return;
    }
    const d = imgData.data;
    const len = d.length;

    for (let i = 0; i < len; i += 4) {
      const r = d[i];
      const g = d[i + 1];
      const b = d[i + 2];

      const ri = r >> 4;
      const gi = g >> 4;
      const bi = b >> 4;
      const rf = r & 15;
      const gf = g & 15;
      const bf = b & 15;
      const irf = 16 - rf;
      const igf = 16 - gf;
      const ibf = 16 - bf;

      // Stride: r + 17*g + 289*b, *3 bytes
      const i000 = (ri + gi * 17 + bi * 289) * 3;
      const i100 = i000 + 3;
      const i010 = i000 + 51;
      const i110 = i010 + 3;
      const i001 = i000 + 867;
      const i101 = i001 + 3;
      const i011 = i001 + 51;
      const i111 = i011 + 3;

      const w000 = irf * igf * ibf;
      const w100 = rf * igf * ibf;
      const w010 = irf * gf * ibf;
      const w110 = rf * gf * ibf;
      const w001 = irf * igf * bf;
      const w101 = rf * igf * bf;
      const w011 = irf * gf * bf;
      const w111 = rf * gf * bf;

      d[i] =
        (lut[i000] * w000 +
          lut[i100] * w100 +
          lut[i010] * w010 +
          lut[i110] * w110 +
          lut[i001] * w001 +
          lut[i101] * w101 +
          lut[i011] * w011 +
          lut[i111] * w111 +
          2048) >>
        12;
      d[i + 1] =
        (lut[i000 + 1] * w000 +
          lut[i100 + 1] * w100 +
          lut[i010 + 1] * w010 +
          lut[i110 + 1] * w110 +
          lut[i001 + 1] * w001 +
          lut[i101 + 1] * w101 +
          lut[i011 + 1] * w011 +
          lut[i111 + 1] * w111 +
          2048) >>
        12;
      d[i + 2] =
        (lut[i000 + 2] * w000 +
          lut[i100 + 2] * w100 +
          lut[i010 + 2] * w010 +
          lut[i110 + 2] * w110 +
          lut[i001 + 2] * w001 +
          lut[i101 + 2] * w101 +
          lut[i011 + 2] * w011 +
          lut[i111 + 2] * w111 +
          2048) >>
        12;
    }

    try {
      ctx.putImageData(imgData, 0, 0);
    } catch {
      // Ignore transient canvas write error
    }
  }

  private initCloak(): void {
    this.cloakNodes = [];
    for (let i = 0; i < 6; i++) {
      this.cloakNodes.push({ x: this.wX + 14 - i * 2, y: this.wY + 13 });
    }
  }

  public start(): void {
    if (this.loopActive) return;
    this.loopActive = true;
    this.lastTime = performance.now();
    const tick = (now: number) => {
      if (!this.loopActive) return;
      try {
        const rawDt = (now - this.lastTime) / 1000;
        this.lastTime = now;
        const clampedDt = Number.isFinite(rawDt) ? Math.min(Math.max(rawDt, 0), 0.05) : 0;
        this.accumulator = Math.min(this.accumulator + clampedDt, FIXED_DT * 4);

        let subSteps = 0;
        while (this.accumulator >= FIXED_DT && subSteps < 4) {
          this.stepFixed(FIXED_DT);
          this.accumulator -= FIXED_DT;
          subSteps++;
        }

        this.render();
      } catch (err) {
        // Recover cleanly from any transient frame exception without permanently freezing rAF
        console.error('Frame error recovered:', err);
      } finally {
        if (this.loopActive) {
          this.rafId = requestAnimationFrame(tick);
        }
      }
    };
    this.rafId = requestAnimationFrame(tick);
  }

  public stop(): void {
    this.loopActive = false;
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  public setPaused(paused: boolean): void {
    this.paused = paused;
    if (paused) {
      this.clearHeldInputs();
      cutsceneVoice.stopSpeech();
    }
  }

  public setScreenShakeScale(scale: number): void {
    this.screenShakeScale = Math.max(0, Math.min(2, scale));
  }

  public setCameraViewMode(mode: 'normal' | 'wide'): void {
    this.cameraViewMode = mode;
  }

  public setTitleMode(isTitle: boolean): void {
    this.titleMode = isTitle;
    if (isTitle) {
      this.clearHeldInputs();
      cutsceneVoice.stopSpeech();
      this.cutscene.resetToIdle();
      this.dragonDefeated = false;
      this.dAiState = 'reposition_glide';
      this.dPhase2Triggered = false;
      this.dFurious = false;
      this.wX = 368;
      this.wY = getBaseFloorYAt(384) - WARRIOR_FEET_OFFSET;
      this.wVx = 0;
      this.wVy = 0;
      this.wFacing = 1;
      this.wGrounded = true;
      this.wHp = this.wMaxHp;
      this.wAwakened = false;
      this.wAttackPhase = 'none';
      this.wHurtTimer = 0;
      this.wDeathTimer = 0;
      this.dFacing = -1;
    }
  }

  public skipCutscene(): void {
    cutsceneVoice.stopSpeech();
    this.cutscene.skipCurrentCutscene();
  }

  public getCutscenePhase(): CutscenePhase {
    return this.cutscene.getPhase();
  }

  public clearHeldInputs(): void {
    this.heldLeft = false;
    this.heldRight = false;
    this.heldDown = false;
    this.jumpHeld = false;
    this.jumpBuffer = 0;
    this.rollBuffer = 0;
    this.attackBuffer = 0;
    this.parryBuffer = 0;
    this.healQueued = false;
  }

  private isCinematicLocked(): boolean {
    return (
      this.wAwakeningTimer > 0 ||
      this.lastDanceTimer > 0 ||
      this.cutscene.isCutsceneLocked()
    );
  }

  private isBattleTimerPaused(): boolean {
    return (
      this.titleMode ||
      this.battleEnded ||
      this.dragonDefeated ||
      this.cutscene.isCutsceneLocked() ||
      this.wAwakeningTimer > 0 ||
      this.lastDanceTimer > 0 ||
      this.dAiState === 'death_fakeout' ||
      this.dAiState === 'transforming' ||
      this.dAiState === 'dragon_react' ||
      this.dAiState === 'last_dance_charge'
    );
  }

  public setMoveLeft(held: boolean): void {
    this.heldLeft = this.isCinematicLocked() ? false : held;
  }

  public setMoveRight(held: boolean): void {
    this.heldRight = this.isCinematicLocked() ? false : held;
  }

  public setJumpHeld(held: boolean): void {
    if (!held && this.jumpHeld && this.wVy < -65 && !this.wDiveSlamming) {
      this.wVy *= 0.44;
    }
    this.jumpHeld = this.isCinematicLocked() ? false : held;
  }

  public setDownHeld(held: boolean): void {
    if (this.isCinematicLocked()) {
      this.heldDown = false;
      return;
    }
    if (held && !this.heldDown) {
      const feetX = this.wX + 16;
      const feetY = this.wY + WARRIOR_FEET_OFFSET;
      const inDungeon = this.isDungeonActive();
      const floorHere = inDungeon ? WORLD_HEIGHT - 8 : getBaseFloorYAt(feetX);
      if (this.wGrounded && !this.wClimbing && feetY < floorHere - 4) {
        const standingOnOneWayArena =
          !inDungeon &&
          PLATFORMS.some(
            (p) => p.oneWay && feetX >= p.x - 5 && feetX <= p.x + p.w + 5 && Math.abs(feetY - p.y) <= 4
          );
        const standingOnOneWayDungeon =
          inDungeon &&
          (DUNGEON_PLATFORMS.some(
            (p) =>
              p.oneWay &&
              feetX >= p.x - 5 &&
              feetX <= p.x + p.w + 5 &&
              Math.abs(feetY - (p.y + getBridgeSagAt(p, feetX))) <= 6
          ) ||
            DUNGEON_SLOPES.some(
              (s) =>
                s.oneWay &&
                feetX >= Math.min(s.x1, s.x2) - 5 &&
                feetX <= Math.max(s.x1, s.x2) + 5 &&
                Math.abs(feetY - getSlopeYAt(s, feetX)) <= 10
            ));
        if (standingOnOneWayArena || standingOnOneWayDungeon) {
          this.dropThroughTimer = 0.24;
          this.wGrounded = false;
        }
      } else if (
        !this.wGrounded &&
        !this.wClimbing &&
        !this.wDiveSlamming &&
        feetY < floorHere - 14
      ) {
        this.startDiveSlam();
      }
    }
    this.heldDown = held;
  }

  public triggerJump(): void {
    if (this.isCinematicLocked()) return;
    if (this.wGrabPose?.active && this.wGrabPose.bound) {
      this.registerBindEscapeStruggle();
      return;
    }
    this.jumpHeld = true;
    this.jumpBuffer = 0.14;
  }

  public triggerSlot1(): void {
    this.triggerEquipSlot(0);
  }

  public triggerSlot2(): void {
    this.triggerEquipSlot(1);
  }

  private triggerEquipSlot(slotIdx: 0 | 1): void {
    if (this.isCinematicLocked()) return;
    if (this.wGrabPose?.active && this.wGrabPose.bound) {
      this.registerBindEscapeStruggle();
      return;
    }
    const item = this.slots[slotIdx];
    if (!item) return;

    if (item.kind === 'shield' && item.shield) {
      this.activeParryShield = item.shield;
      this.activeParryTier = item.tier;
      this.parryBuffer = 0.14;
      return;
    }

    if (item.kind === 'weapon' && item.weapon) {
      if (!this.wGrounded && this.heldDown && !this.wDiveSlamming && this.wAttackPhase === 'none') {
        this.activeAttackSlot = slotIdx;
        this.wWeapon = item.weapon;
        this.startDiveSlam();
        return;
      }
      this.pendingAttackSlot = slotIdx;
      this.attackBuffer = 0.16;
    }
  }

  public triggerAttack(): void {
    this.triggerSlot1();
  }

  public triggerParry(): void {
    this.triggerSlot2();
  }

  public triggerInteractOrParry(): void {
    if (this.isCinematicLocked()) return;
    if (this.tryAscendToDragon()) return;
    if (this.tryReturnToZone1()) return;
    if (this.tryCollectRarePickup(42)) return;
    if (this.tryOpenNearbyChest(44)) return;
    if (this.tryInteractWithNearbyLoot()) return;
    this.triggerSlot2();
  }

  public triggerInteract(): void {
    if (this.lootPromptExpanded) {
      this.lootPromptExpanded = false;
      this.emitHud();
      return;
    }
    if (this.isCinematicLocked()) return;
    if (this.tryAscendToDragon()) return;
    if (this.tryReturnToZone1()) return;
    if (this.tryCollectRarePickup(44)) return;
    if (this.tryOpenNearbyChest(46)) return;
    this.tryInteractWithNearbyLoot();
  }

  public equipNearbyLootToSlot(slotIdx: 0 | 1): boolean {
    const near = this.findNearestGroundLoot(72);
    if (!near) return false;
    if (!canEquipInSlot(this.slots, slotIdx, near.item)) {
      sound.playEmptyClick();
      this.lastEvent = { type: 'cannot_dual_shield' };
      this.spawnFloatingText(this.wX + 16, this.wY - 12, 'NEED 1 WEAPON!', '#fb7185', 1.6);
      this.emitHud();
      return false;
    }

    const oldItem = this.slots[slotIdx];
    this.slots[slotIdx] = near.item;
    this.groundLoots = this.groundLoots.filter((g) => g.id !== near.id);
    this.lootPromptExpanded = false;

    // Drop the replaced item neatly at the player's feet so the player can always swap back!
    if (oldItem) {
      this.spawnGroundLoot(oldItem, near.x + (slotIdx === 0 ? -12 : 12), near.y, -95);
    }

    // Immediately show newly equipped weapon in Martial Hero's hands
    if (near.item.kind === 'weapon' && near.item.weapon) {
      this.activeAttackSlot = slotIdx;
      this.wWeapon = near.item.weapon;
    } else if (near.item.kind === 'shield' && near.item.shield) {
      this.activeParryShield = near.item.shield;
      this.activeParryTier = near.item.tier;
    }
    this.syncPrimaryWeaponFromSlots();
    this.wComboStep = 0;
    this.wComboWindow = 0;
    sound.playEquipSwap();
    this.shockwaves.push({
      x: this.wX + 16,
      y: this.wY + 12,
      radius: 4,
      maxRadius: 26,
      life: 0.18,
      maxLife: 0.18,
      color: near.item.kind === 'shield' ? '#93c5fd' : '#fde047',
    });
    this.lastEvent = { type: 'item_equipped', item: near.item, slot: slotIdx };
    this.emitHud();
    return true;
  }

  public dismissLootPrompt(): void {
    if (!this.lootPromptExpanded) return;
    this.lootPromptExpanded = false;
    this.emitHud();
  }

  private syncPrimaryWeaponFromSlots(): void {
    const cur = this.slots[this.activeAttackSlot];
    if (cur && cur.kind === 'weapon' && cur.weapon) {
      this.wWeapon = cur.weapon;
      return;
    }
    if (this.slots[0].kind === 'weapon' && this.slots[0].weapon) {
      this.activeAttackSlot = 0;
      this.wWeapon = this.slots[0].weapon;
      return;
    }
    if (this.slots[1] && this.slots[1].kind === 'weapon' && this.slots[1].weapon) {
      this.activeAttackSlot = 1;
      this.wWeapon = this.slots[1].weapon;
    }
  }

  private getActiveWeaponTierMult(): number {
    const item = this.slots[this.activeAttackSlot];
    if (item && item.kind === 'weapon') return getTierMultiplier(item.tier);
    return 1.0;
  }

  private getEquippedShieldSlot(): { idx: 0 | 1; item: EquipItem; shield: ShieldType } | null {
    for (const idx of [1, 0] as const) {
      const it = this.slots[idx];
      if (it && it.kind === 'shield' && it.shield) {
        return { idx, item: it, shield: it.shield };
      }
    }
    return null;
  }

  private getSecondaryWeapon(): WeaponType | null {
    const otherIdx: 0 | 1 = this.activeAttackSlot === 0 ? 1 : 0;
    const other = this.slots[otherIdx];
    if (other && other.kind === 'weapon' && other.weapon) {
      return other.weapon;
    }
    return null;
  }

  private registerBindEscapeStruggle(): void {
    this.wBindEscapeCount += 1;
    sound.playEnemyGuardClang();
    this.triggerDirectionalShake(this.wBindEscapeCount % 2 === 0 ? 1 : -1, 0, 2.2, 0.08);
    this.spawnCrystalBurst(this.wX + 16, this.wY + 12, 6);
    if (this.wBindEscapeCount >= 3) {
      this.wBrokeBindFlag = true;
      this.wBindEscapeCount = 0;
    }
  }

  private isNearAscentGate(): boolean {
    if (!this.isDungeonActive() || !this.ascentGateOpen || this.battleEnded) return false;
    const cx = this.wX + 16;
    const fy = this.wY + WARRIOR_FEET_OFFSET;
    return (
      Math.abs(cx - SANCTUM_ASCENT_GATE.x) <= 56 &&
      Math.abs(fy - SANCTUM_ASCENT_GATE.y) <= 54
    );
  }

  private tryAscendToDragon(): boolean {
    if (!this.isNearAscentGate()) return false;
    this.ascendToDragonFinalBoss();
    return true;
  }

  private isNearReturnToZone1Gate(): boolean {
    if (this.isDungeonActive() || this.titleMode || this.battleEnded) return false;
    if (this.dPhase2Triggered || this.dHp < this.dMaxHp) return false;
    const cx = this.wX + 16;
    const fy = this.wY + WARRIOR_FEET_OFFSET;
    return (
      Math.abs(cx - ZONE2_RETURN_TO_DEPTHS_GATE.x) <= 46 &&
      Math.abs(fy - ZONE2_RETURN_TO_DEPTHS_GATE.y) <= 52
    );
  }

  private tryReturnToZone1(): boolean {
    if (!this.isNearReturnToZone1Gate()) return false;
    this.startZone1Depths();
    return true;
  }

  private tryCollectRarePickup(radius: number): boolean {
    if (!this.isDungeonActive() || this.battleEnded || this.wHp <= 0) return false;
    const cx = this.wX + 16;
    const fy = this.wY + WARRIOR_FEET_OFFSET;
    for (const p of this.rarePickups) {
      if (p.collected) continue;
      if (Math.abs(cx - p.x) <= radius && Math.abs(fy - p.y) <= radius + 8) {
        p.collected = true;
        const prevHp = this.wHp;
        this.wHp = Math.min(this.wMaxHp, this.wHp + 90);
        this.wHealCharges = Math.min(BATTLE_CONFIG.maxHealCharges, this.wHealCharges + 1);
        this.wPoisonTimer = 0;
        this.wPoisonTickAccum = 0;
        this.wHealAnimTimer = 0.45;
        const gained = Math.max(0, this.wHp - prevHp);
        this.totalHealed += gained;
        sound.playRarePickupChime();
        this.spawnHealParticles(p.x, p.y - 14);
        this.spawnInfernalBurst(p.x, p.y - 12, 12);
        this.spawnFloatingText(p.x, p.y - 34, 'BLOOD RELIC! +90 HP +1', '#fb7185', 1.8);
        const found = this.rarePickups.filter((r) => r.collected).length;
        this.lastEvent = {
          type: 'rare_pickup',
          hpGained: gained,
          found,
          total: this.rarePickups.length,
        };
        this.emitHud();
        return true;
      }
    }
    return false;
  }

  private isNearOverlookShrine(): boolean {
    return false;
  }

  public triggerHeal(): void {
    if (this.isCinematicLocked()) return;
    this.healQueued = true;
  }

  public triggerDash(): void {
    if (this.isCinematicLocked()) return;
    if (this.wGrabPose?.active && this.wGrabPose.bound) {
      this.registerBindEscapeStruggle();
      return;
    }
    this.rollBuffer = 0.14;
  }

  private startDiveSlam(): void {
    this.wDiveSlamming = true;
    this.wAttackPhase = 'none';
    this.wAttackPhaseTimer = 0;
    this.wAttackTimer = 0;
    this.wRollTimer = 0;
    this.wVy = 470;
    this.wVx *= 0.25;
    sound.playComboSlash(3, false, this.wWeapon);
  }

  private getMaxAirJumps(): number {
    if (this.isDungeonActive()) {
      return 1; // Normal double-jump in Zone 1 (The Cursed Depths)!
    }
    return this.dPhase2Triggered ? 2 : 1; // Triple Jump (1 ground + 2 air) in Dragon Final Boss Phase 2
  }

  public resetBattle(forceReplayIntro = false): void {
    cutsceneVoice.stopSpeech();
    this.clearHeldInputs();
    this.battleElapsed = 0;
    this.battleEnded = false;
    this.pendingWinner = null;
    this.endDelayTimer = 0;
    this.activeStage = 2;
    this.ascentGateOpen = false;
    this.dragonDefeated = false;
    this.wDeathTimer = 0;
    this.cutsceneBleedAccum = 0;
    this.cutsceneDecapitated = false;
    this.cutsceneDevoured = false;
    this.severedHeadGrounded = false;

    this.wX = 480;
    this.wY = getBaseFloorYAt(496) - WARRIOR_FEET_OFFSET;
    this.wVx = 0;
    this.wVy = 0;
    this.wFacing = 1;
    this.wGrounded = true;
    this.wCoyoteTimer = 0;
    this.wAirJumpsLeft = 1;
    this.wHp = BATTLE_CONFIG.warriorBaseHp;
    this.wMaxHp = BATTLE_CONFIG.warriorBaseHp;
    this.wShield = 0;
    this.wAwakened = false;
    this.wAwakenedRisen = false;
    this.wAwakeningTimer = 0;
    this.wWeapon = 'katana';
    this.slots = createStarterLoadout(1);
    this.activeAttackSlot = 0;
    this.slotCooldowns = [0, 0];
    this.wGuardTailTimer = 0;
    this.wGuardReduction = 0;
    this.lightningQueue = [];
    this.slashWaves = [];

    this.wComboStep = 0;
    this.wComboWindow = 0;
    this.wAttackPhase = 'none';
    this.wAttackPhaseTimer = 0;
    this.wPostComboCooldown = 0;
    this.wAttackTimer = 0;
    this.wAttackCooldown = 0;
    this.wAttackHitDone = false;
    this.wDiveSlamming = false;
    this.wParryTimer = 0;
    this.wParryCooldown = 0;
    this.wHealAnimTimer = 0;
    this.wHealCooldown = 0;
    this.wHealCharges = BATTLE_CONFIG.maxHealCharges;
    this.flameBurnCooldown = 0;
    this.wRollTimer = 0;
    this.wRollCooldown = 0;
    this.wRollDustCount = 0;
    this.wRollBoltDone = false;
    this.wHurtTimer = 0;
    this.wFlashTimer = 0;
    this.wInvulnTimer = 0;
    this.wWalkClock = 0;
    this.wClimbing = false;
    this.wClimbCooldown = 0;
    this.wOnElevatorId = null;
    this.wToxicSplashAccum = 0;
    this.dropThroughTimer = 0;
    this.zone2AwakeningResetDone = false;
    this.zone2CheckpointX = ZONE2_CHECKPOINT_BRAZIER.x - 16;
    this.zone2CheckpointY = ZONE2_CHECKPOINT_BRAZIER.y - WARRIOR_FEET_OFFSET;
    this.zone2CheckpointBannerTimer = 0;
    this.wGrabPose = null;
    this.wBindEscapeCount = 0;
    this.wBrokeBindFlag = false;
    this.rarePickups = pickRandomRarePickups(5);
    this.initDungeonLootAndMinimap();
    this.lastSafeX = 480;
    this.lastSafeY = getBaseFloorYAt(496) - WARRIOR_FEET_OFFSET;
    this.wPoisonTimer = 0;
    this.wPoisonTickAccum = 0;
    this.wHazardCooldown = 0;
    this.camLookAheadX = 44;
    this.dungeonEnemies.reset();
    this.initElevators();
    this.initCloak();

    this.dX = 780;
    this.dY = 178;
    this.dVx = 0;
    this.dVy = 0;
    this.dFacing = -1;
    this.dHp = BATTLE_CONFIG.dragonMaxHp;
    this.dMaxHp = BATTLE_CONFIG.dragonMaxHp;
    this.dAiState = 'reposition_glide';
    this.dAiTimer = 0.42;
    this.dHoverTargetX = 740;
    this.dHoverTargetY = 164;
    this.dLastAttack = '';
    this.dMoveHistory = [];
    this.dQueuedChain = null;
    this.dBlinkAfterMove = 'p2_blink_ambush';
    this.dPhase2Triggered = false;
    this.dFurious = false;
    this.dReactRoared = false;
    this.lastDanceMode = false;
    this.lastDanceTimer = 0;
    this.lastDanceVoicePlayed = false;
    this.lastDanceRoarPlayed = false;
    this.ldZoom = 1;
    this.ldLetterbox = 0;
    this.ldXBeamHitDone = false;
    this.ldSkyTargetX = 680;
    this.ldSawSpinAccum = 0;
    this.ldFinisherStep = 0;
    this.dRecentHits = 0;
    this.dHitDecayTimer = 0;
    this.dPlayerCampTimer = 0;
    this.dPlayerRollSpam = 0;
    this.dPlayerRollDecay = 0;
    this.dDwellTimer = 0;
    this.dDwellAnchorX = 810;
    this.dDwellAnchorY = 195;
    this.dCornerCrowdTimer = 0;
    this.dFlankSide = 1;
    this.dGlideTime = 0;
    this.dReboundTimer = 0;
    this.dRecoverAnchorX = 780;
    this.dVaultTargetX = 560;
    this.dFeintDone = false;
    this.dFakeoutLanded = false;
    this.dTailHitDone = false;
    this.dSwoopHitDone = false;
    this.dDashHitDone = false;
    this.dComboHitIndex = 0;
    this.dComboHitDone = false;
    this.dSpiralPass = 0;
    this.dSpiralHitDone = false;
    this.dBurstRemaining = 0;
    this.dBurstTimer = 0;
    this.dMeteorRemaining = 0;
    this.dMeteorTimer = 0;
    this.dBeamHitDone = false;
    this.dBeamTickTimer = 0;
    this.dFlameDropAccum = 0;
    this.dHurtTimer = 0;
    this.dFlashTimer = 0;

    this.camX = 420;
    this.camY = 64;

    this.shards = [];
    this.flamePatches = [];
    this.flamePillars = [];
    this.emberOrbs = [];
    this.bossWaves = [];
    this.particles = [];
    this.splats = [];
    this.ghosts = [];
    this.wyvernTrails = [];
    this.shockwaves = [];
    this.floatingTexts = [];
    this.slashSmear.active = false;
    this.hitstopTimer = 0;
    this.shakeTimer = 0;

    this.lastEvent = { type: 'ready' };
    this.damageDealt = 0;
    this.damageTaken = 0;
    this.totalHealed = 0;
    this.attacksLanded = 0;
    this.critsLanded = 0;
    this.parriesLanded = 0;

    const initialPhase = this.cutscene.beginBattle(forceReplayIntro);
    if (initialPhase === 'FIRST_ENTRY_WALK') {
      this.wX = 388;
      this.wY = getBaseFloorYAt(404) - WARRIOR_FEET_OFFSET;
      this.wFacing = 1;
      this.dX = 905;
      this.dY = 112;
      this.dFacing = -1;
      this.dAiState = 'hover';
      this.ldLetterbox = 1;
      this.camX = 300;
      this.initCloak();
    }

    this.emitHud();
  }

  private emitHud(): void {
    const inDungeon = this.isDungeonActive();
    const zone2Biome = inDungeon ? getZone2BiomeAtX(this.wX + 16) : 'arena';
    const nearLoot = inDungeon ? this.findNearestGroundLoot(54) : null;
    const nearbyLootSnap: GroundLootSnapshot | null = nearLoot
      ? { id: nearLoot.id, item: nearLoot.item, x: nearLoot.x, y: nearLoot.y }
      : null;
    const nearChestObj = inDungeon ? this.findNearestClosedChest(46) : null;
    const minimapSnap: MinimapSnapshot | null = inDungeon
      ? {
          worldMinX: 1356,
          worldMaxX: DUNGEON_WORLD_WIDTH,
          worldHeight: DUNGEON_WORLD_HEIGHT,
          cols: this.minimapCols,
          rows: this.minimapRows,
          visited: this.visitedCellsArr,
          playerX: Math.round(this.wX + 16),
          playerY: Math.round(this.wY + WARRIOR_FEET_OFFSET),
          playerFacing: this.wFacing,
          chests: this.lootChests.map((c) => ({ x: c.x, y: c.y, opened: c.opened })),
          loots: this.groundLoots.map((l) => ({
            x: Math.round(l.x),
            y: Math.round(l.y),
            kind: l.item.kind,
            tier: l.item.tier,
          })),
          enemies: this.dungeonEnemies.getMinimapEnemies(),
          bossPos: {
            x: NIGHTBORNE_SPAWN_X,
            y: SANCTUM_FLOOR_Y,
            defeated: this.dungeonEnemies.nightborneDefeated,
          },
        }
      : null;

    const slot0Cd =
      this.slots[0].kind === 'shield' ? Math.max(0, this.wParryCooldown) : Math.max(0, this.wPostComboCooldown);
    const slot1Cd =
      this.slots[1]?.kind === 'shield' ? Math.max(0, this.wParryCooldown) : Math.max(0, this.wPostComboCooldown);

    this.callbacks.onHudUpdate({
      warriorHp: this.wHp,
      warriorMaxHp: this.wMaxHp,
      warriorShield: this.wShield,
      warriorAwakened: this.wAwakened && this.wAwakeningTimer <= 0,
      warriorPoisoned: this.wPoisonTimer > 0,
      healCharges: this.wHealCharges,
      maxHealCharges: BATTLE_CONFIG.maxHealCharges,
      dragonHp: this.dHp,
      dragonMaxHp: this.dMaxHp,
      healCooldown: Math.max(0, this.wHealCooldown),
      dashCooldown: Math.max(0, this.wRollCooldown),
      parryCooldown: Math.max(0, this.wParryCooldown),
      comboStep: this.wComboStep,
      weapon: this.wWeapon,
      slots: [this.slots[0], this.slots[1]],
      activeAttackSlot: this.activeAttackSlot,
      slotCooldowns: [slot0Cd, slot1Cd],
      nearbyLoot: nearbyLootSnap,
      lootPromptExpanded: this.lootPromptExpanded && !!nearbyLootSnap,
      nearChest: Boolean(nearChestObj),
      minimap: minimapSnap,
      maxJumps: this.getMaxAirJumps() + 1,
      dragonStunned: this.dAiState === 'stunned',
      dragonPhase2: this.dPhase2Triggered,
      dragonFurious: this.dFurious,
      dragonTransforming:
        this.dAiState === 'death_fakeout' ||
        this.dAiState === 'transforming' ||
        this.dAiState === 'dragon_react' ||
        this.dAiState === 'last_dance_charge',
      stage: this.activeStage,
      dragonDefeated: this.dragonDefeated,
      inDungeon,
      zone2Biome,
      ascentGateOpen: this.ascentGateOpen,
      nearAscentGate: this.isNearAscentGate(),
      nearOverlookShrine: this.isNearOverlookShrine(),
      nearHealShrine: false,
      nearReturnToZone1Gate: this.isNearReturnToZone1Gate(),
      zone2CheckpointLit: this.zone2CheckpointLit,
      zone2CheckpointBannerActive: this.zone2CheckpointBannerTimer > 0,
      zone2EnemiesSlain: this.dungeonEnemies.enemiesSlain,
      zone2EnemiesTotal: this.dungeonEnemies.enemiesTotal,
      nightborneActive: this.dungeonEnemies.nightborneActive,
      nightborneHp: this.dungeonEnemies.nightborneHp,
      nightborneMaxHp: this.dungeonEnemies.nightborneMaxHp,
      nightbornePoise: this.dungeonEnemies.nightbornePoise,
      nightborneMaxPoise: this.dungeonEnemies.nightborneMaxPoise,
      nightbornePhase2: this.dungeonEnemies.nightbornePhase2,
      nightborneStunned: this.dungeonEnemies.nightborneStunned,
      nightborneDefeated: this.dungeonEnemies.nightborneDefeated,
      warriorBound: Boolean(this.wGrabPose?.active && this.wGrabPose.bound),
      rarePickupsFound: this.rarePickups.filter((r) => r.collected).length,
      rarePickupsTotal: this.rarePickups.length,
      nightborneMoveLabel: this.dungeonEnemies.nightborneMoveLabel,
      lastDanceCinematic: this.lastDanceTimer > 0,
      lastDanceBannerActive: this.lastDanceTimer > 0 && this.lastDanceTimer <= 1.85,
      lastDanceMode: this.lastDanceMode,
      cutsceneActive: this.cutscene.isCutsceneLocked(),
      battleTimeMs: Math.max(0, Math.round(this.battleElapsed * 1000)),
      battleTimerPaused: this.isBattleTimerPaused(),
      lastEvent: this.lastEvent,
    });
  }

  // Tight Dragon CORE hurtbox strictly matching solid chest/torso & neck base (no under-belly air or wing/tail padding)
  private getDragonCoreHurtbox(): Box {
    const coreX = this.dFacing === -1 ? this.dX + 14 : this.dX + (WYVERN_W - 36);
    return {
      x: coreX,
      y: this.dY + 15,
      w: 22,
      h: 20,
    };
  }

  // Dragon body-rush attack hitbox used during swoops, dashes, and lunges against the warrior
  private getDragonBodyAttackHitbox(): Box {
    const atkX = this.dFacing === -1 ? this.dX + 10 : this.dX + (WYVERN_W - 38);
    return {
      x: atkX,
      y: this.dY + 13,
      w: 28,
      h: 25,
    };
  }

  private getDragonCoreCenter(): { x: number; y: number } {
    const b = this.getDragonCoreHurtbox();
    return { x: b.x + b.w / 2, y: b.y + b.h / 2 };
  }

  private getDragonMouthOrChestPos(): { x: number; y: number } {
    return {
      x: this.dFacing === -1 ? this.dX + 14 : this.dX + WYVERN_W - 14,
      y: this.dY + 21,
    };
  }

  private getDragonTailTipPos(): { x: number; y: number } {
    const coiled =
      this.dAiState === 'p1_tail_windup' ||
      this.dAiState === 'p2_tail_windup' ||
      this.dAiState === 'stunned' ||
      this.dHurtTimer > 0;
    if (coiled) {
      return {
        x: this.dFacing === -1 ? this.dX + 70 : this.dX + 10,
        y: this.dY + 5,
      };
    }
    return {
      x: this.dFacing === -1 ? this.dX + 67 : this.dX + 13,
      y: this.dY + 39,
    };
  }

  // Calibrated hurtbox: forgiving Dead Cells-style player hurtbox tightly inside Martial Hero's body
  private getWarriorHurtbox(): Box {
    const footY = this.wY + WARRIOR_FEET_OFFSET;
    return {
      x: this.wX + 7,
      y: footY - 40,
      w: 18,
      h: 40,
    };
  }

  // Calibrated melee attack hitbox: generous & crisp reach matching each weapon's swing arc on floors & stairs
  private getWeaponBladeHitbox(): Box {
    const spec = WEAPON_SPECS[this.wWeapon];
    const extraReach = this.wComboStep === 3 ? 10 : 0;
    const w = spec.reach + extraReach + 10;
    const footX = this.wX + 16;
    const x = this.wFacing === 1 ? footX - 10 : footX + 10 - w;
    return {
      x,
      y: this.wY + spec.offsetY - 6,
      w,
      h: spec.height + 12,
    };
  }

  private boxesOverlap(a: Box, b: Box): { x: number; y: number } | null {
    const ox1 = Math.max(a.x, b.x);
    const ox2 = Math.min(a.x + a.w, b.x + b.w);
    const oy1 = Math.max(a.y, b.y);
    const oy2 = Math.min(a.y + a.h, b.y + b.h);
    if (ox1 < ox2 && oy1 < oy2) {
      return { x: (ox1 + ox2) / 2, y: (oy1 + oy2) / 2 };
    }
    return null;
  }

  private sanitizeSimulationState(): void {
    if (!Number.isFinite(this.wX)) this.wX = 480;
    if (!Number.isFinite(this.wY)) this.wY = getBaseFloorYAt(496) - WARRIOR_FEET_OFFSET;
    if (!Number.isFinite(this.wVx)) this.wVx = 0;
    if (!Number.isFinite(this.wVy)) this.wVy = 0;
    if (!Number.isFinite(this.dX)) this.dX = 780;
    if (!Number.isFinite(this.dY)) this.dY = 178;
    if (!Number.isFinite(this.dVx)) this.dVx = 0;
    if (!Number.isFinite(this.dVy)) this.dVy = 0;
    if (!Number.isFinite(this.camX)) this.camX = 420;
    if (!Number.isFinite(this.camY)) this.camY = 64;
    if (!Number.isFinite(this.severedHeadX)) this.severedHeadX = this.dX;
    if (!Number.isFinite(this.severedHeadY)) this.severedHeadY = this.dY;
    if (!Number.isFinite(this.severedHeadVx)) this.severedHeadVx = 0;
    if (!Number.isFinite(this.severedHeadVy)) this.severedHeadVy = 0;
  }

  private stepFixed(dt: number): void {
    if (this.paused || this.lootPromptExpanded) return;
    this.sanitizeSimulationState();
    this.elapsed += dt;

    for (const m of this.forestMotes) {
      m.y -= m.speed * dt;
      m.x += Math.sin(this.elapsed * 1.4 + m.drift) * 6 * dt;
      if (m.y < 54) {
        m.y = BASE_GROUND_Y - 4;
        m.x = Math.random() * ARENA_WIDTH;
      }
    }

    for (const el of this.elevators) {
      el.prevY = el.y;
      el.y += el.dir * el.speed * dt;
      if (el.y >= el.maxY) {
        el.y = el.maxY;
        el.dir = -1;
      } else if (el.y <= el.minY) {
        el.y = el.minY;
        el.dir = 1;
      }
    }

    if (this.titleMode) {
      // Frame Martial Hero cleanly on the far-left ledge and Armored Wyvern looming dramatically
      // on the far-right horizon so its head never collides behind the central Title Emblem!
      this.wX = 330;
      this.wY = getBaseFloorYAt(346) - WARRIOR_FEET_OFFSET;
      this.wVx = 0;
      this.wVy = 0;
      this.wFacing = 1;
      this.wGrounded = true;
      this.wAttackPhase = 'none';
      this.wHurtTimer = 0;
      this.wParryTimer = 0;
      this.wGuardTailTimer = 0;
      this.camX = 272 + Math.sin(this.elapsed * 0.3) * 14;
      this.camY = 64;
      this.dX = 720 + Math.sin(this.elapsed * 0.85) * 18;
      this.dY = 178 + Math.sin(this.elapsed * 1.9) * 8;
      this.dFacing = -1;
      if (Math.random() < 0.28) {
        this.pushParticle({
          x: this.camX + Math.random() * VIEW_WIDTH,
          y: this.camY + VIEW_HEIGHT + 4,
          vx: -10 - Math.random() * 14,
          vy: -14 - Math.random() * 20,
          life: 2.2 + Math.random() * 1.4,
          maxLife: 3.6,
          color: Math.random() < 0.45 ? '#f59e0b' : Math.random() < 0.7 ? '#ef4444' : '#fde68a',
          size: Math.random() < 0.35 ? 2 : 1,
          gravity: -2,
        });
      }
      this.emitWyvernAmbientParticles(dt);
      this.updateParticlesAndVfx(dt);
      this.updateCloak(dt);
      return;
    }

    if (this.hitstopTimer > 0) {
      this.hitstopTimer -= dt;
      return;
    }

    // Sekiro / Dead Cells Parry Slow-Motion Burst (~110ms dramatic impact slow-mo right after freeze)
    if (this.parrySlowMoTimer > 0) {
      this.parrySlowMoTimer = Math.max(0, this.parrySlowMoTimer - dt);
      dt = dt * 0.28;
    }

    if (this.shakeTimer > 0) {
      this.shakeTimer = Math.max(0, this.shakeTimer - dt);
    }

    this.updateChainSprings(dt);
    this.emitAmbientBiomeParticles(dt);
    this.updateParticlesAndVfx(dt);

    if (this.battleEnded) {
      this.endDelayTimer -= dt;
      if (this.wHp <= 0) {
        this.wDeathTimer += dt;
        if (this.wDeathTimer > 0.14 && this.wDeathTimer < 0.85 && Math.random() < 0.32) {
          this.pushParticle({
            x: this.wX + 16 + (Math.random() - 0.5) * 18,
            y: this.wY + WARRIOR_FEET_OFFSET - 6 - Math.random() * 14,
            vx: (Math.random() - 0.5) * 14,
            vy: -18 - Math.random() * 18,
            life: 0.4,
            maxLife: 0.4,
            color: Math.random() < 0.5 ? '#ef4444' : '#94a3b8',
            size: 1,
            gravity: -8,
          });
        }
      }
      this.updateCloak(dt);
      this.updateCamera(dt);
      if (this.endDelayTimer <= 0 && this.pendingWinner) {
        const winner = this.pendingWinner;
        this.pendingWinner = null;
        this.callbacks.onBattleEnd({
          winner,
          durationSec: Math.max(1, Math.round(this.battleElapsed)),
          durationMs: Math.max(1000, Math.round(this.battleElapsed * 1000)),
          damageDealt: this.damageDealt,
          damageTaken: this.damageTaken,
          totalHealed: this.totalHealed,
          attacksLanded: this.attacksLanded,
          critsLanded: this.critsLanded,
          parriesLanded: this.parriesLanded,
        });
      }
      return;
    }

    if (this.cutscene.isCutsceneLocked()) {
      this.cutscene.update(dt, false);
      this.updateCutsceneChoreography(dt);
      this.updateCloak(dt);
      this.updateCamera(dt);
      this.hudSyncAccum += dt;
      if (this.hudSyncAccum >= 0.06) {
        this.hudSyncAccum = 0;
        this.emitHud();
      }
      return;
    }

    if (!this.isBattleTimerPaused()) {
      this.battleElapsed += dt;
    }

    const inDungeon = this.isDungeonActive();
    const canBanterSpeak =
      !inDungeon &&
      this.wAwakeningTimer <= 0 &&
      this.lastDanceTimer <= 0 &&
      !this.battleEnded &&
      !this.dragonDefeated &&
      this.dHp > 0 &&
      this.dAiState !== 'defeated' &&
      this.dAiState !== 'death_fakeout' &&
      this.dAiState !== 'transforming' &&
      this.dAiState !== 'dragon_react';
    this.cutscene.update(dt, canBanterSpeak);

    if (this.wAwakeningTimer > 0) {
      this.updateWarriorAwakeningCinematic(dt);
      this.updateWyvern(dt);
      this.updateCloak(dt);
      this.updateCamera(dt);
      this.hudSyncAccum += dt;
      if (this.hudSyncAccum >= 0.06) {
        this.hudSyncAccum = 0;
        this.emitHud();
      }
      return;
    }

    if (this.lastDanceTimer > 0) {
      this.updateLastDanceCinematic(dt);
      this.updateWyvern(dt);
      this.updateCloak(dt);
      this.updateCamera(dt);
      this.hudSyncAccum += dt;
      if (this.hudSyncAccum >= 0.05) {
        this.hudSyncAccum = 0;
        this.emitHud();
      }
      return;
    }

    if (inDungeon) {
      this.updateDungeonLootAndMinimap(dt);
      this.emitDefeatedArenaAndDungeonParticles(dt);
    }
    this.updateWarrior(dt);
    if (inDungeon) {
      this.dungeonEnemies.update(dt, this.getDungeonEnemyCallbacks());
      this.wBrokeBindFlag = false;
      this.updateSlashWaves(dt);
    } else {
      this.updateWyvern(dt);
      this.updateShards(dt);
      this.updateFlamePatches(dt);
      this.updateFlamePillars(dt);
      this.updateEmberOrbs(dt);
      this.updateBossWaves(dt);
      this.updateSlashWaves(dt);
      this.updateLightningQueue(dt);
      this.emitWyvernAmbientParticles(dt);
    }
    this.updateCloak(dt);
    this.updateCamera(dt);

    this.hudSyncAccum += dt;
    if (this.hudSyncAccum >= 0.08) {
      this.hudSyncAccum = 0;
      this.emitHud();
    }
  }

  private updateCutsceneChoreography(dt: number): void {
    const phase = this.cutscene.getPhase();
    const t = this.cutscene.getPhaseTime();
    const step = this.cutscene.getStepIndex();

    if (this.slashSmear.active) {
      this.slashSmear.life -= dt;
      if (this.slashSmear.life <= 0) this.slashSmear.active = false;
    }

    if (phase === 'FIRST_ENTRY_WALK') {
      // Slow limping gait using sword for support
      const limpCycle = Math.max(0, Math.sin(t * 3.6));
      const limpSpeed = 8 + limpCycle * 18;
      if (this.wX < 516) {
        this.wX += limpSpeed * dt;
        this.wVx = limpSpeed;
        this.wWalkClock += dt * (2.6 + limpCycle * 2.8);
      } else {
        this.wVx = 0;
      }
      this.wFacing = 1;
      this.wGrounded = true;
      this.wY = getBaseFloorYAt(this.wX + 16) - WARRIOR_FEET_OFFSET;

      this.cutsceneBleedAccum += dt;
      if (this.cutsceneBleedAccum >= 0.26) {
        this.cutsceneBleedAccum = 0;
        this.pushParticle({
          x: this.wX + 12 + Math.random() * 7,
          y: this.wY + 13 + Math.random() * 4,
          vx: -4 + Math.random() * 8,
          vy: 12 + Math.random() * 18,
          life: 0.48,
          maxLife: 0.48,
          color: Math.random() < 0.5 ? '#b91c1c' : '#ef4444',
          size: 1,
          gravity: 120,
        });
      }
      return;
    }

    if (phase === 'DRAGON_AMBUSH') {
      this.wFacing = 1;
      if (step === 0) {
        // Dragon descends gracefully into view while delivering condescending pity
        this.dFacing = -1;
        this.dX = lerp(this.dX, 672, Math.min(1, 2.2 * dt));
        this.dY = lerp(this.dY, 138 + Math.sin(t * 3) * 4, Math.min(1, 2.8 * dt));
        this.wVx = 0;
        this.wY = getBaseFloorYAt(this.wX + 16) - WARRIOR_FEET_OFFSET;
      } else if (step === 1) {
        // Blinding-speed blink/teleport directly before the Warrior!
        const prevX = this.dX;
        const targetDX = this.wX + 26;
        const targetDY = this.wY - 14;
        if (Math.abs(prevX - targetDX) > 25) {
          for (let k = 0; k < 5; k++) {
            this.wyvernTrails.push({
              x: lerp(prevX, targetDX, k / 5),
              y: lerp(this.dY, targetDY, k / 5),
              facing: -1,
              infernal: this.dPhase2Triggered,
              life: 0.28,
              maxLife: 0.28,
            });
          }
        }
        this.dX = targetDX;
        this.dY = targetDY;
        this.dFacing = -1;
        this.dAiState = 'p2_blink_ambush';
      } else {
        // Warrior launched backward after the ambush blow
        if (this.wHurtTimer > 0) this.wHurtTimer = Math.max(0, this.wHurtTimer - dt);
        if (this.wFlashTimer > 0) this.wFlashTimer = Math.max(0, this.wFlashTimer - dt);
        this.wVy = Math.min(395, this.wVy + 640 * dt);
        this.wX = Math.max(344, this.wX + this.wVx * dt);
        this.wY += this.wVy * dt;
        const floorY = getBaseFloorYAt(this.wX + 16);
        if (this.wY + WARRIOR_FEET_OFFSET >= floorY) {
          this.wY = floorY - WARRIOR_FEET_OFFSET;
          this.wVy = 0;
          this.wVx *= Math.pow(0.05, dt);
          this.wGrounded = true;
        }
        this.dX = lerp(this.dX, 720, Math.min(1, 3.2 * dt));
        this.dY = lerp(this.dY, 166, Math.min(1, 3.2 * dt));
        this.dAiState = 'hover';
      }
      return;
    }

    if (phase === 'WARRIOR_RECOVER_3S') {
      this.wVx = 0;
      this.wVy = 0;
      this.wGrounded = true;
      this.wFacing = 1;
      this.wY = getBaseFloorYAt(this.wX + 16) - WARRIOR_FEET_OFFSET;
      this.dX = lerp(this.dX, 748, Math.min(1, 2.5 * dt));
      this.dY = lerp(this.dY, 172 + Math.sin(t * 2.5) * 4, Math.min(1, 2.5 * dt));
      this.dFacing = -1;
      return;
    }

    if (phase === 'VICTORY_CUTSCENE') {
      this.dAiState = 'defeated';
      this.dVx = 0;
      this.dVy = 0;
      const dFloorY = getBaseFloorYAt(this.dX + WYVERN_W * 0.5) - WYVERN_H + 10;
      this.dY = lerp(this.dY, dFloorY, Math.min(1, 4 * dt));

      const headSideX = this.dFacing === -1 ? this.dX - 10 : this.dX + WYVERN_W - 22;
      this.wFacing = this.dFacing === -1 ? 1 : -1;

      if (step === 0) {
        const dist = headSideX - this.wX;
        if (Math.abs(dist) > 3) {
          const move = Math.sign(dist) * Math.min(Math.abs(dist), 42 * dt);
          this.wX += move;
          this.wVx = Math.sign(dist) * 42;
          this.wWalkClock += dt * 7;
        } else {
          this.wVx = 0;
        }
        this.wGrounded = true;
        this.wY = getBaseFloorYAt(this.wX + 16) - WARRIOR_FEET_OFFSET;
      } else if (step === 1) {
        this.wVx = 0;
        this.wGrounded = true;
        this.wY = getBaseFloorYAt(this.wX + 16) - WARRIOR_FEET_OFFSET;
      } else {
        if (this.wAttackTimer > 0) this.wAttackTimer = Math.max(0, this.wAttackTimer - dt);
        if (this.cutsceneDecapitated && !this.severedHeadGrounded) {
          this.severedHeadVy += 460 * dt;
          this.severedHeadX += this.severedHeadVx * dt;
          this.severedHeadY += this.severedHeadVy * dt;
          const groundY = getBaseFloorYAt(this.severedHeadX + 10) - 16;
          if (this.severedHeadY >= groundY) {
            this.severedHeadY = groundY;
            if (Math.abs(this.severedHeadVy) > 55) {
              this.severedHeadVy = -this.severedHeadVy * 0.35;
              this.severedHeadVx *= 0.45;
              this.spawnDustBurst(this.severedHeadX + 10, groundY + 14, '#ef4444');
            } else {
              this.severedHeadVy = 0;
              this.severedHeadVx = 0;
              this.severedHeadGrounded = true;
            }
          }
        }
      }
      return;
    }

    if (phase === 'DEFEAT_CUTSCENE') {
      this.wVx = 0;
      this.wGrounded = true;
      this.wY = lerp(this.wY, getBaseFloorYAt(this.wX + 16) - WARRIOR_FEET_OFFSET, Math.min(1, 8 * dt));
      this.wDeathTimer += dt;

      if (step === 0) {
        // Dragon laughs loudly and swoops down close to the Warrior's fallen body
        const targetX = this.wX - 18;
        const targetY = this.wY - 22;
        this.dFacing = this.wX + 16 >= this.dX + WYVERN_W * 0.5 ? 1 : -1;
        this.dX = lerp(this.dX, targetX, Math.min(1, 3.2 * dt));
        this.dY = lerp(this.dY, targetY, Math.min(1, 3.2 * dt));
        this.dAiState = 'hover';
      } else if (step === 1) {
        this.dAiState = 'p2_vortex_bite';
        this.dX = lerp(this.dX, this.wX - 16, Math.min(1, 5 * dt));
        this.dY = lerp(this.dY, this.wY - 12, Math.min(1, 5 * dt));
      } else {
        this.dAiState = 'hover';
        this.dX = lerp(this.dX, this.wX - 10, Math.min(1, 2.2 * dt));
        this.dY = lerp(this.dY, this.wY - 46 + Math.sin(t * 2.2) * 3, Math.min(1, 2.4 * dt));
      }
    }
  }

  private updateWarriorAwakeningCinematic(dt: number): void {
    this.wAwakeningTimer = Math.max(0, this.wAwakeningTimer - dt);

    // Slow-motion collapse to ground
    const floorY = this.findSurfaceBelowWarrior();
    if (!this.wGrounded) {
      this.wVy = Math.min(220, this.wVy + 320 * dt);
      this.wY += this.wVy * dt;
      if (this.wY + WARRIOR_FEET_OFFSET >= floorY) {
        this.wY = floorY - WARRIOR_FEET_OFFSET;
        this.wVy = 0;
        this.wGrounded = true;
      }
    }
    this.wX = Math.max(20, Math.min(ARENA_WIDTH - 52, this.wX + this.wVx * dt));
    this.wVx *= Math.pow(0.05, dt);

    const cx = this.wX + 16;
    const cy = this.wY + 14;

    if (this.wAwakeningTimer > 1.15) {
      // Intense swirling golden-crimson flames around fallen body
      if (Math.random() < 0.85) {
        const ang = this.elapsed * 9 + Math.random() * Math.PI * 2;
        const r = 10 + Math.random() * 14;
        this.pushParticle({
          x: cx + Math.cos(ang) * r,
          y: cy + Math.sin(ang) * (r * 0.6),
          vx: -Math.cos(ang) * 28,
          vy: -26 - Math.random() * 26,
          life: 0.32,
          maxLife: 0.32,
          color: Math.random() < 0.5 ? '#FACC15' : '#DC2626',
          size: 2,
          gravity: -20,
        });
      }
    } else {
      if (!this.wAwakenedRisen) {
        this.wAwakenedRisen = true;
        this.wMaxHp = BATTLE_CONFIG.warriorAwakenedHp;
        this.lastEvent = { type: 'warrior_awakening' };
        sound.playWarriorAwakening();
        this.triggerDirectionalShake(0, -1, 6.4, 0.45);
        this.shockwaves.push({
          x: cx,
          y: cy,
          radius: 8,
          maxRadius: 118,
          life: 0.44,
          maxLife: 0.44,
          color: '#FACC15',
        });
        this.spawnInfernalBurst(cx, cy, 34);
        this.emitHud();
      }
      const fillProg = Math.min(1, Math.max(0, 1 - this.wAwakeningTimer / 1.15));
      this.wHp = Math.round(BATTLE_CONFIG.warriorAwakenedHp * fillProg);
      if (Math.random() < 0.65) {
        this.spawnInfernalBurst(cx + (Math.random() - 0.5) * 16, cy, 1);
      }
    }

    if (this.wAwakeningTimer <= 0) {
      this.wHp = BATTLE_CONFIG.warriorAwakenedHp;
      this.wInvulnTimer = 3.2;
      this.clearHeldInputs();
      // Immediately trigger automatic 3-second "THE LAST DANCE" mutual power-gathering standoff!
      this.lastDanceTimer = 3.0;
      this.lastDanceMode = true;
      this.lastDanceVoicePlayed = false;
      this.lastDanceRoarPlayed = false;
      this.dAiState = 'last_dance_charge';
      this.dAiTimer = 3.0;
      this.dQueuedChain = null;
      this.dMoveHistory = [];
      sound.playLastDanceCharge();
      this.emitHud();
    }
  }

  private updateLastDanceCinematic(dt: number): void {
    this.lastDanceTimer = Math.max(0, this.lastDanceTimer - dt);
    const prog = 1 - this.lastDanceTimer / 3.0;

    // Ensure Warrior stands grounded & facing the Dragon across a clear standoff gap
    const floorY = this.findSurfaceBelowWarrior();
    if (!this.wGrounded) {
      this.wVy = Math.min(260, this.wVy + 420 * dt);
      this.wY += this.wVy * dt;
      if (this.wY + WARRIOR_FEET_OFFSET >= floorY) {
        this.wY = floorY - WARRIOR_FEET_OFFSET;
        this.wVy = 0;
        this.wGrounded = true;
      }
    }
    const core = this.getDragonCoreCenter();
    const wCx = this.wX + 16;
    const wCy = this.wY + 13;
    this.wFacing = core.x >= wCx ? 1 : -1;

    // Gentle standoff separation if overlapping so both titans face off clearly
    const dist = Math.abs(core.x - wCx);
    if (dist < 105) {
      const pushDir = wCx <= core.x ? -1 : 1;
      this.wX = Math.max(48, Math.min(ARENA_WIDTH - 80, this.wX + pushDir * 55 * dt));
    }

    // Swirling golden-crimson flames + wind distortion erupting around the Warrior
    if (Math.random() < 0.92) {
      const ang = this.elapsed * (8 + prog * 8) + Math.random() * Math.PI * 2;
      const rad = 14 + (1 - prog * 0.45) * 18;
      this.pushParticle({
        x: wCx + Math.cos(ang) * rad,
        y: wCy + Math.sin(ang) * (rad * 0.55),
        vx: -Math.cos(ang) * 34,
        vy: -32 - Math.random() * (28 + prog * 30),
        life: 0.28 + Math.random() * 0.18,
        maxLife: 0.46,
        color: Math.random() < 0.45 ? '#FACC15' : Math.random() < 0.5 ? '#F97316' : '#DC2626',
        size: Math.random() < 0.45 ? 2 : 1,
        gravity: -24,
      });
    }
    // Wind distortion streaks sweeping across arena
    if (Math.random() < 0.55) {
      const side = Math.random() < 0.5 ? -1 : 1;
      this.pushParticle({
        x: (wCx + core.x) * 0.5 + side * (110 + Math.random() * 70),
        y: 120 + Math.random() * 145,
        vx: -side * (160 + prog * 110),
        vy: -14 - Math.random() * 20,
        life: 0.24,
        maxLife: 0.24,
        color: Math.random() < 0.5 ? '#FEF08A' : '#F97316',
        size: 1,
        gravity: -6,
      });
    }

    // Near peak of 3-second charge (~1.35s in): slam "THE LAST DANCE" title + deep gravelly warrior voice!
    if (this.lastDanceTimer <= 1.78 && !this.lastDanceVoicePlayed) {
      this.lastDanceVoicePlayed = true;
      this.lastEvent = { type: 'last_dance' };
      sound.playLastDanceVoice();
      this.triggerDirectionalShake(0, 1, 7.5, 0.48);
      this.shockwaves.push(
        {
          x: wCx,
          y: wCy,
          radius: 8,
          maxRadius: 126,
          life: 0.42,
          maxLife: 0.42,
          color: '#FACC15',
        },
        {
          x: core.x,
          y: core.y,
          radius: 8,
          maxRadius: 138,
          life: 0.42,
          maxLife: 0.42,
          color: '#EF4444',
        }
      );
      this.emitHud();
    }

    // Dragon answers with an earth-shaking furious roar before control returns
    if (this.lastDanceTimer <= 0.62 && !this.lastDanceRoarPlayed) {
      this.lastDanceRoarPlayed = true;
      this.dFurious = true;
      sound.playDragonFuriousRoar();
      this.triggerDirectionalShake(0, -1, 8.8, 0.55);
      this.spawnInfernalBurst(core.x, core.y, 40);
      this.emitHud();
    }

    if (this.lastDanceTimer <= 0) {
      this.dFurious = true;
      this.wInvulnTimer = 0.7;
      this.dAiState = 'recover';
      this.dAiTimer = 0.16;
      this.shockwaves.push({
        x: (wCx + core.x) * 0.5,
        y: (wCy + core.y) * 0.5,
        radius: 14,
        maxRadius: 190,
        life: 0.45,
        maxLife: 0.45,
        color: '#FACC15',
      });
      this.emitHud();
    }
  }

  private pushParticle(p: Particle): void {
    if (this.particles.length >= 220) {
      this.particles.shift();
    }
    this.particles.push(p);
  }

  private initDungeonLootAndMinimap(): void {
    this.lootChests = DUNGEON_CHESTS.map((sp) => ({
      id: sp.id,
      x: sp.x,
      y: sp.y,
      tier: sp.tier,
      opened: false,
      openAnim: 0,
    }));
    this.groundLoots = [];
    this.lootPromptExpanded = false;
    this.lastNearbyLootId = null;
    this.visitedCells = new Set();
    this.visitedCellsArr = [];
  }

  private markMinimapVisited(worldX: number, worldY: number): void {
    const minX = 1356;
    const spanX = DUNGEON_WORLD_WIDTH - minX;
    const col = Math.max(0, Math.min(this.minimapCols - 1, Math.floor(((worldX - minX) / spanX) * this.minimapCols)));
    const row = Math.max(0, Math.min(this.minimapRows - 1, Math.floor((worldY / DUNGEON_WORLD_HEIGHT) * this.minimapRows)));
    let added = false;
    for (let dr = -1; dr <= 1; dr++) {
      const rr = row + dr;
      if (rr < 0 || rr >= this.minimapRows) continue;
      for (let dc = -1; dc <= 1; dc++) {
        const cc = col + dc;
        if (cc < 0 || cc >= this.minimapCols) continue;
        const idx = rr * this.minimapCols + cc;
        if (!this.visitedCells.has(idx)) {
          this.visitedCells.add(idx);
          added = true;
        }
      }
    }
    if (added) {
      this.visitedCellsArr = Array.from(this.visitedCells);
    }
  }

  private findSafeLootFloorY(x: number, refY: number): number {
    let bestY = Number.POSITIVE_INFINITY;
    for (const blk of DUNGEON_SOLID_BLOCKS) {
      if (x >= blk.x + 6 && x <= blk.x + blk.w - 6 && blk.y >= refY - 64 && blk.y <= refY + 180) {
        if (blk.y < bestY) bestY = blk.y;
      }
    }
    for (const plat of DUNGEON_PLATFORMS) {
      if (x >= plat.x + 6 && x <= plat.x + plat.w - 6) {
        const sy = plat.y + getBridgeSagAt(plat, x);
        if (sy >= refY - 64 && sy <= refY + 180 && sy < bestY) {
          bestY = sy;
        }
      }
    }
    return bestY < Number.POSITIVE_INFINITY ? bestY : refY;
  }

  private spawnGroundLoot(item: EquipItem, x: number, floorY: number, initialVy = -145): void {
    const safeY = this.findSafeLootFloorY(x, floorY);
    this.groundLoots.push({
      id: `loot_${item.id}_${Math.floor(this.elapsed * 1000)}`,
      item,
      x: Math.max(1410, Math.min(DUNGEON_WORLD_WIDTH - 90, x)),
      y: safeY - 6,
      vy: initialVy,
      age: 0,
    });
    // Keep ground clean (cap at 18 active ground drops)
    if (this.groundLoots.length > 18) {
      this.groundLoots.shift();
    }
  }

  private findNearestClosedChest(radius: number): ActiveLootChestState | null {
    const cx = this.wX + 16;
    const fy = this.wY + WARRIOR_FEET_OFFSET;
    let best: ActiveLootChestState | null = null;
    let bestDist = Infinity;
    for (const ch of this.lootChests) {
      if (ch.opened) continue;
      const d = Math.hypot(ch.x - cx, ch.y - fy);
      if (Math.abs(ch.x - cx) <= radius && Math.abs(ch.y - fy) <= radius + 12 && d < bestDist) {
        bestDist = d;
        best = ch;
      }
    }
    return best;
  }

  private findNearestGroundLoot(radius: number): ActiveGroundLootState | null {
    const cx = this.wX + 16;
    const fy = this.wY + WARRIOR_FEET_OFFSET;
    let best: ActiveGroundLootState | null = null;
    let bestDist = Infinity;
    for (const drop of this.groundLoots) {
      const d = Math.hypot(drop.x - cx, drop.y - fy);
      if (Math.abs(drop.x - cx) <= radius && Math.abs(drop.y - fy) <= radius + 14 && d < bestDist) {
        bestDist = d;
        best = drop;
      }
    }
    return best;
  }

  private tryOpenNearbyChest(radius: number): boolean {
    if (!this.isDungeonActive() || this.battleEnded || this.wHp <= 0) return false;
    const ch = this.findNearestClosedChest(radius);
    if (!ch) return false;
    ch.opened = true;
    ch.openAnim = 1;
    const spec = DUNGEON_CHESTS.find((c) => c.id === ch.id);
    const rolled = rollRandomLootItem(ch.tier, this.slots, spec?.preferShieldChance ?? 0.36);
    this.spawnGroundLoot(rolled, ch.x, ch.y, -165);
    sound.playChestOpen();
    this.shockwaves.push({
      x: ch.x,
      y: ch.y - 14,
      radius: 5,
      maxRadius: 34,
      life: 0.24,
      maxLife: 0.24,
      color: '#fde047',
    });
    this.spawnCrystalBurst(ch.x, ch.y - 16, 14);
    this.lastEvent = { type: 'chest_opened', item: rolled };
    this.emitHud();
    return true;
  }

  private tryInteractWithNearbyLoot(): boolean {
    if (!this.isDungeonActive() || this.battleEnded || this.wHp <= 0) return false;
    if (this.lootPromptExpanded) {
      this.lootPromptExpanded = false;
      this.emitHud();
      return true;
    }
    const near = this.findNearestGroundLoot(72);
    if (!near) return false;
    this.lootPromptExpanded = true;
    this.emitHud();
    return true;
  }

  private updateDungeonLootAndMinimap(dt: number): void {
    // Update fog-of-war exploration cells around the player
    this.markMinimapVisited(this.wX + 16, this.wY + WARRIOR_FEET_OFFSET);

    // Animate ground loot hop & settle onto floor
    for (const drop of this.groundLoots) {
      drop.age += dt;
      if (drop.vy !== 0) {
        drop.vy += 520 * dt;
        drop.y += drop.vy * dt;
        const floorY = this.findSafeLootFloorY(drop.x, drop.y);
        if (drop.y >= floorY) {
          drop.y = floorY;
          drop.vy = 0;
        }
      }
      if (Math.random() < 0.16) {
        this.pushParticle({
          x: drop.x + (Math.random() - 0.5) * 14,
          y: drop.y - 8 - Math.random() * 18,
          vx: (Math.random() - 0.5) * 8,
          vy: -16 - Math.random() * 12,
          life: 0.35,
          maxLife: 0.35,
          color: drop.item.tier >= 4 ? '#fde047' : drop.item.tier === 3 ? '#e879f9' : '#67e8f9',
          size: 1,
          gravity: -5,
        });
      }
    }

    // Reset expanded prompt if player walks away from loot
    const near = this.findNearestGroundLoot(54);
    const nearId = near?.id ?? null;
    if (nearId !== this.lastNearbyLootId) {
      this.lastNearbyLootId = nearId;
      if (!nearId) this.lootPromptExpanded = false;
      this.emitHud();
    }
  }

  private updateLightningQueue(dt: number): void {
    const coreBox = this.getDragonCoreHurtbox();
    for (let i = this.lightningQueue.length - 1; i >= 0; i--) {
      const bolt = this.lightningQueue[i];
      if (!bolt) continue;
      if (!bolt.struck) {
        bolt.delay -= dt;
        if (bolt.delay <= 0) {
          bolt.struck = true;
          bolt.flashLife = 0.2;
          sound.playThunderStrike();
          this.triggerDirectionalShake(0, 1, 3.0, 0.15);
          const liveCore = this.getDragonCoreCenter();
          bolt.x = liveCore.x + (Math.random() - 0.5) * 18;
          this.spawnCrystalBurst(bolt.x, liveCore.y, 12);
          if (
            this.dAiState !== 'defeated' &&
            this.dAiState !== 'blink_fade' &&
            this.dAiState !== 'death_fakeout' &&
            this.dAiState !== 'transforming' &&
            Math.abs(bolt.x - (coreBox.x + coreBox.w / 2)) <= 28
          ) {
            this.applyDamageToDragon(24, true, this.wFacing, bolt.x, liveCore.y, 'lightning');
          }
        }
      } else {
        bolt.flashLife -= dt;
        if (bolt.flashLife <= 0) this.lightningQueue.splice(i, 1);
      }
    }
  }

  private updateSlashWaves(dt: number): void {
    const coreBox = this.getDragonCoreHurtbox();
    for (let i = this.slashWaves.length - 1; i >= 0; i--) {
      const sw = this.slashWaves[i];
      if (!sw) continue;
      sw.life -= dt;
      sw.x += sw.vx * dt;
      if (sw.life <= 0 || sw.x < 10 || sw.x > WORLD_WIDTH - 10) {
        this.slashWaves.splice(i, 1);
        continue;
      }
      if (!sw.hitDone) {
        const waveBox: Box = { x: sw.x - 5, y: sw.y - 8, w: 10, h: 16 };
        if (
          !this.isDungeonActive() &&
          this.dAiState !== 'defeated' &&
          this.dAiState !== 'blink_fade' &&
          this.dAiState !== 'death_fakeout' &&
          this.dAiState !== 'transforming'
        ) {
          const contact = this.boxesOverlap(waveBox, coreBox);
          if (contact) {
            sw.hitDone = true;
            this.slashWaves.splice(i, 1);
            this.applyDamageToDragon(
              16,
              false,
              sw.vx >= 0 ? 1 : -1,
              contact.x,
              contact.y,
              'slash_wave'
            );
            continue;
          }
        }
        if (this.isDungeonActive()) {
          const hits = this.dungeonEnemies.handleWarriorAttackBox(
            waveBox,
            24,
            false,
            sw.vx >= 0 ? 1 : -1,
            this.getDungeonEnemyCallbacks(),
            WEAPON_SPECS[this.wWeapon].weightClass
          );
          if (hits > 0) {
            sw.hitDone = true;
            this.attacksLanded += hits;
            this.damageDealt += hits * 24;
            this.slashWaves.splice(i, 1);
          }
        }
      }
    }
  }

  private emitDefeatedArenaAndDungeonParticles(dt: number): void {
    // Rising warm embers & drifting ash from the fallen dragon's rocky ledge fading into the bridge
    if (this.camX < 1520) {
      if (Math.random() < Math.min(1, 38 * dt)) {
        const fromLedge = Math.random() < 0.35;
        const px = fromLedge
          ? 1120 + Math.random() * 320
          : this.dX + 8 + Math.random() * 68;
        const py = fromLedge
          ? 274 + Math.random() * 14
          : this.dY + 28 + Math.random() * 18;
        const isSmoke = Math.random() < 0.38;
        this.pushParticle({
          x: px,
          y: py,
          vx: (Math.random() - 0.5) * 14 + 6,
          vy: isSmoke ? -16 - Math.random() * 14 : -24 - Math.random() * 24,
          life: isSmoke ? 0.78 : 0.58,
          maxLife: isSmoke ? 0.78 : 0.58,
          color: isSmoke
            ? Math.random() < 0.5
              ? '#2c3748'
              : '#4a5568'
            : Math.random() < 0.55
              ? '#f97316'
              : '#fde047',
          size: isSmoke ? 2 : 1,
          gravity: -10,
        });
      }
    }

    // Biome-aware floating embers, toxic spores & purple sanctum motes inside Zone 2
    if (this.camX > 1160 && Math.random() < Math.min(1, 32 * dt)) {
      const sx = this.camX + Math.random() * VIEW_WIDTH;
      const sy = this.camY + Math.random() * VIEW_HEIGHT;
      const biome = getZone2BiomeAtX(sx);
      const color =
        biome === 'sanctum'
          ? Math.random() < 0.6
            ? '#c084fc'
            : '#f5d0fe'
          : biome === 'forge'
            ? Math.random() < 0.65
              ? '#fb923c'
              : '#fde047'
            : biome === 'catacombs'
              ? Math.random() < 0.65
                ? '#9cf73b'
                : '#5eead4'
              : Math.random() < 0.6
                ? '#5eead4'
                : '#a5f3fc';
      this.pushParticle({
        x: sx,
        y: sy,
        vx: (Math.random() - 0.5) * 14,
        vy: biome === 'forge' ? -14 - Math.random() * 18 : -6 - Math.random() * 12,
        life: 1.05,
        maxLife: 1.05,
        color,
        size: 1,
        gravity: -4,
      });
    }
  }

  private emitWyvernAmbientParticles(dt: number): void {
    if (this.dAiState === 'defeated') return;

    this.dWingFlakeAccum += dt;
    const flakeRate =
      this.dAiState === 'p1_gust_backstep' ||
      this.dAiState === 'p1_gust_dash' ||
      this.dAiState === 'p1_swoop_dive' ||
      this.dAiState === 'p2_vortex_pull' ||
      this.dAiState === 'p2_spiral_charge'
        ? 0.032
        : 0.12;
    if (this.dWingFlakeAccum >= flakeRate) {
      this.dWingFlakeAccum = 0;
      const wingBackX =
        this.dFacing === -1 ? this.dX + 44 + Math.random() * 24 : this.dX + 10 + Math.random() * 24;
      const wingY = this.dY + 10 + Math.random() * 14;
      const c = this.dPhase2Triggered
        ? Math.random() < 0.6
          ? '#F97316'
          : '#FDE047'
        : Math.random() < 0.65
          ? '#C99A6B'
          : '#683282';
      this.pushParticle({
        x: wingBackX,
        y: wingY,
        vx: (Math.random() - 0.5) * 16 - this.dVx * 0.12,
        vy: this.dPhase2Triggered ? -10 - Math.random() * 14 : 14 + Math.random() * 18,
        life: 0.42 + Math.random() * 0.25,
        maxLife: 0.67,
        color: c,
        size: 1,
        gravity: this.dPhase2Triggered ? -14 : 22,
      });
    }

    if (this.dFurious && Math.random() < 0.45) {
      const core = this.getDragonCoreCenter();
      this.pushParticle({
        x: core.x + (Math.random() - 0.5) * 34,
        y: core.y + (Math.random() - 0.5) * 26,
        vx: (Math.random() - 0.5) * 22,
        vy: -28 - Math.random() * 24,
        life: 0.34 + Math.random() * 0.22,
        maxLife: 0.56,
        color: Math.random() < 0.55 ? '#EF4444' : '#FDE047',
        size: Math.random() < 0.35 ? 2 : 1,
        gravity: -16,
      });
    }
    this.dTailSparkAccum += dt;
    const sparkRate = this.dPhase2Triggered || this.dAiState === 'p1_tail_windup' || this.dAiState === 'p2_tail_windup' ? 0.04 : 0.095;
    if (this.dTailSparkAccum >= sparkRate) {
      this.dTailSparkAccum = 0;
      const tailPos = this.getDragonTailTipPos();
      const sparkColor = this.dPhase2Triggered
        ? Math.random() < 0.6
          ? '#FDE047'
          : '#EA580C'
        : Math.random() < 0.65
          ? '#75f5ff'
          : '#fff5d6';
      this.pushParticle({
        x: tailPos.x + (Math.random() - 0.5) * 4,
        y: tailPos.y + (Math.random() - 0.5) * 4,
        vx: (Math.random() - 0.5) * 14,
        vy: -22 - Math.random() * 18,
        life: 0.32 + Math.random() * 0.2,
        maxLife: 0.52,
        color: sparkColor,
        size: 1,
        gravity: -12,
      });
    }
  }

  private updateCamera(dt: number): void {
    const inDungeon = this.isDungeonActive();
    const wCenterX = this.wX + 16;
    const dCenter = this.getDragonCoreCenter();
    const dist = Math.abs(dCenter.x - wCenterX);
    const maxCamX = inDungeon ? WORLD_WIDTH - VIEW_WIDTH : ARENA_WIDTH - VIEW_WIDTH;
    const localMaxCamY = inDungeon ? WORLD_HEIGHT - VIEW_HEIGHT : ARENA_HEIGHT - VIEW_HEIGHT;

    if (this.cutscene.isCutsceneLocked()) {
      const phase = this.cutscene.getPhase();
      let focusX = wCenterX;
      let focusY = this.wY + 10;
      if (phase === 'DRAGON_AMBUSH' || phase === 'VICTORY_CUTSCENE' || phase === 'DEFEAT_CUTSCENE') {
        focusX = wCenterX * 0.52 + dCenter.x * 0.48;
        focusY = (this.wY + 12) * 0.55 + dCenter.y * 0.45;
      }
      const targetX = Math.max(0, Math.min(maxCamX, focusX - VIEW_WIDTH / 2));
      const targetY = Math.max(0, Math.min(localMaxCamY, focusY - VIEW_HEIGHT * 0.62));
      const smooth = 1 - Math.exp(-5.5 * dt);
      this.camX += (targetX - this.camX) * smooth;
      this.camY += (targetY - this.camY) * smooth;
      this.ldZoom += (1 - this.ldZoom) * Math.min(1, 6 * dt);
      this.ldLetterbox += (1 - this.ldLetterbox) * Math.min(1, 6 * dt);
      return;
    }

    if (this.lastDanceTimer > 0) {
      const midX = (wCenterX + dCenter.x) * 0.5 - VIEW_WIDTH / 2;
      const midY = (this.wY + 12 + dCenter.y) * 0.5 - VIEW_HEIGHT * 0.56;
      const clampedX = Math.max(0, Math.min(maxCamX, midX));
      const clampedY = Math.max(0, Math.min(localMaxCamY, midY));
      const smooth = 1 - Math.exp(-8.5 * dt);
      this.camX += (clampedX - this.camX) * smooth;
      this.camY += (clampedY - this.camY) * smooth;
      const prog = 1 - this.lastDanceTimer / 3.0;
      const targetZoom = 1.08 + prog * 0.1;
      this.ldZoom += (targetZoom - this.ldZoom) * Math.min(1, 6 * dt);
      this.ldLetterbox += (1 - this.ldLetterbox) * Math.min(1, 8 * dt);
      return;
    }

    this.ldZoom += (1 - this.ldZoom) * Math.min(1, 9 * dt);
    this.ldLetterbox += (0 - this.ldLetterbox) * Math.min(1, 9 * dt);

    const isWide = this.cameraViewMode === 'wide';
    const desiredLookAhead = this.wFacing * (inDungeon ? (isWide ? 110 : 74) : isWide ? 68 : 44);
    this.camLookAheadX += (desiredLookAhead - this.camLookAheadX) * (1 - Math.exp(-5.5 * dt));

    let targetX = wCenterX + this.camLookAheadX - VIEW_WIDTH / 2;
    if (!inDungeon && dist < (isWide ? 360 : 300)) {
      const midX = wCenterX * (isWide ? 0.5 : 0.58) + dCenter.x * (isWide ? 0.5 : 0.42) - VIEW_WIDTH / 2;
      targetX = targetX * 0.4 + midX * 0.6;
    }

    // Sanctum Boss Camera Framing: keep Sanctum arena cleanly framed during NightBorne fight
    let minCamX = inDungeon ? 1366 : 0;
    let clampedMaxCamX = maxCamX;
    let verticalBias = inDungeon ? (isWide ? 0.5 : 0.53) : isWide ? 0.6 : 0.64;
    if (inDungeon && this.dungeonEnemies.nightborneActive) {
      minCamX = Math.max(1366, SANCTUM_MIN_X - 28);
      clampedMaxCamX = Math.min(maxCamX, SANCTUM_MAX_X + 24 - VIEW_WIDTH);
      verticalBias = 0.62;
    }

    const fallLookAhead = inDungeon && this.wVy > 150 ? (isWide ? 48 : 34) : 0;
    const targetY = this.wY + 12 + fallLookAhead - VIEW_HEIGHT * verticalBias;

    const clampedX = Math.max(minCamX, Math.min(clampedMaxCamX, targetX));
    const clampedY = Math.max(0, Math.min(localMaxCamY, targetY));

    const smoothX = 1 - Math.exp(-9.5 * dt);
    const yRate = inDungeon && this.wVy > 140 ? 11.0 : 7.5;
    const smoothY = 1 - Math.exp(-yRate * dt);
    this.camX += (clampedX - this.camX) * smoothX;
    this.camY += (clampedY - this.camY) * smoothY;
  }

  private updateCloak(dt: number): void {
    const anchorX = this.wX + (this.wFacing === 1 ? 12 : 20);
    const anchorY = this.wY + 13;
    if (this.cloakNodes.length === 0) return;

    this.cloakNodes[0].x = anchorX;
    this.cloakNodes[0].y = anchorY;

    const windX = -this.wFacing * 20 + Math.sin(this.elapsed * 9) * 7;
    const segLen = 2.6;

    for (let i = 1; i < this.cloakNodes.length; i++) {
      const prev = this.cloakNodes[i - 1];
      const cur = this.cloakNodes[i];

      cur.x += windX * dt;
      cur.y += (26 + Math.cos(this.elapsed * 11 + i) * 12) * dt;

      const dx = cur.x - prev.x;
      const dy = cur.y - prev.y;
      const dist = Math.hypot(dx, dy) || 0.001;
      if (dist > segLen) {
        cur.x = prev.x + (dx / dist) * segLen;
        cur.y = prev.y + (dy / dist) * segLen;
      }
    }
  }

  private triggerDirectionalShake(dirX: number, dirY: number, mag: number, duration: number): void {
    this.shakeDirX = dirX;
    this.shakeDirY = dirY;
    this.shakeMagnitude = mag;
    this.shakeTimer = duration;
  }

  private updateWarrior(dt: number): void {
    if (this.wFlashTimer > 0) this.wFlashTimer = Math.max(0, this.wFlashTimer - dt);
    if (this.wHurtTimer > 0) this.wHurtTimer = Math.max(0, this.wHurtTimer - dt);
    if (this.wInvulnTimer > 0) this.wInvulnTimer = Math.max(0, this.wInvulnTimer - dt);
    if (this.wAttackCooldown > 0) this.wAttackCooldown = Math.max(0, this.wAttackCooldown - dt);
    if (this.wPostComboCooldown > 0) this.wPostComboCooldown = Math.max(0, this.wPostComboCooldown - dt);
    if (this.wComboWindow > 0) {
      this.wComboWindow = Math.max(0, this.wComboWindow - dt);
      if (this.wComboWindow <= 0 && this.wAttackPhase === 'none') this.wComboStep = 0;
    }
    if (this.wParryTimer > 0) this.wParryTimer = Math.max(0, this.wParryTimer - dt);
    if (this.wGuardTailTimer > 0) this.wGuardTailTimer = Math.max(0, this.wGuardTailTimer - dt);
    if (this.wParryCooldown > 0) this.wParryCooldown = Math.max(0, this.wParryCooldown - dt);
    if (this.wHealCooldown > 0) this.wHealCooldown = Math.max(0, this.wHealCooldown - dt);
    if (this.wRollCooldown > 0) this.wRollCooldown = Math.max(0, this.wRollCooldown - dt);
    if (this.wHealAnimTimer > 0) this.wHealAnimTimer = Math.max(0, this.wHealAnimTimer - dt);
    if (this.dropThroughTimer > 0) this.dropThroughTimer = Math.max(0, this.dropThroughTimer - dt);
    if (this.wClimbCooldown > 0) this.wClimbCooldown = Math.max(0, this.wClimbCooldown - dt);
    if (this.wToxicSplashAccum > 0) this.wToxicSplashAccum = Math.max(0, this.wToxicSplashAccum - dt);
    if (this.wHazardCooldown > 0) this.wHazardCooldown = Math.max(0, this.wHazardCooldown - dt);

    // Auto-collect Rare One-Time Blood Flask Relics when walking through them
    if (this.isDungeonActive() && this.wHp > 0 && !this.battleEnded) {
      this.tryCollectRarePickup(26);
    }

    // Undertaker NightBorne Grab / Hell's Gate Void Bind override
    if (this.wGrabPose?.active) {
      this.wAttackPhase = 'none';
      this.wAttackPhaseTimer = 0;
      this.wAttackTimer = 0;
      this.wRollTimer = 0;
      this.wDiveSlamming = false;
      this.wClimbing = false;
      if (!this.wGrabPose.bound) {
        // Lifted & carried by Chokeslam / Tombstone Piledriver / Last Ride!
        this.wX = this.wGrabPose.x - 16;
        this.wY = this.wGrabPose.y - 14;
        this.wVx = 0;
        this.wVy = 0;
        this.wGrounded = false;
        return;
      } else {
        // Bound by Hell's Gate void chains — immobilized in place; mash Roll/Dash to break free!
        this.wVx = 0;
        this.wVy = Math.min(395, this.wVy + 700 * dt);
        if (this.wGrounded) this.wVy = 0;
        return;
      }
    }

    if (this.zone2CheckpointBannerTimer > 0) {
      this.zone2CheckpointBannerTimer = Math.max(0, this.zone2CheckpointBannerTimer - dt);
      if (this.zone2CheckpointBannerTimer <= 0) {
        this.emitHud();
      }
    }

    // Active Poison DoT ticks (green particles + floating toxic damage)
    if (this.wPoisonTimer > 0 && !this.battleEnded && this.wHp > 0) {
      this.wPoisonTimer = Math.max(0, this.wPoisonTimer - dt);
      this.wPoisonTickAccum += dt;
      if (Math.random() < Math.min(1, 14 * dt)) {
        this.pushParticle({
          x: this.wX + 10 + Math.random() * 12,
          y: this.wY + 6 + Math.random() * 14,
          vx: (Math.random() - 0.5) * 14,
          vy: -18 - Math.random() * 16,
          life: 0.38,
          maxLife: 0.38,
          color: Math.random() < 0.5 ? '#a3f74d' : '#4ade80',
          size: 2,
          gravity: -6,
        });
      }
      if (this.wPoisonTickAccum >= 0.9) {
        this.wPoisonTickAccum = 0;
        const poisonDmg = 6;
        this.wHp = Math.max(0, this.wHp - poisonDmg);
        this.damageTaken += poisonDmg;
        this.spawnFloatingText(this.wX + 16, this.wY - 6, `-${poisonDmg}`, '#a3f74d', 1.6);
        this.emitHud();
        if (this.wHp <= 0) {
          this.triggerZone2Defeat();
          return;
        }
      }
    }

    if (this.jumpBuffer > 0) this.jumpBuffer = Math.max(0, this.jumpBuffer - dt);
    if (this.rollBuffer > 0) this.rollBuffer = Math.max(0, this.rollBuffer - dt);
    if (this.attackBuffer > 0) this.attackBuffer = Math.max(0, this.attackBuffer - dt);
    if (this.parryBuffer > 0) this.parryBuffer = Math.max(0, this.parryBuffer - dt);

    // Carry warrior smoothly when riding a moving chain elevator
    if (this.wGrounded && this.wOnElevatorId) {
      const activeEl = this.elevators.find((e) => e.id === this.wOnElevatorId);
      if (activeEl) {
        this.wY += activeEl.y - activeEl.prevY;
      }
    }

    if (this.wGrounded) {
      this.wCoyoteTimer = 0.12;
      this.wAirJumpsLeft = this.getMaxAirJumps();
    } else if (this.wCoyoteTimer > 0) {
      this.wCoyoteTimer = Math.max(0, this.wCoyoteTimer - dt);
    }

    if (this.flameBurnCooldown > 0) this.flameBurnCooldown = Math.max(0, this.flameBurnCooldown - dt);

    // Interactive Stone Ladders & Hanging Iron Chains inside the Subterranean Dungeon
    const wFeetXPre = this.wX + 16;
    const wFeetYPre = this.wY + WARRIOR_FEET_OFFSET;
    const climbTarget = this.isDungeonActive()
      ? DUNGEON_CLIMBABLES.find(
          (c) =>
            Math.abs(wFeetXPre - c.x) <= 13 &&
            wFeetYPre >= c.y - 2 &&
            this.wY + 6 <= c.y + c.h
        ) ?? null
      : null;

    if (!this.wClimbing && climbTarget && this.wClimbCooldown <= 0) {
      const wantsClimbUpFromGround =
        this.wGrounded &&
        this.jumpBuffer > 0 &&
        !this.heldLeft &&
        !this.heldRight &&
        wFeetYPre > climbTarget.y + 12;
      const wantsClimbDownFromTop =
        this.wGrounded && this.heldDown && Math.abs(wFeetYPre - climbTarget.y) <= 12;
      const wantsGrabMidAir = !this.wGrounded && (this.jumpHeld || this.heldDown);

      if (wantsClimbUpFromGround || wantsClimbDownFromTop || wantsGrabMidAir) {
        this.wClimbing = true;
        this.wGrounded = false;
        this.wOnElevatorId = null;
        this.wDiveSlamming = false;
        this.wRollTimer = 0;
        this.wAttackPhase = 'none';
        this.wAttackPhaseTimer = 0;
        this.wAttackTimer = 0;
        this.jumpBuffer = 0;
        this.wVx = 0;
        this.wVy = wantsClimbDownFromTop ? 80 : 0;
        if (wantsClimbDownFromTop) this.wY += 6;
      }
    }

    if (this.wClimbing) {
      if (!climbTarget || this.rollBuffer > 0) {
        this.wClimbing = false;
        this.wClimbCooldown = 0.22;
      } else {
        const moveDir = (this.heldRight ? 1 : 0) - (this.heldLeft ? 1 : 0);
        this.wGrounded = false;
        this.wOnElevatorId = null;
        this.wAirJumpsLeft = this.getMaxAirJumps();

        if (moveDir !== 0 && this.jumpBuffer > 0) {
          this.jumpBuffer = 0;
          this.wClimbing = false;
          this.wClimbCooldown = 0.26;
          this.wFacing = moveDir > 0 ? 1 : -1;
          this.wVx = this.wFacing * 150;
          this.wVy = -242;
          sound.playJump(1);
        } else {
          if (moveDir !== 0) {
            this.wFacing = moveDir > 0 ? 1 : -1;
            this.wX += moveDir * 78 * dt;
          } else {
            this.wX += (climbTarget.x - 16 - this.wX) * Math.min(1, 14 * dt);
          }

          if (this.jumpHeld) {
            this.wVy = -116;
            this.wWalkClock += dt * 11;
          } else if (this.heldDown) {
            this.wVy = 128;
            this.wWalkClock += dt * 11;
          } else {
            this.wVy = 0;
          }

          this.wY += this.wVy * dt;
          const nextFeetY = this.wY + WARRIOR_FEET_OFFSET;
          if (nextFeetY <= climbTarget.y && this.wVy < 0) {
            this.wY = climbTarget.y - WARRIOR_FEET_OFFSET;
            this.wVy = 0;
            this.wClimbing = false;
            this.wGrounded = true;
            this.wClimbCooldown = 0.22;
          } else if (nextFeetY >= climbTarget.y + climbTarget.h && this.wVy > 0) {
            this.wClimbing = false;
            this.wClimbCooldown = 0.22;
          } else if (Math.abs(this.wX + 16 - climbTarget.x) > 14) {
            this.wClimbing = false;
            this.wClimbCooldown = 0.16;
          }
          return;
        }
      }
    }

    const activeWeaponSpec = WEAPON_SPECS[this.wWeapon];
    const lockedInHeavySwing =
      this.wAttackPhase !== 'none' &&
      (activeWeaponSpec.weightClass === 'heavy' || this.wAttackPhase === 'windup' || this.wAttackPhase === 'active');

    if (
      this.rollBuffer > 0 &&
      this.wRollCooldown <= 0 &&
      this.wRollTimer <= 0 &&
      !this.wDiveSlamming &&
      !lockedInHeavySwing
    ) {
      this.rollBuffer = 0;
      this.wAttackPhase = 'none';
      this.wAttackPhaseTimer = 0;
      this.wAttackTimer = 0;
      this.wParryTimer = 0;
      this.wGuardTailTimer = 0;
      this.wRollTimer = 0.21;
      this.wRollCooldown = BATTLE_CONFIG.dashCooldownSec;
      this.wInvulnTimer = Math.max(this.wInvulnTimer, 0.24);
      this.wGhostSpawnAccum = 0;
      this.wRollDustCount = 3;
      this.wRollBoltDone = false;

      const moveDir = (this.heldRight ? 1 : 0) - (this.heldLeft ? 1 : 0);
      if (moveDir !== 0) this.wFacing = moveDir > 0 ? 1 : -1;
      this.wVx = this.wFacing * 280;
      sound.playDash(false);
      this.spawnWhiteRollPuff(this.wX + 16, this.wY + 21);

      // Souls-like AI telemetry: track player roll spam near dragon
      const dCore = this.getDragonCoreCenter();
      if (Math.abs(this.wX + 16 - dCore.x) < 130) {
        this.dPlayerRollSpam += 1;
        this.dPlayerRollDecay = 2.0;
      }
    }

    if (
      this.jumpBuffer > 0 &&
      (this.wCoyoteTimer > 0 || this.wAirJumpsLeft > 0) &&
      !this.wDiveSlamming &&
      !lockedInHeavySwing
    ) {
      const fromGround = this.wCoyoteTimer > 0;
      this.jumpBuffer = 0;
      this.wCoyoteTimer = 0;
      this.wOnElevatorId = null;
      const maxAir = this.getMaxAirJumps();
      let jumpIndex = 1;
      if (!fromGround) {
        jumpIndex = maxAir - this.wAirJumpsLeft + 2;
        this.wAirJumpsLeft -= 1;
      }
      this.wAttackPhase = 'none';
      this.wAttackPhaseTimer = 0;
      this.wAttackTimer = 0;
      this.wRollTimer = 0;
      this.wGrounded = false;
      this.wVy = jumpIndex === 3 ? -240 : jumpIndex === 2 ? -228 : -252;
      sound.playJump(jumpIndex);

      if (jumpIndex === 3) {
        this.shockwaves.push({
          x: this.wX + 16,
          y: this.wY + WARRIOR_FEET_OFFSET,
          radius: 4,
          maxRadius: 20,
          life: 0.16,
          maxLife: 0.16,
          color: '#facc15',
        });
      }
      this.spawnDustBurst(
        this.wX + 16,
        this.wY + WARRIOR_FEET_OFFSET,
        jumpIndex === 3 ? '#facc15' : jumpIndex === 2 ? '#f8fafc' : '#8cf274'
      );
    }

    if (
      this.parryBuffer > 0 &&
      this.wParryCooldown <= 0 &&
      this.wRollTimer <= 0 &&
      !this.wDiveSlamming &&
      this.wAttackPhase !== 'active' &&
      !(this.wAttackPhase !== 'none' && activeWeaponSpec.weightClass === 'heavy')
    ) {
      this.parryBuffer = 0;
      const prof = SHIELD_PROFILES[this.activeParryShield];
      this.wAttackPhase = 'none';
      this.wAttackPhaseTimer = 0;
      this.wAttackTimer = 0;
      this.wParryTimer = prof.parryWindowSec;
      this.wGuardTailTimer = prof.guardTailSec > 0 ? prof.parryWindowSec + prof.guardTailSec : 0;
      this.wGuardReduction = prof.blockReduction;
      this.wParryCooldown = prof.cooldownSec;
      sound.playParryRaise(this.activeParryShield === 'obsidian_tower');
    }

    if (this.healQueued) {
      this.healQueued = false;
      if (this.wHealCharges <= 0 || this.wHp >= this.wMaxHp) {
        sound.playEmptyClick();
      } else if (this.wHealCooldown <= 0 && this.wRollTimer <= 0 && this.wAttackPhase === 'none') {
        this.wHealCharges -= 1;
        this.wHealCooldown = BATTLE_CONFIG.healCooldownSec;
        this.wHealAnimTimer = 0.42;
        const prevHp = this.wHp;
        this.wHp = Math.min(this.wMaxHp, this.wHp + BATTLE_CONFIG.warriorHeal);
        const gained = this.wHp - prevHp;
        this.totalHealed += gained;
        this.lastEvent = { type: 'warrior_heal', hp: this.wHp, chargesLeft: this.wHealCharges };
        sound.playHealChime();
        this.spawnHealParticles(this.wX + 16, this.wY + 14);
        this.spawnFloatingText(
          this.wX + 16,
          this.wY - 2,
          `+${gained}`,
          '#34d399',
          2
        );
        const dragonCanSpeak =
          !this.isDungeonActive() &&
          !this.dragonDefeated &&
          this.dHp > 0 &&
          this.dAiState !== 'defeated';
        this.cutscene.notifyCombatEvent('player_heal', dragonCanSpeak);
        this.emitHud();
      }
    }

    // Strict Anti-Spam Dead Cells / Blasphemous Combo Commitment (WINDUP -> ACTIVE -> RECOVERY)
    if (
      this.attackBuffer > 0 &&
      this.wAttackPhase === 'none' &&
      this.wAttackCooldown <= 0 &&
      this.wPostComboCooldown <= 0 &&
      this.wParryTimer <= 0 &&
      !this.wDiveSlamming
    ) {
      this.attackBuffer = 0;
      this.wRollTimer = 0;
      const slotItem = this.slots[this.pendingAttackSlot];
      if (slotItem && slotItem.kind === 'weapon' && slotItem.weapon) {
        if (this.activeAttackSlot !== this.pendingAttackSlot) {
          this.wComboStep = 0;
        }
        this.activeAttackSlot = this.pendingAttackSlot;
        this.wWeapon = slotItem.weapon;
      }
      this.wComboStep = this.wComboWindow > 0 ? (this.wComboStep % 3) + 1 : 1;
      this.wComboWindow = 0.62;

      const spec = WEAPON_SPECS[this.wWeapon];
      const idx = this.wComboStep - 1;
      const windupDur = spec.windups[idx];
      this.wAttackWindupDur = Math.max(0.03, windupDur);
      this.wAttackActiveDur = spec.actives[idx];
      this.wAttackRecoveryDur = spec.recoveries[idx];
      this.wAttackDuration = windupDur + this.wAttackActiveDur + this.wAttackRecoveryDur;
      this.wAttackTimer = this.wAttackDuration;
      this.wAttackPhase = 'windup';
      this.wAttackPhaseTimer = windupDur;
      this.wAttackHitDone = false;

      const moveDir = (this.heldRight ? 1 : 0) - (this.heldLeft ? 1 : 0);
      if (moveDir !== 0) this.wFacing = moveDir > 0 ? 1 : -1;

      // Slight brace/pull-back momentum during windup
      this.wVx = this.wFacing * (spec.weightClass === 'heavy' ? -18 : 12);
      sound.playWeaponWindup(this.wWeapon);
    }

    if (this.wRollTimer > 0) {
      this.wRollTimer -= dt;
      this.wGhostSpawnAccum += dt;
      if (this.wGhostSpawnAccum >= 0.028) {
        this.wGhostSpawnAccum = 0;
        const dashAnim: MartialHeroAnim = this.wGrounded ? 'run' : 'fall';
        const dashFrame = this.wGrounded
          ? Math.floor(this.elapsed * 22) % 8
          : Math.floor(this.elapsed * 14) % 2;
        this.ghosts.push({
          x: this.wX,
          y: this.wY,
          facing: this.wFacing,
          anim: dashAnim,
          frame: dashFrame,
          tint: this.wAwakened ? 'gold' : 'cyan',
          life: 0.19,
          maxLife: 0.19,
        });
        if (this.wRollDustCount > 0) {
          this.wRollDustCount -= 1;
          this.spawnWhiteRollPuff(this.wX + 16 - this.wFacing * 6, this.wY + WARRIOR_FEET_OFFSET - 2);
        }
      }
    } else if (!this.wDiveSlamming && this.wAttackPhase === 'none') {
      const moveDir = (this.heldRight ? 1 : 0) - (this.heldLeft ? 1 : 0);
      const maxSpeed = 148 * WEAPON_SPECS[this.wWeapon].moveSpeedMult;
      if (moveDir !== 0 && this.wHurtTimer <= 0.1) {
        this.wFacing = moveDir > 0 ? 1 : -1;
        const accel = this.wGrounded ? 2900 : 2100;
        this.wVx += moveDir * accel * dt;
        if (Math.abs(this.wVx) > maxSpeed) this.wVx = moveDir * maxSpeed;
        if (this.wGrounded) this.wWalkClock += dt * 13.5 * WEAPON_SPECS[this.wWeapon].moveSpeedMult;
      } else {
        const decel = this.wGrounded ? 4200 : 1600;
        if (Math.abs(this.wVx) <= decel * dt) {
          this.wVx = 0;
        } else {
          this.wVx -= Math.sign(this.wVx) * decel * dt;
        }
      }
    } else if (!this.wDiveSlamming && this.wAttackPhase !== 'none') {
      // Damp forward slide smoothly during attack commitment
      const decel = this.wAttackPhase === 'recovery' ? 1400 : 850;
      if (Math.abs(this.wVx) <= decel * dt) this.wVx = 0;
      else this.wVx -= Math.sign(this.wVx) * decel * dt;
    }

    const prevFeetY = this.wY + WARRIOR_FEET_OFFSET;
    const wasGrounded = this.wGrounded;
    if (!this.wDiveSlamming) {
      const grav = this.wVy > 0 ? 730 : 610;
      this.wVy = Math.min(395, this.wVy + grav * dt);
    }

    // Active solid blocks: boundary seal, full Dungeon solid blocks (Zone 1), and Sanctum Boss Gate when sealed
    const inDungeon = this.isDungeonActive();
    const activeSolids: SolidBlock[] = [ARENA_SEAL_BLOCK];
    if (inDungeon) {
      for (const blk of DUNGEON_SOLID_BLOCKS) {
        if (blk.x + blk.w >= this.wX - 40 && blk.x <= this.wX + 72) {
          activeSolids.push(blk);
        }
      }
      if (this.dungeonEnemies.sanctumSealed) {
        activeSolids.push(SANCTUM_BOSS_GATE);
      }
    }

    // Horizontal step + solid wall push / smooth step-up
    this.wX += this.wVx * dt;
    const activeMinX = inDungeon ? 1370 : 20;
    const activeMaxX = inDungeon ? WORLD_WIDTH - 48 : ARENA_WIDTH - 48;
    if (this.wX < activeMinX) this.wX = activeMinX;
    if (this.wX > activeMaxX) this.wX = activeMaxX;

    if (activeSolids.length > 0) {
      let hLeft = this.wX + 9;
      let hRight = this.wX + 23;
      const hTop = this.wY + 6;
      const hBottom = this.wY + WARRIOR_FEET_OFFSET - 1;
      for (const blk of activeSolids) {
        if (hRight > blk.x && hLeft < blk.x + blk.w && hBottom > blk.y && hTop < blk.y + blk.h) {
          const stepUp = hBottom - blk.y;
          if (stepUp > 0 && stepUp <= 18 && this.wVy >= -40) {
            const candidateTop = blk.y - WARRIOR_FEET_OFFSET + 6;
            const headBlocked = activeSolids.some(
              (other) =>
                other !== blk &&
                hRight > other.x &&
                hLeft < other.x + other.w &&
                candidateTop < other.y + other.h &&
                blk.y > other.y
            );
            if (!headBlocked) {
              this.wY = blk.y - WARRIOR_FEET_OFFSET;
              this.wGrounded = true;
              this.wVy = 0;
              continue;
            }
          }
          if (this.wVx > 0) {
            this.wX = blk.x - 23;
          } else if (this.wVx < 0) {
            this.wX = blk.x + blk.w - 9;
          } else if (this.wX + 16 < blk.x + blk.w / 2) {
            this.wX = blk.x - 23;
          } else {
            this.wX = blk.x + blk.w - 9;
          }
          this.wVx = 0;
          hLeft = this.wX + 9;
          hRight = this.wX + 23;
        }
      }
    }

    // Vertical step + ceiling bonk
    this.wY += this.wVy * dt;
    if (this.wVy < 0 && activeSolids.length > 0) {
      const hLeft = this.wX + 9;
      const hRight = this.wX + 23;
      const hTop = this.wY + 6;
      const hBottom = this.wY + WARRIOR_FEET_OFFSET;
      for (const blk of activeSolids) {
        if (hRight > blk.x && hLeft < blk.x + blk.w && hBottom > blk.y && hTop < blk.y + blk.h) {
          if (prevFeetY - 18 >= blk.y + blk.h - 10) {
            this.wY = blk.y + blk.h - 6;
            this.wVy = 0;
            break;
          }
        }
      }
    }

    const feetXCenter = this.wX + 16;
    const feetY = this.wY + WARRIOR_FEET_OFFSET;
    let landedY: number | null = null;
    let landedElevatorId: string | null = null;
    let landedOnSafeGround = false;

    if (this.wVy >= 0) {
      if (!inDungeon) {
        for (const plat of PLATFORMS) {
          if (plat.oneWay && this.dropThroughTimer > 0 && !this.wDiveSlamming) continue;
          const withinX = feetXCenter >= plat.x - 5 && feetXCenter <= plat.x + plat.w + 5;
          const stepAllowance = !plat.oneWay && wasGrounded ? 10 : 4;
          if (withinX && prevFeetY <= plat.y + stepAllowance && feetY >= plat.y) {
            if (landedY === null || plat.y < landedY) {
              landedY = plat.y;
              landedOnSafeGround = true;
            }
          }
        }
      }

      if (inDungeon) {
        // 1. Continuous Stone Stairs & Diagonal Wood Ramps (100% smooth uphill & downhill!)
        for (const slope of DUNGEON_SLOPES) {
          if (slope.oneWay && this.dropThroughTimer > 0 && !this.wDiveSlamming) continue;
          const minX = Math.min(slope.x1, slope.x2);
          const maxX = Math.max(slope.x1, slope.x2);
          if (feetXCenter < minX - 6 || feetXCenter > maxX + 6) continue;
          const sy = getSlopeYAt(slope, feetXCenter);
          const upAllow = wasGrounded ? 22 : 10;
          const downSnap = wasGrounded && !this.wDiveSlamming ? 12 : 0;
          if (prevFeetY <= sy + upAllow && feetY >= sy - downSnap) {
            if (landedY === null || sy < landedY) {
              landedY = sy;
              landedOnSafeGround = !slope.oneWay;
            }
          }
        }

        // 2. Solid Carved Rock & Stone Blocks
        for (const blk of activeSolids) {
          const withinX = feetXCenter >= blk.x - 5 && feetXCenter <= blk.x + blk.w + 5;
          const stepAllowance = wasGrounded ? 16 : 6;
          if (withinX && prevFeetY <= blk.y + stepAllowance && feetY >= blk.y) {
            if (landedY === null || blk.y < landedY) {
              landedY = blk.y;
              landedOnSafeGround = true;
            }
          }
        }

        // 3. One-Way & Bridge Platforms
        for (const plat of DUNGEON_PLATFORMS) {
          if (plat.oneWay && this.dropThroughTimer > 0 && !this.wDiveSlamming) continue;
          const withinX = feetXCenter >= plat.x - 5 && feetXCenter <= plat.x + plat.w + 5;
          if (!withinX) continue;
          const surfY = plat.y + getBridgeSagAt(plat, feetXCenter);
          const stepAllowance = wasGrounded ? 16 : 6;
          if (prevFeetY <= surfY + stepAllowance && feetY >= surfY) {
            if (landedY === null || surfY < landedY) {
              landedY = surfY;
              landedOnSafeGround = true;
            }
          }
        }

        // 4. Chain Elevators
        for (const el of this.elevators) {
          const withinX = feetXCenter >= el.x - 4 && feetXCenter <= el.x + el.w + 4;
          const stepAllowance = wasGrounded ? 12 : 6;
          if (withinX && prevFeetY <= el.y + stepAllowance && feetY >= el.y) {
            if (landedY === null || el.y < landedY) {
              landedY = el.y;
              landedElevatorId = el.id;
            }
          }
        }
      }
    }

    // Auto-ledge grab/vault on elevated platforms
    if (landedY === null && !this.wGrounded && !this.wDiveSlamming && this.wVy > -120) {
      const checkLedge = (px: number, py: number, pw: number): boolean => {
        const nearY = feetY >= py - 6 && feetY <= py + 12;
        const nearLeftLedge =
          this.wFacing === 1 && this.heldRight && feetXCenter >= px - 12 && feetXCenter <= px + 8;
        const nearRightLedge =
          this.wFacing === -1 &&
          this.heldLeft &&
          feetXCenter >= px + pw - 8 &&
          feetXCenter <= px + pw + 12;

        if (nearY && (nearLeftLedge || nearRightLedge)) {
          this.wY = py - WARRIOR_FEET_OFFSET;
          this.wX = nearLeftLedge ? px - 10 : px + pw - 22;
          this.wVy = 0;
          this.wGrounded = true;
          this.wAirJumpsLeft = this.getMaxAirJumps();
          this.spawnDustBurst(this.wX + 16, py, '#8cf274');
          landedY = py;
          return true;
        }
        return false;
      };

      if (!inDungeon) {
        for (const plat of PLATFORMS) {
          if (!plat.oneWay) continue;
          if (checkLedge(plat.x, plat.y, plat.w)) break;
        }
      } else {
        for (const plat of DUNGEON_PLATFORMS) {
          if (!plat.oneWay) continue;
          if (checkLedge(plat.x, plat.y, plat.w)) break;
        }
      }
    }

    if (landedY !== null) {
      const wasDive = this.wDiveSlamming;
      this.wY = landedY - WARRIOR_FEET_OFFSET;
      this.wVy = 0;
      this.wGrounded = true;
      this.wOnElevatorId = landedElevatorId;
      this.wDiveSlamming = false;
      if (landedOnSafeGround && inDungeon) {
        // Save safe recovery spot for Lava bounce/respawn
        const nearHazard = DUNGEON_HAZARD_POOLS.some(
          (hp) => feetXCenter >= hp.x - 16 && feetXCenter <= hp.x + hp.w + 16 && Math.abs(landedY! - hp.y) < 36
        );
        if (!nearHazard) {
          this.lastSafeX = this.wX;
          this.lastSafeY = this.wY;
        }
      }
      if (wasDive) this.resolveDiveSlamImpact(landedY);
    } else {
      this.wGrounded = false;
      this.wOnElevatorId = null;
    }

    // Active Environmental Hazards: Poison Sludge & Molten Lava Pits (zero softlocks!)
    if (inDungeon && this.wHp > 0) {
      const inPool = DUNGEON_HAZARD_POOLS.find(
        (p) => feetXCenter >= p.x && feetXCenter <= p.x + p.w && feetY >= p.y + 2 && feetY <= p.y + p.h + 24
      );
      if (inPool) {
        this.wAirJumpsLeft = this.getMaxAirJumps();
        this.wCoyoteTimer = 0.14;
        this.wDiveSlamming = false;

        if (inPool.kind === 'poison') {
          // Buoyant wading so player can ALWAYS jump cleanly out of Poison
          if (feetY > inPool.y + 18) {
            this.wVy = Math.min(this.wVy, 35) - 960 * dt;
          } else {
            this.wVy = Math.min(this.wVy, 26);
          }
          if (this.wToxicSplashAccum <= 0) {
            this.wToxicSplashAccum = 0.12;
            this.pushParticle({
              x: feetXCenter + (Math.random() - 0.5) * 12,
              y: inPool.y,
              vx: (Math.random() - 0.5) * 32,
              vy: -28 - Math.random() * 20,
              life: 0.36,
              maxLife: 0.36,
              color: '#a3f74d',
              size: 2,
              gravity: 160,
            });
          }
          // Immediate toxic contact damage + refresh Poison DoT
          if (this.wHazardCooldown <= 0 && this.wInvulnTimer <= 0) {
            this.wHazardCooldown = 0.85;
            this.wPoisonTimer = 3.6;
            this.wPoisonTickAccum = 0;
            const dmg = 12;
            this.wHp = Math.max(0, this.wHp - dmg);
            this.damageTaken += dmg;
            this.wFlashTimer = 0.1;
            this.wInvulnTimer = 0.55;
            sound.playHitImpact(false);
            this.spawnFloatingText(feetXCenter, this.wY - 6, `POISON -${dmg}`, '#a3f74d', 1.8);
            this.lastEvent = { type: 'hazard_poison', dmg };
            this.emitHud();
            if (this.wHp <= 0) {
              this.triggerZone2Defeat();
              return;
            }
          }
        } else {
          // MOLTEN LAVA: Heavy burn damage + safe upward launch / recovery to last safe ledge!
          if (this.wHazardCooldown <= 0) {
            this.wHazardCooldown = 0.9;
            const dmg = 32;
            this.wHp = Math.max(0, this.wHp - dmg);
            this.damageTaken += dmg;
            this.wFlashTimer = 0.14;
            this.wHurtTimer = 0.22;
            this.wInvulnTimer = 1.15;
            sound.playHitImpact(true);
            this.triggerDirectionalShake(0, -1, 6.2, 0.28);
            this.spawnInfernalBurst(feetXCenter, inPool.y, 24);
            this.spawnFloatingText(feetXCenter, this.wY - 8, `LAVA -${dmg}!`, '#fb923c', 2.0);
            this.lastEvent = { type: 'hazard_lava', dmg };
            this.emitHud();

            if (this.wHp <= 0) {
              this.triggerZone2Defeat();
              return;
            }

            // Launch safely back to last safe platform so player is NEVER trapped in deep magma pits
            this.wX = this.lastSafeX;
            this.wY = this.lastSafeY - 6;
            this.wVx = 0;
            this.wVy = -140;
            this.wGrounded = false;
            this.spawnInfernalBurst(this.wX + 16, this.wY + 14, 14);
          } else {
            this.wVy = -260;
          }
        }
      }

      if (this.wY > WORLD_HEIGHT - WARRIOR_FEET_OFFSET - 8) {
        this.wX = this.lastSafeX;
        this.wY = this.lastSafeY - 8;
        this.wVy = -80;
        this.wAirJumpsLeft = this.getMaxAirJumps();
      }
    }

    // Tasteful Flame Awakening rising ember/flame particles strictly around Martial Hero's feet
    if (this.wAwakened && this.wAwakeningTimer <= 0 && !this.battleEnded && Math.random() < 0.56) {
      const footY = this.wY + WARRIOR_FEET_OFFSET;
      const isCoreFlame = Math.random() < 0.45;
      this.pushParticle({
        x: this.wX + 16 + (Math.random() - 0.5) * 26,
        y: footY - Math.random() * 7,
        vx: (Math.random() - 0.5) * 18,
        vy: -22 - Math.random() * 26,
        life: 0.34,
        maxLife: 0.34,
        color: isCoreFlame ? '#fde047' : Math.random() < 0.5 ? '#fb923c' : '#ef4444',
        size: isCoreFlame ? 2 : 1,
        gravity: -18,
      });
    }

    // Subtle rising toxic droplets when poisoned (keeps sprite crisp with zero blocky overlay)
    if (this.wPoisonTimer > 0 && !this.battleEnded && Math.random() < 0.35) {
      const footY = this.wY + WARRIOR_FEET_OFFSET;
      this.pushParticle({
        x: this.wX + 16 + (Math.random() - 0.5) * 20,
        y: footY - 8 - Math.random() * 26,
        vx: (Math.random() - 0.5) * 10,
        vy: -16 - Math.random() * 14,
        life: 0.32,
        maxLife: 0.32,
        color: Math.random() < 0.5 ? '#a3e635' : '#4ade80',
        size: 1,
        gravity: -8,
      });
    }

    // STRICT ANTI-SPAM MELEE FRAME STATE MACHINE (WINDUP -> ACTIVE -> RECOVERY)
    if (this.wAttackPhase !== 'none') {
      const spec = WEAPON_SPECS[this.wWeapon];
      this.wAttackTimer = Math.max(0, this.wAttackTimer - dt);
      this.wAttackPhaseTimer -= dt;

      if (this.wAttackPhase === 'windup' && this.wAttackPhaseTimer <= 0) {
        // Commit into ACTIVE strike frames!
        this.wAttackPhase = 'active';
        this.wAttackPhaseTimer = this.wAttackActiveDur;
        this.wVx =
          this.wFacing *
          (spec.weightClass === 'heavy'
            ? this.wComboStep === 3
              ? 88
              : 62
            : this.wComboStep === 3
              ? 82
              : 48);

        sound.playComboSlash(this.wComboStep, false, this.wWeapon, null);

        const slashX = this.wX + 16 + this.wFacing * 10;
        const slashY = this.wY + WARRIOR_FEET_OFFSET - 23;
        this.slashSmear = {
          active: true,
          x: slashX,
          y: slashY,
          facing: this.wFacing,
          comboStep: this.wComboStep,
          weapon: this.wWeapon,
          isCrit: false,
          life: spec.weightClass === 'heavy' ? 0.2 : 0.15,
          maxLife: spec.weightClass === 'heavy' ? 0.2 : 0.15,
        };
        if (this.wWeapon === 'mace') {
          // Heavy Mace overhead smash shockwave + flying rock/iron debris!
          const slamX = this.wX + 16 + this.wFacing * 34;
          const slamY = this.wY + WARRIOR_FEET_OFFSET;
          this.shockwaves.push({
            x: slamX,
            y: slamY,
            radius: 4,
            maxRadius: 34,
            life: 0.22,
            maxLife: 0.22,
            color: '#fbbf24',
          });
          for (let d = 0; d < 7; d++) {
            this.pushParticle({
              x: slamX + (Math.random() - 0.5) * 14,
              y: slamY - 3,
              vx: this.wFacing * (25 + Math.random() * 85) + (Math.random() - 0.5) * 50,
              vy: -(65 + Math.random() * 115),
              life: 0.28 + Math.random() * 0.22,
              maxLife: 0.5,
              color: d % 2 === 0 ? '#94a3b8' : '#fde047',
              size: d % 3 === 0 ? 3 : 2,
              gravity: 340,
            });
          }
          this.triggerDirectionalShake(this.wFacing, 0.5, 3.2, 0.14);
        } else if (spec.weightClass === 'heavy') {
          this.triggerDirectionalShake(this.wFacing, 0.28, 2.6, 0.12);
        }
      }

      if (this.wAttackPhase === 'active') {
        if (!this.wAttackHitDone) {
          const bladeBox = this.getWeaponBladeHitbox();

          if (
            !inDungeon &&
            !this.dragonDefeated &&
            this.dAiState !== 'defeated' &&
            this.dAiState !== 'blink_fade' &&
            this.dAiState !== 'death_fakeout' &&
            this.dAiState !== 'transforming' &&
            this.dAiState !== 'dragon_react'
          ) {
            const coreBox = this.getDragonCoreHurtbox();
            const contact = this.boxesOverlap(bladeBox, coreBox);
            if (contact) {
              this.wAttackHitDone = true;
              this.resolveWarriorHitDragon(contact.x, contact.y);
            }
          } else if (inDungeon) {
            const baseDmg = Math.round(
              spec.baseDmg[Math.max(0, this.wComboStep - 1)] * this.getActiveWeaponTierMult()
            );
            const isCrit = !this.wGrounded || this.wComboStep === 3;
            const dmg = isCrit ? Math.round(baseDmg * spec.critMult) : baseDmg;
            const hits = this.dungeonEnemies.handleWarriorAttackBox(
              bladeBox,
              dmg,
              isCrit,
              this.wFacing,
              this.getDungeonEnemyCallbacks(),
              spec.weightClass
            );
            if (hits > 0) {
              this.wAttackHitDone = true;
              this.attacksLanded += hits;
              if (isCrit) this.critsLanded += hits;
              this.damageDealt += hits * dmg;
              this.slashSmear.isCrit = isCrit;
              const isHeavy = spec.weightClass === 'heavy';
              const impactX = bladeBox.x + (this.wFacing === 1 ? bladeBox.w * 0.72 : bladeBox.w * 0.28);
              const impactY = bladeBox.y + bladeBox.h * 0.45;
              this.spawnSlashParticles(impactX, impactY, isCrit || isHeavy);
              if (this.wWeapon === 'mace' || this.wWeapon === 'axe') {
                this.shockwaves.push({
                  x: impactX,
                  y: impactY + 6,
                  radius: 4,
                  maxRadius: this.wWeapon === 'mace' ? 40 : 32,
                  life: 0.2,
                  maxLife: 0.2,
                  color: this.wWeapon === 'mace' ? '#fbbf24' : '#f97316',
                });
              }
              this.hitstopTimer = Math.max(
                this.hitstopTimer,
                isCrit ? spec.hitstop * 1.25 : spec.hitstop
              );
              this.triggerDirectionalShake(
                this.wFacing,
                isHeavy ? 0.48 : 0.14,
                isHeavy ? (isCrit ? 6.2 : 4.8) : isCrit ? 3.5 : 2.1,
                isHeavy ? 0.2 : 0.13
              );
            }
          }
        }

        if (this.wAttackPhaseTimer <= 0) {
          if (!this.wAttackHitDone) {
            const dragonCanSpeak =
              !inDungeon &&
              !this.dragonDefeated &&
              this.dHp > 0 &&
              this.dAiState !== 'defeated';
            this.cutscene.notifyCombatEvent('player_miss', dragonCanSpeak);
          }
          this.wAttackPhase = 'recovery';
          this.wAttackPhaseTimer = this.wAttackRecoveryDur;
          this.wVx *= 0.32;
        }
      } else if (this.wAttackPhase === 'recovery' && this.wAttackPhaseTimer <= 0) {
        this.wAttackPhase = 'none';
        this.wAttackTimer = 0;
        if (this.wComboStep >= 3) {
          this.wPostComboCooldown = spec.postComboCooldown;
          this.wComboStep = 0;
          this.wComboWindow = 0;
        }
      }
    }

    if (this.slashSmear.active) {
      this.slashSmear.life -= dt;
      if (this.slashSmear.life <= 0) this.slashSmear.active = false;
    }
  }

  private resolveDiveSlamImpact(surfaceY: number): void {
    const tierMult = this.getActiveWeaponTierMult();
    sound.playDiveSlam(false);
    this.triggerDirectionalShake(0, 1, 4.0, 0.24);
    this.shockwaves.push({
      x: this.wX + 16,
      y: surfaceY,
      radius: 8,
      maxRadius: 54,
      life: 0.28,
      maxLife: 0.28,
      color: '#ffd147',
    });
    if (this.wAwakened) this.spawnInfernalBurst(this.wX + 16, surfaceY - 4, 18);
    else this.spawnDustBurst(this.wX + 16, surfaceY, '#8cf274');

    const wCenter = this.wX + 16;
    if (this.isDungeonActive()) {
      const slamRadius = 44;
      const slamDmg = Math.round(44 * tierMult);
      const hits = this.dungeonEnemies.handleWarriorAttackBox(
        { x: wCenter - slamRadius, y: surfaceY - 48, w: slamRadius * 2, h: 56 },
        slamDmg,
        true,
        this.wFacing,
        this.getDungeonEnemyCallbacks(),
        'heavy'
      );
      if (hits > 0) {
        this.attacksLanded += hits;
        this.critsLanded += hits;
        this.damageDealt += hits * slamDmg;
      }
      return;
    }

    const core = this.getDragonCoreHurtbox();
    const coreCenterX = core.x + core.w / 2;
    const coreBottomY = core.y + core.h;
    if (
      this.dAiState !== 'defeated' &&
      this.dAiState !== 'blink_fade' &&
      this.dAiState !== 'death_fakeout' &&
      this.dAiState !== 'transforming' &&
      this.dAiState !== 'dragon_react' &&
      Math.abs(wCenter - coreCenterX) <= 28 &&
      Math.abs(coreBottomY - surfaceY) <= 28
    ) {
      const baseSlam = Math.round(32 * tierMult);
      this.applyDamageToDragon(
        this.wAwakened ? Math.round(baseSlam * 1.35) : baseSlam,
        true,
        wCenter < coreCenterX ? 1 : -1,
        coreCenterX,
        core.y + core.h / 2,
        'slam'
      );
    }
  }

  private getDungeonEnemyCallbacks(): EnemyUpdateCallbacks {
    const spec = WEAPON_SPECS[this.wWeapon];
    const shieldProf = SHIELD_PROFILES[this.activeParryShield];
    const parryCounterDmg = Math.round(
      shieldProf.counterBaseDmg * getTierMultiplier(this.activeParryTier)
    );
    const hb = this.getWarriorHurtbox();
    return {
      warriorX: hb.x,
      warriorY: hb.y,
      warriorW: hb.w,
      warriorH: hb.h,
      warriorVx: this.wVx,
      warriorVy: this.wVy,
      warriorGrounded: this.wGrounded,
      warriorAlive: !this.battleEnded && this.wHp > 0,
      warriorParrying: this.wParryTimer > 0,
      warriorParryCounterDmg: parryCounterDmg,
      warriorParryBleed: shieldProf.bleedSparks,
      warriorRolling: this.wRollTimer > 0,
      warriorHealing: this.wHealAnimTimer > 0,
      warriorAttackPhase: this.wAttackPhase,
      warriorHeavyRecovery: this.wAttackPhase === 'recovery' && spec.weightClass === 'heavy',
      warriorBrokeBind: this.wBrokeBindFlag,
      dragonDefeated: this.isDungeonActive(),
      onDamageWarrior: (amount, knockDir, tag, opts) => {
        if (this.battleEnded || this.wHp <= 0) return false;
        if (opts?.parryable && this.wParryTimer > 0) {
          this.wParryTimer = 0;
          this.wGuardTailTimer = 0;
          this.wParryCooldown = 0.22;
          this.wAttackCooldown = 0;
          this.wPostComboCooldown = 0;
          this.wInvulnTimer = Math.max(this.wInvulnTimer, 0.52);
          this.parriesLanded += 1;
          this.lastEvent = { type: 'warrior_parry' };
          sound.playParryClang();
          // Sekiro / Dead Cells impact freeze + ~110ms slow-mo burst + golden shockwave ring!
          this.hitstopTimer = 0.058;
          this.parrySlowMoTimer = 0.115;
          this.triggerDirectionalShake(this.wFacing, 0, shieldProf.bleedSparks ? 5.2 : 4.4, 0.22);
          const px = this.wX + 16 + this.wFacing * 12;
          const py = this.wY + 13;
          this.shockwaves.push({
            x: px,
            y: py,
            radius: 5,
            maxRadius: shieldProf.bleedSparks ? 52 : 44,
            life: 0.26,
            maxLife: 0.26,
            color: shieldProf.bleedSparks ? '#fb7185' : '#fde047',
          });
          this.spawnSlashParticles(px, py, true);
          this.emitHud();
          return true;
        }
        if (!opts?.unblockable && (this.wInvulnTimer > 0 || this.wRollTimer > 0)) return false;

        // Obsidian Tower Shield Guard Mitigation Tail (blocks 72% incoming damage after parry window)
        let incoming = amount;
        if (!opts?.unblockable && this.wGuardTailTimer > 0 && this.wGuardReduction > 0) {
          const reduced = Math.round(incoming * this.wGuardReduction);
          incoming = Math.max(1, incoming - reduced);
          this.wGuardTailTimer = 0;
          this.wHp = Math.max(0, this.wHp - incoming);
          this.damageTaken += incoming;
          this.wFlashTimer = 0.09;
          this.wInvulnTimer = 0.42;
          this.wVx = knockDir * 72;
          sound.playShieldBlock();
          this.hitstopTimer = 0.04;
          this.triggerDirectionalShake(knockDir, 0.1, 2.8, 0.15);
          this.shockwaves.push({
            x: this.wX + 16 + this.wFacing * 10,
            y: this.wY + 13,
            radius: 4,
            maxRadius: 28,
            life: 0.18,
            maxLife: 0.18,
            color: '#c084fc',
          });
          this.spawnFloatingText(this.wX + 16, this.wY - 6, `BLOCK -${incoming}`, '#c084fc', 1.7);
          this.lastEvent = { type: 'shield_block', dmgReduced: reduced };
          this.emitHud();
          if (this.wHp <= 0) {
            this.wGrabPose = null;
            this.triggerZone2Defeat();
          }
          return false;
        }

        this.wHp = Math.max(0, this.wHp - incoming);
        this.damageTaken += incoming;
        this.wFlashTimer = 0.11;
        this.wHurtTimer = 0.22;
        this.wInvulnTimer = opts?.unblockable ? 0.35 : 0.72;
        this.wAttackPhase = 'none';
        this.wAttackPhaseTimer = 0;
        this.wAttackTimer = 0;
        this.wDiveSlamming = false;
        this.wVx = knockDir * (opts?.unblockable ? 155 : 124);
        if (this.wGrounded) {
          this.wVy = opts?.unblockable ? -138 : -96;
          this.wGrounded = false;
        }
        if (opts?.poison) {
          this.wPoisonTimer = Math.max(this.wPoisonTimer, 3.2);
        }
        // Directional warm-crimson/white hit sparks so Martial Hero stays readable & tactile on hit
        const hitX = this.wX + 16;
        const hitY = this.wY + 10;
        const sparkColor = opts?.purple ? '#e879f9' : opts?.poison ? '#a3f74d' : '#ff5e62';
        for (let i = 0; i < 10; i++) {
          const spread = (Math.random() - 0.5) * 1.1;
          const spd = 75 + Math.random() * 115;
          this.pushParticle({
            x: hitX,
            y: hitY + (Math.random() - 0.5) * 12,
            vx: knockDir * Math.cos(spread) * spd,
            vy: Math.sin(spread) * spd - 36,
            life: 0.2 + Math.random() * 0.16,
            maxLife: 0.36,
            color: i % 3 === 0 ? '#fff1f2' : sparkColor,
            size: i % 2 === 0 ? 2 : 1,
            gravity: 210,
          });
        }
        if (opts?.unblockable) {
          sound.playHeavySlam();
          this.hitstopTimer = 0.085;
          this.triggerDirectionalShake(0, 1, 7.2, 0.32);
        } else {
          sound.playHitImpact(Boolean(opts?.purple));
          this.hitstopTimer = 0.04;
          this.triggerDirectionalShake(knockDir, 0.3, 3.6, 0.2);
        }
        this.spawnFloatingText(
          this.wX + 16,
          this.wY - 4,
          `-${incoming}`,
          opts?.purple ? '#e879f9' : opts?.poison ? '#a3f74d' : '#ff5c5c',
          opts?.unblockable ? 2.6 : 2
        );
        this.lastEvent = {
          type: 'enemy_attack',
          enemyName: tag || 'Enemy',
          hp: this.wHp,
          dmg: incoming,
        };
        this.emitHud();
        if (this.wHp <= 0) {
          this.wGrabPose = null;
          this.triggerZone2Defeat();
        }
        return false;
      },
      onSetWarriorGrab: (pose) => {
        if (!pose) {
          this.wGrabPose = null;
          this.wBindEscapeCount = 0;
        } else {
          if (!this.wGrabPose?.bound && pose.bound) {
            this.wBindEscapeCount = 0;
          }
          this.wGrabPose = pose;
        }
      },
      onLaunchWarrior: (vx, vy) => {
        this.wVx = vx;
        this.wVy = vy;
        this.wGrounded = false;
      },
      onFloatingText: (x, y, text, color, scale = 1.5) => {
        this.spawnFloatingText(x, y, text, color, scale);
      },
      onBurst: (x, y, color, count, speed = 110) => {
        for (let i = 0; i < count; i++) {
          const ang = Math.random() * Math.PI * 2;
          const spd = speed * (0.35 + Math.random() * 0.75);
          this.pushParticle({
            x,
            y,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd - 20,
            life: 0.28 + Math.random() * 0.24,
            maxLife: 0.52,
            color,
            size: Math.random() < 0.45 ? 2 : 1,
            gravity: 120,
          });
        }
      },
      onShake: (mag, dur) => {
        this.triggerDirectionalShake(0, 1, mag, dur);
      },
      onHitStop: (dur) => {
        this.hitstopTimer = Math.max(this.hitstopTimer, dur);
      },
      onSound: (kind) => {
        if (kind === 'hit') sound.playWeaponHit(this.wWeapon, !this.wGrounded || this.wComboStep === 3);
        else if (kind === 'telegraph') sound.playWyvernTelegraph('tail');
        else if (kind === 'arrow') sound.playComboSlash(1, false, 'daggers');
        else if (kind === 'cast') sound.playWyvernTelegraph('crystal');
        else if (kind === 'parry') sound.playParryClang();
        else if (kind === 'guard_clang') sound.playEnemyGuardClang();
        else if (kind === 'poise_break') sound.playPoiseBreak();
        else if (kind === 'gong') {
          sound.playUndertakerGong();
          bossMusic.triggerFuneralGong(0.8);
        } else if (kind === 'heavy_slam') sound.playHeavySlam();
        else if (kind === 'chain_bind') sound.playChainBind();
        else if (kind === 'situp') sound.playSitUpResurrect();
        else if (kind === 'boss_roar') sound.playPhaseTwoRoar();
        else if (kind === 'boss_slash') sound.playComboSlash(3, true, 'katana');
        else if (kind === 'boss_death') sound.playPhaseTwoRoar();
        else if (kind === 'enemy_die') sound.playHitImpact(false);
      },
      onCombatEvent: (kind, _value, label) => {
        if (kind === 'enemy_slain') {
          this.lastEvent = { type: 'enemy_slain', enemyName: label || 'Enemy' };
        } else if (kind === 'enemy_guard') {
          this.lastEvent = { type: 'enemy_guard', enemyName: label || 'Enemy' };
        } else if (kind === 'nightborne_start') {
          this.lastEvent = { type: 'nightborne_start' };
        } else if (kind === 'nightborne_phase2') {
          this.lastEvent = { type: 'nightborne_phase2' };
        } else if (kind === 'nightborne_gong') {
          this.lastEvent = { type: 'nightborne_gong' };
        } else if (kind === 'nightborne_situp') {
          this.lastEvent = { type: 'nightborne_situp' };
        } else if (kind === 'nightborne_defeated') {
          // Defeating NightBorne opens the Eastern Celestial Ascent Gate to the Final Boss (Dragon)
          // and unlocks the SINGLE persistent Final Boss Checkpoint!
          this.wGrabPose = null;
          this.ascentGateOpen = true;
          this.zone2CheckpointLit = true;
          this.zone2CheckpointBannerTimer = 4.8;
          this.callbacks.onZone2CheckpointUnlocked?.();
          this.lastEvent = { type: 'ascent_gate_open' };
          sound.playVictory();
          this.spawnInfernalBurst(SANCTUM_ASCENT_GATE.x, SANCTUM_ASCENT_GATE.y - 54, 34);
          this.spawnCrystalBurst(SANCTUM_ASCENT_GATE.x, SANCTUM_ASCENT_GATE.y - 54, 28);
          this.shockwaves.push({
            x: SANCTUM_ASCENT_GATE.x,
            y: SANCTUM_ASCENT_GATE.y - 52,
            radius: 10,
            maxRadius: 120,
            life: 0.45,
            maxLife: 0.45,
            color: '#fbbf24',
          });
          this.triggerDirectionalShake(0, -1, 5.4, 0.36);
          this.spawnFloatingText(
            SANCTUM_ASCENT_GATE.x,
            SANCTUM_ASCENT_GATE.y - 114,
            'ASCENT GATE OPENED!',
            '#fde047',
            2.1
          );
        }
        this.emitHud();
      },
      onSquadCleared: (x, footY, tier) => {
        const item = rollRandomLootItem(tier, this.slots, 0.34);
        this.spawnGroundLoot(item, x, footY, -160);
        sound.playLootDrop();
        this.spawnFloatingText(x, footY - 34, 'SQUAD LOOT!', '#fde047', 1.65);
        this.lastEvent = { type: 'loot_drop', item };
        this.emitHud();
      },
    };
  }

  private triggerZone2Defeat(): void {
    if (this.battleEnded) return;
    this.wHp = 0;
    this.wPoisonTimer = 0;
    this.wDeathTimer = 0;
    this.clearHeldInputs();
    this.battleEnded = true;
    this.pendingWinner = 'zone1_defeat';
    this.endDelayTimer = 1.05;
    this.spawnDustBurst(this.wX + 16, this.wY + WARRIOR_FEET_OFFSET, '#68e3ff');
    sound.playDefeat();
    this.emitHud();
  }

  private resolveWarriorHitDragon(contactX: number, contactY: number): void {
    const wCenter = this.wX + 16;
    const coreCenter = this.getDragonCoreCenter();
    const strikeDir: 1 | -1 = this.wFacing;
    const spec = WEAPON_SPECS[this.wWeapon];

    const isBackstab =
      (this.dFacing === 1 && wCenter < coreCenter.x - 4) ||
      (this.dFacing === -1 && wCenter > coreCenter.x + 4);
    const isAirborne = !this.wGrounded;
    const isStunned = this.dAiState === 'stunned';
    const isSpearTip = this.wWeapon === 'spear' && Math.abs(wCenter - coreCenter.x) >= 24;
    const isCrit = isBackstab || isAirborne || isStunned || isSpearTip || this.wComboStep === 3;

    const baseDmg = Math.round(
      spec.baseDmg[Math.max(0, this.wComboStep - 1)] * this.getActiveWeaponTierMult()
    );
    const critDmg = isCrit ? Math.round(baseDmg * spec.critMult) : baseDmg;
    const finalDmg = this.wAwakened ? Math.round(critDmg * 1.35) : critDmg;

    this.slashSmear.isCrit = isCrit;
    this.applyDamageToDragon(finalDmg, isCrit, strikeDir, contactX, contactY);
  }

  private applyDamageToDragon(
    amount: number,
    isCrit: boolean,
    dir: number,
    contactX?: number,
    contactY?: number,
    source: DragonHitSource = 'melee'
  ): void {
    if (
      this.battleEnded ||
      this.dAiState === 'defeated' ||
      this.dAiState === 'death_fakeout' ||
      this.dAiState === 'transforming' ||
      this.dAiState === 'dragon_react'
    ) {
      return;
    }
    const core = this.getDragonCoreCenter();
    const hitX = contactX ?? core.x;
    const hitY = contactY ?? core.y;

    this.dHp = Math.max(0, this.dHp - amount);
    this.damageDealt += amount;
    this.attacksLanded += 1;
    if (isCrit) this.critsLanded += 1;
    this.lastEvent = { type: 'warrior_attack', hp: this.dHp, dmg: amount, crit: isCrit };

    this.dRecentHits += 1;
    this.dHitDecayTimer = 1.6;

    // Realistic weapon-specific impact + dragon scale crunch, crit shock, flame sear & dragon screech
    if (source === 'melee') {
      sound.playWeaponHit(this.wWeapon, isCrit);
    }
    sound.playDragonHitImpactLayer({
      isCrit,
      comboStep: this.wComboStep,
      awakened: this.wAwakened,
      stunned: this.dAiState === 'stunned',
      phase2: this.dPhase2Triggered,
      source,
    });
    if (isCrit && Math.random() < 0.55) {
      sound.playDragonScreech(this.dPhase2Triggered);
    }

    this.dFlashTimer = 0.08;
    this.dHurtTimer = 0.16;
    const baseKb = WEAPON_SPECS[this.wWeapon].knockback;
    const kb = isCrit ? baseKb + 4 : baseKb;
    const stationaryAttack =
      this.dAiState === 'p1_swoop_dive' ||
      this.dAiState === 'p1_beam_sweep' ||
      this.dAiState === 'p2_beam_sweep' ||
      this.dAiState === 'p2_spiral_charge' ||
      this.dAiState === 'p2_slam_drop';
    if (!stationaryAttack) {
      this.dX = Math.max(20, Math.min(ARENA_WIDTH - WYVERN_W - 20, this.dX + dir * kb));
    }

    const wSpec = WEAPON_SPECS[this.wWeapon];
    const isHeavyW = wSpec.weightClass === 'heavy';
    this.hitstopTimer = Math.max(this.hitstopTimer, isCrit ? wSpec.hitstop * 1.25 : wSpec.hitstop);
    this.triggerDirectionalShake(
      dir,
      isHeavyW ? 0.5 : isCrit ? 0.42 : 0.2,
      isHeavyW ? (isCrit ? 6.0 : 4.6) : isCrit ? 4.2 : 2.4,
      isHeavyW ? 0.24 : isCrit ? 0.2 : 0.14
    );

    if (this.wAwakened) this.spawnInfernalBurst(hitX, hitY, isCrit ? 14 : 9);
    else this.spawnSlashParticles(hitX, hitY, isCrit || isHeavyW);
    this.spawnFloatingText(
      hitX,
      hitY - 14,
      isCrit ? `${amount}!` : `-${amount}`,
      isCrit ? '#ffd147' : '#fff5d6',
      isCrit ? 3 : 2
    );

    // Phase 1 HP reaches 0 -> Trigger Ground Crash Death Fake-Out -> Awakening -> Massive Explosion -> 1500 HP Phase 2!
    if (!this.dPhase2Triggered && this.dHp <= 0) {
      this.dHp = 0;
      this.dAiState = 'death_fakeout';
      this.dAiTimer = 1.95;
      this.dFakeoutLanded = false;
      this.dVx = 0;
      this.dVy = 70;
      this.dQueuedChain = null;
      this.shards = [];
      this.lastEvent = { type: 'dragon_fakeout' };
      sound.playDeathFakeoutCollapse();
      this.triggerDirectionalShake(0, 1, 3.8, 0.35);
      this.spawnCrystalBurst(core.x, core.y, 26);
      this.emitHud();
      return;
    }

    this.emitHud();

    // True Death only after Phase 2 1500 HP is depleted!
    if (this.dPhase2Triggered && this.dHp <= 0) {
      this.dHp = 0;
      this.dAiState = 'defeated';
      this.dVx = 0;
      this.dVy = 0;
      this.wAttackPhase = 'none';
      this.wAttackPhaseTimer = 0;
      this.wAttackTimer = 0;
      this.wDiveSlamming = false;
      this.shards = [];
      this.flamePillars = [];
      this.emberOrbs = [];
      this.bossWaves = [];
      this.slashWaves = [];
      this.lightningQueue = [];
      this.spawnInfernalBurst(core.x, core.y, 40);

      const startedCutscene = this.cutscene.beginEnding('warrior');
      if (!startedCutscene) {
        this.finishDragonGrandVictory(true);
      } else {
        this.clearHeldInputs();
        this.emitHud();
      }
    }
  }

  private triggerParrySuccess(stunWyvern: boolean): void {
    const shieldProf = SHIELD_PROFILES[this.activeParryShield];
    this.wParryTimer = 0;
    this.wGuardTailTimer = 0;
    this.wParryCooldown = 0;
    this.wAttackCooldown = 0;
    this.wPostComboCooldown = 0;
    this.wInvulnTimer = Math.max(this.wInvulnTimer, 0.42);
    this.parriesLanded += 1;
    this.lastEvent = { type: 'warrior_parry' };

    sound.playParryClang();
    this.hitstopTimer = 0.062;
    this.parrySlowMoTimer = 0.115;
    this.triggerDirectionalShake(this.wFacing, 0, shieldProf.bleedSparks ? 5.2 : 4.2, 0.22);

    const sparkX = this.wX + 16 + this.wFacing * 10;
    const sparkY = this.wY + 13;
    this.shockwaves.push({
      x: sparkX,
      y: sparkY,
      radius: 5,
      maxRadius: shieldProf.bleedSparks ? 52 : 44,
      life: 0.26,
      maxLife: 0.26,
      color: shieldProf.bleedSparks ? '#fb7185' : '#fde047',
    });
    this.spawnSlashParticles(sparkX, sparkY, true);

    const counterDmg = Math.round(
      shieldProf.counterBaseDmg * getTierMultiplier(this.activeParryTier)
    );
    this.spawnFloatingText(
      this.wX + 16,
      this.wY - 8,
      `PARRY! ${counterDmg}!`,
      shieldProf.bleedSparks ? '#fb7185' : '#fde047',
      2.2
    );

    if (
      stunWyvern &&
      this.dAiState !== 'defeated' &&
      this.dAiState !== 'death_fakeout' &&
      this.dAiState !== 'transforming'
    ) {
      this.dAiState = 'stunned';
      this.dAiTimer = 1.5;
      this.dQueuedChain = null;
      this.dVx = -this.dFacing * 72;
      this.dVy = 0;
      const core = this.getDragonCoreCenter();
      this.applyDamageToDragon(counterDmg, true, this.wFacing, core.x, core.y, 'parry');
    }

    this.emitHud();
  }

  private damageWarrior(
    amount: number,
    knockDir: number,
    parryStunsWyvern = false,
    invulnOverride = 0.85
  ): void {
    if (this.battleEnded) return;

    if (this.wParryTimer > 0) {
      this.triggerParrySuccess(parryStunsWyvern);
      return;
    }

    if (this.wInvulnTimer > 0) return;

    // Obsidian Tower Shield Guard Mitigation Tail
    let remaining = amount;
    if (this.wGuardTailTimer > 0 && this.wGuardReduction > 0) {
      const reduced = Math.round(remaining * this.wGuardReduction);
      remaining = Math.max(1, remaining - reduced);
      this.wGuardTailTimer = 0;
      this.wHp = Math.max(0, this.wHp - remaining);
      this.damageTaken += remaining;
      this.lastEvent = { type: 'shield_block', dmgReduced: reduced };
      sound.playShieldBlock();
      this.wFlashTimer = 0.09;
      this.wInvulnTimer = Math.min(invulnOverride, 0.45);
      this.wVx = knockDir * 72;
      this.hitstopTimer = 0.04;
      this.triggerDirectionalShake(knockDir, 0.2, 2.8, 0.16);
      this.shockwaves.push({
        x: this.wX + 16 + this.wFacing * 10,
        y: this.wY + 13,
        radius: 4,
        maxRadius: 30,
        life: 0.18,
        maxLife: 0.18,
        color: '#c084fc',
      });
      this.spawnFloatingText(this.wX + 16, this.wY - 6, `BLOCK -${remaining}`, '#c084fc', 1.8);
      this.emitHud();
      if (this.wHp <= 0) {
        this.wHp = 0;
        this.wDeathTimer = 0;
        this.clearHeldInputs();
        this.battleEnded = true;
        this.pendingWinner = 'dragon';
        this.endDelayTimer = 1.05;
        sound.playDefeat();
        this.emitHud();
      }
      return;
    }

    if (this.wShield > 0) {
      const absorbed = Math.min(this.wShield, remaining);
      this.wShield -= absorbed;
      remaining -= absorbed;
      this.spawnFloatingText(this.wX + 16, this.wY - 8, `-${absorbed}`, '#facc15', 2);
    }

    if (remaining > 0) {
      this.wHp = Math.max(0, this.wHp - remaining);
      this.damageTaken += remaining;
      this.lastEvent = { type: 'dragon_attack', hp: this.wHp, dmg: remaining };
      this.spawnFloatingText(this.wX + 16, this.wY - 4, `-${remaining}`, '#ff5c5c', 2);
    }

    sound.playHitImpact(this.dPhase2Triggered);
    this.wFlashTimer = 0.11;
    this.wHurtTimer = 0.2;
    this.wInvulnTimer = invulnOverride;
    this.wAttackPhase = 'none';
    this.wAttackPhaseTimer = 0;
    this.wAttackTimer = 0;
    this.wDiveSlamming = false;
    this.wVx = knockDir * (invulnOverride < 0.5 ? 78 : 132);
    if (this.wGrounded) {
      this.wVy = invulnOverride < 0.5 ? -75 : -116;
      this.wGrounded = false;
    }

    this.hitstopTimer = 0.045;
    this.triggerDirectionalShake(knockDir, 0.4, 3.8, 0.22);

    // Crisp directional hit sparks flying along knockback direction
    for (let i = 0; i < 8; i++) {
      const sp = (Math.random() - 0.5) * 1.1;
      const spd = 80 + Math.random() * 105;
      this.pushParticle({
        x: this.wX + 16,
        y: this.wY + 10,
        vx: knockDir * Math.cos(sp) * spd,
        vy: Math.sin(sp) * spd - 35,
        life: 0.2 + Math.random() * 0.14,
        maxLife: 0.34,
        color: i % 3 === 0 ? '#fff1f2' : '#ff5e62',
        size: i % 2 === 0 ? 2 : 1,
        gravity: 200,
      });
    }

    if (this.dPhase2Triggered) {
      this.spawnInfernalBurst(this.wX + 16, this.wY + 12, 10);
    } else {
      this.spawnCrystalBurst(this.wX + 16, this.wY + 12, 10);
    }
    this.emitHud();

    if (this.wHp > 0 && remaining > 0) {
      const dragonCanSpeak =
        !this.dragonDefeated &&
        this.dHp > 0 &&
        this.dAiState !== 'defeated';
      this.cutscene.notifyCombatEvent('player_hit', dragonCanSpeak);
    }

    if (this.wHp <= 0) {

      // Warrior Phase 2 Death -> One-time Cinematic Flame Awakening (500 HP) + Dragon Furious Reaction!
      if (this.dPhase2Triggered && !this.wAwakened) {
        this.wHp = 0;
        this.wAwakened = true;
        this.wAwakenedRisen = false;
        this.wAwakeningTimer = 2.0;
        this.wInvulnTimer = 2.6;
        this.wAttackPhase = 'none';
        this.wAttackPhaseTimer = 0;
        this.wAttackTimer = 0;
        this.wRollTimer = 0;
        this.wParryTimer = 0;
        this.wDiveSlamming = false;
        this.wVx = -knockDir * 40;

        this.shards = [];
        this.flamePillars = [];
        this.emberOrbs = [];
        this.bossWaves = [];

        this.dAiState = 'dragon_react';
        this.dAiTimer = 2.55;
        this.dReactRoared = false;
        this.dVx = 0;
        this.dVy = 0;
        this.dQueuedChain = null;

        sound.playDeathFakeoutCollapse();
        this.emitHud();
        return;
      }

      this.shards = [];
      this.flamePillars = [];
      this.emberOrbs = [];
      this.bossWaves = [];
      this.wDeathTimer = 0;
      this.spawnDustBurst(this.wX + 16, this.wY + WARRIOR_FEET_OFFSET, '#68e3ff');

      const startedCutscene = this.cutscene.beginEnding('dragon');
      if (!startedCutscene) {
        this.battleEnded = true;
        this.pendingWinner = 'dragon';
        this.endDelayTimer = 1.15;
        sound.playDefeat();
      } else {
        this.clearHeldInputs();
        this.emitHud();
      }
    }
  }

  private recordMoveHistory(move: WyvernAiState): void {
    this.dLastAttack = move;
    this.dMoveHistory.push(move);
    if (this.dMoveHistory.length > 3) {
      this.dMoveHistory.shift();
    }
  }

  private beginWyvernMove(pick: WyvernAiState): void {
    const wCenterX = this.wX + 16;
    const core = this.getDragonCoreCenter();
    const dx = wCenterX - core.x;
    const enraged = this.dPhase2Triggered;
    const spd = this.lastDanceMode ? 1.48 : this.dFurious ? 1.22 : 1.0;

    this.recordMoveHistory(pick);
    this.dFacing = dx >= 0 ? 1 : -1;
    this.dVx = 0;
    this.dVy = 0;

    if (pick === 'p1_swoop_windup') {
      this.dAiState = 'p1_swoop_windup';
      this.dAiTimer = 0.46 + Math.random() * 0.24;
      this.dFeintDone = false;
      this.dSwoopHitDone = false;
      sound.playWyvernTelegraph('swoop', false);
    } else if (pick === 'p1_tail_windup') {
      this.dAiState = 'p1_tail_windup';
      this.dAiTimer = Math.random() < 0.55 ? 0.74 : 0.38;
      this.dTailHitDone = false;
      sound.playWyvernTelegraph('tail', false);
    } else if (pick === 'p1_shard_volley') {
      this.dAiState = 'p1_shard_volley';
      this.dAiTimer = 0.44;
      this.dBurstRemaining = 4;
      this.dBurstTimer = 0;
      sound.playWyvernTelegraph('crystal', false);
    } else if (pick === 'p1_gust_backstep') {
      this.dAiState = 'p1_gust_backstep';
      this.dAiTimer = 0.34;
      this.dDashHitDone = false;
      sound.playWingGust();
      sound.playDragonSnarl(false);
      this.triggerDirectionalShake(-this.dFacing, 0, 2.8, 0.16);
      for (let i = 0; i < 12; i++) {
        this.pushParticle({
          x: core.x + (Math.random() - 0.5) * 26,
          y: core.y + (Math.random() - 0.5) * 18,
          vx: (wCenterX >= core.x ? 1 : -1) * (85 + Math.random() * 85),
          vy: (Math.random() - 0.5) * 40,
          life: 0.32,
          maxLife: 0.32,
          color: i % 2 === 0 ? '#C99A6B' : '#66F2FF',
          size: 2,
          gravity: 25,
        });
      }
      if (Math.abs(wCenterX - core.x) < 145 && this.wRollTimer <= 0) {
        this.wVx += (wCenterX >= core.x ? 1 : -1) * 185;
      }
      this.dVx = -this.dFacing * 155;
    } else if (pick === 'p1_beam_windup') {
      this.dAiState = 'p1_beam_windup';
      this.dAiTimer = 0.66;
      this.dBeamHitDone = false;
      const mouth = this.getDragonMouthOrChestPos();
      const baseAngle = Math.atan2(this.wY + 12 - mouth.y, wCenterX - mouth.x);
      const sweepDir = Math.random() < 0.5 ? 1 : -1;
      this.dBeamStartAngle = baseAngle - sweepDir * 0.45;
      this.dBeamEndAngle = baseAngle + sweepDir * 0.55;
      this.dBeamCurrentAngle = this.dBeamStartAngle;
      sound.playWyvernTelegraph('crystal', false);
    } else if (pick === 'p2_combo_windup') {
      this.dAiState = 'p2_combo_windup';
      this.dComboHitIndex = 0;
      this.dComboHitDone = false;
      this.dAiTimer = 0.28 / spd;
      sound.playWyvernTelegraph('swoop', true);
    } else if (pick === 'p2_beam_windup') {
      this.dAiState = 'p2_beam_windup';
      this.dAiTimer = 0.54 / spd;
      this.dBeamHitDone = false;
      this.dBeamTickTimer = 0;
      this.dFlameDropAccum = 0;
      const mouth = this.getDragonMouthOrChestPos();
      const baseAngle = Math.atan2(this.wY + 12 - mouth.y, wCenterX - mouth.x);
      const sweepDir = Math.random() < 0.5 ? 1 : -1;
      this.dBeamStartAngle = baseAngle - sweepDir * 0.78;
      this.dBeamEndAngle = baseAngle + sweepDir * 0.92;
      this.dBeamCurrentAngle = this.dBeamStartAngle;
      sound.playWyvernTelegraph('crystal', true);
    } else if (pick === 'p2_feint_blink') {
      this.dAiState = 'p2_feint_blink';
      this.dAiTimer = 0.44 / spd;
      this.dBlinkAfterMove = 'p2_blink_ambush';
      this.dSwoopHitDone = false;
      sound.playWyvernTelegraph('swoop', true);
    } else if (pick === 'p2_meteor_barrage') {
      this.dAiState = 'p2_meteor_barrage';
      this.dAiTimer = 0.34 / spd;
      this.dMeteorRemaining = this.lastDanceMode ? 8 : 6;
      this.dMeteorTimer = 0;
      sound.playWyvernTelegraph('crystal', true);
    } else if (pick === 'p2_tail_windup') {
      this.dAiState = 'p2_tail_windup';
      this.dAiTimer = (Math.random() < 0.5 ? 0.6 : 0.3) / spd;
      this.dTailHitDone = false;
      sound.playWyvernTelegraph('tail', true);
    } else if (pick === 'p2_slam_rise') {
      this.dAiState = 'p2_slam_rise';
      this.dAiTimer = 0.42 / spd;
      this.dSwoopHitDone = false;
      sound.playWingGust();
      sound.playDragonSnarl(true);
    } else if (pick === 'p2_vortex_pull') {
      this.dAiState = 'p2_vortex_pull';
      this.dAiTimer = 0.5 / spd;
      this.dSwoopHitDone = false;
      sound.playWingGust();
      sound.playDragonSnarl(true);
    } else if (pick === 'p2_ember_orbs') {
      this.dAiState = 'p2_ember_orbs';
      this.dAiTimer = 0.42 / spd;
      sound.playWyvernTelegraph('crystal', true);
      for (let i = -1; i <= 1; i++) {
        const ox = Math.max(55, Math.min(ARENA_WIDTH - 55, wCenterX + i * 76));
        const oy = Math.max(125, Math.min(242, this.wY - 14 + Math.abs(i) * 20));
        this.emberOrbs.push({
          x: ox,
          y: oy,
          vx: (Math.random() - 0.5) * 14,
          vy: (Math.random() - 0.5) * 8,
          fuse: 1.95,
          maxFuse: 1.95,
        });
        this.spawnInfernalBurst(ox, oy, 8);
      }
    } else if (pick === 'p2_spiral_windup') {
      this.dAiState = 'p2_spiral_windup';
      this.dAiTimer = 0.36 / spd;
      this.dSpiralPass = 0;
      this.dSpiralHitDone = false;
      sound.playWyvernTelegraph('swoop', true);
    } else if (pick === 'p2_roar_nova_windup') {
      this.dAiState = 'p2_roar_nova_windup';
      this.dAiTimer = 0.52 / spd;
      this.dDashHitDone = false;
      sound.playDragonSnarl(enraged);
    } else if (pick === 'ld_triple_blink_windup') {
      // 11) Triple Blink-Slash Blitz
      this.dAiState = 'ld_triple_blink_windup';
      this.dComboHitIndex = 0;
      this.dAiTimer = 0.24 / spd;
      this.dBlinkAfterMove = 'ld_triple_blink_slash';
      sound.playWyvernTelegraph('blink', true);
    } else if (pick === 'ld_xbeam_windup') {
      // 12) Intersecting X-Beam Inferno
      this.dAiState = 'ld_xbeam_windup';
      this.dAiTimer = 0.5 / spd;
      this.dBeamHitDone = false;
      this.ldXBeamHitDone = false;
      this.dBeamTickTimer = 0;
      const mouth = this.getDragonMouthOrChestPos();
      const baseAngle = Math.atan2(this.wY + 10 - mouth.y, wCenterX - mouth.x);
      this.dBeamStartAngle = baseAngle - 0.85;
      this.dBeamEndAngle = baseAngle + 0.85;
      this.dBeamCurrentAngle = this.dBeamStartAngle;
      this.ldXBeamStart2 = baseAngle + 0.85;
      this.ldXBeamEnd2 = baseAngle - 0.85;
      this.ldXBeamAngle2 = this.ldXBeamStart2;
      sound.playWyvernTelegraph('crystal', true);
    } else if (pick === 'ld_skyfall_rise') {
      // 13) Sky-Fall Meteor Cataclysm
      this.dAiState = 'ld_skyfall_rise';
      this.dAiTimer = 0.48 / spd;
      this.ldSkyTargetX = Math.max(96, Math.min(ARENA_WIDTH - 96, (wCenterX + ARENA_WIDTH * 0.5) * 0.5));
      this.dSwoopHitDone = false;
      sound.playWingGust();
      sound.playDragonScreech(true);
    } else if (pick === 'ld_tailsaw_windup') {
      // 14) 360° Aerial Tail-Flame Saw
      this.dAiState = 'ld_tailsaw_windup';
      this.dAiTimer = 0.34 / spd;
      this.dTailHitDone = false;
      this.ldSawSpinAccum = 0;
      sound.playWyvernTelegraph('tail', true);
    } else if (pick === 'ld_fake_stagger') {
      // 15) Fake-Stagger Bait Counter
      this.dAiState = 'ld_fake_stagger';
      this.dAiTimer = 0.62 / spd;
      this.dDashHitDone = false;
      sound.playDeathFakeoutCollapse();
    } else if (pick === 'ld_wingclap_windup') {
      // 16) Twin Magma Wing-Clap
      this.dAiState = 'ld_wingclap_windup';
      this.dAiTimer = 0.44 / spd;
      sound.playWingGust();
      sound.playDragonSnarl(true);
    } else if (pick === 'ld_triswoop_windup') {
      // 17) Relentless 3-Swoop Dive Chain
      this.dAiState = 'ld_triswoop_windup';
      this.dComboHitIndex = 0;
      this.dAiTimer = 0.28 / spd;
      this.dSwoopHitDone = false;
      sound.playWyvernTelegraph('swoop', true);
    } else if (pick === 'ld_matrix_windup') {
      // 18) Scorching Floor Eruption Matrix
      this.dAiState = 'ld_matrix_windup';
      this.dAiTimer = 0.42 / spd;
      sound.playDragonScreech(true);
      const jitter = Math.random() < 0.5 ? -22 : 22;
      for (const offset of [-260, -172, -86, 0, 86, 172, 260]) {
        const px = Math.max(44, Math.min(ARENA_WIDTH - 44, wCenterX + offset + jitter));
        this.flamePillars.push({
          x: px,
          y: getBaseFloorYAt(px),
          warnTimer: 0.72,
          activeTimer: 0.52,
          hitDone: false,
        });
      }
    } else if (pick === 'ld_phoenix_swarm') {
      // 19) Homing Phoenix Ember Swarm
      this.dAiState = 'ld_phoenix_swarm';
      this.dAiTimer = 0.44 / spd;
      sound.playRealisticFireBreath(true);
      const mouth = this.getDragonMouthOrChestPos();
      for (let i = -2; i <= 2; i++) {
        const ang = Math.atan2(this.wY + 10 - mouth.y, wCenterX - mouth.x) + i * 0.28;
        const speed = 195 + Math.abs(i) * 14;
        this.shards.push({
          x: mouth.x,
          y: mouth.y,
          vx: Math.cos(ang) * speed,
          vy: Math.sin(ang) * speed,
          life: 2.8,
          reflected: false,
          fiery: true,
          homing: true,
        });
      }
    } else if (pick === 'ld_finisher_roar') {
      // 20) Cataclysmic "Last Dance" Finisher Combo
      this.dAiState = 'ld_finisher_roar';
      this.dAiTimer = 0.36 / spd;
      this.ldFinisherStep = 0;
      sound.playDragonFuriousRoar();
      this.triggerDirectionalShake(0, -1, 5.8, 0.3);
    }
  }

  private triggerWingVaultOrDash(forceSideFlip = true): void {
    const core = this.getDragonCoreCenter();
    const wCenterX = this.wX + 16;
    const enraged = this.dPhase2Triggered;
    const spd = this.lastDanceMode ? 1.48 : this.dFurious ? 1.22 : 1.0;

    this.dDwellTimer = 0;
    this.dDwellAnchorX = core.x;
    this.dDwellAnchorY = core.y;
    this.dCornerCrowdTimer = 0;
    if (forceSideFlip) {
      this.dFlankSide = core.x >= wCenterX ? -1 : 1;
    }

    // In Phase 2 / Last Dance, occasionally blink across the arena instead of vaulting
    if (enraged && Math.random() < (this.lastDanceMode ? 0.36 : 0.22)) {
      const targetCenterX = Math.max(
        68,
        Math.min(ARENA_WIDTH - 68, wCenterX + this.dFlankSide * (120 + Math.random() * 55))
      );
      this.dBlinkTargetX = targetCenterX - WYVERN_W / 2;
      this.dBlinkTargetY = 112 + Math.random() * 48;
      this.dAiState = 'blink_fade';
      this.dAiTimer = 0.14 / spd;
      this.dBlinkAfterMove = 'reposition_glide';
      sound.playWyvernTelegraph('blink', true);
      this.spawnInfernalBurst(core.x, core.y, 14);
      return;
    }

    const desiredCenterX = Math.max(
      64,
      Math.min(ARENA_WIDTH - 64, wCenterX + this.dFlankSide * (115 + Math.random() * 55))
    );
    this.dVaultTargetX = desiredCenterX - WYVERN_W / 2;
    this.dAiState = 'wing_vault';
    this.dAiTimer = (this.lastDanceMode ? 0.34 : enraged ? 0.42 : 0.5) / spd;
    this.dVx = (this.dVaultTargetX - this.dX) / Math.max(0.18, this.dAiTimer);
    this.dVy = -265;
    this.dFacing = wCenterX >= core.x ? 1 : -1;
    sound.playWingGust();
    this.spawnDustBurst(core.x, core.y + 18, enraged ? '#F97316' : '#66F2FF');
  }

  private updateWyvern(dt: number): void {
    if (this.dFlashTimer > 0) this.dFlashTimer = Math.max(0, this.dFlashTimer - dt);
    if (this.dHurtTimer > 0) this.dHurtTimer = Math.max(0, this.dHurtTimer - dt);
    if (this.dReboundTimer > 0) this.dReboundTimer = Math.max(0, this.dReboundTimer - dt);
    if (this.dHitDecayTimer > 0) {
      this.dHitDecayTimer -= dt;
      if (this.dHitDecayTimer <= 0) this.dRecentHits = 0;
    }
    if (this.dPlayerRollDecay > 0) {
      this.dPlayerRollDecay -= dt;
      if (this.dPlayerRollDecay <= 0) this.dPlayerRollSpam = 0;
    }

    const core = this.getDragonCoreCenter();
    const wCenterX = this.wX + 16;
    const dx = wCenterX - core.x;
    const absDist = Math.abs(dx);
    const enraged = this.dPhase2Triggered;
    const spd = this.lastDanceMode ? 1.48 : this.dFurious ? 1.22 : 1.0;
    const dmgMult = this.lastDanceMode ? 1.32 : this.dFurious ? 1.18 : 1.0;
    const bossScale = (base: number) => Math.round(base * dmgMult);
    this.dGlideTime += dt * (this.lastDanceMode ? 1.85 : enraged ? 1.42 : 1.0);

    const floorHere = getBaseFloorYAt(core.x);
    const groundTop = floorHere - WYVERN_H + 6;

    if (this.dAiState === 'defeated') {
      if (this.dY < groundTop) {
        this.dVy += 480 * dt;
        this.dY = Math.min(groundTop, this.dY + this.dVy * dt);
      }
      return;
    }

    // Dragon watches Warrior resurrect in stunned awe before the 3-second "THE LAST DANCE" standoff
    if (this.dAiState === 'dragon_react') {
      this.dFacing = dx >= 0 ? 1 : -1;
      this.dAiTimer -= dt;
      const bob = Math.sin(this.elapsed * 5) * 3;
      this.dY += (144 + bob - this.dY) * Math.min(1, 4 * dt);

      if (this.dAiTimer <= 1.25 && !this.dReactRoared) {
        this.dReactRoared = true;
        this.lastEvent = { type: 'dragon_furious' };
        sound.playDragonSnarl(true);
        this.triggerDirectionalShake(0, 1, 5.2, 0.38);
        this.spawnInfernalBurst(core.x, core.y, 24);
        this.emitHud();
      }
      if (this.dAiTimer <= 0 && this.wAwakeningTimer <= 0 && this.lastDanceTimer <= 0) {
        this.beginWyvernMove('p2_roar_nova_windup');
      }
      return;
    }

    // Automatic 3-Second "THE LAST DANCE" Mutual Energy-Gathering Standoff
    if (this.dAiState === 'last_dance_charge') {
      this.dFacing = dx >= 0 ? 1 : -1;
      const desiredX = Math.max(
        48,
        Math.min(ARENA_WIDTH - WYVERN_W - 48, wCenterX + (core.x >= wCenterX ? 142 : -142) - WYVERN_W / 2)
      );
      this.dX += (desiredX - this.dX) * Math.min(1, 4.5 * dt);
      this.dY += (148 + Math.sin(this.elapsed * 9) * 4 - this.dY) * Math.min(1, 5 * dt);
      this.dAiTimer -= dt;

      // Violent volcanic / abyssal firestorm surging around the Dragon with lifting embers
      if (Math.random() < 0.94) {
        const ang = Math.random() * Math.PI * 2;
        const distR = 24 + Math.random() * 34;
        this.pushParticle({
          x: core.x + Math.cos(ang) * distR,
          y: core.y + Math.sin(ang) * (distR * 0.65),
          vx: -Math.cos(ang) * 42,
          vy: -38 - Math.random() * 34,
          life: 0.34,
          maxLife: 0.34,
          color: Math.random() < 0.45 ? '#EF4444' : Math.random() < 0.55 ? '#F97316' : '#FEF08A',
          size: Math.random() < 0.45 ? 2 : 1,
          gravity: -28,
        });
      }
      return;
    }

    // 1) Ground Collapse Fake-Out -> 2) Awakening & Molten Rise -> 3) Massive Explosion -> 4) Full 1500 HP!
    if (this.dAiState === 'death_fakeout') {
      this.dAiTimer -= dt;
      if (!this.dFakeoutLanded) {
        this.dVy += 580 * dt;
        this.dY += this.dVy * dt;
        if (this.dY >= groundTop) {
          this.dY = groundTop;
          this.dVy = 0;
          this.dFakeoutLanded = true;
          sound.playGroundCrash();
          this.triggerDirectionalShake(0, 1, 5.5, 0.36);
          this.spawnDustBurst(core.x, floorHere, '#a8a29e');
          this.shockwaves.push({
            x: core.x,
            y: floorHere,
            radius: 10,
            maxRadius: 68,
            life: 0.34,
            maxLife: 0.34,
            color: '#cbd5e1',
          });
        }
      }

      if (this.dAiTimer <= 0) {
        this.dPhase2Triggered = true;
        this.dMaxHp = BATTLE_CONFIG.dragonPhase2MaxHp;
        this.dHp = 0;
        this.dAiState = 'transforming';
        this.dAiTimer = 1.4;
        this.dVx = 0;
        this.dVy = 0;
        this.dMoveHistory = [];
        this.dQueuedChain = 'p2_beam_windup';

        this.lastEvent = { type: 'dragon_phase2' };
        sound.playPhaseTwoRoar();
        this.triggerDirectionalShake(0, -1, 4.6, 0.85);
        this.spawnInfernalBurst(core.x, core.y, 26);
        this.emitHud();
      }
      return;
    }

    if (this.dAiState === 'transforming') {
      this.dAiTimer -= dt;
      this.dY += (140 - this.dY) * Math.min(1, 3.8 * dt);
      const progress = Math.min(1, Math.max(0, 1 - this.dAiTimer / 1.4));
      this.dHp = Math.round(BATTLE_CONFIG.dragonPhase2MaxHp * progress);

      if (Math.random() < 0.78) {
        this.spawnInfernalBurst(
          core.x + (Math.random() - 0.5) * 34,
          core.y + (Math.random() - 0.5) * 26,
          2
        );
      }

      if (this.dAiTimer <= 0) {
        this.dHp = BATTLE_CONFIG.dragonPhase2MaxHp;
        this.wAirJumpsLeft = 2;

        sound.playInfernalExplosion();
        this.triggerDirectionalShake(0, 1, 9.2, 0.6);
        this.shockwaves.push(
          {
            x: core.x,
            y: core.y,
            radius: 14,
            maxRadius: 165,
            life: 0.54,
            maxLife: 0.54,
            color: '#FDE047',
          },
          {
            x: core.x,
            y: core.y,
            radius: 10,
            maxRadius: 120,
            life: 0.44,
            maxLife: 0.44,
            color: '#DC2626',
          }
        );
        this.spawnInfernalBurst(core.x, core.y, 48);

        for (const offset of [-58, 0, 58]) {
          const fx = Math.max(28, Math.min(ARENA_WIDTH - 48, core.x + offset));
          this.spawnFlamePatch(fx, getBaseFloorYAt(fx), 28);
        }

        const distToBlast = Math.hypot(wCenterX - core.x, this.wY + 12 - core.y);
        if (distToBlast <= 125) {
          this.damageWarrior(32, wCenterX >= core.x ? 1 : -1, false);
        }

        this.dAiState = 'recover';
        this.dAiTimer = 0.25;
        this.dRecoverAnchorX = Math.max(24, Math.min(ARENA_WIDTH - WYVERN_W - 24, this.dX));
        this.emitHud();
      }
      return;
    }

    if (this.dAiState === 'stunned') {
      this.dVx *= Math.pow(0.05, dt);
      this.dX += this.dVx * dt;
      const stunStrafe = Math.sin(this.elapsed * 4.5) * 14;
      const hoverStunY = Math.min(groundTop - 8, 200) + Math.sin(this.elapsed * 5.2) * 3;
      this.dX += stunStrafe * dt;
      this.dY += (hoverStunY - this.dY) * Math.min(1, 5 * dt);
      this.dAiTimer -= dt;
      if (this.dAiTimer <= 0) {
        this.dDwellTimer = 0;
        this.triggerWingVaultOrDash(true);
      }
      this.dX = Math.max(16, Math.min(ARENA_WIDTH - WYVERN_W - 16, this.dX));
      return;
    }

    // Strict Anti-Stationary / Max Dwell-Time Enforcer (1.0 - 1.35s hard cap)
    const dwellDist = Math.hypot(core.x - this.dDwellAnchorX, core.y - this.dDwellAnchorY);
    if (dwellDist > 42) {
      this.dDwellAnchorX = core.x;
      this.dDwellAnchorY = core.y;
      this.dDwellTimer = 0;
    } else {
      this.dDwellTimer += dt;
    }

    // Anti-Corner & Anti-Crowding Tracker
    const nearArenaEdge = core.x < 92 || core.x > ARENA_WIDTH - 92;
    const playerCrowding = absDist < 68 && Math.abs(this.wY - core.y) < 68;
    if ((nearArenaEdge && absDist < 140) || playerCrowding) {
      this.dCornerCrowdTimer += dt * (nearArenaEdge ? 1.45 : 1.0);
    } else {
      this.dCornerCrowdTimer = Math.max(0, this.dCornerCrowdTimer - dt * 1.1);
    }

    const maxDwell = this.lastDanceMode ? 0.92 : enraged ? 1.12 : 1.32;
    const cornerThreshold = this.lastDanceMode ? 0.34 : enraged ? 0.45 : 0.58;
    const canImmediateBreak =
      this.dAiState === 'hover' ||
      this.dAiState === 'reposition_glide' ||
      (this.dAiState === 'recover' && this.dDwellTimer >= maxDwell);

    if (canImmediateBreak && (this.dDwellTimer >= maxDwell || this.dCornerCrowdTimer >= cornerThreshold)) {
      this.triggerWingVaultOrDash(true);
      return;
    }

    if (absDist < 76 && Math.abs(this.wY + 12 - core.y) < 55) {
      this.dPlayerCampTimer += dt;
    } else {
      this.dPlayerCampTimer = Math.max(0, this.dPlayerCampTimer - dt * 0.8);
    }

    // SOULS-LIKE REACTIVE BOSS AI
    const chooseNextMove = () => {
      const playerHealing = this.wHealAnimTimer > 0.05;
      const playerRollingSpam = this.dPlayerRollSpam >= 2;
      const playerElevated = this.wY < 215;

      if (!enraged) {
        // PHASE 1: 5 Distinct Randomized Attacks with anti-repetition & spacing logic
        const pool: WyvernAiState[] = [
          'p1_swoop_windup',
          'p1_tail_windup',
          'p1_shard_volley',
          'p1_gust_backstep',
          'p1_beam_windup',
        ];
        const fresh = pool.filter((m) => !this.dMoveHistory.slice(-2).includes(m));
        const weighted: WyvernAiState[] = [];
        for (const m of fresh.length > 0 ? fresh : pool) {
          if (m === 'p1_tail_windup' && absDist < 110) weighted.push(m, m);
          if (m === 'p1_gust_backstep' && (this.dRecentHits >= 3 || this.dPlayerCampTimer > 1.1)) {
            weighted.push(m, m, m);
          }
          if (m === 'p1_swoop_windup' && (playerHealing || absDist > 125)) weighted.push(m, m);
          if (m === 'p1_shard_volley' && (playerElevated || absDist > 130)) weighted.push(m, m);
          if (m === 'p1_beam_windup' && absDist >= 75 && absDist <= 230) weighted.push(m, m);
          weighted.push(m);
        }
        if (this.dRecentHits >= 3) {
          this.dRecentHits = 0;
          this.dPlayerCampTimer = 0;
        }
        const pick = weighted[Math.floor(Math.random() * weighted.length)] ?? 'p1_swoop_windup';
        this.beginWyvernMove(pick);
        return;
      }

      // PHASE 2 (10 Moves) -> Expands to 20 Distinct Apex Attacks in "THE LAST DANCE" Overdrive!
      const p2Pool: WyvernAiState[] = [
        'p2_combo_windup',
        'p2_beam_windup',
        'p2_feint_blink',
        'p2_meteor_barrage',
        'p2_tail_windup',
        'p2_slam_rise',
        'p2_vortex_pull',
        'p2_ember_orbs',
        'p2_spiral_windup',
        'p2_roar_nova_windup',
      ];
      if (this.lastDanceMode) {
        p2Pool.push(
          'ld_triple_blink_windup',
          'ld_xbeam_windup',
          'ld_skyfall_rise',
          'ld_tailsaw_windup',
          'ld_fake_stagger',
          'ld_wingclap_windup',
          'ld_triswoop_windup',
          'ld_matrix_windup',
          'ld_phoenix_swarm',
          'ld_finisher_roar'
        );
      }
      const historyWindow = this.lastDanceMode ? 3 : 2;
      const freshP2 = p2Pool.filter((m) => !this.dMoveHistory.slice(-historyWindow).includes(m));
      const candidates = freshP2.length > 0 ? freshP2 : p2Pool.filter((m) => m !== this.dLastAttack);
      const weighted: WyvernAiState[] = [];

      for (const m of candidates) {
        if (
          playerHealing &&
          (m === 'p2_feint_blink' ||
            m === 'p2_spiral_windup' ||
            m === 'ld_triple_blink_windup' ||
            m === 'ld_triswoop_windup')
        ) {
          weighted.push(m, m, m);
        }
        if (
          playerRollingSpam &&
          (m === 'p2_combo_windup' ||
            m === 'p2_slam_rise' ||
            m === 'ld_fake_stagger' ||
            m === 'ld_tailsaw_windup')
        ) {
          weighted.push(m, m, m);
        }
        if (
          (this.dRecentHits >= 3 || this.dPlayerCampTimer >= 1.1) &&
          (m === 'p2_roar_nova_windup' ||
            m === 'ld_fake_stagger' ||
            m === 'ld_skyfall_rise' ||
            m === 'p2_vortex_pull')
        ) {
          weighted.push(m, m, m);
        }
        if (
          absDist < 105 &&
          (m === 'p2_combo_windup' ||
            m === 'p2_tail_windup' ||
            m === 'ld_tailsaw_windup' ||
            m === 'ld_fake_stagger')
        ) {
          weighted.push(m, m);
        }
        if (
          absDist >= 115 &&
          (m === 'p2_beam_windup' ||
            m === 'p2_meteor_barrage' ||
            m === 'ld_xbeam_windup' ||
            m === 'ld_phoenix_swarm' ||
            m === 'ld_wingclap_windup')
        ) {
          weighted.push(m, m);
        }
        if (
          playerElevated &&
          (m === 'ld_skyfall_rise' ||
            m === 'ld_xbeam_windup' ||
            m === 'ld_triswoop_windup' ||
            m === 'ld_phoenix_swarm')
        ) {
          weighted.push(m, m);
        }
        if (this.lastDanceMode && m.startsWith('ld_')) {
          weighted.push(m);
        }
        weighted.push(m);
      }

      this.dRecentHits = 0;
      this.dPlayerCampTimer = 0;
      this.dPlayerRollSpam = 0;

      const pick = weighted[Math.floor(Math.random() * weighted.length)] ?? 'p2_combo_windup';

      // Cunning multi-angle follow-ups (relentless 95% chain rate in Last Dance!)
      if (!this.dQueuedChain && Math.random() < (this.lastDanceMode ? 0.95 : this.dFurious ? 0.92 : 0.78)) {
        const chainMap: Partial<Record<WyvernAiState, WyvernAiState[]>> = {
          p2_ember_orbs: ['p2_vortex_pull', 'ld_triswoop_windup'],
          p2_meteor_barrage: ['p2_feint_blink', 'ld_triple_blink_windup'],
          p2_roar_nova_windup: ['p2_combo_windup', 'ld_tailsaw_windup'],
          p2_vortex_pull: ['p2_slam_rise', 'ld_wingclap_windup'],
          p2_tail_windup: ['p2_beam_windup', 'ld_xbeam_windup'],
          p2_spiral_windup: ['p2_tail_windup', 'ld_phoenix_swarm'],
          p2_slam_rise: ['p2_beam_windup', 'ld_triple_blink_windup'],
          ld_phoenix_swarm: ['ld_triple_blink_windup', 'ld_triswoop_windup'],
          ld_matrix_windup: ['ld_xbeam_windup', 'p2_vortex_pull'],
          ld_wingclap_windup: ['ld_skyfall_rise', 'ld_finisher_roar'],
          ld_fake_stagger: ['p2_combo_windup', 'ld_tailsaw_windup'],
        };
        const options = chainMap[pick];
        if (options && options.length > 0) {
          const valid = options.filter((o) => this.lastDanceMode || !o.startsWith('ld_'));
          if (valid.length > 0) {
            this.dQueuedChain = valid[Math.floor(Math.random() * valid.length)];
          }
        }
      }

      this.beginWyvernMove(pick);
    };

    // --- UPDATE STATES ---
    if (this.dAiState === 'hover' || this.dAiState === 'reposition_glide') {
      this.dFacing = dx >= 0 ? 1 : -1;
      const isReposition = this.dAiState === 'reposition_glide';
      const spacing = this.lastDanceMode ? 124 : enraged ? 132 : 142;
      const baseAnchorX = Math.max(
        34,
        Math.min(ARENA_WIDTH - WYVERN_W - 34, wCenterX + this.dFlankSide * spacing - WYVERN_W / 2)
      );
      // Organic figure-8 / Lissajous aerial glide so the Wyvern never freezes in space
      const figX = Math.sin(this.dGlideTime * 2.15) * (isReposition ? 54 : 42);
      const figY =
        Math.sin(this.dGlideTime * 4.3) * (isReposition ? 18 : 14) +
        Math.cos(this.dGlideTime * 1.6) * 8;
      this.dHoverTargetX = Math.max(22, Math.min(ARENA_WIDTH - WYVERN_W - 22, baseAnchorX + figX));
      this.dHoverTargetY = Math.max(82, Math.min(groundTop - 22, (isReposition ? 132 : 148) + figY));

      const moveRate = enraged
        ? this.lastDanceMode
          ? 9.2
          : this.dFurious
            ? 7.4
            : 6.2
        : isReposition
          ? 5.4
          : 4.4;
      this.dX += (this.dHoverTargetX - this.dX) * Math.min(1, moveRate * dt);
      this.dY += (this.dHoverTargetY - this.dY) * Math.min(1, moveRate * dt);
      if (isReposition && enraged) this.emitTrailGhost(true);

      this.dAiTimer -= dt;
      if (this.dAiTimer <= 0) {
        if (this.dQueuedChain) {
          const next = this.dQueuedChain;
          this.dQueuedChain = null;
          this.beginWyvernMove(next);
        } else {
          chooseNextMove();
        }
      }
    } else if (this.dAiState === 'wing_vault') {
      // High parabolic wing-vault cleanly over the Warrior to switch sides & break corner traps
      this.dAiTimer -= dt;
      this.dVy += 740 * dt;
      this.dX += this.dVx * dt;
      this.dY += this.dVy * dt;
      this.dFacing = wCenterX >= core.x ? 1 : -1;
      this.emitTrailGhost(enraged);
      if (this.dAiTimer <= 0) {
        this.dVx = 0;
        this.dVy = 0;
        if (this.dQueuedChain) {
          const next = this.dQueuedChain;
          this.dQueuedChain = null;
          this.beginWyvernMove(next);
        } else {
          chooseNextMove();
        }
      }
    } else if (this.dAiState === 'p1_swoop_windup') {
      this.dFacing = dx >= 0 ? 1 : -1;
      this.dY += (96 + Math.sin(this.dGlideTime * 5) * 6 - this.dY) * Math.min(1, 7.5 * dt);
      const leadX = Math.max(20, Math.min(ARENA_WIDTH - WYVERN_W - 20, wCenterX - this.dFacing * 125 - WYVERN_W / 2));
      this.dX += (leadX - this.dX) * Math.min(1, 4.4 * dt);
      this.dAiTimer -= dt;
      if (!this.dFeintDone && this.dAiTimer <= 0.25) {
        this.dFeintDone = true;
        this.dY += 11;
        sound.playWingGust();
      }
      if (this.dAiTimer <= 0) {
        this.dAiState = 'p1_swoop_dive';
        this.dAiTimer = 0.54;
        this.dSwoopHitDone = false;
        const targetX = Math.max(20, Math.min(ARENA_WIDTH - WYVERN_W - 20, wCenterX - WYVERN_W / 2 + this.dFacing * 56));
        this.dVx = Math.max(-330, Math.min(330, (targetX - this.dX) * 2.6));
        this.dVy = Math.max(95, Math.min(280, (Math.min(214, this.wY - 12) - this.dY) * 2.5));
        sound.playDragonSnarl(false);
      }
    } else if (this.dAiState === 'p1_swoop_dive') {
      this.dX += this.dVx * dt;
      this.dY += this.dVy * dt;
      this.dAiTimer -= dt;
      this.emitTrailGhost(false);
      if (!this.dSwoopHitDone) {
        const wBox: Box = this.getWarriorHurtbox();
        if (this.boxesOverlap(wBox, this.getDragonBodyAttackHitbox())) {
          this.dSwoopHitDone = true;
          this.damageWarrior(32, this.dFacing, true);
        }
      }
      const maxHoverY = getBaseFloorYAt(core.x) - WYVERN_H - 4;
      if (this.dY >= maxHoverY) {
        this.dY = maxHoverY;
        this.dVy = -110;
      }
      if (this.dAiTimer <= 0) {
        this.dVx *= 0.45;
        this.dVy = -85;
        this.dFlankSide = core.x >= wCenterX ? 1 : -1;
        // Heavy swoop dive leaves a crisp 0.56s low-altitude punish window
        this.finishOrChainMove(0.56, true);
      }
    } else if (this.dAiState === 'p1_tail_windup') {
      this.dFacing = dx >= 0 ? 1 : -1;
      const whipX = Math.max(24, Math.min(ARENA_WIDTH - WYVERN_W - 24, wCenterX - this.dFacing * 50 - WYVERN_W / 2));
      this.dX += (whipX + Math.sin(this.dGlideTime * 6) * 8 - this.dX) * Math.min(1, 5.8 * dt);
      this.dY += (Math.min(202, this.wY - 12) + Math.cos(this.dGlideTime * 5) * 4 - this.dY) * Math.min(1, 5.8 * dt);
      this.dAiTimer -= dt;
      if (this.dAiTimer <= 0) {
        this.dAiState = 'p1_tail_snap';
        this.dAiTimer = 0.22;
        this.dTailHitDone = false;
        this.dVx = this.dFacing * 155;
        this.dVy = -28;
        sound.playDragonSnarl(false);
        this.triggerDirectionalShake(this.dFacing, 0, 2.5, 0.12);
      }
    } else if (this.dAiState === 'p1_tail_snap') {
      this.dX += this.dVx * dt;
      this.dY += this.dVy * dt;
      this.dVx *= Math.pow(0.18, dt);
      this.dAiTimer -= dt;
      if (!this.dTailHitDone && this.dAiTimer <= 0.18) {
        const whipBox: Box = { x: this.dFacing === 1 ? core.x - 4 : core.x - 58, y: core.y - 12, w: 62, h: 34 };
        const wBox: Box = this.getWarriorHurtbox();
        if (this.boxesOverlap(whipBox, wBox)) {
          this.dTailHitDone = true;
          this.damageWarrior(28, this.dFacing, true);
        }
      }
      if (this.dAiTimer <= 0) this.finishOrChainMove(0.32, false);
    } else if (this.dAiState === 'p1_shard_volley') {
      this.dFacing = dx >= 0 ? 1 : -1;
      // Drift backward & weave along sine wave while firing shards
      const driftTargetX = Math.max(
        24,
        Math.min(ARENA_WIDTH - WYVERN_W - 24, wCenterX - this.dFacing * 165 - WYVERN_W / 2)
      );
      this.dX += (driftTargetX + Math.sin(this.dGlideTime * 3.2) * 18 - this.dX) * Math.min(1, 4.2 * dt);
      this.dY += (144 + Math.sin(this.dGlideTime * 4.5) * 14 - this.dY) * Math.min(1, 4.5 * dt);
      if (this.dAiTimer > 0) {
        this.dAiTimer -= dt;
      } else {
        this.dBurstTimer -= dt;
        if (this.dBurstTimer <= 0 && this.dBurstRemaining > 0) {
          this.dBurstRemaining -= 1;
          this.dBurstTimer = 0.16;
          sound.playRealisticFireBreath(false);
          const mouth = this.getDragonMouthOrChestPos();
          const baseAng = Math.atan2(this.wY + 12 - mouth.y, wCenterX - mouth.x);
          const spread = (Math.random() - 0.5) * 0.36;
          const speed = 178 + Math.random() * 32;
          this.shards.push({
            x: mouth.x,
            y: mouth.y,
            vx: Math.cos(baseAng + spread) * speed,
            vy: Math.sin(baseAng + spread) * speed,
            life: 2.8,
            reflected: false,
            fiery: false,
          });
        }
        if (this.dBurstRemaining <= 0) this.finishOrChainMove(0.34, false);
      }
    } else if (this.dAiState === 'p1_gust_backstep') {
      this.dX += this.dVx * dt;
      this.dY += (174 + Math.sin(this.dGlideTime * 5) * 6 - this.dY) * Math.min(1, 5.4 * dt);
      this.dAiTimer -= dt;
      if (this.dAiTimer <= 0) {
        this.dAiState = 'p1_gust_dash';
        this.dAiTimer = 0.38;
        this.dFacing = dx >= 0 ? 1 : -1;
        this.dVx = this.dFacing * 345;
        this.dVy = (this.wY - 12 - this.dY) * 2.2;
        sound.playWyvernTelegraph('swoop', false);
      }
    } else if (this.dAiState === 'p1_gust_dash') {
      this.dX += this.dVx * dt;
      this.dY += this.dVy * dt;
      this.dAiTimer -= dt;
      this.emitTrailGhost(false);
      if (!this.dDashHitDone) {
        const wBox: Box = this.getWarriorHurtbox();
        if (this.boxesOverlap(wBox, this.getDragonBodyAttackHitbox())) {
          this.dDashHitDone = true;
          this.damageWarrior(30, this.dFacing, true);
        }
      }
      if (this.dAiTimer <= 0) {
        this.dVx *= 0.3;
        this.finishOrChainMove(0.54, true);
      }
    } else if (this.dAiState === 'p1_beam_windup' || this.dAiState === 'p2_beam_windup') {
      const isP2 = this.dAiState === 'p2_beam_windup';
      this.dFacing = dx >= 0 ? 1 : -1;
      const strafeX = Math.max(
        24,
        Math.min(ARENA_WIDTH - WYVERN_W - 24, wCenterX - this.dFacing * (isP2 ? 142 : 128) - WYVERN_W / 2)
      );
      this.dX += (strafeX - this.dX) * Math.min(1, 4.4 * dt);
      this.dY += (138 + Math.sin(this.dGlideTime * 4.2) * 10 - this.dY) * Math.min(1, 5.0 * dt);
      this.dAiTimer -= dt;
      if (this.dAiTimer <= 0) {
        this.dAiState = isP2 ? 'p2_beam_sweep' : 'p1_beam_sweep';
        this.dAiTimer = isP2 ? 0.88 / spd : 0.48;
        this.dBeamHitDone = false;
        this.dBeamTickTimer = 0;
        this.dVx = -this.dFacing * (isP2 ? 84 * spd : 64);
        sound.playRealisticFireBreath(isP2);
        this.triggerDirectionalShake(this.dFacing, 0.2, isP2 ? 4.8 : 2.8, 0.45);
      }
    } else if (this.dAiState === 'p1_beam_sweep' || this.dAiState === 'p2_beam_sweep') {
      const isP2 = this.dAiState === 'p2_beam_sweep';
      this.dAiTimer -= dt;
      if (this.dBeamTickTimer > 0) this.dBeamTickTimer -= dt;
      const totalDur = isP2 ? 0.88 / spd : 0.48;
      const progress = 1 - Math.max(0, this.dAiTimer) / totalDur;
      // Strafe horizontally & weave altitude while sweeping fire breath
      this.dX += (this.dVx + Math.sin(progress * Math.PI * 2) * 35) * dt;
      this.dY += (140 + Math.sin(progress * Math.PI * 2) * 14 - this.dY) * Math.min(1, 4.5 * dt);
      this.dBeamCurrentAngle =
        this.dBeamStartAngle + (this.dBeamEndAngle - this.dBeamStartAngle) * progress;

      const mouth = this.getDragonMouthOrChestPos();
      const beamLen = isP2 ? 415 : 220;
      const beamHitRadius = isP2 ? 27 : 11;
      const endX = mouth.x + Math.cos(this.dBeamCurrentAngle) * beamLen;
      const endY = mouth.y + Math.sin(this.dBeamCurrentAngle) * beamLen;

      if (Math.random() < (isP2 ? 0.88 : 0.6)) {
        const distAlong = 30 + Math.random() * (beamLen - 40);
        const jitter = (Math.random() - 0.5) * (isP2 ? 36 : 10);
        this.pushParticle({
          x: mouth.x + Math.cos(this.dBeamCurrentAngle) * distAlong,
          y: mouth.y + Math.sin(this.dBeamCurrentAngle) * distAlong + jitter,
          vx: Math.cos(this.dBeamCurrentAngle) * 52 + (Math.random() - 0.5) * 26,
          vy: -22 - Math.random() * 24,
          life: 0.2,
          maxLife: 0.2,
          color: isP2
            ? Math.random() < 0.5
              ? '#FEF08A'
              : '#F97316'
            : Math.random() < 0.5
              ? '#75f5ff'
              : '#fff5d6',
          size: isP2 ? 2 : 1,
          gravity: -16,
        });
      }

      if (isP2) {
        this.dFlameDropAccum += dt;
        if (this.dFlameDropAccum >= 0.13) {
          this.dFlameDropAccum = 0;
          const fx = Math.max(28, Math.min(ARENA_WIDTH - 48, mouth.x + Math.cos(this.dBeamCurrentAngle) * 145));
          this.spawnFlamePatch(fx, getBaseFloorYAt(fx), 26);
        }
      }

      const wCx = this.wX + 16;
      const wCy = this.wY + 13;
      if (this.pointToSegmentDist(wCx, wCy, mouth.x, mouth.y, endX, endY) <= beamHitRadius) {
        if (isP2) {
          if (this.dBeamTickTimer <= 0) {
            this.dBeamTickTimer = 0.23 / spd;
            this.damageWarrior(bossScale(24), this.dFacing, false, 0.22);
          }
        } else if (!this.dBeamHitDone) {
          this.dBeamHitDone = true;
          this.damageWarrior(28, this.dFacing, false);
        }
      }

      if (this.dAiTimer <= 0) {
        this.finishOrChainMove(isP2 ? 0.54 : 0.62, true);
      }

    // --- PHASE 2 UNIQUE MOVES ---
    } else if (this.dAiState === 'p2_combo_windup') {
      // 1) Roll-Catch Claw Combo (Fast -> Fast -> Delayed Heavy Crush)
      this.dFacing = dx >= 0 ? 1 : -1;
      const chaseX = Math.max(24, Math.min(ARENA_WIDTH - WYVERN_W - 24, wCenterX - this.dFacing * 54 - WYVERN_W / 2));
      this.dX += (chaseX - this.dX) * Math.min(1, 7.5 * dt);
      this.dY += (Math.min(198, this.wY - 10) - this.dY) * Math.min(1, 7.5 * dt);
      this.dAiTimer -= dt;
      if (this.dAiTimer <= 0) {
        this.dAiState = 'p2_combo_strike';
        this.dAiTimer = this.dComboHitIndex === 2 ? 0.24 : 0.16;
        this.dComboHitDone = false;
        this.dVx = this.dFacing * (this.dComboHitIndex === 2 ? 260 : 210);
        sound.playDragonSnarl(true);
      }
    } else if (this.dAiState === 'p2_combo_strike') {
      this.dX += this.dVx * dt;
      this.dVx *= Math.pow(0.08, dt);
      this.dAiTimer -= dt;
      this.emitTrailGhost(true);
      if (!this.dComboHitDone) {
        const hitBox: Box = {
          x: this.dFacing === 1 ? core.x - 4 : core.x - 46,
          y: core.y - 10,
          w: 50,
          h: 38,
        };
        const wBox: Box = this.getWarriorHurtbox();
        if (this.boxesOverlap(hitBox, wBox)) {
          this.dComboHitDone = true;
          const base = this.dComboHitIndex === 2 ? 44 : this.dComboHitIndex === 1 ? 30 : 28;
          this.damageWarrior(bossScale(base), this.dFacing, true);
        }
      }
      if (this.dAiTimer <= 0) {
        if (this.dComboHitIndex === 2) {
          this.shockwaves.push({
            x: core.x + this.dFacing * 20,
            y: getBaseFloorYAt(core.x),
            radius: 6,
            maxRadius: 42,
            life: 0.22,
            maxLife: 0.22,
            color: '#F97316',
          });
          this.finishOrChainMove(0.54, true);
        } else {
          this.dComboHitIndex += 1;
          this.dAiState = 'p2_combo_windup';
          // 3rd hit is intentionally delayed (0.56s) to roll-catch panic dodges!
          this.dAiTimer = (this.dComboHitIndex === 2 ? 0.56 : 0.2) / spd;
          sound.playWyvernTelegraph(this.dComboHitIndex === 2 ? 'tail' : 'swoop', true);
        }
      }
    } else if (this.dAiState === 'p2_feint_blink') {
      // 3) Feint Dive -> Blink Ambush (glides back/up while priming blink)
      this.dFacing = dx >= 0 ? 1 : -1;
      this.dX -= this.dFacing * 65 * dt;
      this.dY += (104 + Math.sin(this.dGlideTime * 6) * 8 - this.dY) * Math.min(1, 6.5 * dt);
      this.dAiTimer -= dt;
      if (this.dAiTimer <= 0) {
        this.dAiState = 'blink_fade';
        this.dAiTimer = 0.18 / spd;
        const behindOffset = this.wFacing === 1 ? -76 : 76;
        let bx = wCenterX + behindOffset - WYVERN_W / 2;
        if (bx < 24 || bx > ARENA_WIDTH - WYVERN_W - 24) {
          bx = wCenterX - behindOffset - WYVERN_W / 2;
        }
        this.dBlinkTargetX = Math.max(24, Math.min(ARENA_WIDTH - WYVERN_W - 24, bx));
        this.dBlinkTargetY = Math.min(198, Math.max(105, this.wY - 12));
        sound.playWyvernTelegraph('blink', true);
        this.spawnInfernalBurst(core.x, core.y, 16);
      }
    } else if (this.dAiState === 'blink_fade') {
      this.dAiTimer -= dt;
      if (this.dAiTimer <= 0) {
        this.dX = this.dBlinkTargetX;
        this.dY = this.dBlinkTargetY;
        const newCore = this.getDragonCoreCenter();
        this.dFacing = wCenterX >= newCore.x ? 1 : -1;
        this.dFlankSide = newCore.x >= wCenterX ? 1 : -1;
        this.spawnInfernalBurst(newCore.x, newCore.y, 18);
        this.shockwaves.push({
          x: newCore.x,
          y: newCore.y,
          radius: 6,
          maxRadius: 38,
          life: 0.2,
          maxLife: 0.2,
          color: '#F97316',
        });
        this.dAiState = this.dBlinkAfterMove;
        if (this.dBlinkAfterMove === 'reposition_glide') {
          this.dAiTimer = (this.lastDanceMode ? 0.22 : 0.3) / spd;
          this.dVx = 0;
        } else {
          this.dAiTimer = 0.24 / spd;
          this.dSwoopHitDone = false;
          this.dVx = this.dFacing * (this.lastDanceMode ? 340 : 270);
          sound.playDragonSnarl(true);
        }
      }
    } else if (this.dAiState === 'p2_blink_ambush') {
      this.dX += this.dVx * dt;
      this.dVx *= Math.pow(0.15, dt);
      this.dAiTimer -= dt;
      this.emitTrailGhost(true);
      if (!this.dSwoopHitDone) {
        const wBox: Box = this.getWarriorHurtbox();
        if (this.boxesOverlap(wBox, this.getDragonBodyAttackHitbox())) {
          this.dSwoopHitDone = true;
          this.damageWarrior(bossScale(38), this.dFacing, true);
        }
      }
      if (this.dAiTimer <= 0) this.finishOrChainMove(0.32, false);
    } else if (this.dAiState === 'p2_meteor_barrage') {
      // 4) Magma Meteor Barrage — strafes swiftly overhead along a figure-8 arc while firing
      this.dFacing = dx >= 0 ? 1 : -1;
      const swayX = Math.sin(this.dGlideTime * 4.4) * 58;
      this.dY += (90 + Math.cos(this.dGlideTime * 5.2) * 14 - this.dY) * Math.min(1, 5.6 * dt);
      const centerLead = Math.max(
        34,
        Math.min(ARENA_WIDTH - WYVERN_W - 34, wCenterX + this.dFlankSide * 118 + swayX - WYVERN_W / 2)
      );
      this.dX += (centerLead - this.dX) * Math.min(1, 4.8 * dt);
      if (this.dAiTimer > 0) {
        this.dAiTimer -= dt;
      } else {
        this.dMeteorTimer -= dt;
        if (this.dMeteorTimer <= 0 && this.dMeteorRemaining > 0) {
          this.dMeteorRemaining -= 1;
          this.dMeteorTimer = 0.13 / spd;
          sound.playRealisticFireBreath(true);
          const mouth = this.getDragonMouthOrChestPos();
          const targetX = wCenterX + (Math.random() - 0.5) * 140;
          const ang = Math.atan2(this.wY + 18 - mouth.y, targetX - mouth.x);
          const speed = (this.lastDanceMode ? 255 : 225) + Math.random() * 55;
          this.shards.push({
            x: mouth.x,
            y: mouth.y,
            vx: Math.cos(ang) * speed,
            vy: Math.sin(ang) * speed,
            life: 2.8,
            reflected: false,
            fiery: true,
          });
        }
        if (this.dMeteorRemaining <= 0) this.finishOrChainMove(0.3, false);
      }
    } else if (this.dAiState === 'p2_tail_windup') {
      // 5) Molten Tail Double-Whip (snap + arcing flame wave)
      this.dFacing = dx >= 0 ? 1 : -1;
      const whipX = Math.max(24, Math.min(ARENA_WIDTH - WYVERN_W - 24, wCenterX - this.dFacing * 52 - WYVERN_W / 2));
      this.dX += (whipX + Math.sin(this.dGlideTime * 6) * 8 - this.dX) * Math.min(1, 6.4 * dt);
      this.dY += (Math.min(202, this.wY - 12) - this.dY) * Math.min(1, 6.4 * dt);
      this.dAiTimer -= dt;
      if (this.dAiTimer <= 0) {
        this.dAiState = 'p2_tail_double';
        this.dAiTimer = 0.28;
        this.dTailHitDone = false;
        this.dVx = this.dFacing * 185;
        sound.playDragonSnarl(true);
        this.triggerDirectionalShake(this.dFacing, 0, 3.6, 0.16);
        this.bossWaves.push({
          x: core.x + this.dFacing * 18,
          y: this.wY + 12,
          vx: this.dFacing * 270,
          life: 1.4,
          fiery: true,
        });
      }
    } else if (this.dAiState === 'p2_tail_double') {
      this.dX += this.dVx * dt;
      this.dVx *= Math.pow(0.16, dt);
      this.dAiTimer -= dt;
      if (!this.dTailHitDone && this.dAiTimer <= 0.24) {
        const whipBox: Box = { x: this.dFacing === 1 ? core.x - 4 : core.x - 60, y: core.y - 12, w: 64, h: 36 };
        const wBox: Box = this.getWarriorHurtbox();
        if (this.boxesOverlap(whipBox, wBox)) {
          this.dTailHitDone = true;
          this.damageWarrior(bossScale(34), this.dFacing, true);
        }
      }
      if (this.dAiTimer <= 0) this.finishOrChainMove(0.28, false);
    } else if (this.dAiState === 'p2_slam_rise') {
      // 6) Infernal Slam & Erupting Flame Pillars
      this.dFacing = dx >= 0 ? 1 : -1;
      const targetHoverX = Math.max(24, Math.min(ARENA_WIDTH - WYVERN_W - 24, wCenterX - WYVERN_W / 2));
      this.dX += (targetHoverX - this.dX) * Math.min(1, 7.2 * dt);
      this.dY += (88 - this.dY) * Math.min(1, 7.2 * dt);
      this.dAiTimer -= dt;
      if (this.dAiTimer <= 0) {
        this.dAiState = 'p2_slam_drop';
        this.dAiTimer = 0.52;
        this.dVy = 460;
        this.dSwoopHitDone = false;
        sound.playDragonSnarl(true);
      }
    } else if (this.dAiState === 'p2_slam_drop') {
      this.dY += this.dVy * dt;
      this.dAiTimer -= dt;
      this.emitTrailGhost(true);
      if (!this.dSwoopHitDone) {
        const wBox: Box = this.getWarriorHurtbox();
        if (this.boxesOverlap(wBox, this.getDragonBodyAttackHitbox())) {
          this.dSwoopHitDone = true;
          this.damageWarrior(bossScale(38), this.dFacing, true);
        }
      }
      if (this.dY >= groundTop) {
        this.dY = groundTop;
        this.dVy = -155;
        this.dReboundTimer = 0.22;
        sound.playGroundCrash();
        this.triggerDirectionalShake(0, 1, 6.2, 0.32);
        this.shockwaves.push({
          x: core.x,
          y: floorHere,
          radius: 10,
          maxRadius: 88,
          life: 0.3,
          maxLife: 0.3,
          color: '#F97316',
        });
        this.spawnInfernalBurst(core.x, floorHere - 4, 22);
        // Spawn 3 delayed Flame Pillars under player & flanks!
        for (const offset of [-68, 0, 68]) {
          const px = Math.max(36, Math.min(ARENA_WIDTH - 36, wCenterX + offset));
          this.flamePillars.push({
            x: px,
            y: getBaseFloorYAt(px),
            warnTimer: 0.56,
            activeTimer: 0.45,
            hitDone: false,
          });
        }
        // Fair low-altitude rebound punish window (0.56s)
        this.finishOrChainMove(0.56, true);
      } else if (this.dAiTimer <= 0) {
        this.finishOrChainMove(0.5, true);
      }
    } else if (this.dAiState === 'p2_vortex_pull') {
      // 7) Blazing Wing-Vortex & Lunging Bite (orbits gently while pulling inward)
      this.dFacing = dx >= 0 ? 1 : -1;
      const pullDriftX = Math.max(24, Math.min(ARENA_WIDTH - WYVERN_W - 24, wCenterX - this.dFacing * 115 - WYVERN_W / 2));
      this.dX += (pullDriftX - this.dX) * Math.min(1, 2.2 * dt);
      this.dY += (174 + Math.sin(this.dGlideTime * 6) * 8 - this.dY) * Math.min(1, 5.4 * dt);
      this.dAiTimer -= dt;
      // Pull warrior gently inward with fiery wind
      if (this.wRollTimer <= 0 && absDist > 34 && absDist < 240) {
        this.wVx += (core.x > wCenterX ? 1 : -1) * 320 * dt;
      }
      if (Math.random() < 0.75) {
        const ang = Math.random() * Math.PI * 2;
        const r = 44 + Math.random() * 54;
        this.pushParticle({
          x: core.x + Math.cos(ang) * r,
          y: core.y + Math.sin(ang) * r * 0.5,
          vx: -Math.cos(ang) * 95,
          vy: -Math.sin(ang) * 45,
          life: 0.24,
          maxLife: 0.24,
          color: Math.random() < 0.5 ? '#FDE047' : '#F97316',
          size: 2,
          gravity: 0,
        });
      }
      if (this.dAiTimer <= 0) {
        this.dAiState = 'p2_vortex_bite';
        this.dAiTimer = 0.28 / spd;
        this.dVx = this.dFacing * 330;
        this.dSwoopHitDone = false;
        sound.playDragonSnarl(true);
      }
    } else if (this.dAiState === 'p2_vortex_bite') {
      this.dX += this.dVx * dt;
      this.dVx *= Math.pow(0.12, dt);
      this.dAiTimer -= dt;
      this.emitTrailGhost(true);
      if (!this.dSwoopHitDone) {
        const wBox: Box = this.getWarriorHurtbox();
        if (this.boxesOverlap(wBox, this.getDragonBodyAttackHitbox())) {
          this.dSwoopHitDone = true;
          this.damageWarrior(bossScale(42), this.dFacing, true);
        }
      }
      if (this.dAiTimer <= 0) this.finishOrChainMove(0.52, true);
    } else if (this.dAiState === 'p2_ember_orbs') {
      // 8) Hovering Ember Trap Orbs — actively strafes laterally to flank
      this.dFacing = dx >= 0 ? 1 : -1;
      const flankX = Math.max(24, Math.min(ARENA_WIDTH - WYVERN_W - 24, wCenterX + this.dFlankSide * 135 - WYVERN_W / 2));
      this.dX += (flankX - this.dX) * Math.min(1, 4.8 * dt);
      this.dY += (134 + Math.sin(this.dGlideTime * 5) * 14 - this.dY) * Math.min(1, 5.2 * dt);
      this.dAiTimer -= dt;
      if (this.dAiTimer <= 0) this.finishOrChainMove(0.26, false);
    } else if (this.dAiState === 'p2_spiral_windup') {
      // 9) Criss-Cross Spiral Fire Charge (2 diagonal passes)
      this.dFacing = dx >= 0 ? 1 : -1;
      const leadX = Math.max(24, Math.min(ARENA_WIDTH - WYVERN_W - 24, wCenterX - this.dFacing * 135 - WYVERN_W / 2));
      this.dX += (leadX - this.dX) * Math.min(1, 5.5 * dt);
      this.dY += (104 - this.dY) * Math.min(1, 6.5 * dt);
      this.dAiTimer -= dt;
      if (this.dAiTimer <= 0) {
        this.dAiState = 'p2_spiral_charge';
        this.dAiTimer = 0.34 / spd;
        this.dSpiralHitDone = false;
        this.dVx = this.dFacing * 365;
        this.dVy = this.dSpiralPass === 0 ? 145 : -130;
        sound.playRealisticFireBreath(true);
      }
    } else if (this.dAiState === 'p2_spiral_charge') {
      this.dX += this.dVx * dt;
      this.dY += this.dVy * dt;
      this.dAiTimer -= dt;
      this.emitTrailGhost(true);
      if (Math.random() < 0.7) {
        this.spawnInfernalBurst(core.x, core.y, 1);
      }
      if (!this.dSpiralHitDone) {
        const wBox: Box = this.getWarriorHurtbox();
        if (this.boxesOverlap(wBox, this.getDragonBodyAttackHitbox())) {
          this.dSpiralHitDone = true;
          this.damageWarrior(bossScale(36), this.dFacing, true);
        }
      }
      if (this.dAiTimer <= 0) {
        if (this.dSpiralPass === 0) {
          this.dSpiralPass = 1;
          this.dSpiralHitDone = false;
          this.dFacing = wCenterX >= core.x ? 1 : -1;
          this.dVx = this.dFacing * 375;
          this.dVy = (this.wY - 12 - this.dY) * 2.5;
          this.dAiTimer = 0.34 / spd;
          sound.playDragonSnarl(true);
        } else {
          this.dVx *= 0.25;
          this.dFlankSide = core.x >= wCenterX ? 1 : -1;
          this.finishOrChainMove(0.3, false);
        }
      }
    } else if (this.dAiState === 'p2_roar_nova_windup') {
      // 10) Abyssal Roar & Expanding Fire Nova + Immediate Dash Follow-up
      this.dFacing = dx >= 0 ? 1 : -1;
      this.dX -= this.dFacing * 42 * dt;
      this.dY += (160 + Math.sin(this.dGlideTime * 7) * 6 - this.dY) * Math.min(1, 5.5 * dt);
      this.dAiTimer -= dt;
      if (this.dAiTimer <= 0) {
        sound.playInfernalExplosion();
        this.triggerDirectionalShake(0, 1, 6.8, 0.35);
        this.shockwaves.push({
          x: core.x,
          y: core.y,
          radius: 10,
          maxRadius: 126,
          life: 0.38,
          maxLife: 0.38,
          color: '#EF4444',
        });
        this.spawnInfernalBurst(core.x, core.y, 28);
        if (Math.hypot(wCenterX - core.x, this.wY + 12 - core.y) <= 108) {
          this.damageWarrior(bossScale(34), wCenterX >= core.x ? 1 : -1, true);
        }
        this.dAiState = 'p2_roar_nova_dash';
        this.dAiTimer = 0.32 / spd;
        this.dDashHitDone = false;
        this.dVx = this.dFacing * 340;
      }
    } else if (this.dAiState === 'p2_roar_nova_dash') {
      this.dX += this.dVx * dt;
      this.dAiTimer -= dt;
      this.emitTrailGhost(true);
      if (!this.dDashHitDone) {
        const wBox: Box = this.getWarriorHurtbox();
        if (this.boxesOverlap(wBox, this.getDragonBodyAttackHitbox())) {
          this.dDashHitDone = true;
          this.damageWarrior(bossScale(34), this.dFacing, true);
        }
      }
      if (this.dAiTimer <= 0) {
        this.dVx *= 0.25;
        this.finishOrChainMove(0.52, true);
      }

    // --- APEX "THE LAST DANCE" OVERDRIVE MOVES (11–20) ---
    } else if (this.dAiState === 'ld_triple_blink_windup') {
      // 11) Triple Blink-Slash Blitz
      this.dFacing = dx >= 0 ? 1 : -1;
      this.dAiTimer -= dt;
      if (this.dAiTimer <= 0) {
        const side = this.dComboHitIndex % 2 === 0 ? -1 : 1;
        const bx = wCenterX + side * 66 - WYVERN_W / 2;
        this.dBlinkTargetX = Math.max(24, Math.min(ARENA_WIDTH - WYVERN_W - 24, bx));
        this.dBlinkTargetY = Math.min(198, Math.max(106, this.wY - 12));
        this.dAiState = 'blink_fade';
        this.dAiTimer = 0.12 / spd;
        this.dBlinkAfterMove = 'ld_triple_blink_slash';
        sound.playWyvernTelegraph('blink', true);
        this.spawnInfernalBurst(core.x, core.y, 14);
      }
    } else if (this.dAiState === 'ld_triple_blink_slash') {
      this.dX += this.dVx * dt;
      this.dVx *= Math.pow(0.14, dt);
      this.dAiTimer -= dt;
      this.emitTrailGhost(true);
      if (!this.dSwoopHitDone) {
        const wBox: Box = this.getWarriorHurtbox();
        if (this.boxesOverlap(wBox, this.getDragonBodyAttackHitbox())) {
          this.dSwoopHitDone = true;
          this.damageWarrior(bossScale(30), this.dFacing, true);
        }
      }
      if (this.dAiTimer <= 0) {
        if (this.dComboHitIndex < 2) {
          this.dComboHitIndex += 1;
          this.dAiState = 'ld_triple_blink_windup';
          this.dAiTimer = 0.14 / spd;
        } else {
          this.finishOrChainMove(0.5, true);
        }
      }
    } else if (this.dAiState === 'ld_xbeam_windup') {
      // 12) Intersecting X-Beam Inferno (strafing laterally while charging)
      this.dFacing = dx >= 0 ? 1 : -1;
      const strafeX = Math.max(
        28,
        Math.min(ARENA_WIDTH - WYVERN_W - 28, wCenterX + this.dFlankSide * 138 - WYVERN_W / 2)
      );
      this.dX += (strafeX - this.dX) * Math.min(1, 5.2 * dt);
      this.dY += (120 + Math.sin(this.dGlideTime * 5) * 10 - this.dY) * Math.min(1, 5.5 * dt);
      this.dAiTimer -= dt;
      if (this.dAiTimer <= 0) {
        this.dAiState = 'ld_xbeam_sweep';
        this.dAiTimer = 0.84 / spd;
        this.dBeamTickTimer = 0;
        this.dVx = -this.dFacing * 96 * spd;
        sound.playRealisticFireBreath(true);
        this.triggerDirectionalShake(this.dFacing, 0, 5.5, 0.45);
      }
    } else if (this.dAiState === 'ld_xbeam_sweep') {
      this.dAiTimer -= dt;
      if (this.dBeamTickTimer > 0) this.dBeamTickTimer -= dt;
      const total = 0.84 / spd;
      const p = 1 - Math.max(0, this.dAiTimer) / total;
      this.dX += (this.dVx + Math.sin(p * Math.PI * 2) * 42) * dt;
      this.dY += (122 + Math.sin(p * Math.PI * 2) * 14 - this.dY) * Math.min(1, 5 * dt);
      this.dBeamCurrentAngle = this.dBeamStartAngle + (this.dBeamEndAngle - this.dBeamStartAngle) * p;
      this.ldXBeamAngle2 = this.ldXBeamStart2 + (this.ldXBeamEnd2 - this.ldXBeamStart2) * p;

      const mouth = this.getDragonMouthOrChestPos();
      const len = 420;
      const end1X = mouth.x + Math.cos(this.dBeamCurrentAngle) * len;
      const end1Y = mouth.y + Math.sin(this.dBeamCurrentAngle) * len;
      const end2X = mouth.x + Math.cos(this.ldXBeamAngle2) * len;
      const end2Y = mouth.y + Math.sin(this.ldXBeamAngle2) * len;

      const wCx = this.wX + 16;
      const wCy = this.wY + 13;
      const hit1 = this.pointToSegmentDist(wCx, wCy, mouth.x, mouth.y, end1X, end1Y) <= 18;
      const hit2 = this.pointToSegmentDist(wCx, wCy, mouth.x, mouth.y, end2X, end2Y) <= 18;
      if ((hit1 || hit2) && this.dBeamTickTimer <= 0) {
        this.dBeamTickTimer = 0.24 / spd;
        this.damageWarrior(bossScale(24), this.dFacing, false, 0.22);
      }
      if (this.dAiTimer <= 0) this.finishOrChainMove(0.5, true);
    } else if (this.dAiState === 'ld_skyfall_rise') {
      // 13) Sky-Fall Meteor Cataclysm
      this.dY -= 380 * dt;
      this.dX += (this.ldSkyTargetX - WYVERN_W / 2 - this.dX) * Math.min(1, 6.5 * dt);
      this.dAiTimer -= dt;
      this.emitTrailGhost(true);
      if (this.dAiTimer <= 0) {
        this.dAiState = 'ld_skyfall_crash';
        this.dAiTimer = 0.72;
        this.dVy = 540;
        this.dSwoopHitDone = false;
        sound.playDragonFuriousRoar();
      }
    } else if (this.dAiState === 'ld_skyfall_crash') {
      this.dY += this.dVy * dt;
      this.dAiTimer -= dt;
      this.emitTrailGhost(true);
      if (!this.dSwoopHitDone) {
        const wBox: Box = this.getWarriorHurtbox();
        if (this.boxesOverlap(wBox, this.getDragonBodyAttackHitbox())) {
          this.dSwoopHitDone = true;
          this.damageWarrior(bossScale(40), wCenterX >= core.x ? 1 : -1, true);
        }
      }
      if (this.dY >= groundTop) {
        this.dY = groundTop;
        this.dVy = -165;
        this.dReboundTimer = 0.22;
        sound.playInfernalExplosion();
        this.triggerDirectionalShake(0, 1, 9.4, 0.45);
        this.shockwaves.push({
          x: core.x,
          y: floorHere,
          radius: 12,
          maxRadius: 155,
          life: 0.42,
          maxLife: 0.42,
          color: '#FACC15',
        });
        this.spawnInfernalBurst(core.x, floorHere - 6, 38);
        // Twin opposing tall magma shockwave walls racing outward across the arena!
        this.bossWaves.push(
          { x: core.x - 18, y: floorHere, vx: -255 * spd, life: 1.8, fiery: true, tall: true },
          { x: core.x + 18, y: floorHere, vx: 255 * spd, life: 1.8, fiery: true, tall: true }
        );
        this.finishOrChainMove(0.54, true);
      } else if (this.dAiTimer <= 0) {
        this.finishOrChainMove(0.5, true);
      }
    } else if (this.dAiState === 'ld_tailsaw_windup') {
      // 14) 360° Aerial Tail-Flame Saw
      this.dFacing = dx >= 0 ? 1 : -1;
      const flankX = Math.max(24, Math.min(ARENA_WIDTH - WYVERN_W - 24, wCenterX + this.dFlankSide * 86 - WYVERN_W / 2));
      this.dX += (flankX - this.dX) * Math.min(1, 6.2 * dt);
      this.dY += (Math.min(185, this.wY - 12) - this.dY) * Math.min(1, 6.5 * dt);
      this.dAiTimer -= dt;
      if (this.dAiTimer <= 0) {
        this.dAiState = 'ld_tailsaw_spin';
        this.dAiTimer = 0.92 / spd;
        this.ldSawSpinAccum = 0;
        this.dTailHitDone = false;
        sound.playVortexSpin();
      }
    } else if (this.dAiState === 'ld_tailsaw_spin') {
      this.dAiTimer -= dt;
      this.dX += Math.sign(dx || 1) * 145 * spd * dt;
      this.dY += (Math.min(186, this.wY - 10) - this.dY) * Math.min(1, 4.5 * dt);
      this.emitTrailGhost(true);
      this.ldSawSpinAccum += dt;
      if (this.ldSawSpinAccum >= 0.11 / spd) {
        this.ldSawSpinAccum = 0;
        const spinAng = this.elapsed * 16;
        this.shards.push({
          x: core.x,
          y: core.y,
          vx: Math.cos(spinAng) * 215,
          vy: Math.sin(spinAng) * 215,
          life: 2.0,
          reflected: false,
          fiery: true,
        });
      }
      if (!this.dTailHitDone) {
        const wBox: Box = this.getWarriorHurtbox();
        if (this.boxesOverlap(wBox, this.getDragonBodyAttackHitbox())) {
          this.dTailHitDone = true;
          this.damageWarrior(bossScale(32), this.dFacing, true);
        }
      }
      if (this.dAiTimer <= 0) this.finishOrChainMove(0.24, false);
    } else if (this.dAiState === 'ld_fake_stagger') {
      // 15) Fake-Stagger Bait Counter (sways slightly while baiting)
      this.dFacing = dx >= 0 ? 1 : -1;
      this.dX += Math.sin(this.elapsed * 9) * 26 * dt;
      this.dY += (Math.min(groundTop - 8, 202) - this.dY) * Math.min(1, 6.5 * dt);
      this.dAiTimer -= dt;
      if (this.dAiTimer <= 0) {
        this.dAiState = 'ld_bait_uppercut';
        this.dAiTimer = 0.28 / spd;
        this.dDashHitDone = false;
        this.dVx = this.dFacing * 360;
        this.dVy = -195;
        sound.playDragonScreech(true);
        this.spawnInfernalBurst(core.x, core.y, 18);
      }
    } else if (this.dAiState === 'ld_bait_uppercut') {
      this.dX += this.dVx * dt;
      this.dY += this.dVy * dt;
      this.dAiTimer -= dt;
      this.emitTrailGhost(true);
      if (!this.dDashHitDone) {
        const wBox: Box = this.getWarriorHurtbox();
        if (this.boxesOverlap(wBox, this.getDragonBodyAttackHitbox())) {
          this.dDashHitDone = true;
          this.damageWarrior(bossScale(38), this.dFacing, true);
        }
      }
      if (this.dAiTimer <= 0) {
        this.dVx *= 0.25;
        this.dVy = -45;
        this.finishOrChainMove(0.5, true);
      }
    } else if (this.dAiState === 'ld_wingclap_windup') {
      // 16) Twin Magma Wing-Clap
      this.dFacing = dx >= 0 ? 1 : -1;
      const clapTargetX = Math.max(120, Math.min(ARENA_WIDTH - 120, wCenterX)) - WYVERN_W / 2;
      this.dX += (clapTargetX - this.dX) * Math.min(1, 5.5 * dt);
      this.dY += (184 - this.dY) * Math.min(1, 5.5 * dt);
      this.dAiTimer -= dt;
      if (this.dAiTimer <= 0) {
        this.dAiState = 'ld_wingclap_slam';
        this.dAiTimer = 0.34 / spd;
        this.dVy = -95;
        sound.playWingClapBoom();
        this.triggerDirectionalShake(0, 1, 7.6, 0.34);
        const fY = getBaseFloorYAt(core.x);
        this.shockwaves.push({
          x: core.x,
          y: core.y,
          radius: 10,
          maxRadius: 112,
          life: 0.34,
          maxLife: 0.34,
          color: '#F97316',
        });
        const leftWaveX = Math.max(42, core.x - 240);
        const rightWaveX = Math.min(ARENA_WIDTH - 42, core.x + 240);
        this.bossWaves.push(
          { x: leftWaveX, y: getBaseFloorYAt(leftWaveX), vx: 235 * spd, life: 1.8, fiery: true, tall: true },
          { x: rightWaveX, y: getBaseFloorYAt(rightWaveX), vx: -235 * spd, life: 1.8, fiery: true, tall: true }
        );
        this.spawnInfernalBurst(core.x, fY - 14, 24);
      }
    } else if (this.dAiState === 'ld_wingclap_slam') {
      this.dY += this.dVy * dt;
      this.dVy *= Math.pow(0.15, dt);
      this.dAiTimer -= dt;
      if (this.dAiTimer <= 0) this.finishOrChainMove(0.24, false);
    } else if (this.dAiState === 'ld_triswoop_windup') {
      // 17) Relentless 3-Swoop Dive Chain
      this.dFacing = dx >= 0 ? 1 : -1;
      this.dY += (92 - this.dY) * Math.min(1, 7.2 * dt);
      const leadX = Math.max(20, Math.min(ARENA_WIDTH - WYVERN_W - 20, wCenterX - this.dFacing * 118 - WYVERN_W / 2));
      this.dX += (leadX - this.dX) * Math.min(1, 6.2 * dt);
      this.dAiTimer -= dt;
      if (this.dAiTimer <= 0) {
        this.dAiState = 'ld_triswoop_dive';
        this.dAiTimer = 0.36 / spd;
        this.dSwoopHitDone = false;
        const swoopAngle = Math.atan2(this.wY + 8 - core.y, wCenterX - core.x);
        this.dVx = Math.cos(swoopAngle) * 395;
        this.dVy = Math.sin(swoopAngle) * 340;
        sound.playDragonSnarl(true);
      }
    } else if (this.dAiState === 'ld_triswoop_dive') {
      this.dX += this.dVx * dt;
      this.dY += this.dVy * dt;
      this.dAiTimer -= dt;
      this.emitTrailGhost(true);
      if (!this.dSwoopHitDone) {
        const wBox: Box = this.getWarriorHurtbox();
        if (this.boxesOverlap(wBox, this.getDragonBodyAttackHitbox())) {
          this.dSwoopHitDone = true;
          this.damageWarrior(bossScale(30), this.dFacing, true);
        }
      }
      if (this.dAiTimer <= 0) {
        if (this.dComboHitIndex < 2) {
          this.dComboHitIndex += 1;
          this.dAiState = 'ld_triswoop_windup';
          this.dAiTimer = (this.dComboHitIndex === 2 ? 0.36 : 0.2) / spd;
          sound.playWyvernTelegraph('swoop', true);
        } else {
          this.dVx *= 0.25;
          this.dVy = -55;
          this.dFlankSide = core.x >= wCenterX ? 1 : -1;
          this.finishOrChainMove(0.5, true);
        }
      }
    } else if (this.dAiState === 'ld_matrix_windup') {
      // 18) Scorching Floor Eruption Matrix (strafes overhead)
      this.dFacing = dx >= 0 ? 1 : -1;
      const strafeX = Math.max(24, Math.min(ARENA_WIDTH - WYVERN_W - 24, wCenterX + this.dFlankSide * 130 - WYVERN_W / 2));
      this.dX += (strafeX - this.dX) * Math.min(1, 5.2 * dt);
      this.dY += (104 + Math.sin(this.dGlideTime * 5) * 10 - this.dY) * Math.min(1, 5.5 * dt);
      this.dAiTimer -= dt;
      if (this.dAiTimer <= 0) {
        this.dAiState = 'ld_matrix_hold';
        this.dAiTimer = 0.42 / spd;
      }
    } else if (this.dAiState === 'ld_matrix_hold') {
      this.dFacing = dx >= 0 ? 1 : -1;
      const strafeX = Math.max(24, Math.min(ARENA_WIDTH - WYVERN_W - 24, wCenterX - this.dFlankSide * 125 - WYVERN_W / 2));
      this.dX += (strafeX - this.dX) * Math.min(1, 4.2 * dt);
      this.dY += (118 + Math.cos(this.dGlideTime * 6) * 12 - this.dY) * Math.min(1, 5 * dt);
      this.dAiTimer -= dt;
      if (this.dAiTimer <= 0) this.finishOrChainMove(0.22, false);
    } else if (this.dAiState === 'ld_phoenix_swarm') {
      // 19) Homing Phoenix Ember Swarm — agile backward glide & altitude weave
      this.dFacing = dx >= 0 ? 1 : -1;
      const backX = Math.max(24, Math.min(ARENA_WIDTH - WYVERN_W - 24, wCenterX - this.dFacing * 158 - WYVERN_W / 2));
      this.dX += (backX - this.dX) * Math.min(1, 5.2 * dt);
      this.dY += (128 + Math.sin(this.dGlideTime * 6) * 14 - this.dY) * Math.min(1, 5.5 * dt);
      this.dAiTimer -= dt;
      if (this.dAiTimer <= 0) this.finishOrChainMove(0.2, false);
    } else if (this.dAiState === 'ld_finisher_roar') {
      // 20) Cataclysmic "Last Dance" Finisher Combo
      this.dFacing = dx >= 0 ? 1 : -1;
      this.dAiTimer -= dt;
      if (this.dAiTimer <= 0) {
        const behindOffset = this.wFacing === 1 ? -86 : 86;
        let bx = wCenterX + behindOffset - WYVERN_W / 2;
        if (bx < 24 || bx > ARENA_WIDTH - WYVERN_W - 24) bx = wCenterX - behindOffset - WYVERN_W / 2;
        this.dBlinkTargetX = Math.max(24, Math.min(ARENA_WIDTH - WYVERN_W - 24, bx));
        this.dBlinkTargetY = 144;
        this.dAiState = 'blink_fade';
        this.dAiTimer = 0.12 / spd;
        this.dBlinkAfterMove = 'ld_finisher_blink';
        sound.playWyvernTelegraph('blink', true);
      }
    } else if (this.dAiState === 'ld_finisher_blink') {
      // Prep sweeping breath immediately behind warrior
      this.dAiState = 'ld_finisher_breath';
      this.dAiTimer = 0.56 / spd;
      this.dBeamTickTimer = 0;
      const mouth = this.getDragonMouthOrChestPos();
      const baseAngle = Math.atan2(this.wY + 10 - mouth.y, wCenterX - mouth.x);
      this.dBeamStartAngle = baseAngle - 0.65;
      this.dBeamEndAngle = baseAngle + 0.72;
      this.dBeamCurrentAngle = this.dBeamStartAngle;
      sound.playRealisticFireBreath(true);
    } else if (this.dAiState === 'ld_finisher_breath') {
      this.dAiTimer -= dt;
      if (this.dBeamTickTimer > 0) this.dBeamTickTimer -= dt;
      const total = 0.56 / spd;
      const p = 1 - Math.max(0, this.dAiTimer) / total;
      this.dX -= this.dFacing * 48 * dt;
      this.dBeamCurrentAngle = this.dBeamStartAngle + (this.dBeamEndAngle - this.dBeamStartAngle) * p;
      const mouth = this.getDragonMouthOrChestPos();
      const endX = mouth.x + Math.cos(this.dBeamCurrentAngle) * 410;
      const endY = mouth.y + Math.sin(this.dBeamCurrentAngle) * 410;
      if (
        this.pointToSegmentDist(wCenterX, this.wY + 13, mouth.x, mouth.y, endX, endY) <= 22 &&
        this.dBeamTickTimer <= 0
      ) {
        this.dBeamTickTimer = 0.22 / spd;
        this.damageWarrior(bossScale(24), this.dFacing, false, 0.2);
      }
      if (this.dAiTimer <= 0) {
        this.dAiState = 'ld_finisher_tailslam';
        this.dAiTimer = 0.44 / spd;
        this.dTailHitDone = false;
        this.dVx = this.dFacing * 240;
        this.dVy = 320;
        sound.playWyvernTelegraph('tail', true);
      }
    } else if (this.dAiState === 'ld_finisher_tailslam') {
      this.dX += this.dVx * dt;
      this.dY += this.dVy * dt;
      this.dAiTimer -= dt;
      this.emitTrailGhost(true);
      if (!this.dTailHitDone) {
        const slamBox: Box = { x: core.x - 42, y: core.y - 14, w: 84, h: 48 };
        const wBox: Box = this.getWarriorHurtbox();
        if (this.boxesOverlap(slamBox, wBox)) {
          this.dTailHitDone = true;
          this.damageWarrior(bossScale(38), this.dFacing, true);
        }
      }
      if (this.dY >= groundTop || this.dAiTimer <= 0) {
        if (this.dY >= groundTop) this.dY = groundTop;
        this.dVx = 0;
        this.dVy = -160;
        this.dReboundTimer = 0.22;
        sound.playInfernalExplosion();
        this.triggerDirectionalShake(0, 1, 7.2, 0.32);
        this.spawnInfernalBurst(core.x, floorHere - 4, 24);
        this.spawnFlamePatch(core.x, floorHere, 36);
        this.finishOrChainMove(0.52, true);
      }
    } else if (this.dAiState === 'recover') {
      // Fair low-altitude punish window with smooth rebound & subtle lateral strafe (never frozen)
      this.dFacing = dx >= 0 ? 1 : -1;
      if (this.dReboundTimer > 0) {
        this.dY += this.dVy * dt;
        this.dVy *= Math.pow(0.08, dt);
      } else {
        const bob = Math.sin(this.dGlideTime * 4.5) * 6;
        const punishY = Math.min(groundTop - 16, 178) + bob;
        this.dY += (punishY - this.dY) * Math.min(1, 5.2 * dt);
      }
      const strafeX = this.dRecoverAnchorX + Math.sin(this.dGlideTime * 3.4) * 24;
      this.dX += (strafeX - this.dX) * Math.min(1, 4.2 * dt);
      this.dAiTimer -= dt;
      if (this.dAiTimer <= 0) {
        if (this.dQueuedChain) {
          const next = this.dQueuedChain;
          this.dQueuedChain = null;
          this.beginWyvernMove(next);
        } else {
          // Immediately lift off & flank to the opposite side instead of parking in idle hover!
          this.dFlankSide = Math.random() < 0.72 ? (core.x >= wCenterX ? -1 : 1) : this.dFlankSide;
          if (Math.random() < (this.lastDanceMode ? 0.55 : enraged ? 0.42 : 0.35)) {
            this.triggerWingVaultOrDash(false);
          } else {
            this.dAiState = 'reposition_glide';
            this.dAiTimer = enraged
              ? (this.lastDanceMode ? 0.16 : this.dFurious ? 0.22 : 0.28)
              : 0.34;
          }
        }
      }
    }

    this.dX = Math.max(16, Math.min(ARENA_WIDTH - WYVERN_W - 16, this.dX));
    if (this.dAiState !== 'ld_skyfall_rise' && this.dAiState !== 'ld_skyfall_crash') {
      this.dY = Math.max(62, Math.min(groundTop, this.dY));
    }
  }

  private emitTrailGhost(infernal: boolean): void {
    if (Math.floor(this.elapsed * 45) % 2 === 0) {
      this.wyvernTrails.push({
        x: this.dX,
        y: this.dY,
        facing: this.dFacing,
        infernal,
        life: 0.16,
        maxLife: 0.16,
      });
    }
  }

  private updateFlamePillars(dt: number): void {
    const wBox: Box = this.getWarriorHurtbox();
    const dmgScale = this.lastDanceMode ? 1.32 : this.dFurious ? 1.18 : 1.0;
    for (let i = this.flamePillars.length - 1; i >= 0; i--) {
      const fp = this.flamePillars[i];
      if (!fp) continue;
      if (fp.warnTimer > 0) {
        fp.warnTimer -= dt;
        if (fp.warnTimer <= 0) {
          sound.playFlamePillarErupt();
          this.triggerDirectionalShake(0, -1, 4.2, 0.2);
          this.spawnInfernalBurst(fp.x, fp.y - 24, 14);
        }
      } else {
        fp.activeTimer -= dt;
        if (!fp.hitDone) {
          const pBox: Box = { x: fp.x - 10, y: fp.y - 96, w: 20, h: 96 };
          if (this.boxesOverlap(pBox, wBox)) {
            fp.hitDone = true;
            this.damageWarrior(Math.round(34 * dmgScale), this.wX + 16 >= fp.x ? 1 : -1, false);
          }
        }
        if (fp.activeTimer <= 0 && this.flamePillars[i] === fp) {
          this.flamePillars.splice(i, 1);
        }
      }
    }
  }

  private updateEmberOrbs(dt: number): void {
    const dmgScale = this.lastDanceMode ? 1.32 : this.dFurious ? 1.18 : 1.0;
    for (let i = this.emberOrbs.length - 1; i >= 0; i--) {
      const orb = this.emberOrbs[i];
      if (!orb) continue;
      orb.fuse -= dt;
      orb.x += orb.vx * dt;
      orb.y += orb.vy * dt;
      if (orb.fuse <= 0) {
        this.emberOrbs.splice(i, 1);
        sound.playOrbDetonate();
        this.shockwaves.push({
          x: orb.x,
          y: orb.y,
          radius: 6,
          maxRadius: 42,
          life: 0.22,
          maxLife: 0.22,
          color: '#F97316',
        });
        this.spawnInfernalBurst(orb.x, orb.y, 16);
        if (Math.hypot(this.wX + 16 - orb.x, this.wY + 13 - orb.y) <= 38) {
          this.damageWarrior(Math.round(30 * dmgScale), this.wX + 16 >= orb.x ? 1 : -1, false);
        }
      }
    }
  }

  private updateBossWaves(dt: number): void {
    const wBox: Box = this.getWarriorHurtbox();
    const dmgScale = this.lastDanceMode ? 1.32 : this.dFurious ? 1.18 : 1.0;
    for (let i = this.bossWaves.length - 1; i >= 0; i--) {
      const bw = this.bossWaves[i];
      if (!bw) continue;
      bw.life -= dt;
      bw.x += bw.vx * dt;
      if (bw.life <= 0 || bw.x < -16 || bw.x > ARENA_WIDTH + 16) {
        this.bossWaves.splice(i, 1);
        continue;
      }
      if (bw.tall && Math.random() < 0.55) {
        this.pushParticle({
          x: bw.x + (Math.random() - 0.5) * 8,
          y: bw.y - Math.random() * 44,
          vx: -bw.vx * 0.12,
          vy: -20 - Math.random() * 18,
          life: 0.2,
          maxLife: 0.2,
          color: Math.random() < 0.5 ? '#FEF08A' : '#EF4444',
          size: 2,
          gravity: -10,
        });
      }
      const waveBox: Box = bw.tall
        ? { x: bw.x - 8, y: bw.y - 52, w: 16, h: 52 }
        : { x: bw.x - 5, y: bw.y - 11, w: 10, h: 22 };
      if (this.boxesOverlap(waveBox, wBox)) {
        const dir = bw.vx >= 0 ? 1 : -1;
        this.bossWaves.splice(i, 1);
        this.damageWarrior(Math.round((bw.tall ? 34 : 30) * dmgScale), dir, true);
      }
    }
  }

  private spawnFlamePatch(x: number, y: number, w: number): void {
    if (this.flamePatches.length >= 12) this.flamePatches.shift();
    this.flamePatches.push({ x, y, w, life: 3.4, maxLife: 3.4 });
  }

  private updateFlamePatches(dt: number): void {
    const wFeetX = this.wX + 16;
    const wFeetY = this.wY + WARRIOR_FEET_OFFSET;
    for (let i = this.flamePatches.length - 1; i >= 0; i--) {
      const fp = this.flamePatches[i];
      if (!fp) continue;
      fp.life -= dt;
      if (fp.life <= 0) {
        this.flamePatches.splice(i, 1);
        continue;
      }
      if (Math.random() < 0.28) {
        this.pushParticle({
          x: fp.x + (Math.random() - 0.5) * fp.w,
          y: fp.y - 2,
          vx: (Math.random() - 0.5) * 12,
          vy: -18 - Math.random() * 18,
          life: 0.24,
          maxLife: 0.24,
          color: Math.random() < 0.5 ? '#FEF08A' : '#F97316',
          size: 1,
          gravity: -8,
        });
      }
      if (
        this.flameBurnCooldown <= 0 &&
        this.wGrounded &&
        Math.abs(wFeetY - fp.y) <= 6 &&
        Math.abs(wFeetX - fp.x) <= fp.w / 2 + 4
      ) {
        this.flameBurnCooldown = 0.65;
        this.damageWarrior(14, wFeetX >= fp.x ? 1 : -1, false, 0.35);
      }
    }
  }

  private finishOrChainMove(recoverSec: number, isHeavyPunish = false): void {
    const core = this.getDragonCoreCenter();
    const wCenterX = this.wX + 16;
    const enraged = this.dPhase2Triggered;
    const spd = this.lastDanceMode ? 1.48 : this.dFurious ? 1.22 : 1.0;

    if (this.dQueuedChain && enraged) {
      const next = this.dQueuedChain;
      this.dQueuedChain = null;
      this.dAiState = 'reposition_glide';
      this.dAiTimer = this.lastDanceMode ? 0.14 : 0.18;
      this.dQueuedChain = next;
      return;
    }

    this.dQueuedChain = null;
    if (isHeavyPunish) {
      // Crisp 0.50–0.75s fair low-altitude punish opening after heavy attacks
      this.dAiState = 'recover';
      this.dAiTimer = Math.max(0.5, Math.min(0.76, recoverSec));
      this.dRecoverAnchorX = Math.max(24, Math.min(ARENA_WIDTH - WYVERN_W - 24, this.dX));
      return;
    }

    // Light/ranged moves transition directly into active flanking glide (zero dead idle pauses)
    this.dFlankSide = Math.random() < 0.65 ? (core.x >= wCenterX ? -1 : 1) : this.dFlankSide;
    this.dAiState = 'reposition_glide';
    this.dAiTimer = Math.max(0.16, Math.min(0.42, recoverSec / spd));
  }

  private pointToSegmentDist(
    px: number,
    py: number,
    x1: number,
    y1: number,
    x2: number,
    y2: number
  ): number {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const lenSq = dx * dx + dy * dy || 1;
    const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / lenSq));
    const projX = x1 + t * dx;
    const projY = y1 + t * dy;
    return Math.hypot(px - projX, py - projY);
  }

  private updateShards(dt: number): void {
    const wBox: Box = this.getWarriorHurtbox();
    const coreBox = this.getDragonCoreHurtbox();

    for (let i = this.shards.length - 1; i >= 0; i--) {
      const sh = this.shards[i];
      if (!sh) continue;
      if (!Number.isFinite(sh.x) || !Number.isFinite(sh.y) || !Number.isFinite(sh.vx) || !Number.isFinite(sh.vy)) {
        this.shards.splice(i, 1);
        continue;
      }
      sh.life -= dt;
      if (sh.homing && !sh.reflected) {
        const tx = this.wX + 16;
        const ty = this.wY + 12;
        const speed = Math.hypot(sh.vx, sh.vy) || 195;
        const curAng = Math.atan2(sh.vy, sh.vx);
        const wantAng = Math.atan2(ty - sh.y, tx - sh.x);
        const twoPi = Math.PI * 2;
        const diff = (((wantAng - curAng + Math.PI) % twoPi) + twoPi) % twoPi - Math.PI;
        const maxTurn = 2.6 * dt;
        const nextAng = curAng + Math.max(-maxTurn, Math.min(maxTurn, diff));
        sh.vx = Math.cos(nextAng) * speed;
        sh.vy = Math.sin(nextAng) * speed;
      }
      sh.x += sh.vx * dt;
      sh.y += sh.vy * dt;

      if (Math.random() < 0.65) {
        this.pushParticle({
          x: sh.x,
          y: sh.y + (Math.random() * 4 - 2),
          vx: -sh.vx * 0.14,
          vy: (Math.random() - 0.5) * 14,
          life: 0.14,
          maxLife: 0.14,
          color: sh.reflected
            ? '#ffd147'
            : sh.fiery
              ? Math.random() < 0.5
                ? '#FDE047'
                : '#F97316'
              : Math.random() < 0.5
                ? '#66F2FF'
                : '#7C3AED',
          size: 1,
          gravity: -10,
        });
      }

      const floorAtSh = getBaseFloorYAt(sh.x);
      if (sh.y >= floorAtSh - 2 && sh.vy > 0) {
        if (sh.fiery) {
          this.spawnInfernalBurst(sh.x, floorAtSh - 3, 6);
          this.spawnFlamePatch(sh.x, floorAtSh, 22);
        } else {
          this.spawnCrystalBurst(sh.x, floorAtSh - 3, 6);
        }
        this.shards.splice(i, 1);
        continue;
      }

      if (sh.life <= 0 || sh.x < -16 || sh.x > ARENA_WIDTH + 16 || sh.y > ARENA_HEIGHT + 10) {
        this.shards.splice(i, 1);
        continue;
      }

      if (sh.reflected) {
        const hitCore =
          sh.x - 4 < coreBox.x + coreBox.w &&
          sh.x + 4 > coreBox.x &&
          sh.y - 4 < coreBox.y + coreBox.h &&
          sh.y + 4 > coreBox.y;
        if (hitCore) {
          this.shards.splice(i, 1);
          this.applyDamageToDragon(26, true, sh.vx >= 0 ? 1 : -1, sh.x, sh.y, 'reflect');
        }
        continue;
      }

      const hitWarrior =
        sh.x - 4 < wBox.x + wBox.w &&
        sh.x + 4 > wBox.x &&
        sh.y - 4 < wBox.y + wBox.h &&
        sh.y + 4 > wBox.y;

      if (hitWarrior) {
        if (this.wParryTimer > 0) {
          sh.reflected = true;
          sh.vx = -sh.vx * 1.45;
          sh.vy = -sh.vy * 0.6;
          sh.life = 2.0;
          this.triggerParrySuccess(false);
        } else if (this.wInvulnTimer <= 0) {
          const dir = sh.vx >= 0 ? 1 : -1;
          this.shards.splice(i, 1);
          const shardScale = sh.fiery ? (this.lastDanceMode ? 1.32 : this.dFurious ? 1.18 : 1.0) : 1.0;
          this.damageWarrior(
            Math.round((sh.fiery ? 32 : 22) * shardScale),
            dir,
            false
          );
        }
      }
    }
  }

  private updateParticlesAndVfx(dt: number): void {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.life -= dt;
      if (pt.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      pt.vy += pt.gravity * dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;

      if (pt.splats && pt.vy > 0) {
        for (const plat of PLATFORMS) {
          if (pt.x >= plat.x && pt.x <= plat.x + plat.w && pt.y >= plat.y && pt.y <= plat.y + 6) {
            this.splats.push({
              x: Math.round(pt.x),
              y: plat.y,
              w: 2 + Math.floor(Math.random() * 3),
              color: pt.color,
              life: 2.2,
            });
            if (this.splats.length > 56) this.splats.shift();
            this.particles.splice(i, 1);
            break;
          }
        }
      }
    }

    for (let i = this.splats.length - 1; i >= 0; i--) {
      this.splats[i].life -= dt;
      if (this.splats[i].life <= 0) this.splats.splice(i, 1);
    }

    if (this.ghosts.length > 24) this.ghosts.splice(0, this.ghosts.length - 24);
    for (let i = this.ghosts.length - 1; i >= 0; i--) {
      this.ghosts[i].life -= dt;
      if (this.ghosts[i].life <= 0) this.ghosts.splice(i, 1);
    }

    if (this.wyvernTrails.length > 16) this.wyvernTrails.splice(0, this.wyvernTrails.length - 16);
    for (let i = this.wyvernTrails.length - 1; i >= 0; i--) {
      this.wyvernTrails[i].life -= dt;
      if (this.wyvernTrails[i].life <= 0) this.wyvernTrails.splice(i, 1);
    }

    if (this.shockwaves.length > 24) this.shockwaves.splice(0, this.shockwaves.length - 24);
    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const sw = this.shockwaves[i];
      sw.life -= dt;
      if (sw.life <= 0) {
        this.shockwaves.splice(i, 1);
        continue;
      }
      const p = 1 - sw.life / (sw.maxLife || 0.001);
      sw.radius = 6 + (sw.maxRadius - 6) * p;
    }

    if (this.floatingTexts.length > 24) this.floatingTexts.splice(0, this.floatingTexts.length - 24);
    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const ft = this.floatingTexts[i];
      ft.life -= dt;
      if (ft.life <= 0) {
        this.floatingTexts.splice(i, 1);
        continue;
      }
      ft.y += ft.vy * dt;
      ft.vy *= 0.92;
    }
  }

  private spawnWhiteRollPuff(x: number, y: number): void {
    for (let i = 0; i < 4; i++) {
      this.pushParticle({
        x: x + (Math.random() - 0.5) * 6,
        y: y + (Math.random() - 0.5) * 3,
        vx: -this.wFacing * (12 + Math.random() * 18),
        vy: -8 - Math.random() * 12,
        life: 0.22 + Math.random() * 0.1,
        maxLife: 0.32,
        color: i === 0 ? '#fff4d6' : '#c6d0ea',
        size: i % 2 === 0 ? 2 : 1,
        gravity: 24,
      });
    }
  }

  private spawnSlashParticles(x: number, y: number, isCrit: boolean): void {
    const count = isCrit ? 16 : 10;
    const colors = isCrit
      ? ['#ffd147', '#fff4d6', '#75f5ff', '#8a4cf0']
      : ['#75f5ff', '#fff4d6', '#b8a2db', '#e0ab6c'];
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = (isCrit ? 48 : 30) + Math.random() * 72;
      this.pushParticle({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 22,
        life: 0.22 + Math.random() * 0.22,
        maxLife: 0.44,
        color: colors[i % colors.length],
        size: isCrit && i % 3 === 0 ? 2 : 1,
        gravity: 210,
        splats: i % 2 === 0,
      });
    }
  }

  private spawnCrystalBurst(x: number, y: number, count: number): void {
    const colors = ['#75f5ff', '#1fb5e8', '#8a4cf0', '#fff7d6'];
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 28 + Math.random() * 76;
      this.pushParticle({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 18,
        life: 0.24 + Math.random() * 0.24,
        maxLife: 0.48,
        color: colors[i % colors.length],
        size: i % 2 === 0 ? 2 : 1,
        gravity: 165,
        splats: i % 3 === 0,
      });
    }
  }

  private spawnInfernalBurst(x: number, y: number, count: number): void {
    const colors = ['#ffe066', '#f26a21', '#d9264e', '#fff6d4'];
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 32 + Math.random() * 88;
      this.pushParticle({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 24,
        life: 0.26 + Math.random() * 0.24,
        maxLife: 0.5,
        color: colors[i % colors.length],
        size: i % 2 === 0 ? 2 : 1,
        gravity: 130,
        splats: i % 3 === 0,
      });
    }
  }

  private spawnHealParticles(x: number, y: number): void {
    const colors = ['#3ee09e', '#b3f7d8', '#fff5d6', '#72edb9'];
    for (let i = 0; i < 18; i++) {
      this.pushParticle({
        x: x + (Math.random() * 20 - 10),
        y: y + (Math.random() * 12 - 4),
        vx: (Math.random() - 0.5) * 14,
        vy: -28 - Math.random() * 32,
        life: 0.4 + Math.random() * 0.25,
        maxLife: 0.65,
        color: colors[i % colors.length],
        size: i % 3 === 0 ? 2 : 1,
        gravity: -12,
      });
    }
  }

  private spawnDustBurst(x: number, y: number, tint: string): void {
    for (let i = 0; i < 10; i++) {
      this.pushParticle({
        x: x + (Math.random() * 16 - 8),
        y: y - Math.random() * 3,
        vx: (Math.random() - 0.5) * 42,
        vy: -12 - Math.random() * 22,
        life: 0.24 + Math.random() * 0.16,
        maxLife: 0.4,
        color: i % 2 === 0 ? '#b7c2df' : tint,
        size: 2,
        gravity: 50,
      });
    }
  }

  private spawnFloatingText(
    x: number,
    y: number,
    text: string,
    color: string,
    scale = 2
  ): void {
    this.floatingTexts.push({
      x,
      y,
      vy: scale > 2 ? -44 : -36,
      text,
      color,
      scale,
      life: 0.85,
    });
  }

  private drawPixelBeam(
    ctx: CanvasRenderingContext2D,
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    thickness: number,
    color: string
  ): void {
    if (
      !Number.isFinite(x1) ||
      !Number.isFinite(y1) ||
      !Number.isFinite(x2) ||
      !Number.isFinite(y2)
    ) {
      return;
    }
    const ix1 = Math.round(x1);
    const iy1 = Math.round(y1);
    const ix2 = Math.round(x2);
    const iy2 = Math.round(y2);
    const dx = ix2 - ix1;
    const dy = iy2 - iy1;
    const steps = Math.min(600, Math.max(Math.abs(dx), Math.abs(dy), 1));
    const t = Math.max(1, Math.min(32, Math.round(thickness)));
    const half = Math.floor(t / 2);
    ctx.fillStyle = color;

    for (let i = 0; i <= steps; i++) {
      const px = Math.round(ix1 + (dx * i) / steps);
      const py = Math.round(iy1 + (dy * i) / steps);
      ctx.fillRect(px - half, py - half, t, t);
    }
  }

  private drawPixelRing(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    radius: number,
    thickness: number,
    color: string
  ): void {
    if (!Number.isFinite(cx) || !Number.isFinite(cy) || !Number.isFinite(radius)) {
      return;
    }
    const icx = Math.round(cx);
    const icy = Math.round(cy);
    const r = Math.max(2, Math.min(260, Math.round(radius)));
    const t = Math.max(1, Math.min(8, Math.round(thickness)));
    ctx.fillStyle = color;

    let x = r;
    let y = 0;
    let err = 1 - x;
    let guard = 0;
    while (x >= y && guard < 512) {
      guard++;
      ctx.fillRect(icx + x, icy + y, t, t);
      ctx.fillRect(icx + y, icy + x, t, t);
      ctx.fillRect(icx - y, icy + x, t, t);
      ctx.fillRect(icx - x, icy + y, t, t);
      ctx.fillRect(icx - x, icy - y, t, t);
      ctx.fillRect(icx - y, icy - x, t, t);
      ctx.fillRect(icx + y, icy - x, t, t);
      ctx.fillRect(icx + x, icy - y, t, t);
      y++;
      if (err < 0) {
        err += 2 * y + 1;
      } else {
        x--;
        err += 2 * (y - x + 1);
      }
    }
  }

  private render(): void {
    const ctx = this.ctx;
    // Reset full canvas compositing state every frame to prevent any Stage 1 jump visual leaks
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    ctx.shadowBlur = 0;
    ctx.filter = 'none';
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);

    let shakeX = 0;
    let shakeY = 0;
    if (this.shakeTimer > 0 && this.screenShakeScale > 0) {
      const mag = this.shakeMagnitude * this.screenShakeScale * (this.shakeTimer / 0.22);
      const jitter = Math.random() * 2 - 1;
      shakeX = Math.round(jitter * mag + this.shakeDirX * mag * 0.45);
      shakeY = Math.round((Math.random() * 2 - 1) * mag + this.shakeDirY * mag * 0.45);
    }

    const cx = Math.round(this.camX) - shakeX;
    const cy = Math.round(this.camY) - shakeY;

    // 1. Crisp 1:1 576x324 nearest-neighbor world & character pass (zero mixels!)
    this.drawMistyForestBackdrop(ctx, cx, cy);

    ctx.save();
    ctx.translate(-cx, -cy);

    const inDungeon = this.isDungeonActive();
    this.drawForegroundForestRuins(ctx, cx, cy);
    if (inDungeon) {
      const nearCh = this.findNearestClosedChest(46);
      const nearLt = this.findNearestGroundLoot(54);
      drawDungeonLootChests(
        ctx,
        this.lootChests,
        cx,
        cy,
        VIEW_WIDTH,
        VIEW_HEIGHT,
        this.elapsed,
        nearCh?.id ?? null
      );
      drawDungeonGroundLoots(
        ctx,
        this.groundLoots,
        cx,
        cy,
        VIEW_WIDTH,
        VIEW_HEIGHT,
        this.elapsed,
        nearLt?.id ?? null
      );
    }
    this.drawGhostTrail(ctx);
    if (!inDungeon) {
      this.drawWyvernTrails(ctx);
    }
    if (inDungeon) {
      this.dungeonEnemies.render(ctx, cx, cy, VIEW_WIDTH, VIEW_HEIGHT, this.elapsed);
    }
    this.drawCharacters(ctx);
    this.drawVfxAndLighting(ctx);

    ctx.restore();

    // 2. Restrained Emissive-Only Optical Bloom Pass (exact 576x324 -> 72x41 -> 144x81 -> 576x324 alignment)
    this.renderEmissiveBloom(ctx, cx, cy);

    // 3. Lightweight 17x17x17 3D Color Grading LUT Pass (cool shadows, warm highlights)
    const activeLut =
      !inDungeon && this.dPhase2Triggered && !this.dragonDefeated ? this.lutInfernal : this.lutNormal;
    this.applyColorGradingLut(ctx, activeLut);

    // 3b. Undertaker NightBorne Gong Blackout (pitch darkness with ONLY his blazing purple eyes visible!)
    if (inDungeon) {
      const blackout = this.dungeonEnemies.nightborneBlackoutAlpha;
      if (blackout > 0.01) {
        ctx.save();
        ctx.fillStyle = `rgba(3, 1, 8, ${Math.min(0.97, blackout)})`;
        ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
        const eyePos = this.dungeonEnemies.nightborneEyePos;
        if (eyePos) {
          const ex = Math.round(eyePos.x - cx);
          const ey = Math.round(eyePos.y - cy);
          ctx.fillStyle = 'rgba(168, 85, 247, 0.55)';
          ctx.fillRect(ex - 7, ey - 3, 14, 6);
          ctx.fillStyle = '#e879f9';
          ctx.fillRect(ex - 4, ey - 1, 3, 2);
          ctx.fillRect(ex + 1, ey - 1, 3, 2);
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(ex - 3, ey - 1, 1, 1);
          ctx.fillRect(ex + 2, ey - 1, 1, 1);
        }
        ctx.restore();
      }
      const flash = this.dungeonEnemies.nightborneLightningAlpha;
      if (flash > 0.01) {
        ctx.save();
        ctx.fillStyle = `rgba(232, 121, 249, ${Math.min(0.45, flash * 0.45)})`;
        ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
        ctx.restore();
      }
    }

    // 3c. Pulsing Crimson Low-HP Vignette Tension (< 25% HP)
    if (!this.titleMode && !this.battleEnded && this.wHp > 0 && this.wHp / this.wMaxHp < 0.25) {
      const severity = Math.min(1, (0.25 - this.wHp / this.wMaxHp) / 0.22);
      const pulse = 0.68 + Math.sin(this.elapsed * 6.5) * 0.32;
      const edgeAlpha = (0.26 + severity * 0.24) * pulse;
      const vGrad = ctx.createRadialGradient(
        VIEW_WIDTH * 0.5,
        VIEW_HEIGHT * 0.5,
        VIEW_HEIGHT * 0.32,
        VIEW_WIDTH * 0.5,
        VIEW_HEIGHT * 0.5,
        VIEW_WIDTH * 0.62,
      );
      vGrad.addColorStop(0, 'rgba(185, 28, 28, 0)');
      vGrad.addColorStop(0.68, `rgba(185, 28, 28, ${(edgeAlpha * 0.35).toFixed(3)})`);
      vGrad.addColorStop(1, `rgba(220, 38, 38, ${edgeAlpha.toFixed(3)})`);
      ctx.save();
      ctx.fillStyle = vGrad;
      ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
      ctx.restore();
    }

    // 4. Crisp Letterbox Framing & Edge Pick-Up Indicators
    if (this.ldLetterbox > 0.01) {
      const barH = Math.round(28 * this.ldLetterbox);
      ctx.fillStyle = '#150d22';
      ctx.fillRect(0, 0, VIEW_WIDTH, barH);
      ctx.fillRect(0, VIEW_HEIGHT - barH, VIEW_WIDTH, barH);
      ctx.fillStyle = 'rgba(255, 212, 82, 0.42)';
      ctx.fillRect(0, barH, VIEW_WIDTH, 1);
      ctx.fillRect(0, VIEW_HEIGHT - barH - 1, VIEW_WIDTH, 1);
    }
  }

  private updateChainSprings(dt: number): void {
    if (!this.isDungeonActive()) return;
    const footX = this.wX + 16;
    const footY = this.wY + WARRIOR_FEET_OFFSET;
    const bodyTop = footY - 44;
    const moveSpeed = Math.abs(this.wVx) + Math.abs(this.wVy) * 0.35;

    const impulseChain = (key: string, cx: number, cy: number, ch: number) => {
      if (Math.abs(footX - cx) < 16 && footY >= cy && bodyTop <= cy + ch && moveSpeed > 18) {
        let sp = this.chainSprings.get(key);
        if (!sp) {
          sp = { pos: 0, vel: 0 };
          this.chainSprings.set(key, sp);
        }
        const pushDir = this.wVx !== 0 ? Math.sign(this.wVx) : this.wFacing;
        sp.vel += pushDir * Math.min(48, moveSpeed * 0.24) * dt * 18;
      }
    };

    for (const c of DUNGEON_CLIMBABLES) {
      if (c.kind === 'chain') impulseChain(`chain_${c.x}_${c.y}`, c.x, c.y, c.h);
    }
    for (const prop of DUNGEON_PROPS) {
      if (prop.kind === 'hanging_chain_decor') {
        impulseChain(`decor_${prop.x}_${prop.y}`, prop.x, prop.y, prop.h ?? 96);
      }
    }

    // Damped harmonic oscillator integration for all active swaying chains
    for (const [key, sp] of this.chainSprings.entries()) {
      const stiffness = 26;
      const damping = 3.2;
      const acc = -stiffness * sp.pos - damping * sp.vel;
      sp.vel += acc * dt;
      sp.pos += sp.vel * dt;
      sp.pos = Math.max(-14, Math.min(14, sp.pos));
      if (Math.abs(sp.pos) < 0.04 && Math.abs(sp.vel) < 0.08) {
        this.chainSprings.delete(key);
        this.chainSwayMap.delete(key);
      } else {
        this.chainSwayMap.set(key, sp.pos);
      }
    }
  }

  private emitAmbientBiomeParticles(dt: number): void {
    this.biomeParticleAccum += dt;
    if (this.biomeParticleAccum < 0.09) return;
    this.biomeParticleAccum = 0;

    const inDungeon = this.isDungeonActive();
    const spawnX = this.camX + Math.random() * VIEW_WIDTH;
    const spawnY = this.camY + Math.random() * VIEW_HEIGHT;

    if (!inDungeon) {
      // Zone 2 Dragon Arena: atmospheric storm wind sparks & drifting golden/crimson embers
      this.pushParticle({
        x: spawnX,
        y: this.camY + VIEW_HEIGHT * (0.2 + Math.random() * 0.8),
        vx: -18 - Math.random() * 24,
        vy: -12 - Math.random() * 18,
        life: 1.4 + Math.random() * 1.1,
        maxLife: 2.5,
        color: this.dPhase2Triggered
          ? Math.random() < 0.55
            ? '#fb923c'
            : '#fde047'
          : Math.random() < 0.55
            ? '#7dd3fc'
            : '#cbd5e1',
        size: Math.random() < 0.35 ? 2 : 1,
        gravity: -4,
      });
      return;
    }

    const biome = getZone2BiomeAtX(this.wX + 16);
    if (biome === 'ramparts') {
      // Shattered Ramparts: subtle drifting subterranean teal-silver dust motes
      this.pushParticle({
        x: spawnX,
        y: spawnY,
        vx: (Math.random() - 0.5) * 10,
        vy: -4 - Math.random() * 6,
        life: 1.8 + Math.random() * 1.2,
        maxLife: 3.0,
        color: Math.random() < 0.5 ? '#5eead4' : '#94a3b8',
        size: 1,
        gravity: -1,
      });
    } else if (biome === 'catacombs') {
      // Toxic Catacombs: rising glowing emerald spores
      this.pushParticle({
        x: spawnX,
        y: this.camY + VIEW_HEIGHT * (0.45 + Math.random() * 0.55),
        vx: (Math.random() - 0.5) * 14,
        vy: -12 - Math.random() * 14,
        life: 1.5 + Math.random() * 1.0,
        maxLife: 2.5,
        color: Math.random() < 0.5 ? '#a3f74d' : '#d9f99d',
        size: Math.random() < 0.4 ? 2 : 1,
        gravity: -3,
      });
    } else if (biome === 'forge') {
      // Magma Forge: drifting fiery volcanic embers
      this.pushParticle({
        x: spawnX,
        y: this.camY + VIEW_HEIGHT * (0.4 + Math.random() * 0.6),
        vx: -8 + (Math.random() - 0.5) * 18,
        vy: -18 - Math.random() * 20,
        life: 1.2 + Math.random() * 0.9,
        maxLife: 2.1,
        color: Math.random() < 0.45 ? '#fde047' : '#f97316',
        size: Math.random() < 0.45 ? 2 : 1,
        gravity: -6,
      });
    } else if (biome === 'sanctum') {
      // NightBorne's Sanctum: floating eerie violet-amethyst runes/wisps
      this.pushParticle({
        x: spawnX,
        y: spawnY,
        vx: (Math.random() - 0.5) * 10,
        vy: -9 - Math.random() * 12,
        life: 1.6 + Math.random() * 1.1,
        maxLife: 2.7,
        color: Math.random() < 0.5 ? '#c084fc' : '#f5d0fe',
        size: Math.random() < 0.45 ? 2 : 1,
        gravity: -2,
      });
    }
  }

  private renderEmissiveBloom(ctx: CanvasRenderingContext2D, cx: number, cy: number): void {
    const eCtx = this.emissiveCtx;
    eCtx.clearRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
    eCtx.save();
    eCtx.translate(-cx, -cy);

    // Emissive Dragon Eye, Chest Core & Tail Crystal (Zone 2 Dragon Final Boss & Title only)
    const inDungeon = this.isDungeonActive();
    if (!inDungeon && this.dAiState !== 'defeated' && this.dAiState !== 'blink_fade') {
      const chest = this.getDragonMouthOrChestPos();
      const tail = this.getDragonTailTipPos();
      const eyeX = Math.round(this.dFacing === -1 ? this.dX + 14 : this.dX + WYVERN_W - 14);
      const eyeY = Math.round(this.dY + 12);

      eCtx.fillStyle = this.dFurious
        ? '#ff5436'
        : this.dPhase2Triggered
          ? '#ff8528'
          : '#52e8ff';
      eCtx.fillRect(eyeX - 2, eyeY - 1, 4, 3);
      eCtx.fillRect(Math.round(chest.x) - 5, Math.round(chest.y) - 4, 10, 8);
      eCtx.fillStyle = this.dPhase2Triggered ? '#ffe066' : '#75f5ff';
      eCtx.fillRect(Math.round(tail.x) - 3, Math.round(tail.y) - 3, 6, 6);
    }

    // Subtle Emissive Awakened Ember Rim strictly beneath Martial Hero's feet (never distorts sprite)
    if (this.wAwakened && this.wAwakeningTimer <= 0) {
      eCtx.fillStyle = '#ff9e3b';
      eCtx.fillRect(Math.round(this.wX + 6), Math.round(this.wY + WARRIOR_FEET_OFFSET - 3), 20, 3);
    }

    // Emissive Beams
    if (
      this.dAiState === 'p1_beam_sweep' ||
      this.dAiState === 'p2_beam_sweep' ||
      this.dAiState === 'ld_xbeam_sweep' ||
      this.dAiState === 'ld_finisher_breath'
    ) {
      const isP2 = this.dAiState !== 'p1_beam_sweep';
      const mouth = this.getDragonMouthOrChestPos();
      const len = isP2 ? 415 : 220;
      const angles =
        this.dAiState === 'ld_xbeam_sweep'
          ? [this.dBeamCurrentAngle, this.ldXBeamAngle2]
          : [this.dBeamCurrentAngle];
      for (const ang of angles) {
        this.drawPixelBeam(
          eCtx,
          mouth.x,
          mouth.y,
          mouth.x + Math.cos(ang) * len,
          mouth.y + Math.sin(ang) * len,
          isP2 ? 12 : 5,
          isP2 ? '#ff8b2b' : '#5eeeff'
        );
      }
    }

    // Emissive Shards, Orbs, Pillars, Patches, Boss Waves & Lightning
    for (const sh of this.shards) {
      eCtx.fillStyle = sh.reflected ? '#ffd147' : sh.fiery ? '#ff7324' : '#5ceeff';
      eCtx.fillRect(Math.round(sh.x) - 3, Math.round(sh.y) - 2, 6, 4);
    }
    for (const orb of this.emberOrbs) {
      eCtx.fillStyle = '#ff7b24';
      eCtx.fillRect(Math.round(orb.x) - 4, Math.round(orb.y) - 4, 8, 8);
    }
    for (const fp of this.flamePatches) {
      eCtx.fillStyle = '#ff7b24';
      eCtx.fillRect(Math.round(fp.x - fp.w / 2), Math.round(fp.y - 4), fp.w, 4);
    }
    for (const fp of this.flamePillars) {
      if (fp.warnTimer <= 0) {
        eCtx.fillStyle = '#ff9a3b';
        eCtx.fillRect(Math.round(fp.x) - 6, Math.round(fp.y) - 104, 12, 104);
      }
    }
    for (const bw of this.bossWaves) {
      eCtx.fillStyle = '#ff8b2b';
      if (bw.tall) eCtx.fillRect(Math.round(bw.x) - 4, Math.round(bw.y) - 50, 8, 50);
      else eCtx.fillRect(Math.round(bw.x) - 2, Math.round(bw.y) - 9, 4, 18);
    }
    for (const bolt of this.lightningQueue) {
      if (bolt.struck && bolt.flashLife > 0) {
        eCtx.fillStyle = '#ffe066';
        eCtx.fillRect(Math.round(bolt.x) - 3, 40, 6, 240);
      }
    }
    for (const sw of this.slashWaves) {
      eCtx.fillStyle = '#ff9a3b';
      eCtx.fillRect(Math.round(sw.x) - 2, Math.round(sw.y) - 7, 4, 14);
    }
    if (this.slashSmear.active) {
      eCtx.fillStyle = this.wAwakened
        ? '#ff8b2b'
        : this.slashSmear.isCrit
          ? '#ffd147'
          : WEAPON_SPECS[this.slashSmear.weapon].smearColor;
      eCtx.fillRect(Math.round(this.slashSmear.x) - 5, Math.round(this.slashSmear.y) - 5, 10, 10);
    }

    // Emissive Dungeon Torches, Lanterns, Rare Pickups, Loot Chests/Drops, Poison/Lava Pools, Boss Gate, Ascent Gate & NightBorne
    if (inDungeon) {
      renderDungeonEmissives(
        eCtx,
        cx,
        cy,
        VIEW_WIDTH,
        VIEW_HEIGHT,
        this.elapsed,
        true,
        this.dX,
        this.dY,
        this.dungeonEnemies.sanctumSealed,
        this.zone2CheckpointLit,
        this.rarePickups,
        this.ascentGateOpen
      );
      renderLootEmissives(eCtx, this.lootChests, this.groundLoots, cx, cy, VIEW_WIDTH, VIEW_HEIGHT, this.elapsed);
      this.dungeonEnemies.renderEmissives(eCtx, cx, cy, VIEW_WIDTH, VIEW_HEIGHT, this.elapsed);
    }

    eCtx.restore();

    // Soft 2-step optical downsample using EXACT offscreen buffer dimensions (fixes Stage 1 jump yellow/blue reflection shift!)
    const midW = this.bloomMidCanvas.width;
    const midH = this.bloomMidCanvas.height;
    const bW = this.bloomCanvas.width;
    const bH = this.bloomCanvas.height;
    this.bloomMidCtx.clearRect(0, 0, midW, midH);
    this.bloomMidCtx.drawImage(this.emissiveCanvas, 0, 0, VIEW_WIDTH, VIEW_HEIGHT, 0, 0, midW, midH);
    this.bloomCtx.clearRect(0, 0, bW, bH);
    this.bloomCtx.drawImage(this.bloomMidCanvas, 0, 0, midW, midH, 0, 0, bW, bH);

    ctx.save();
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'low';
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha =
      !inDungeon && this.lastDanceMode
        ? 0.26
        : !inDungeon && this.dPhase2Triggered && !this.dragonDefeated
          ? 0.22
          : 0.19;
    ctx.drawImage(this.bloomCanvas, 0, 0, bW, bH, 0, 0, VIEW_WIDTH, VIEW_HEIGHT);
    ctx.restore();
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    ctx.imageSmoothingEnabled = false;
  }

  private drawEdgeIndicator(
    ctx: CanvasRenderingContext2D,
    screenX: number,
    screenY: number,
    color: string
  ): void {
    if (screenX < 10 || screenX > VIEW_WIDTH - 10) {
      const edgeX = screenX < 10 ? 10 : VIEW_WIDTH - 16;
      const edgeY = Math.max(36, Math.min(VIEW_HEIGHT - 36, Math.round(screenY)));
      const pulse = Math.floor(this.elapsed * 8) % 2 === 0;
      ctx.fillStyle = pulse ? color : '#fff4d6';
      ctx.fillRect(edgeX, edgeY, 6, 6);
      ctx.fillStyle = '#1b102b';
      ctx.fillRect(edgeX + 1, edgeY + 1, 4, 4);
      ctx.fillStyle = color;
      ctx.fillRect(edgeX + 2, edgeY + 2, 2, 2);
    }
  }

  private drawMistyForestBackdrop(ctx: CanvasRenderingContext2D, cx: number, cy: number): void {
    const depthT = this.isDungeonActive() ? 1 : getDungeonDepthFactor(cx);

    if (depthT < 0.99) {
      const smoldering = this.dragonDefeated;
      const bands = smoldering
        ? [
            { y: 0, h: 42, c: '#2c2238' },
            { y: 42, h: 46, c: '#3d2a3d' },
            { y: 88, h: 46, c: '#543844' },
            { y: 134, h: 46, c: '#6e4b4d' },
            { y: 180, h: 46, c: '#8c655c' },
            { y: 226, h: VIEW_HEIGHT - 226, c: '#ad8674' },
          ]
        : [
            { y: 0, h: 42, c: '#233447' },
            { y: 42, h: 46, c: '#304859' },
            { y: 88, h: 46, c: '#426070' },
            { y: 134, h: 46, c: '#5b818c' },
            { y: 180, h: 46, c: '#79a4ab' },
            { y: 226, h: VIEW_HEIGHT - 226, c: '#9bc4cb' },
          ];
      for (const b of bands) {
        ctx.fillStyle = b.c;
        ctx.fillRect(0, b.y, VIEW_WIDTH, b.h);
      }

      const farX = -Math.round(cx * 0.14);
      const farY = -Math.round(cy * 0.1);
      for (let x = farX % 112; x < VIEW_WIDTH + 112; x += 112) {
        ctx.fillStyle = smoldering ? '#5d5369' : '#68919e';
        ctx.fillRect(x + 14, 18 + farY, 8, 250);
        ctx.fillRect(x + 76, 12 + farY, 6, 256);
        ctx.fillStyle = smoldering ? '#6e5c6b' : '#739ea9';
        ctx.fillRect(x + 42, 130 + farY, 10, 120);
        ctx.fillRect(x + 56, 146 + farY, 8, 104);
        ctx.fillRect(x + 40, 126 + farY, 26, 6);
      }

      const midX = -Math.round(cx * 0.42);
      const midY = -Math.round(cy * 0.25);
      for (let x = midX % 144; x < VIEW_WIDTH + 144; x += 144) {
        ctx.fillStyle = smoldering ? '#33293d' : '#384e5e';
        ctx.fillRect(x + 12, 0, 16, VIEW_HEIGHT);
        ctx.fillRect(x + 92, 0, 14, VIEW_HEIGHT);
        ctx.fillStyle = smoldering ? '#4a394c' : '#466170';
        ctx.fillRect(x + 14, 0, 4, VIEW_HEIGHT);
        ctx.fillRect(x + 94, 0, 4, VIEW_HEIGHT);
        ctx.fillStyle = smoldering ? '#3c5454' : '#4c7978';
        ctx.fillRect(x - 6, 18 + midY, 52, 26);
        ctx.fillRect(x + 72, 28 + midY, 56, 24);
        ctx.fillStyle = smoldering ? '#4d6b66' : '#62948e';
        ctx.fillRect(x + 2, 12 + midY, 36, 18);
        ctx.fillRect(x + 80, 22 + midY, 38, 16);
      }
    }

    // Smoothly blend into deep cyan, teal & eerie indigo subterranean dungeon parallax
    drawDungeonParallaxBackdrop(ctx, cx, cy, VIEW_WIDTH, VIEW_HEIGHT, this.elapsed, depthT);
  }

  private drawForegroundForestRuins(ctx: CanvasRenderingContext2D, cx: number, cy: number): void {
    // Draw Boss Arena Misty Forest Ruins only in Stage 2 (Dragon Arena) or Title Screen
    if (!this.isDungeonActive() && cx < 1460) {
      const accentY = Math.round(cy * 0.1);
      for (const baseX of [390, 910]) {
        const accentX = Math.round(baseX + cx * 0.14);
        ctx.fillStyle = '#8b6866';
        ctx.fillRect(accentX, 86 + accentY, 18, 212);
        ctx.fillStyle = '#ad877c';
        ctx.fillRect(accentX + 3, 86 + accentY, 6, 212);
        ctx.fillStyle = '#624852';
        ctx.fillRect(accentX + 14, 86 + accentY, 4, 212);
        ctx.fillStyle = '#8b6866';
        ctx.fillRect(accentX - 18, 108 + accentY, 20, 6);
        ctx.fillRect(accentX + 16, 102 + accentY, 22, 6);
        ctx.fillStyle = '#257d5a';
        ctx.fillRect(accentX - 36, 54 + accentY, 92, 42);
        ctx.fillStyle = '#38a671';
        ctx.fillRect(accentX - 28, 42 + accentY, 76, 36);
        ctx.fillStyle = '#5ecc8a';
        ctx.fillRect(accentX - 18, 36 + accentY, 48, 20);
        ctx.fillStyle = '#2d8f66';
        ctx.fillRect(accentX - 24, 94 + accentY, 2, 26);
        ctx.fillRect(accentX + 36, 94 + accentY, 2, 32);
        ctx.fillRect(accentX + 46, 86 + accentY, 2, 22);
      }

      for (const treeBaseX of [14, 1210]) {
        const bigTreeX = Math.round(treeBaseX + cx * 0.06);
        const mirror = treeBaseX > 600 ? -1 : 1;
        ctx.fillStyle = '#261c2e';
        ctx.fillRect(bigTreeX, 42, 44, 250);
        ctx.fillStyle = '#3a2b3f';
        ctx.fillRect(bigTreeX + (mirror === 1 ? 6 : 24), 42, 14, 250);
        ctx.fillStyle = '#191124';
        ctx.fillRect(bigTreeX + (mirror === 1 ? 34 : 0), 42, 10, 250);
        ctx.fillStyle = '#261c2e';
        ctx.fillRect(bigTreeX + (mirror === 1 ? 44 : -46), 118, 46, 12);
        ctx.fillRect(bigTreeX + (mirror === 1 ? 76 : -60), 98, 28, 10);
        ctx.fillRect(bigTreeX + (mirror === 1 ? 44 : -30), 154, 30, 8);
        ctx.fillStyle = '#1a2e3b';
        ctx.fillRect(bigTreeX - 20, 0, 146, 86);
        ctx.fillStyle = '#24414f';
        ctx.fillRect(bigTreeX - 10, 12, 124, 62);
        ctx.fillStyle = '#2f5763';
        ctx.fillRect(bigTreeX + 8, 22, 86, 34);
        ctx.fillStyle = '#3b825e';
        ctx.fillRect(bigTreeX + 54, 86, 3, 30);
        ctx.fillRect(bigTreeX + 68, 86, 2, 44);
        ctx.fillRect(bigTreeX + 94, 86, 3, 28);
        ctx.fillRect(bigTreeX + 112, 74, 2, 36);
      }

      for (const m of this.forestMotes) {
        ctx.fillStyle = m.color;
        ctx.fillRect(Math.round(m.x), Math.round(m.y), 1, 1);
      }

      for (const plat of PLATFORMS) {
        if (!plat.oneWay) {
          this.drawStoneTerrace(ctx, plat.x, plat.y, plat.w);
        } else {
          this.drawElevatedRuinsLedge(ctx, plat.x, plat.y, plat.w);
        }
      }

      // Sanctuary ruin windows embedded in lower masonry terraces
      for (const winPos of [
        { x: 142, y: 298 },
        { x: 666, y: 306 },
        { x: 1180, y: 294 },
      ]) {
        ctx.fillStyle = '#37324d';
        ctx.fillRect(winPos.x, winPos.y, 28, 26);
        ctx.fillStyle = '#1b142b';
        ctx.fillRect(winPos.x + 3, winPos.y + 3, 22, 20);
        ctx.fillStyle = '#6ca199';
        ctx.fillRect(winPos.x + 5, winPos.y + 5, 18, 16);
        ctx.fillStyle = '#9bc9cc';
        ctx.fillRect(winPos.x + 7, winPos.y + 7, 14, 7);
        ctx.fillStyle = '#231c36';
        ctx.fillRect(winPos.x + 13, winPos.y + 4, 2, 18);
        ctx.fillRect(winPos.x + 4, winPos.y + 12, 20, 2);
      }

      // Sunken temple archways along the sanctuary floor masonry
      for (const archPos of [
        { x: 344, y: 296 },
        { x: 960, y: 294 },
      ]) {
        ctx.fillStyle = '#37324d';
        ctx.fillRect(archPos.x, archPos.y, 48, 84);
        ctx.fillStyle = '#191329';
        ctx.fillRect(archPos.x + 6, archPos.y + 6, 36, 78);
        ctx.fillRect(archPos.x + 12, archPos.y + 2, 24, 6);
        ctx.fillStyle = '#120d1f';
        ctx.fillRect(archPos.x + 12, archPos.y + 10, 24, 74);
      }

      this.drawMossyBoulder(ctx, 354, 192);
      this.drawMossyBoulder(ctx, 668, 162);
      this.drawMossyBoulder(ctx, 978, 190);

      this.drawMushroom(ctx, 188, 282);
      this.drawMushroom(ctx, 248, 288);
      this.drawMushroom(ctx, 486, 288);
      this.drawMushroom(ctx, 514, 292);
      this.drawMushroom(ctx, 646, 162);
      this.drawMushroom(ctx, 846, 292);
      this.drawMushroom(ctx, 874, 286);
      this.drawMushroom(ctx, 1094, 286);
      this.drawMushroom(ctx, 1124, 278);
      this.drawMushroom(ctx, 344, 192);
      this.drawMushroom(ctx, 968, 190);

      if (this.dragonDefeated) {
        drawDungeonSmolderingArena(ctx, cx, cy, VIEW_WIDTH, VIEW_HEIGHT, this.elapsed, this.dX, this.dY);
      }

      // Optional West Return Stone Archway back to Zone 1 (Depths) before engaging the Dragon
      if (!this.isDungeonActive() && !this.titleMode && !this.dPhase2Triggered && this.dHp === this.dMaxHp) {
        const rx = ZONE2_RETURN_TO_DEPTHS_GATE.x;
        const ry = ZONE2_RETURN_TO_DEPTHS_GATE.y;
        const pulse = 0.72 + Math.sin(this.elapsed * 3.8) * 0.28;
        ctx.fillStyle = '#0b101b';
        ctx.fillRect(rx - 18, ry - 48, 8, 48);
        ctx.fillRect(rx + 10, ry - 48, 8, 48);
        ctx.fillRect(rx - 20, ry - 54, 40, 8);
        ctx.fillStyle = '#254259';
        ctx.fillRect(rx - 16, ry - 46, 4, 46);
        ctx.fillRect(rx + 12, ry - 46, 4, 46);
        ctx.fillRect(rx - 18, ry - 52, 36, 4);
        ctx.fillStyle = `rgba(94, 234, 212, ${0.42 * pulse})`;
        ctx.fillRect(rx - 10, ry - 46, 20, 44);
        if (this.isNearReturnToZone1Gate()) {
          const py = ry - 68 + Math.round(Math.sin(this.elapsed * 3.2) * 2);
          ctx.fillStyle = 'rgba(10, 16, 26, 0.92)';
          ctx.fillRect(rx - 30, py, 60, 13);
          ctx.strokeStyle = '#5eead4';
          ctx.lineWidth = 1;
          ctx.strokeRect(rx - 29.5, py + 0.5, 59, 12);
          ctx.fillStyle = '#ccfbf1';
          ctx.font = 'bold 7px monospace';
          ctx.textAlign = 'center';
          ctx.fillText('[E] ZONE 1', rx, py + 9);
          ctx.textAlign = 'left';
        }
      }
    }

    // Zone 1 Subterranean Dungeon: Shattered Ramparts, Toxic Catacombs, Magma Forge & NightBorne Sanctum
    if (this.isDungeonActive()) {
      drawDungeonWorld(
        ctx,
        cx,
        cy,
        VIEW_WIDTH,
        VIEW_HEIGHT,
        this.elapsed,
        true,
        this.elevators,
        this.dungeonEnemies.sanctumSealed,
        null,
        null,
        this.zone2CheckpointLit,
        false,
        this.rarePickups,
        this.ascentGateOpen,
        this.isNearAscentGate(),
        this.chainSwayMap
      );
    }

    for (const s of this.splats) {
      ctx.fillStyle = s.color;
      ctx.fillRect(s.x, s.y, s.w, 1);
    }
  }

  private drawStoneTerrace(ctx: CanvasRenderingContext2D, x: number, y: number, w: number): void {
    const h = Math.max((this.isDungeonActive() ? WORLD_HEIGHT : ARENA_HEIGHT) - y, 240);
    ctx.fillStyle = '#221c33';
    ctx.fillRect(x, y, w, h);

    ctx.fillStyle = '#2c2540';
    for (let bx = x + 12; bx < x + w - 12; bx += 24) {
      ctx.fillRect(bx, y + 14, 14, 6);
      ctx.fillRect(bx - 6, y + 28, 16, 6);
      ctx.fillRect(bx + 2, y + 44, 14, 6);
    }

    ctx.fillStyle = '#37324d';
    ctx.fillRect(x, y + 2, w, 7);
    ctx.fillRect(x, y, 6, h);
    ctx.fillRect(x + w - 6, y, 6, h);

    ctx.fillStyle = '#534d70';
    ctx.fillRect(x, y + 2, w, 2);
    ctx.fillStyle = '#181229';
    for (let bx = x; bx < x + w; bx += 12) {
      ctx.fillRect(bx, y + 2, 1, 7);
    }
    ctx.fillRect(x, y + 9, w, 1);

    ctx.fillStyle = '#24824c';
    ctx.fillRect(x, y, w, 3);
    ctx.fillStyle = '#47c765';
    ctx.fillRect(x, y - 1, w, 2);
    ctx.fillStyle = '#a2f285';
    for (let gx = x + 2; gx < x + w - 4; gx += 7) {
      ctx.fillRect(gx, y - 1, 4, 1);
      if ((gx * 3) % 5 === 0) {
        ctx.fillRect(gx + 1, y - 3, 1, 2);
        ctx.fillRect(gx + 3, y - 2, 1, 1);
      }
    }
  }

  private drawElevatedRuinsLedge(ctx: CanvasRenderingContext2D, x: number, y: number, w: number): void {
    ctx.fillStyle = '#221c33';
    ctx.fillRect(x + 2, y + 3, w - 4, 9);

    ctx.fillStyle = '#37324d';
    ctx.fillRect(x, y + 2, w, 10);
    ctx.fillStyle = '#221c33';
    ctx.fillRect(x + 4, y + 5, w - 8, 4);
    ctx.fillStyle = '#534d70';
    ctx.fillRect(x, y + 2, w, 2);
    ctx.fillStyle = '#181229';
    ctx.fillRect(x, y + 12, w, 2);
    for (let bx = x; bx < x + w; bx += 12) {
      ctx.fillRect(bx, y + 2, 1, 10);
    }

    ctx.fillStyle = '#24824c';
    ctx.fillRect(x, y, w, 3);
    ctx.fillStyle = '#47c765';
    ctx.fillRect(x, y - 1, w, 2);
    ctx.fillStyle = '#a2f285';
    for (let gx = x + 4; gx < x + w - 4; gx += 9) {
      ctx.fillRect(gx, y - 1, 3, 1);
      if ((gx * 5) % 7 === 0) {
        ctx.fillRect(gx + 1, y - 2, 1, 1);
      }
    }
  }

  private drawMossyBoulder(ctx: CanvasRenderingContext2D, x: number, y: number): void {
    ctx.fillStyle = '#181229';
    ctx.fillRect(x + 2, y - 15, 22, 15);
    ctx.fillRect(x, y - 11, 26, 11);
    ctx.fillStyle = '#37324d';
    ctx.fillRect(x + 1, y - 10, 24, 9);
    ctx.fillRect(x + 3, y - 14, 20, 12);
    ctx.fillStyle = '#534d70';
    ctx.fillRect(x + 4, y - 13, 14, 5);
    ctx.fillStyle = '#24824c';
    ctx.fillRect(x + 3, y - 14, 12, 3);
    ctx.fillRect(x + 16, y - 10, 6, 3);
    ctx.fillStyle = '#47c765';
    ctx.fillRect(x + 4, y - 15, 9, 2);
    ctx.fillRect(x + 17, y - 11, 4, 2);
    ctx.fillStyle = '#e04251';
    ctx.fillRect(x + 20, y - 13, 2, 2);
    ctx.fillStyle = '#fff5d6';
    ctx.fillRect(x + 20, y - 13, 1, 1);
  }

  private drawMushroom(ctx: CanvasRenderingContext2D, x: number, y: number): void {
    ctx.fillStyle = '#eddcb9';
    ctx.fillRect(x + 1, y - 3, 2, 3);
    ctx.fillStyle = '#db394c';
    ctx.fillRect(x, y - 5, 4, 2);
    ctx.fillRect(x + 1, y - 6, 2, 1);
    ctx.fillStyle = '#fff4d6';
    ctx.fillRect(x, y - 5, 1, 1);
    ctx.fillRect(x + 2, y - 6, 1, 1);
  }

  private drawGhostTrail(ctx: CanvasRenderingContext2D): void {
    for (const g of this.ghosts) {
      const alpha = (g.life / g.maxLife) * 0.46;
      drawMartialHeroFrame(ctx, this.playerSprite, {
        footX: g.x + 16,
        footY: g.y + WARRIOR_FEET_OFFSET,
        facing: g.facing,
        anim: g.anim,
        frame: g.frame,
        ghostTint: g.tint,
        alpha,
      });
    }
  }

  private drawWyvernTrails(ctx: CanvasRenderingContext2D): void {
    for (const wt of this.wyvernTrails) {
      const alpha = (wt.life / wt.maxLife) * 0.36;
      ctx.save();
      ctx.globalAlpha = alpha;
      const sheet = wt.infernal ? this.sprites.infernalDragon.attack : this.sprites.dragon.attack;
      if (wt.facing === 1) {
        ctx.translate(Math.round(wt.x) + WYVERN_W, Math.round(wt.y));
        ctx.scale(-1, 1);
        ctx.drawImage(sheet.flashCanvas, 0, 0);
      } else {
        ctx.drawImage(sheet.flashCanvas, Math.round(wt.x), Math.round(wt.y));
      }
      ctx.restore();
    }
  }

  private drawCloak(ctx: CanvasRenderingContext2D): void {
    if (this.wHp <= 0 || this.wRollTimer > 0 || this.cloakNodes.length < 2) return;
    for (let i = 0; i < this.cloakNodes.length - 1; i++) {
      const n = this.cloakNodes[i];
      ctx.fillStyle = i < 3 ? '#4ba39f' : '#295370';
      const w = i < 2 ? 3 : 2;
      ctx.fillRect(Math.round(n.x), Math.round(n.y), w, w);
    }
  }

  private findSurfaceBelowWarrior(): number {
    const inDungeon = this.isDungeonActive();
    const feetX = this.wX + 16;
    const feetY = this.wY + WARRIOR_FEET_OFFSET;
    let bestY = inDungeon ? WORLD_HEIGHT : getBaseFloorYAt(feetX);
    if (!inDungeon) {
      for (const plat of PLATFORMS) {
        if (feetX >= plat.x && feetX <= plat.x + plat.w && plat.y >= feetY - 2) {
          if (plat.y < bestY) bestY = plat.y;
        }
      }
    } else {
      for (const blk of DUNGEON_SOLID_BLOCKS) {
        if (feetX >= blk.x && feetX <= blk.x + blk.w && blk.y >= feetY - 2) {
          if (blk.y < bestY) bestY = blk.y;
        }
      }
      for (const plat of DUNGEON_PLATFORMS) {
        if (feetX >= plat.x && feetX <= plat.x + plat.w) {
          const sy = plat.y + getBridgeSagAt(plat, feetX);
          if (sy >= feetY - 2 && sy < bestY) bestY = sy;
        }
      }
      for (const slope of DUNGEON_SLOPES) {
        const minX = Math.min(slope.x1, slope.x2);
        const maxX = Math.max(slope.x1, slope.x2);
        if (feetX >= minX && feetX <= maxX) {
          const sy = getSlopeYAt(slope, feetX);
          if (sy >= feetY - 6 && sy < bestY) bestY = sy;
        }
      }
      for (const el of this.elevators) {
        if (feetX >= el.x && feetX <= el.x + el.w && el.y >= feetY - 2) {
          if (el.y < bestY) bestY = el.y;
        }
      }
    }
    return bestY;
  }

  private drawCharacters(ctx: CanvasRenderingContext2D): void {
    const footX = Math.round(this.wX + 16);
    const footY = Math.round(this.wY + WARRIOR_FEET_OFFSET);

    const shadowSurfaceY = this.findSurfaceBelowWarrior();
    const hDist = Math.max(0, shadowSurfaceY - (this.wY + WARRIOR_FEET_OFFSET));
    const shadowScale = Math.max(0.45, 1 - hDist / 130);
    const ovalW = Math.round(24 * shadowScale);
    ctx.fillStyle = 'rgba(18, 12, 32, 0.56)';
    ctx.fillRect(Math.round(footX - ovalW / 2), shadowSurfaceY - 1, ovalW, 2);
    ctx.fillRect(
      Math.round(footX - (ovalW - 6) / 2),
      shadowSurfaceY - 2,
      Math.max(6, ovalW - 6),
      1
    );

    if (this.dAiState !== 'blink_fade') {
      const coreCenter = this.getDragonCoreCenter();
      const dFloor = getBaseFloorYAt(coreCenter.x);
      const dShadowW = Math.round(46 * Math.max(0.35, 1 - (dFloor - (coreCenter.y + 18)) / 140));
      ctx.fillStyle = 'rgba(24, 15, 42, 0.45)';
      ctx.fillRect(Math.round(coreCenter.x - dShadowW / 2), dFloor - 2, dShadowW, 3);
    }

    // Subtle grounded heal / shield rim beneath Martial Hero's feet (zero blocky sprite cover)
    if (this.wHealAnimTimer > 0) {
      ctx.fillStyle = 'rgba(62, 224, 158, 0.38)';
      ctx.fillRect(footX - 15, footY - 3, 30, 3);
      ctx.fillStyle = 'rgba(167, 243, 208, 0.45)';
      ctx.fillRect(footX - 10, footY - 5, 20, 2);
    }
    if (this.wShield > 0) {
      ctx.fillStyle = 'rgba(255, 210, 89, 0.32)';
      ctx.fillRect(footX - 16, footY - 2, 32, 2);
    }

    // Clear Dead Cells-style Telegraphs
    const isWindingUp =
      this.dAiState === 'p1_swoop_windup' ||
      this.dAiState === 'p1_tail_windup' ||
      this.dAiState === 'p1_shard_volley' ||
      this.dAiState === 'p1_beam_windup' ||
      this.dAiState === 'p1_gust_backstep' ||
      this.dAiState === 'p2_combo_windup' ||
      this.dAiState === 'p2_beam_windup' ||
      this.dAiState === 'p2_feint_blink' ||
      this.dAiState === 'p2_tail_windup' ||
      this.dAiState === 'p2_slam_rise' ||
      this.dAiState === 'p2_vortex_pull' ||
      this.dAiState === 'p2_spiral_windup' ||
      this.dAiState === 'p2_roar_nova_windup' ||
      this.dAiState === 'ld_triple_blink_windup' ||
      this.dAiState === 'ld_xbeam_windup' ||
      this.dAiState === 'ld_tailsaw_windup' ||
      this.dAiState === 'ld_wingclap_windup' ||
      this.dAiState === 'ld_triswoop_windup' ||
      this.dAiState === 'ld_finisher_roar';

    if (isWindingUp) {
      const pulse = Math.floor(this.elapsed * 22) % 2 === 0;
      const anchor =
        this.dAiState === 'p1_tail_windup' ||
        this.dAiState === 'p2_tail_windup' ||
        this.dAiState === 'ld_tailsaw_windup'
          ? this.getDragonTailTipPos()
          : this.getDragonMouthOrChestPos();
      const gx = Math.round(anchor.x);
      const gy = Math.round(anchor.y);

      ctx.fillStyle = pulse ? '#ffd147' : this.dPhase2Triggered ? '#ff7b24' : '#75f5ff';
      ctx.fillRect(gx - 8, gy - 1, 16, 2);
      ctx.fillRect(gx - 1, gy - 8, 2, 16);
      ctx.fillStyle = '#fff5d6';
      ctx.fillRect(gx - 3, gy - 1, 6, 2);
      ctx.fillRect(gx - 1, gy - 3, 2, 6);

      const core = this.getDragonCoreCenter();
      ctx.fillStyle = '#1e1033';
      ctx.fillRect(Math.round(core.x - 3), Math.round(this.dY - 12), 6, 12);
      ctx.fillStyle = pulse ? '#ffd147' : this.dPhase2Triggered ? '#ff7b24' : '#75f5ff';
      ctx.fillRect(Math.round(core.x - 2), Math.round(this.dY - 11), 4, 7);
      ctx.fillRect(Math.round(core.x - 2), Math.round(this.dY - 3), 4, 2);

      if (this.dAiState === 'p2_roar_nova_windup') {
        this.drawPixelRing(
          ctx,
          core.x,
          core.y,
          46 + (pulse ? 8 : 0),
          2,
          pulse ? '#f03e52' : '#ffe066'
        );
      }
    } else if (this.dAiState === 'stunned' || this.dAiState === 'ld_fake_stagger') {
      const core = this.getDragonCoreCenter();
      const isBait = this.dAiState === 'ld_fake_stagger';
      const urgentBait = isBait && this.dAiTimer < 0.24 && Math.floor(this.elapsed * 26) % 2 === 0;
      for (let s = 0; s < 3; s++) {
        const ang = this.elapsed * 8 + s * ((Math.PI * 2) / 3);
        const sx = Math.round(core.x + Math.cos(ang) * 16);
        const sy = Math.round(this.dY + 4 + Math.sin(ang) * 4);
        ctx.fillStyle = urgentBait ? '#f03e52' : '#ffd147';
        ctx.fillRect(sx, sy, 3, 3);
      }
    }

    const cPhase = this.cutscene.getPhase();
    const cTime = this.cutscene.getPhaseTime();
    const isIntroWalk = cPhase === 'FIRST_ENTRY_WALK';
    const isRecoverSit = cPhase === 'WARRIOR_RECOVER_3S' && cTime < 2.35;
    const isDefeatCutscene = cPhase === 'DEFEAT_CUTSCENE';

    // Draw Authentic Martial Hero Sprite Sheet (100% original pixel art, anchored at centerX=94, footY=122)
    if (isDefeatCutscene) {
      if (!this.cutsceneDevoured) {
        drawMartialHeroFrame(ctx, this.playerSprite, {
          footX,
          footY,
          facing: this.wFacing,
          anim: 'death',
          frame: 5,
        });
        ctx.fillStyle = '#991b1b';
        ctx.fillRect(footX - 12, footY - 2, 24, 2);
      } else {
        ctx.fillStyle = '#7f1d1d';
        ctx.fillRect(footX - 10, footY - 2, 20, 2);
      }
    } else if (this.wHp <= 0 && !this.wAwakeningTimer) {
      // Row 7 Death animation (6 frames), holding last frame (5) once fallen
      const deathFrame = Math.min(5, Math.floor(this.wDeathTimer * 9));
      drawMartialHeroFrame(ctx, this.playerSprite, {
        footX,
        footY,
        facing: this.wFacing,
        anim: 'death',
        frame: deathFrame,
        flash: this.wDeathTimer < 0.14,
      });
    } else {
      const hideBlink =
        this.wInvulnTimer > 0 &&
        this.wRollTimer <= 0 &&
        this.wAwakeningTimer <= 0 &&
        Math.floor(this.elapsed * 20) % 2 === 0 &&
        this.wFlashTimer <= 0;

      if (!hideBlink) {
        let anim: MartialHeroAnim = 'idle';
        let frame = Math.floor(this.elapsed * 9) % 8;
        const flipY = Boolean(this.wGrabPose?.active && this.wGrabPose.inverted);

        if (this.wAwakeningTimer > 1.15 || isRecoverSit || (this.wGrabPose?.active && !this.wGrabPose.bound)) {
          anim = 'takeHit';
          frame = isRecoverSit ? 3 : 2;
        } else if (this.wRollTimer > 0) {
          anim = this.wGrounded ? 'run' : 'fall';
          frame = this.wGrounded
            ? Math.floor(this.elapsed * 22) % 8
            : Math.floor(this.elapsed * 14) % 2;
        } else if (this.wHurtTimer > 0) {
          anim = 'takeHit';
          const hurtProgress = 1 - Math.max(0, Math.min(1, this.wHurtTimer / 0.32));
          frame = Math.min(3, Math.floor(hurtProgress * 4));
        } else if (this.wParryTimer > 0) {
          // Defensive raised-blade parry stance
          anim = 'attack2';
          frame = 1;
        } else if (this.wDiveSlamming) {
          anim = 'attack2';
          frame = 3;
        } else if (this.wAttackPhase !== 'none' || this.wAttackTimer > 0) {
          const spec = WEAPON_SPECS[this.wWeapon];
          const isHeavy = spec.weightClass === 'heavy';
          // Alternate Attack1 (wide sweep) and Attack2 (overhead/cross slash) dynamically per weapon combo
          if (isHeavy) {
            anim = this.wComboStep === 2 ? 'attack1' : 'attack2';
          } else {
            anim = this.wComboStep === 2 ? 'attack2' : 'attack1';
          }

          if (this.wAttackPhase === 'windup') {
            const p = 1 - Math.max(0, Math.min(1, this.wAttackPhaseTimer / Math.max(0.03, this.wAttackWindupDur)));
            // Heavy weapons coil longer on frames 0..2 before snapping into frame 3
            if (isHeavy) {
              frame = p < 0.84 ? Math.min(2, Math.floor((p / 0.84) * 3)) : 3;
            } else {
              frame = Math.min(3, Math.floor(p * 4));
            }
          } else if (this.wAttackPhase === 'active') {
            const p = 1 - Math.max(0, Math.min(1, this.wAttackPhaseTimer / Math.max(0.03, this.wAttackActiveDur)));
            // Explosive strike frames 4 -> 5
            frame = p < 0.65 ? 4 : 5;
          } else if (this.wAttackPhase === 'recovery') {
            frame = 5;
          } else {
            // Cutscene attack fallback
            const p = 1 - Math.max(0, Math.min(1, this.wAttackTimer / Math.max(0.05, this.wAttackDuration)));
            frame = Math.min(5, Math.floor(p * 6));
          }
        } else if (!this.wGrounded) {
          if (this.wVy < 0) {
            anim = 'jump';
            frame = Math.floor(this.elapsed * 10) % 2;
          } else {
            anim = 'fall';
            frame = Math.floor(this.elapsed * 10) % 2;
          }
        } else if (Math.abs(this.wVx) > 10 || (isIntroWalk && Math.abs(this.wVx) > 2)) {
          anim = 'run';
          frame = Math.floor(this.wWalkClock * 1.15) % 8;
        }

        // Compute equipped gear pose & phase progress so Martial Hero visibly holds & swings every equipped weapon & shield!
        let gearPose: HeroGearPose = 'idle';
        let gearProgress = 0;
        if (this.wRollTimer > 0) {
          gearPose = 'roll';
        } else if (this.wHurtTimer > 0) {
          gearPose = 'hurt';
        } else if (this.wParryTimer > 0) {
          gearPose = 'parry';
          const prof = SHIELD_PROFILES[this.activeParryShield];
          gearProgress = 1 - Math.max(0, Math.min(1, this.wParryTimer / prof.parryWindowSec));
        } else if (this.wGuardTailTimer > 0 && this.wGuardReduction > 0) {
          gearPose = 'guard';
        } else if (this.wDiveSlamming) {
          gearPose = 'dive';
        } else if (this.wAttackPhase === 'windup') {
          gearPose = 'windup';
          gearProgress = 1 - Math.max(0, Math.min(1, this.wAttackPhaseTimer / Math.max(0.03, this.wAttackWindupDur)));
        } else if (this.wAttackPhase === 'active') {
          gearPose = 'active';
          gearProgress = 1 - Math.max(0, Math.min(1, this.wAttackPhaseTimer / Math.max(0.03, this.wAttackActiveDur)));
        } else if (this.wAttackPhase === 'recovery') {
          gearPose = 'recovery';
          gearProgress = 1 - Math.max(0, Math.min(1, this.wAttackPhaseTimer / Math.max(0.03, this.wAttackRecoveryDur)));
        } else if (!this.wGrounded) {
          gearPose = this.wVy < 0 ? 'jump' : 'fall';
        } else if (Math.abs(this.wVx) > 10 || (isIntroWalk && Math.abs(this.wVx) > 2)) {
          gearPose = 'run';
        }

        const equippedShieldSlot = this.getEquippedShieldSlot();
        const gearOpts: HeroGearDrawOpts = {
          footX,
          footY,
          facing: this.wFacing,
          pose: gearPose,
          elapsed: this.elapsed,
          animFrame: frame,
          weapon: this.wWeapon,
          secondaryWeapon: this.getSecondaryWeapon(),
          shield: equippedShieldSlot ? equippedShieldSlot.shield : null,
          comboStep: this.wComboStep,
          phaseProgress: gearProgress,
          awakened: this.wAwakened,
          flash: this.wFlashTimer > 0,
        };

        // Back layer: dual-weapon slung on back / off-hand twin dagger
        if (!flipY && !isRecoverSit) {
          drawHeroBackGear(ctx, gearOpts);
        }

        drawMartialHeroFrame(ctx, this.playerSprite, {
          footX,
          footY,
          facing: this.wFacing,
          anim,
          frame,
          flash: this.wFlashTimer > 0,
          flipY,
        });

        // Front layer: equipped active weapon & equipped shield anchored cleanly to hands/off-arm
        if (!flipY && !isRecoverSit) {
          drawHeroEquippedGear(ctx, gearOpts);
        }

        // Hell's Gate Void Bind glowing violet chains wrapping Martial Hero
        if (this.wGrabPose?.active && this.wGrabPose.bound) {
          const pulse = Math.floor(this.elapsed * 16) % 2 === 0;
          ctx.fillStyle = pulse ? '#e879f9' : '#9333ea';
          ctx.fillRect(footX - 12, footY - 36, 24, 2);
          ctx.fillRect(footX - 13, footY - 25, 26, 2);
          ctx.fillRect(footX - 11, footY - 14, 22, 2);
          ctx.fillStyle = '#f5d0fe';
          ctx.fillRect(footX - 5, footY - 36, 4, 1);
          ctx.fillRect(footX + 4, footY - 25, 4, 1);
          ctx.fillRect(footX - 2, footY - 14, 4, 1);
        }

        // Crisp pixel shield parry arc (or Obsidian Tower guard stance) in front of Martial Hero
        if (this.wParryTimer > 0) {
          const prof = SHIELD_PROFILES[this.activeParryShield];
          const pNorm = Math.max(0, Math.min(1, this.wParryTimer / prof.parryWindowSec));
          const dir = this.wFacing;
          const arcBaseX = footX + dir * 21;
          const arcCenterY = footY - 23;
          for (let i = -14; i <= 14; i += 2) {
            const curve = Math.round((14 - Math.abs(i)) * 0.42) * dir;
            ctx.fillStyle = prof.accentColor;
            ctx.fillRect(arcBaseX + curve, arcCenterY + i, 2, 2);
            if (pNorm > 0.35) {
              ctx.fillStyle = '#fffbeb';
              ctx.fillRect(arcBaseX + curve + dir, arcCenterY + i, 1, 2);
            }
          }
          // Bright center parry star spark
          const sx = arcBaseX + dir * 6;
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(sx - 4, arcCenterY, 9, 1);
          ctx.fillRect(sx, arcCenterY - 4, 1, 9);
        } else if (this.wGuardTailTimer > 0 && this.wGuardReduction > 0) {
          // Subtle Obsidian Tower Guard Barrier
          const dir = this.wFacing;
          const gx = footX + dir * 20;
          const gy = footY - 36;
          ctx.fillStyle = 'rgba(192, 132, 252, 0.32)';
          ctx.fillRect(gx - 2, gy, 5, 28);
          ctx.fillStyle = '#c084fc';
          ctx.fillRect(gx, gy + 2, 2, 24);
        }

        // Crisp dive-slam plunge streak below Martial Hero
        if (this.wDiveSlamming) {
          ctx.fillStyle = '#ffd147';
          ctx.fillRect(footX - 10, footY - 2, 20, 3);
          ctx.fillStyle = '#fff5d6';
          ctx.fillRect(footX - 5, footY + 1, 10, 3);
        }
      }
    }

    // Draw Articulated 60 FPS Multi-Part Dragon (Zone 2 Grand Final Boss & Title Screen only)
    if (!this.isDungeonActive() && this.dAiState !== 'blink_fade') {
      const beatSpeed = this.lastDanceMode ? 17 : this.dFurious ? 14.5 : this.dPhase2Triggered ? 11.5 : 7.5;
      const cPhase = this.cutscene.getPhase();
      let pose: DragonPoseKind = 'hover';

      if (this.dAiState === 'defeated' || this.dAiState === 'death_fakeout') {
        pose = 'defeated';
      } else if (
        this.dAiState === 'p1_beam_sweep' ||
        this.dAiState === 'p2_beam_sweep' ||
        this.dAiState === 'ld_xbeam_sweep' ||
        this.dAiState === 'ld_finisher_breath' ||
        this.dAiState === 'ld_finisher_roar' ||
        (this.dAiState === 'dragon_react' && this.dReactRoared)
      ) {
        pose = 'beam';
      } else if (
        this.dAiState === 'p1_tail_snap' ||
        this.dAiState === 'p2_tail_double' ||
        this.dAiState === 'ld_tailsaw_spin' ||
        this.dAiState === 'ld_finisher_tailslam'
      ) {
        pose = 'tailWhip';
      } else if (
        this.dAiState === 'p1_swoop_dive' ||
        this.dAiState === 'p1_gust_dash' ||
        this.dAiState === 'p2_spiral_charge' ||
        this.dAiState === 'ld_skyfall_crash' ||
        this.dAiState === 'ld_triswoop_dive'
      ) {
        pose = 'swoop';
      } else if (
        this.dAiState === 'p1_shard_volley' ||
        this.dAiState === 'p2_combo_strike' ||
        this.dAiState === 'p2_blink_ambush' ||
        this.dAiState === 'p2_meteor_barrage' ||
        this.dAiState === 'p2_slam_drop' ||
        this.dAiState === 'p2_vortex_bite' ||
        this.dAiState === 'p2_roar_nova_dash' ||
        this.dAiState === 'ld_triple_blink_slash' ||
        this.dAiState === 'ld_bait_uppercut' ||
        this.dAiState === 'ld_wingclap_slam' ||
        this.dAiState === 'ld_phoenix_swarm' ||
        this.dAiState === 'last_dance_charge' ||
        this.dAiState === 'transforming'
      ) {
        pose = 'attack';
      } else if (this.dAiState === 'stunned') {
        pose = 'stunned';
      } else if (
        this.dAiState === 'p1_tail_windup' ||
        this.dAiState === 'p2_tail_windup' ||
        this.dAiState === 'ld_tailsaw_windup' ||
        this.dAiState === 'ld_fake_stagger' ||
        this.dHurtTimer > 0
      ) {
        pose = 'coil';
      }

      const coreCenter = this.getDragonCoreCenter();
      const isMouthEmberActive =
        this.dPhase2Triggered ||
        this.dFurious ||
        this.lastDanceMode ||
        cPhase === 'DRAGON_AMBUSH' ||
        cPhase === 'DEFEAT_CUTSCENE' ||
        this.dAiState === 'p1_shard_volley' ||
        this.dAiState === 'p2_roar_nova_dash' ||
        this.dAiState === 'transforming' ||
        this.dAiState === 'last_dance_charge';

      drawDragonArticulated(ctx, {
        x: this.dX,
        y: this.dY,
        width: WYVERN_W,
        height: WYVERN_H,
        facing: this.dFacing,
        elapsed: this.elapsed,
        beatSpeed,
        pose,
        hurtTimer: this.dHurtTimer,
        isFlash: this.dFlashTimer > 0,
        isMouthEmberActive,
        targetDeltaX: this.wX + 16 - coreCenter.x,
        targetDeltaY: this.wY + 14 - coreCenter.y,
        decapitated: this.cutsceneDecapitated,
        severedHeadX: this.severedHeadX,
        severedHeadY: this.severedHeadY,
        severedHeadGrounded: this.severedHeadGrounded,
        parts: this.dPhase2Triggered ? this.sprites.infernalDragonParts : this.sprites.dragonParts,
      });

      if (this.dAiState === 'transforming') {
        const core = this.getDragonCoreCenter();
        const progress = Math.min(1, Math.max(0, 1 - this.dAiTimer / 1.4));
        const flashOn = Math.floor(this.elapsed * 26) % 2 === 0;
        ctx.fillStyle = flashOn ? '#fff08a' : '#ff7b24';
        for (let k = 0; k < 5; k++) {
          const cx = Math.round(core.x - 14 + k * 7);
          const cy = Math.round(core.y - 10 + ((k * 7) % 16));
          ctx.fillRect(cx, cy, 4, 2);
          ctx.fillRect(cx + 2, cy + 2, 2, 4);
        }
        if (this.dAiTimer <= 0.45) {
          const warnR = Math.round(24 + (1 - this.dAiTimer / 0.45) * 98);
          this.drawPixelRing(
            ctx,
            core.x,
            core.y,
            warnR,
            2,
            flashOn ? '#fff08a' : '#ff7b24'
          );
        } else if (progress > 0.2) {
          ctx.fillStyle = 'rgba(255, 123, 36, 0.24)';
          ctx.fillRect(Math.round(core.x - 18), Math.round(core.y - 18), 36, 36);
        }
      }

      if (this.dAiState === 'p1_tail_snap' || this.dAiState === 'p2_tail_double') {
        const core = this.getDragonCoreCenter();
        const whipDir = this.dFacing;
        const arcX = Math.round(core.x + whipDir * 24);
        const arcY = Math.round(core.y + 2);
        ctx.fillStyle = this.dPhase2Triggered ? '#1d0b24' : '#1e1033';
        ctx.fillRect(arcX - 24, arcY - 6, 48, 8);
        ctx.fillStyle = this.dPhase2Triggered ? '#f26a21' : '#fff1d4';
        ctx.fillRect(arcX - 22, arcY - 4, 44, 4);
        ctx.fillStyle = this.dPhase2Triggered ? '#ffe066' : '#75f5ff';
        ctx.fillRect(arcX + whipDir * 16 - 4, arcY - 5, 8, 6);
        ctx.fillStyle = '#fff6d4';
        ctx.fillRect(arcX + whipDir * 16 - 2, arcY - 3, 4, 2);
      }
    }
  }

  private drawVfxAndLighting(ctx: CanvasRenderingContext2D): void {
    ctx.fillStyle = 'rgba(186, 224, 232, 0.06)';
    for (const bx of [170, 320, 490]) {
      for (let step = 0; step < 18; step++) {
        ctx.fillRect(bx - step * 3, 50 + step * 11, 22, 11);
      }
    }

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';

    if (this.wAwakened && this.wAwakeningTimer <= 0) {
      const wx = Math.round(this.wX + 16);
      const wy = Math.round(this.wY + WARRIOR_FEET_OFFSET - 3);
      const wGrad = ctx.createRadialGradient(wx, wy, 2, wx, wy, 20);
      wGrad.addColorStop(0, 'rgba(255, 168, 52, 0.28)');
      wGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = wGrad;
      ctx.fillRect(wx - 20, wy - 10, 40, 16);
    }

    if (this.dAiState !== 'defeated' && this.dAiState !== 'blink_fade') {
      const chest = this.getDragonMouthOrChestPos();
      const tail = this.getDragonTailTipPos();
      const cx = Math.round(chest.x);
      const cy = Math.round(chest.y);
      const tx = Math.round(tail.x);
      const ty = Math.round(tail.y);
      const pulseR = Math.round(
        this.dFurious ? 34 + Math.sin(this.elapsed * 18) * 4 : this.dPhase2Triggered ? 26 + Math.sin(this.elapsed * 14) * 3 : 15
      );

      const cGrad = ctx.createRadialGradient(cx, cy, 1, cx, cy, pulseR);
      cGrad.addColorStop(
        0,
        this.dFurious
          ? 'rgba(240, 62, 82, 0.56)'
          : this.dPhase2Triggered
            ? 'rgba(255, 123, 36, 0.48)'
            : 'rgba(117, 245, 255, 0.28)'
      );
      cGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = cGrad;
      ctx.fillRect(cx - pulseR, cy - pulseR, pulseR * 2, pulseR * 2);

      const tGrad = ctx.createRadialGradient(tx, ty, 1, tx, ty, 12);
      tGrad.addColorStop(
        0,
        this.dPhase2Triggered ? 'rgba(255, 224, 102, 0.42)' : 'rgba(117, 245, 255, 0.34)'
      );
      tGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = tGrad;
      ctx.fillRect(tx - 12, ty - 12, 24, 24);
    }

    for (const sh of this.shards) {
      const sx = Math.round(sh.x);
      const sy = Math.round(sh.y);
      const grad = ctx.createRadialGradient(sx, sy, 1, sx, sy, 12);
      grad.addColorStop(
        0,
        sh.reflected
          ? 'rgba(255, 209, 71, 0.36)'
          : sh.fiery
            ? 'rgba(255, 123, 36, 0.4)'
            : 'rgba(117, 245, 255, 0.36)'
      );
      grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = grad;
      ctx.fillRect(sx - 12, sy - 12, 24, 24);
    }

    if (this.slashSmear.active) {
      const sx = Math.round(this.slashSmear.x);
      const sy = Math.round(this.slashSmear.y);
      const grad = ctx.createRadialGradient(sx, sy, 2, sx, sy, 16);
      grad.addColorStop(
        0,
        this.wAwakened
          ? 'rgba(255, 123, 36, 0.42)'
          : this.slashSmear.isCrit
            ? 'rgba(255, 215, 80, 0.36)'
            : 'rgba(117, 245, 255, 0.28)'
      );
      grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = grad;
      ctx.fillRect(sx - 16, sy - 16, 32, 32);
    }
    ctx.restore();

    // Sweeping Fire Breath / Crystal Laser / Intersecting X-Beams (crisp stepped pixel beams!)
    if (
      this.dAiState === 'p1_beam_windup' ||
      this.dAiState === 'p2_beam_windup' ||
      this.dAiState === 'ld_xbeam_windup'
    ) {
      const isP2 = this.dAiState !== 'p1_beam_windup';
      const mouth = this.getDragonMouthOrChestPos();
      const len = isP2 ? 400 : 215;
      const teleColor = isP2 ? 'rgba(255, 123, 36, 0.56)' : 'rgba(117, 245, 255, 0.45)';
      const teleWidth = isP2 ? 3 : 1;
      const angles =
        this.dAiState === 'ld_xbeam_windup'
          ? [this.dBeamStartAngle, this.ldXBeamStart2]
          : [this.dBeamStartAngle];
      for (const ang of angles) {
        this.drawPixelBeam(
          ctx,
          mouth.x,
          mouth.y,
          mouth.x + Math.cos(ang) * len,
          mouth.y + Math.sin(ang) * len,
          teleWidth,
          teleColor
        );
      }
    } else if (
      this.dAiState === 'p1_beam_sweep' ||
      this.dAiState === 'p2_beam_sweep' ||
      this.dAiState === 'ld_xbeam_sweep' ||
      this.dAiState === 'ld_finisher_breath'
    ) {
      const isP2 = this.dAiState !== 'p1_beam_sweep';
      const mouth = this.getDragonMouthOrChestPos();
      const len = isP2 ? 415 : 220;
      const angles =
        this.dAiState === 'ld_xbeam_sweep'
          ? [this.dBeamCurrentAngle, this.ldXBeamAngle2]
          : [this.dBeamCurrentAngle];

      for (const ang of angles) {
        const endX = mouth.x + Math.cos(ang) * len;
        const endY = mouth.y + Math.sin(ang) * len;

        this.drawPixelBeam(
          ctx,
          mouth.x,
          mouth.y,
          endX,
          endY,
          this.dAiState === 'ld_xbeam_sweep' ? 20 : isP2 ? 26 : 9,
          isP2 ? '#cf2144' : '#2c41a8'
        );
        this.drawPixelBeam(
          ctx,
          mouth.x,
          mouth.y,
          endX,
          endY,
          this.dAiState === 'ld_xbeam_sweep' ? 11 : isP2 ? 15 : 5,
          isP2 ? '#ff7b24' : '#75f5ff'
        );
        this.drawPixelBeam(
          ctx,
          mouth.x,
          mouth.y,
          endX,
          endY,
          isP2 ? 5 : 2,
          isP2 ? '#fff08a' : '#fff6d4'
        );
      }
    }

    // Sky-Fall Meteor Cataclysm Impact Beacon
    if (this.dAiState === 'ld_skyfall_rise' || this.dAiState === 'ld_skyfall_crash') {
      const tx = Math.round(this.ldSkyTargetX);
      const ty = Math.round(getBaseFloorYAt(tx));
      const flash = Math.floor(this.elapsed * 24) % 2 === 0;
      ctx.fillStyle = flash ? 'rgba(255, 210, 89, 0.34)' : 'rgba(240, 62, 82, 0.34)';
      ctx.fillRect(tx - 18, ty - 160, 36, 160);
      ctx.fillStyle = '#ffd25a';
      ctx.fillRect(tx - 24, ty - 3, 48, 3);
    }

    // Lingering Infernal Flame Patches
    for (const fp of this.flamePatches) {
      const fx = Math.round(fp.x - fp.w / 2);
      const fy = Math.round(fp.y);
      const flicker = Math.floor(this.elapsed * 18) % 2 === 0;
      ctx.fillStyle = '#cf2144';
      ctx.fillRect(fx, fy - 3, fp.w, 3);
      ctx.fillStyle = flicker ? '#ff7b24' : '#e85a1a';
      ctx.fillRect(fx + 2, fy - 5, fp.w - 4, 3);
      ctx.fillStyle = '#fff08a';
      ctx.fillRect(fx + 5, fy - 6, Math.max(4, fp.w - 10), 2);
    }

    // Erupting Flame Pillars (telegraph fissure + tall scorching column)
    for (const fp of this.flamePillars) {
      const fx = Math.round(fp.x);
      const fy = Math.round(fp.y);
      const flicker = Math.floor(this.elapsed * 22) % 2 === 0;
      if (fp.warnTimer > 0) {
        ctx.fillStyle = flicker ? '#ffe066' : '#e85a1a';
        ctx.fillRect(fx - 12, fy - 3, 24, 3);
        ctx.fillStyle = 'rgba(255, 123, 36, 0.25)';
        ctx.fillRect(fx - 2, fy - 80, 4, 80);
      } else {
        ctx.fillStyle = '#cf2144';
        ctx.fillRect(fx - 11, fy - 100, 22, 100);
        ctx.fillStyle = flicker ? '#ff7b24' : '#e85a1a';
        ctx.fillRect(fx - 7, fy - 104, 14, 104);
        ctx.fillStyle = '#fff08a';
        ctx.fillRect(fx - 3, fy - 108, 6, 108);
      }
    }

    // Hovering Ember Trap Orbs
    for (const orb of this.emberOrbs) {
      const ox = Math.round(orb.x);
      const oy = Math.round(orb.y);
      const urgent = orb.fuse < 0.65 && Math.floor(this.elapsed * 22) % 2 === 0;
      ctx.fillStyle = '#1d0b24';
      ctx.fillRect(ox - 6, oy - 6, 12, 12);
      ctx.fillStyle = urgent ? '#fff5d6' : '#cf2144';
      ctx.fillRect(ox - 5, oy - 5, 10, 10);
      ctx.fillStyle = urgent ? '#fff08a' : '#ff7b24';
      ctx.fillRect(ox - 3, oy - 3, 6, 6);
      ctx.fillStyle = '#fff7d6';
      ctx.fillRect(ox - 1, oy - 1, 2, 2);
    }

    // Molten Tail Arcing Flame Waves & Tall Magma Walls
    for (const bw of this.bossWaves) {
      const wx = Math.round(bw.x);
      const wy = Math.round(bw.y);
      if (bw.tall) {
        const flicker = Math.floor(this.elapsed * 22) % 2 === 0;
        ctx.fillStyle = '#cf2144';
        ctx.fillRect(wx - 7, wy - 54, 14, 54);
        ctx.fillStyle = flicker ? '#ff7b24' : '#e85a1a';
        ctx.fillRect(wx - 4, wy - 50, 8, 50);
        ctx.fillStyle = '#fff08a';
        ctx.fillRect(wx - 2, wy - 44, 4, 44);
      } else {
        ctx.fillStyle = '#cf2144';
        ctx.fillRect(wx - 4, wy - 11, 8, 22);
        ctx.fillStyle = '#ff7b24';
        ctx.fillRect(wx - 2, wy - 9, 4, 18);
        ctx.fillStyle = '#fff08a';
        ctx.fillRect(wx - 1, wy - 6, 2, 12);
      }
    }

    // Thunder Fury Lightning Bolts
    for (const bolt of this.lightningQueue) {
      if (bolt.struck && bolt.flashLife > 0) {
        const bx = Math.round(bolt.x);
        ctx.fillStyle = '#a855f7';
        ctx.fillRect(bx - 4, 40, 8, 240);
        ctx.fillStyle = '#ffd25a';
        ctx.fillRect(bx - 2, 40, 4, 240);
        ctx.fillStyle = '#fff7d6';
        ctx.fillRect(bx - 1, 40, 2, 240);
      }
    }

    // Meteor Slash / Blade Flurry Waves
    for (const sw of this.slashWaves) {
      const sx = Math.round(sw.x);
      const sy = Math.round(sw.y);
      ctx.fillStyle = '#ff7b24';
      ctx.fillRect(sx - 3, sy - 9, 6, 18);
      ctx.fillStyle = '#ffe066';
      ctx.fillRect(sx - 2, sy - 7, 4, 14);
      ctx.fillStyle = '#fff7d6';
      ctx.fillRect(sx - 1, sy - 5, 2, 10);
    }

    if (this.slashSmear.active) {
      const p = 1 - this.slashSmear.life / this.slashSmear.maxLife;
      drawHeroWeaponSlashVfx(ctx, {
        x: this.slashSmear.x,
        y: this.slashSmear.y,
        facing: this.slashSmear.facing,
        weapon: this.slashSmear.weapon,
        comboStep: this.slashSmear.comboStep,
        progress: p,
        isCrit: this.slashSmear.isCrit,
        awakened: this.wAwakened,
      });
    }

    for (const sw of this.shockwaves) {
      const r = Math.round(sw.radius);
      ctx.fillStyle = sw.color;
      ctx.fillRect(Math.round(sw.x - r), Math.round(sw.y - 3), 5, 3);
      ctx.fillRect(Math.round(sw.x + r - 5), Math.round(sw.y - 3), 5, 3);
      ctx.fillStyle = '#fff5d6';
      ctx.fillRect(Math.round(sw.x - r + 2), Math.round(sw.y - 5), 2, 2);
      ctx.fillRect(Math.round(sw.x + r - 4), Math.round(sw.y - 5), 2, 2);
    }

    for (const sh of this.shards) {
      const fx = Math.round(sh.x);
      const fy = Math.round(sh.y);
      ctx.fillStyle = sh.fiery ? '#1d0b24' : '#1e1033';
      ctx.fillRect(fx - 5, fy - 4, 10, 8);
      ctx.fillStyle = sh.reflected ? '#f59e0b' : sh.fiery ? '#cf2144' : '#2c41a8';
      ctx.fillRect(fx - 4, fy - 3, 8, 6);
      ctx.fillStyle = sh.reflected ? '#ffd147' : sh.fiery ? '#ff7b24' : '#75f5ff';
      ctx.fillRect(fx - 3, fy - 2, 6, 4);
      ctx.fillStyle = '#fff6d4';
      ctx.fillRect(fx - 1, fy - 1, 2, 2);
    }

    for (const pt of this.particles) {
      ctx.fillStyle = pt.color;
      ctx.fillRect(Math.round(pt.x), Math.round(pt.y), pt.size, pt.size);
    }

    for (const ft of this.floatingTexts) {
      this.drawPixelNumber(ctx, Math.round(ft.x), Math.round(ft.y), ft.text, ft.color, ft.scale);
    }
  }

  private drawPixelNumber(
    ctx: CanvasRenderingContext2D,
    centerX: number,
    y: number,
    text: string,
    color: string,
    scale = 2
  ): void {
    // True 1:1 virtual-texel bitmap glyphs (5x7 normal, 7x9 bold crits) — ZERO mixels!
    const isCrit = scale > 2;
    const glyphs = isCrit ? PIXEL_GLYPHS_7X9 : PIXEL_GLYPHS_5X7;
    const gw = isCrit ? 7 : 5;
    const gh = isCrit ? 9 : 7;
    const adv = gw + 1;
    const totalW = text.length * adv - 1;
    let cursorX = Math.round(centerX - Math.floor(totalW / 2));
    const iy = Math.round(y);

    for (const ch of text) {
      const glyph = glyphs[ch];
      if (!glyph) continue;

      ctx.fillStyle = '#1b102b';
      for (let gy = 0; gy < gh; gy++) {
        for (let gx = 0; gx < gw; gx++) {
          if (glyph[gy][gx] === '1') {
            ctx.fillRect(cursorX + gx - 1, iy + gy, 3, 1);
            ctx.fillRect(cursorX + gx, iy + gy - 1, 1, 3);
          }
        }
      }
      ctx.fillStyle = color;
      for (let gy = 0; gy < gh; gy++) {
        for (let gx = 0; gx < gw; gx++) {
          if (glyph[gy][gx] === '1') {
            ctx.fillRect(cursorX + gx, iy + gy, 1, 1);
          }
        }
      }
      cursorX += adv;
    }
  }
}
