import {
  DUNGEON_ENEMY_SPAWNS,
  DUNGEON_HAZARD_POOLS,
  DUNGEON_PLATFORMS,
  DUNGEON_SLOPES,
  DUNGEON_SOLID_BLOCKS,
  NIGHTBORNE_SPAWN_X,
  SANCTUM_FLOOR_Y,
  SANCTUM_MAX_X,
  SANCTUM_MIN_X,
  SANCTUM_TRIGGER_X,
  getSlopeYAt,
  type DungeonEnemyKind,
  type EnemySpawn,
} from './dungeonMap';
import {
  ENEMY_SPRITE_META,
  getEnemySpriteSheets,
  type EnemySpriteId,
  type EnemySpriteSheet,
} from './sprites';
import { BATTLE_CONFIG, type EquipTier, type WeaponWeightClass } from './types';

export interface HitRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface WarriorGrabPose {
  active: boolean;
  x: number;
  y: number;
  inverted: boolean;
  bound: boolean;
  label: string;
}

export interface EnemyUpdateCallbacks {
  warriorX: number;
  warriorY: number;
  warriorW: number;
  warriorH: number;
  warriorVx: number;
  warriorVy: number;
  warriorGrounded: boolean;
  warriorAlive: boolean;
  warriorParrying: boolean;
  warriorRolling: boolean;
  warriorHealing: boolean;
  warriorAttackPhase: 'none' | 'windup' | 'active' | 'recovery';
  warriorHeavyRecovery: boolean;
  warriorBrokeBind: boolean;
  dragonDefeated: boolean;
  onDamageWarrior: (
    amount: number,
    knockDir: number,
    tag: string,
    opts?: { poison?: boolean; purple?: boolean; parryable?: boolean; unblockable?: boolean },
  ) => boolean; // returns true if parried!
  onSetWarriorGrab: (pose: WarriorGrabPose | null) => void;
  onLaunchWarrior: (vx: number, vy: number) => void;
  onFloatingText: (x: number, y: number, text: string, color: string, scale?: number) => void;
  onBurst: (x: number, y: number, color: string, count: number, speed?: number) => void;
  onShake: (mag: number, dur: number) => void;
  onHitStop: (dur: number) => void;
  onSound: (
    kind:
      | 'hit'
      | 'telegraph'
      | 'arrow'
      | 'cast'
      | 'parry'
      | 'guard_clang'
      | 'poise_break'
      | 'gong'
      | 'heavy_slam'
      | 'chain_bind'
      | 'situp'
      | 'boss_roar'
      | 'boss_slash'
      | 'boss_death'
      | 'enemy_die',
  ) => void;
  warriorParryCounterDmg?: number;
  warriorParryBleed?: boolean;
  onSquadCleared?: (x: number, footY: number, tier: EquipTier, squadId: string) => void;
  onCombatEvent: (
    kind:
      | 'enemy_slain'
      | 'enemy_guard'
      | 'nightborne_start'
      | 'nightborne_phase2'
      | 'nightborne_gong'
      | 'nightborne_situp'
      | 'nightborne_defeated',
    value?: number,
    label?: string,
  ) => void;
}

interface EnemyStatProfile {
  label: string;
  maxHp: number;
  damage: number;
  speed: number;
  aggroRange: number;
  attackRange: number;
  preferredRange: number;
  bodyW: number;
  bodyH: number;
  ranged?: 'arrow' | 'necro_bolt';
  flying?: boolean;
  poisonsOnHit?: boolean;
  elite?: boolean;
  canGuard?: boolean;
  hyperArmor?: boolean;
  attackCooldown: number;
  hitStartFrame: number;
  hitEndFrame: number;
  hitStartFrame2?: number;
  hitEndFrame2?: number;
  telegraphStartFrame: number;
  knockResist: number;
}

const ENEMY_PROFILES: Record<DungeonEnemyKind, EnemyStatProfile> = {
  mcf_skeleton: {
    label: 'Skeleton',
    maxHp: 95,
    damage: 16,
    speed: 66,
    aggroRange: 250,
    attackRange: 44,
    preferredRange: 30,
    bodyW: 24,
    bodyH: 40,
    canGuard: true,
    attackCooldown: 0.98,
    telegraphStartFrame: 3,
    hitStartFrame: 6,
    hitEndFrame: 7,
    knockResist: 0.2,
  },
  mcf_goblin: {
    label: 'Goblin',
    maxHp: 78,
    damage: 15,
    speed: 106,
    aggroRange: 260,
    attackRange: 40,
    preferredRange: 26,
    bodyW: 22,
    bodyH: 34,
    attackCooldown: 0.8,
    telegraphStartFrame: 3,
    hitStartFrame: 6,
    hitEndFrame: 7,
    knockResist: 0.0,
  },
  mcf_mushroom: {
    label: 'Mushroom Brute',
    maxHp: 138,
    damage: 21,
    speed: 54,
    aggroRange: 230,
    attackRange: 46,
    preferredRange: 32,
    bodyW: 26,
    bodyH: 40,
    poisonsOnHit: true,
    hyperArmor: true,
    attackCooldown: 1.15,
    telegraphStartFrame: 3,
    hitStartFrame: 6,
    hitEndFrame: 7,
    knockResist: 0.4,
  },
  mcf_flying_eye: {
    label: 'Flying Eye',
    maxHp: 84,
    damage: 16,
    speed: 96,
    aggroRange: 310,
    attackRange: 48,
    preferredRange: 30,
    bodyW: 26,
    bodyH: 26,
    flying: true,
    attackCooldown: 1.0,
    telegraphStartFrame: 2,
    hitStartFrame: 5,
    hitEndFrame: 7,
    knockResist: 0.0,
  },
  slime: {
    label: 'Toxic Slime',
    maxHp: 90,
    damage: 15,
    speed: 48,
    aggroRange: 225,
    attackRange: 38,
    preferredRange: 24,
    bodyW: 28,
    bodyH: 22,
    poisonsOnHit: true,
    attackCooldown: 1.1,
    telegraphStartFrame: 1,
    hitStartFrame: 2,
    hitEndFrame: 3,
    knockResist: 0.2,
  },
  oco_knight: {
    label: 'Shadow Knight',
    maxHp: 165,
    damage: 23,
    speed: 72,
    aggroRange: 270,
    attackRange: 54,
    preferredRange: 36,
    bodyW: 26,
    bodyH: 42,
    canGuard: true,
    attackCooldown: 1.05,
    telegraphStartFrame: 5,
    hitStartFrame: 8,
    hitEndFrame: 9,
    hitStartFrame2: 13,
    hitEndFrame2: 14,
    knockResist: 0.45,
  },
  oco_archer: {
    label: 'Crypt Archer',
    maxHp: 96,
    damage: 18,
    speed: 72,
    aggroRange: 375,
    attackRange: 320,
    preferredRange: 195,
    bodyW: 24,
    bodyH: 42,
    ranged: 'arrow',
    attackCooldown: 1.45,
    telegraphStartFrame: 5,
    hitStartFrame: 9,
    hitEndFrame: 10,
    knockResist: 0.1,
  },
  oco_necromancer: {
    label: 'Necromancer',
    maxHp: 145,
    damage: 22,
    speed: 52,
    aggroRange: 385,
    attackRange: 330,
    preferredRange: 205,
    bodyW: 26,
    bodyH: 46,
    ranged: 'necro_bolt',
    elite: true,
    attackCooldown: 1.55,
    telegraphStartFrame: 4,
    hitStartFrame: 8,
    hitEndFrame: 9,
    knockResist: 0.25,
  },
  oco_paladin: {
    label: 'Obsidian Paladin',
    maxHp: 225,
    damage: 28,
    speed: 65,
    aggroRange: 275,
    attackRange: 58,
    preferredRange: 38,
    bodyW: 28,
    bodyH: 48,
    elite: true,
    hyperArmor: true,
    attackCooldown: 1.18,
    telegraphStartFrame: 5,
    hitStartFrame: 8,
    hitEndFrame: 10,
    knockResist: 0.6,
  },
  oco_boss_knight: {
    label: 'Forge Warden',
    maxHp: 280,
    damage: 33,
    speed: 60,
    aggroRange: 295,
    attackRange: 64,
    preferredRange: 44,
    bodyW: 34,
    bodyH: 52,
    elite: true,
    hyperArmor: true,
    attackCooldown: 1.25,
    telegraphStartFrame: 4,
    hitStartFrame: 7,
    hitEndFrame: 9,
    hitStartFrame2: 12,
    hitEndFrame2: 13,
    knockResist: 0.7,
  },
  oco_king: {
    label: 'Cinder King',
    maxHp: 330,
    damage: 35,
    speed: 60,
    aggroRange: 310,
    attackRange: 68,
    preferredRange: 46,
    bodyW: 30,
    bodyH: 52,
    elite: true,
    hyperArmor: true,
    attackCooldown: 1.3,
    telegraphStartFrame: 6,
    hitStartFrame: 10,
    hitEndFrame: 12,
    knockResist: 0.72,
  },
};

type EnemyAnimState = 'idle' | 'move' | 'attack' | 'hurt' | 'death';

interface DungeonEnemyEntity {
  id: string;
  kind: DungeonEnemyKind;
  profile: EnemyStatProfile;
  x: number;
  y: number;
  baseY: number;
  vx: number;
  vy: number;
  facing: 1 | -1;
  patrolMinX: number;
  patrolMaxX: number;
  patrolDir: 1 | -1;
  hp: number;
  maxHp: number;
  state: EnemyAnimState;
  animTime: number;
  attackCooldown: number;
  attackHitDidStrike: boolean;
  attackHitDidStrike2: boolean;
  telegraphPlayed: boolean;
  hitFlashTimer: number;
  stunTimer: number;
  hurtTimer: number;
  deathHoldTimer: number;
  removed: boolean;
  countedSlain: boolean;
  // Cunning AI state
  guardTimer: number;
  guardCooldown: number;
  rapidHits: number;
  rapidHitDecay: number;
  tacticalTimer: number; // backstep / flank / leap / dive / teleport cooldown
  feintHoldTimer: number; // delayed feint pause during windup
  feintUsed: boolean;
  slimeAirborne: boolean;
  slimeLandY: number;
  diveActive: boolean;
  hyperArmorGlow: number;
  poise: number;
  maxPoise: number;
  poiseRegenDelay: number;
  parryVulnerableTimer: number;
  squadId: string;
  lootTier: EquipTier;
}

export interface DungeonProjectile {
  x: number;
  y: number;
  vx: number;
  vy: number;
  damage: number;
  kind: 'arrow' | 'necro_bolt' | 'void_wave' | 'void_crescent' | 'shadow_knife' | 'slam_wave';
  reflected: boolean;
  homing?: boolean;
  life: number;
  maxLife: number;
  radius: number;
}

interface HazardZone {
  x: number;
  y: number;
  w: number;
  h: number;
  kind: 'spore_cloud' | 'acid_puddle' | 'cursed_sigil' | 'abyssal_pillar';
  warnTimer: number;
  life: number;
  maxLife: number;
  tickAccum: number;
  damage: number;
  poison?: boolean;
  purple?: boolean;
}

interface BossAfterimage {
  x: number;
  y: number;
  facing: 1 | -1;
  row: number;
  frame: number;
  alpha: number;
}

interface BossMirrorClone {
  x: number;
  y: number;
  vx: number;
  facing: 1 | -1;
  life: number;
  maxLife: number;
  attacked: boolean;
}

// All 25 NightBorne moves (20 Core incl. 5 Undertaker + 5 Surprise) + base flow states
type NightBorneMode =
  | 'dormant'
  | 'idle'
  | 'chase'
  | 'stunned'
  | 'dying'
  | 'dead'
  // --- 20 CORE MOVES ---
  | 'm01_shadow_dash_slash'
  | 'm02_delayed_overhead'
  | 'm03_twin_cross_slash'
  | 'm04_triple_void_flurry'
  | 'm05_backstep_counter'
  | 'm06_void_crescent'
  | 'm07_triple_knives'
  | 'm08_rising_uppercut'
  | 'm09_diving_meteor'
  | 'm10_ground_fissure'
  | 'm11_abyssal_pillars'
  | 'm12_whirlwind_eclipse'
  | 'm13_blink_backstab'
  | 'm14_guard_breaker_thrust'
  | 'm15_shadow_tether_pull'
  | 'm16_undertaker_chokeslam'
  | 'm17_undertaker_tombstone'
  | 'm18_undertaker_last_ride'
  | 'm19_undertaker_old_school'
  | 'm20_undertaker_hells_gate'
  // --- 5 UNPREDICTABLE SURPRISE MOVES ---
  | 's21_gong_blackout'
  | 's22_situp_resurrection'
  | 's23_feint_chokeslam'
  | 's24_mirror_clones'
  | 's25_ruthless_punish';

interface BossAdaptState {
  spamHits: number;
  spamDecay: number;
  airTime: number;
  farTime: number;
  closeTime: number;
  parryCount: number;
  healAttempts: number;
  lastMove: NightBorneMode;
  surpriseCooldown: number;
}

interface NightBorneBoss {
  active: boolean;
  defeated: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  facing: 1 | -1;
  hp: number;
  maxHp: number;
  phase2: boolean;
  overdrive: boolean;
  sitUpUsed: boolean;
  mode: NightBorneMode;
  subPhase: number;
  modeTimer: number;
  animState: EnemyAnimState;
  animTime: number;
  cooldown: number;
  attackDidHit: boolean;
  hitCountInMove: number;
  telegraphShown: boolean;
  unblockableTelegraph: boolean;
  hitFlashTimer: number;
  stunTimer: number;
  targetX: number;
  targetY: number;
  grabbingWarrior: boolean;
  bindTimer: number;
  bindTick: number;
  blackoutTimer: number;
  lightningFlashTimer: number;
  moveLabel: string | null;
  moveLabelTimer: number;
  tetherActive: boolean;
  tetherX: number;
  tetherY: number;
  afterimages: BossAfterimage[];
  clones: BossMirrorClone[];
  adapt: BossAdaptState;
  moveBagIndex: number;
  poise: number;
  maxPoise: number;
  poiseRegenDelay: number;
  parryVulnerableTimer: number;
}

function rectsOverlap(a: HitRect, b: HitRect): boolean {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

function hasSafeGroundAt(testX: number, footY: number): { ok: boolean; groundY: number } {
  for (const pool of DUNGEON_HAZARD_POOLS) {
    if (testX >= pool.x - 10 && testX <= pool.x + pool.w + 10 && Math.abs(pool.y - footY) < 42) {
      return { ok: false, groundY: footY };
    }
  }
  let bestY = Number.POSITIVE_INFINITY;
  for (const blk of DUNGEON_SOLID_BLOCKS) {
    if (testX >= blk.x + 2 && testX <= blk.x + blk.w - 2) {
      if (blk.y >= footY - 22 && blk.y <= footY + 26 && blk.y < bestY) {
        bestY = blk.y;
      }
    }
  }
  for (const plat of DUNGEON_PLATFORMS) {
    if (testX >= plat.x + 2 && testX <= plat.x + plat.w - 2) {
      if (plat.y >= footY - 22 && plat.y <= footY + 26 && plat.y < bestY) {
        bestY = plat.y;
      }
    }
  }
  for (const slope of DUNGEON_SLOPES) {
    const minX = Math.min(slope.x1, slope.x2);
    const maxX = Math.max(slope.x1, slope.x2);
    if (testX >= minX && testX <= maxX) {
      const sy = getSlopeYAt(slope, testX);
      if (sy >= footY - 24 && sy <= footY + 26 && sy < bestY) {
        bestY = sy;
      }
    }
  }
  return bestY < Number.POSITIVE_INFINITY
    ? { ok: true, groundY: bestY }
    : { ok: false, groundY: footY };
}

function isBlockedByWall(x: number, footY: number): boolean {
  for (const blk of DUNGEON_SOLID_BLOCKS) {
    if (
      x >= blk.x - 8 &&
      x <= blk.x + blk.w + 8 &&
      footY - 8 > blk.y + 4 &&
      footY - 34 < blk.y + blk.h
    ) {
      return true;
    }
  }
  return false;
}

export class DungeonEnemySystem {
  private sheets: Record<EnemySpriteId, EnemySpriteSheet>;
  private enemies: DungeonEnemyEntity[] = [];
  private projectiles: DungeonProjectile[] = [];
  private hazards: HazardZone[] = [];
  private boss: NightBorneBoss;

  public enemiesTotal = DUNGEON_ENEMY_SPAWNS.length;
  public enemiesSlain = 0;

  constructor() {
    this.sheets = getEnemySpriteSheets();
    this.boss = this.createInitialBoss();
    this.reset();
  }

  private createInitialBoss(): NightBorneBoss {
    return {
      active: false,
      defeated: false,
      x: NIGHTBORNE_SPAWN_X,
      y: SANCTUM_FLOOR_Y,
      vx: 0,
      vy: 0,
      facing: -1,
      hp: BATTLE_CONFIG.nightborneMaxHp,
      maxHp: BATTLE_CONFIG.nightborneMaxHp,
      phase2: false,
      overdrive: false,
      sitUpUsed: false,
      mode: 'dormant',
      subPhase: 0,
      modeTimer: 0,
      animState: 'idle',
      animTime: 0,
      cooldown: 0.65,
      attackDidHit: false,
      hitCountInMove: 0,
      telegraphShown: false,
      unblockableTelegraph: false,
      hitFlashTimer: 0,
      stunTimer: 0,
      targetX: NIGHTBORNE_SPAWN_X,
      targetY: SANCTUM_FLOOR_Y,
      grabbingWarrior: false,
      bindTimer: 0,
      bindTick: 0,
      blackoutTimer: 0,
      lightningFlashTimer: 0,
      moveLabel: null,
      moveLabelTimer: 0,
      tetherActive: false,
      tetherX: NIGHTBORNE_SPAWN_X,
      tetherY: SANCTUM_FLOOR_Y - 40,
      afterimages: [],
      clones: [],
      adapt: {
        spamHits: 0,
        spamDecay: 0,
        airTime: 0,
        farTime: 0,
        closeTime: 0,
        parryCount: 0,
        healAttempts: 0,
        lastMove: 'idle',
        surpriseCooldown: 3.5,
      },
      moveBagIndex: 0,
      poise: 120,
      maxPoise: 120,
      poiseRegenDelay: 0,
      parryVulnerableTimer: 0,
    };
  }

  public reset(): void {
    this.enemies = DUNGEON_ENEMY_SPAWNS.map((sp) => this.spawnFromSpec(sp));
    this.projectiles = [];
    this.hazards = [];
    this.enemiesSlain = 0;
    this.enemiesTotal = this.enemies.length;
    this.boss = this.createInitialBoss();
  }

  public resetForRetry(checkpointX: number): void {
    this.projectiles = [];
    this.hazards = [];
    this.boss = this.createInitialBoss();
    this.enemies = DUNGEON_ENEMY_SPAWNS.map((sp) => {
      const existing = this.enemies.find((e) => e.id === sp.id);
      if (existing && existing.countedSlain && sp.x < checkpointX - 180) {
        return existing;
      }
      return this.spawnFromSpec(sp);
    });
    this.enemiesSlain = this.enemies.filter((e) => e.countedSlain).length;
  }

  private spawnFromSpec(sp: EnemySpawn): DungeonEnemyEntity {
    const profile = ENEMY_PROFILES[sp.kind];
    return {
      id: sp.id,
      kind: sp.kind,
      profile,
      x: sp.x,
      y: sp.footY,
      baseY: sp.footY,
      vx: 0,
      vy: 0,
      facing: sp.facing ?? -1,
      patrolMinX: sp.patrolMinX,
      patrolMaxX: sp.patrolMaxX,
      patrolDir: sp.facing ?? -1,
      hp: profile.maxHp,
      maxHp: profile.maxHp,
      state: 'idle',
      animTime: Math.random() * 1.4,
      attackCooldown: 0.4 + Math.random() * 0.45,
      attackHitDidStrike: false,
      attackHitDidStrike2: false,
      telegraphPlayed: false,
      hitFlashTimer: 0,
      stunTimer: 0,
      hurtTimer: 0,
      deathHoldTimer: 0,
      removed: false,
      countedSlain: false,
      guardTimer: 0,
      guardCooldown: 0,
      rapidHits: 0,
      rapidHitDecay: 0,
      tacticalTimer: 0.6 + Math.random() * 0.6,
      feintHoldTimer: 0,
      feintUsed: false,
      slimeAirborne: false,
      slimeLandY: sp.footY,
      diveActive: false,
      hyperArmorGlow: 0,
      poise: profile.elite ? 100 : profile.canGuard ? 65 : 0,
      maxPoise: profile.elite ? 100 : profile.canGuard ? 65 : 0,
      poiseRegenDelay: 0,
      parryVulnerableTimer: 0,
      squadId: sp.squadId,
      lootTier: sp.lootTier,
    };
  }

  public get sanctumSealed(): boolean {
    return this.boss.active && !this.boss.defeated;
  }

  public get nightborneActive(): boolean {
    return this.boss.active && !this.boss.defeated;
  }

  public get nightborneHp(): number {
    return Math.max(0, Math.round(this.boss.hp));
  }

  public get nightborneMaxHp(): number {
    return this.boss.maxHp;
  }

  public get nightbornePhase2(): boolean {
    return this.boss.phase2;
  }

  public get nightborneStunned(): boolean {
    return this.boss.stunTimer > 0;
  }

  public get nightborneDefeated(): boolean {
    return this.boss.defeated;
  }

  public get nightborneBlackoutAlpha(): number {
    if (this.boss.blackoutTimer <= 0) return 0;
    return Math.min(0.95, this.boss.blackoutTimer * 3.8);
  }

  public get nightborneLightningAlpha(): number {
    if (this.boss.lightningFlashTimer <= 0) return 0;
    return Math.min(0.85, this.boss.lightningFlashTimer * 4.5);
  }

  public get nightborneEyePos(): { x: number; y: number; visible: boolean } {
    const b = this.boss;
    return {
      x: b.x + b.facing * 6,
      y: b.y - 62,
      visible:
        b.active &&
        !b.defeated &&
        (b.blackoutTimer > 0 || b.mode === 's22_situp_resurrection'),
    };
  }

  public get nightborneMoveLabel(): string | null {
    return this.boss.moveLabelTimer > 0 ? this.boss.moveLabel : null;
  }

  public get warriorBoundByBoss(): boolean {
    return this.boss.bindTimer > 0;
  }

  public get nightbornePoise(): number {
    return Math.round(this.boss.poise);
  }

  public get nightborneMaxPoise(): number {
    return this.boss.maxPoise;
  }

  public getMinimapEnemies(): { x: number; y: number; elite: boolean }[] {
    const out: { x: number; y: number; elite: boolean }[] = [];
    for (const e of this.enemies) {
      if (e.removed || e.state === 'death') continue;
      out.push({ x: e.x, y: e.y, elite: e.profile.elite });
    }
    return out;
  }

  public update(dt: number, cb: EnemyUpdateCallbacks): void {
    if (!cb.dragonDefeated) return;

    const wCenterX = cb.warriorX + cb.warriorW * 0.5;
    const wCenterY = cb.warriorY + cb.warriorH * 0.5;
    const wFootY = cb.warriorY + cb.warriorH;

    // 1. Update Regular & Elite Enemies
    for (const e of this.enemies) {
      if (e.removed) continue;
      const distX = Math.abs(e.x - wCenterX);
      if (distX > 960 && e.state !== 'death') continue;
      this.updateEnemy(e, dt, wCenterX, wCenterY, wFootY, cb);
    }

    // 2. Update NightBorne 25-Move Final Boss
    this.updateNightBorne(dt, wCenterX, wCenterY, wFootY, cb);

    // 3. Update Projectiles & Void Waves
    this.updateProjectiles(dt, wCenterX, wCenterY, cb);

    // 4. Update Ground Hazards (Spore Clouds, Acid Puddles, Cursed Sigils, Abyssal Pillars)
    this.updateHazards(dt, wCenterX, wCenterY, cb);
  }

  // =========================================================================
  // CUNNING ZONE 2 ENEMY AI (ALL 11 TYPES)
  // =========================================================================

  private updateEnemy(
    e: DungeonEnemyEntity,
    dt: number,
    wCenterX: number,
    wCenterY: number,
    wFootY: number,
    cb: EnemyUpdateCallbacks,
  ): void {
    const meta = ENEMY_SPRITE_META[e.kind];
    const p = e.profile;

    if (e.hitFlashTimer > 0) e.hitFlashTimer = Math.max(0, e.hitFlashTimer - dt);
    if (e.attackCooldown > 0) e.attackCooldown = Math.max(0, e.attackCooldown - dt);
    if (e.guardTimer > 0) e.guardTimer = Math.max(0, e.guardTimer - dt);
    if (e.guardCooldown > 0) e.guardCooldown = Math.max(0, e.guardCooldown - dt);
    if (e.tacticalTimer > 0) e.tacticalTimer = Math.max(0, e.tacticalTimer - dt);
    if (e.hyperArmorGlow > 0) e.hyperArmorGlow = Math.max(0, e.hyperArmorGlow - dt);
    if (e.parryVulnerableTimer > 0) e.parryVulnerableTimer = Math.max(0, e.parryVulnerableTimer - dt);
    if (e.maxPoise > 0) {
      if (e.poiseRegenDelay > 0) {
        e.poiseRegenDelay = Math.max(0, e.poiseRegenDelay - dt);
      } else if (e.stunTimer <= 0 && e.poise < e.maxPoise) {
        e.poise = Math.min(e.maxPoise, e.poise + 18 * dt);
      }
    }
    if (e.rapidHitDecay > 0) {
      e.rapidHitDecay -= dt;
      if (e.rapidHitDecay <= 0) e.rapidHits = 0;
    }

    if (e.state === 'death') {
      e.animTime += dt;
      const deathSpec = meta.anims.death;
      const deathDur = deathSpec.frames / deathSpec.fps;
      if (e.animTime >= deathDur) {
        e.deathHoldTimer += dt;
        if (e.deathHoldTimer >= 1.1) e.removed = true;
      }
      return;
    }

    if (e.stunTimer > 0) {
      e.stunTimer = Math.max(0, e.stunTimer - dt);
      e.vx *= Math.max(0, 1 - 10 * dt);
      this.applyEnemyHorizontalMove(e, dt);
      e.state = 'hurt';
      e.animTime += dt;
      return;
    }

    // Slime airborne ambush leap arc -> splatters toxic acid puddle on landing!
    if (e.slimeAirborne) {
      e.vy += 680 * dt;
      e.x = Math.max(e.patrolMinX - 48, Math.min(e.patrolMaxX + 48, e.x + e.vx * dt));
      e.y += e.vy * dt;
      e.animTime += dt;
      if (e.vy > 0 && e.y >= e.slimeLandY) {
        e.y = e.slimeLandY;
        e.vy = 0;
        e.vx = 0;
        e.slimeAirborne = false;
        e.state = 'idle';
        e.attackCooldown = 1.1;
        this.spawnHazard({
          x: e.x - 24,
          y: e.y - 6,
          w: 48,
          h: 8,
          kind: 'acid_puddle',
          warnTimer: 0,
          life: 3.0,
          maxLife: 3.0,
          tickAccum: 0,
          damage: 9,
          poison: true,
        });
        cb.onBurst(e.x, e.y - 4, '#a3f74d', 12, 105);
        this.tryEnemyMeleeStrike(e, cb, 1.15);
      }
      return;
    }

    if (e.hurtTimer > 0) {
      e.hurtTimer = Math.max(0, e.hurtTimer - dt);
      e.vx *= Math.max(0, 1 - 9 * dt);
      this.applyEnemyHorizontalMove(e, dt);
      e.state = 'hurt';
      e.animTime += dt;
      if (e.hurtTimer <= 0) {
        e.state = 'idle';
        e.animTime = 0;
      }
      return;
    }

    const dx = wCenterX - e.x;
    const dy = p.flying ? wCenterY - e.y : wFootY - e.y;
    const absDx = Math.abs(dx);
    const absDy = Math.abs(dy);
    const inAggro = cb.warriorAlive && absDx <= p.aggroRange && absDy <= (p.flying ? 225 : 130);

    // Punish Warrior heal or heavy recovery whiff!
    if (inAggro && (cb.warriorHealing || cb.warriorHeavyRecovery) && e.state !== 'attack') {
      e.attackCooldown = Math.min(e.attackCooldown, 0.12);
      e.guardTimer = 0;
    }

    // Active Guard Stance (OcO Knight / Skeleton)
    if (e.guardTimer > 0) {
      e.facing = dx >= 0 ? 1 : -1;
      e.vx = 0;
      e.state = 'idle';
      e.animTime += dt * 0.5;
      // Drop guard immediately to counter-punish if player enters recovery or heals!
      if (
        (cb.warriorAttackPhase === 'recovery' || cb.warriorHealing) &&
        absDx <= p.attackRange + 14 &&
        absDy <= 42
      ) {
        e.guardTimer = 0;
        this.startEnemyAttack(e);
      }
      return;
    }

    // Active Attack State
    if (e.state === 'attack') {
      const spec = meta.anims.attack;
      // Delayed Feint pause for Shadow Knight / Skeleton before strike!
      if (e.feintHoldTimer > 0) {
        e.feintHoldTimer -= dt;
        e.facing = dx >= 0 ? 1 : -1;
        return;
      }

      e.animTime += dt;
      const frame = Math.floor(e.animTime * spec.fps);

      if (!e.telegraphPlayed && frame >= p.telegraphStartFrame) {
        e.telegraphPlayed = true;
        cb.onSound('telegraph');
        // Occasional delayed feint on Knight/Skeleton to punish panic rolls
        if ((e.kind === 'oco_knight' || e.kind === 'mcf_skeleton') && !e.feintUsed && Math.random() < 0.35) {
          e.feintUsed = true;
          e.feintHoldTimer = 0.22;
        }
      }

      if (!e.attackHitDidStrike && frame >= p.hitStartFrame && frame <= p.hitEndFrame) {
        e.attackHitDidStrike = true;
        if (p.ranged) {
          this.fireEnemyProjectile(e, wCenterX, wCenterY, cb);
        } else {
          this.tryEnemyMeleeStrike(e, cb, 1.0);
          // Paladin & Boss Knight release a ground-slam shockwave!
          if (e.kind === 'oco_paladin' || e.kind === 'oco_boss_knight') {
            cb.onShake(4.2, 0.16);
            cb.onBurst(e.x + e.facing * 26, e.y - 4, '#fb923c', 12, 115);
            this.projectiles.push({
              x: e.x + e.facing * 24,
              y: e.y - 10,
              vx: e.facing * 190,
              vy: 0,
              damage: Math.round(p.damage * 0.8),
              kind: 'slam_wave',
              reflected: false,
              life: 0,
              maxLife: 0.72,
              radius: 10,
            });
          }
        }
      }

      if (
        !p.ranged &&
        p.hitStartFrame2 !== undefined &&
        p.hitEndFrame2 !== undefined &&
        !e.attackHitDidStrike2 &&
        frame >= p.hitStartFrame2 &&
        frame <= p.hitEndFrame2
      ) {
        e.attackHitDidStrike2 = true;
        e.facing = dx >= 0 ? 1 : -1;
        this.tryEnemyMeleeStrike(e, cb, 1.08);
      }

      if (!p.ranged && frame >= p.hitStartFrame - 1 && frame <= p.hitEndFrame) {
        e.vx = e.facing * (p.flying ? 145 : e.kind === 'mcf_goblin' ? 115 : 78);
        this.applyEnemyHorizontalMove(e, dt);
      } else {
        e.vx *= Math.max(0, 1 - 12 * dt);
      }

      if (frame >= spec.frames) {
        e.state = 'idle';
        e.animTime = 0;
        e.diveActive = false;
        e.feintUsed = false;
        e.attackCooldown = p.attackCooldown * (0.85 + Math.random() * 0.25);
        // Goblin retreats after slashing; Knight may raise shield guard
        if (e.kind === 'mcf_goblin' && absDx < 55) {
          e.vx = -e.facing * 170;
          this.applyEnemyHorizontalMove(e, 0.14);
        } else if (p.canGuard && e.guardCooldown <= 0 && absDx < 85 && Math.random() < 0.35) {
          e.guardTimer = 0.7;
          e.guardCooldown = 2.6;
        }
      }
      return;
    }

    // --- FLYING EYE: Circles blind upper angles, dives during Warrior jumps or attack recovery! ---
    if (p.flying) {
      if (inAggro) {
        e.facing = dx >= 0 ? 1 : -1;
        const punishWindow = !cb.warriorGrounded || cb.warriorAttackPhase === 'recovery' || cb.warriorHealing;
        if (punishWindow && absDx <= 115 && e.attackCooldown <= 0) {
          e.diveActive = true;
        }
        if (absDx <= p.attackRange && absDy <= 40 && e.attackCooldown <= 0) {
          this.startEnemyAttack(e);
          return;
        }
        // Hover at a blind upper diagonal unless diving to punish
        const goalX = e.diveActive ? wCenterX : wCenterX - e.facing * 52;
        const goalY = e.diveActive ? wCenterY : wCenterY - 62 + Math.sin(e.animTime * 4) * 12;
        const tdx = goalX - e.x;
        const tdy = goalY - e.y;
        const dist = Math.max(1, Math.hypot(tdx, tdy));
        const spd = e.diveActive ? p.speed * 1.55 : p.speed;
        e.vx = (tdx / dist) * spd;
        e.vy = (tdy / dist) * spd;
        e.x = Math.max(e.patrolMinX - 130, Math.min(e.patrolMaxX + 130, e.x + e.vx * dt));
        e.y = Math.max(e.baseY - 130, Math.min(e.baseY + 130, e.y + e.vy * dt));
        e.state = 'move';
        e.animTime += dt;
      } else {
        e.animTime += dt;
        e.x += e.patrolDir * p.speed * 0.45 * dt;
        if (e.x <= e.patrolMinX) {
          e.x = e.patrolMinX;
          e.patrolDir = 1;
        } else if (e.x >= e.patrolMaxX) {
          e.x = e.patrolMaxX;
          e.patrolDir = -1;
        }
        e.facing = e.patrolDir;
        e.y = e.baseY + Math.sin(e.animTime * 2.4 + e.x * 0.02) * 14;
        e.state = 'idle';
      }
      return;
    }

    // --- GROUND ENEMY AI ---
    if (inAggro) {
      e.facing = dx >= 0 ? 1 : -1;

      // NECROMANCER: Teleports away when rushed + casts delayed Cursed Ground Sigils beneath player's feet!
      if (e.kind === 'oco_necromancer') {
        if (absDx < 82 && e.tacticalTimer <= 0) {
          e.tacticalTimer = 3.2;
          const destX = dx > 0 ? e.patrolMinX + 24 : e.patrolMaxX - 24;
          cb.onBurst(e.x, e.y - 24, '#c084fc', 16, 120);
          if (hasSafeGroundAt(destX, e.y).ok) {
            e.x = destX;
            cb.onBurst(e.x, e.y - 24, '#e879f9', 16, 120);
            cb.onSound('cast');
          }
          return;
        }
        if (absDx <= p.attackRange && e.attackCooldown <= 0) {
          // Cast delayed Cursed Ground Sigil under Warrior's feet on alternating casts
          if (Math.random() < 0.48) {
            this.spawnHazard({
              x: wCenterX - 22,
              y: wFootY - 6,
              w: 44,
              h: 64,
              kind: 'cursed_sigil',
              warnTimer: 0.72,
              life: 0.42,
              maxLife: 0.42,
              tickAccum: 0,
              damage: 24,
              purple: true,
            });
            cb.onSound('cast');
            cb.onFloatingText(e.x, e.y - 54, 'CURSE!', '#e879f9', 0.95);
          }
          this.startEnemyAttack(e);
          return;
        }
      }

      // ARCHER: Kites backward & hops back if rushed, fires predictive lead arrows
      if (e.kind === 'oco_archer') {
        if (absDx < 86 && e.tacticalTimer <= 0) {
          e.tacticalTimer = 2.1;
          e.vx = -e.facing * 210;
          this.applyEnemyHorizontalMove(e, 0.22);
          cb.onBurst(e.x, e.y - 4, '#94a3b8', 6, 65);
        }
        if (absDx <= p.attackRange && e.attackCooldown <= 0) {
          this.startEnemyAttack(e);
          return;
        }
        if (absDx < 110) {
          e.vx = -e.facing * p.speed * 0.85;
          const moved = this.applyEnemyHorizontalMove(e, dt);
          e.state = moved ? 'move' : 'idle';
          e.animTime += dt;
        } else if (absDx > p.attackRange - 24) {
          e.vx = e.facing * p.speed * 0.85;
          const moved = this.applyEnemyHorizontalMove(e, dt);
          e.state = moved ? 'move' : 'idle';
          e.animTime += dt;
        } else {
          e.vx = 0;
          e.state = 'idle';
          e.animTime += dt;
        }
        return;
      }

      // SLIME: Unexpected high ambush leap -> acid puddle!
      if (e.kind === 'slime' && absDx > 52 && absDx < 155 && absDy < 46 && e.tacticalTimer <= 0) {
        e.tacticalTimer = 3.0;
        e.slimeAirborne = true;
        e.slimeLandY = e.y;
        e.vy = -255;
        e.vx = Math.max(-155, Math.min(155, dx * 1.45));
        cb.onSound('telegraph');
        cb.onBurst(e.x, e.y - 4, '#a3f74d', 8, 80);
        return;
      }

      // GOBLIN: Flanks behind player swiftly when mid-range!
      if (e.kind === 'mcf_goblin' && absDx > 48 && absDx < 120 && absDy < 34 && e.tacticalTimer <= 0) {
        e.tacticalTimer = 2.4;
        const behindX = wCenterX + e.facing * 36;
        if (hasSafeGroundAt(behindX, e.y).ok && !isBlockedByWall(behindX, e.y)) {
          cb.onBurst(e.x, e.y - 12, '#86efac', 7, 85);
          e.x = Math.max(e.patrolMinX - 48, Math.min(e.patrolMaxX + 48, behindX));
          e.facing = wCenterX >= e.x ? 1 : -1;
          this.startEnemyAttack(e);
          return;
        }
      }

      // CINDER KING: Royal shadow-step behind player if mid-range or pressured!
      if (e.kind === 'oco_king' && absDx > 68 && absDx < 190 && e.tacticalTimer <= 0) {
        e.tacticalTimer = 3.6;
        const behindX = wCenterX + (dx > 0 ? 44 : -44);
        if (hasSafeGroundAt(behindX, e.y).ok && !isBlockedByWall(behindX, e.y)) {
          cb.onBurst(e.x, e.y - 28, '#fbbf24', 16, 130);
          e.x = Math.max(e.patrolMinX - 48, Math.min(e.patrolMaxX + 48, behindX));
          e.facing = wCenterX >= e.x ? 1 : -1;
          cb.onBurst(e.x, e.y - 28, '#f59e0b', 16, 130);
          cb.onSound('telegraph');
          this.startEnemyAttack(e);
          return;
        }
      }

      // KNIGHT / SKELETON: Reactive shield guard when Warrior starts an attack windup nearby!
      if (
        p.canGuard &&
        cb.warriorAttackPhase === 'windup' &&
        absDx <= 72 &&
        absDy <= 42 &&
        e.guardCooldown <= 0 &&
        Math.random() < 0.45
      ) {
        e.guardTimer = 0.65;
        e.guardCooldown = 2.4;
        return;
      }

      // Standard ranged fallback for Necromancer movement
      if (p.ranged) {
        if (absDx < 96) {
          e.vx = -e.facing * p.speed * 0.72;
          const moved = this.applyEnemyHorizontalMove(e, dt);
          e.state = moved ? 'move' : 'idle';
          e.animTime += dt;
        } else if (absDx > p.attackRange - 20) {
          e.vx = e.facing * p.speed * 0.85;
          const moved = this.applyEnemyHorizontalMove(e, dt);
          e.state = moved ? 'move' : 'idle';
          e.animTime += dt;
        } else {
          e.vx = 0;
          e.state = 'idle';
          e.animTime += dt;
        }
        return;
      }

      // Melee Attack or Pursue
      if (absDx <= p.attackRange && absDy <= 42 && e.attackCooldown <= 0) {
        this.startEnemyAttack(e);
        return;
      }

      if (absDx > p.preferredRange) {
        e.vx = e.facing * p.speed;
        const moved = this.applyEnemyHorizontalMove(e, dt);
        e.state = moved ? 'move' : 'idle';
        e.animTime += dt;
      } else {
        e.vx = 0;
        e.state = 'idle';
        e.animTime += dt;
      }
    } else {
      // Calm ledge patrol
      e.vx = e.patrolDir * p.speed * 0.48;
      const moved = this.applyEnemyHorizontalMove(e, dt);
      if (!moved || e.x <= e.patrolMinX) {
        e.patrolDir = 1;
      } else if (e.x >= e.patrolMaxX) {
        e.patrolDir = -1;
      }
      e.facing = e.patrolDir;
      e.state = 'move';
      e.animTime += dt;
    }
  }

  private applyEnemyHorizontalMove(e: DungeonEnemyEntity, dt: number): boolean {
    if (Math.abs(e.vx) < 1) return false;
    const nextX = e.x + e.vx * dt;
    const minBound = e.patrolMinX - 58;
    const maxBound = e.patrolMaxX + 58;
    if (nextX < minBound || nextX > maxBound) return false;

    if (e.profile.flying) {
      e.x = nextX;
      return true;
    }

    const lookAheadX = nextX + Math.sign(e.vx) * (e.profile.bodyW * 0.45);
    if (isBlockedByWall(lookAheadX, e.y)) return false;

    const floorCheck = hasSafeGroundAt(lookAheadX, e.y);
    if (!floorCheck.ok) return false;

    e.x = nextX;
    const centerGround = hasSafeGroundAt(e.x, e.y);
    if (centerGround.ok) {
      e.y += (centerGround.groundY - e.y) * Math.min(1, dt * 16);
    }
    return true;
  }

  private startEnemyAttack(e: DungeonEnemyEntity): void {
    e.state = 'attack';
    e.animTime = 0;
    e.vx = 0;
    e.attackHitDidStrike = false;
    e.attackHitDidStrike2 = false;
    e.telegraphPlayed = false;
    e.feintHoldTimer = 0;
  }

  private tryEnemyMeleeStrike(e: DungeonEnemyEntity, cb: EnemyUpdateCallbacks, mult = 1.0): void {
    if (!cb.warriorAlive) return;
    const p = e.profile;
    const reach = p.attackRange + 8;
    const hitBox: HitRect = {
      x: e.facing === 1 ? e.x - 4 : e.x - reach,
      y: p.flying ? e.y - 20 : e.y - p.bodyH - 4,
      w: reach + 4,
      h: p.flying ? 40 : p.bodyH + 6,
    };
    const warriorBox: HitRect = {
      x: cb.warriorX,
      y: cb.warriorY,
      w: cb.warriorW,
      h: cb.warriorH,
    };
    if (!rectsOverlap(hitBox, warriorBox)) return;

    const parried = cb.onDamageWarrior(Math.round(p.damage * mult), e.facing, p.label, {
      poison: p.poisonsOnHit,
      parryable: true,
    });
    if (parried) {
      const counterDmg = cb.warriorParryCounterDmg ?? 28;
      const isSpiked = !!cb.warriorParryBleed;
      e.stunTimer = isSpiked ? 1.65 : 1.5;
      e.parryVulnerableTimer = 2.1;
      e.guardTimer = 0;
      if (e.maxPoise > 0) {
        e.poise = Math.max(0, e.poise - 55);
        e.poiseRegenDelay = 2.6;
      }
      e.hitFlashTimer = 0.18;
      e.vx = -e.facing * 155 * (1 - p.knockResist * 0.5);
      e.hp = Math.max(0, e.hp - counterDmg);
      cb.onFloatingText(
        e.x,
        e.y - p.bodyH - 12,
        isSpiked ? `SPIKE PARRY! -${counterDmg}` : `PARRY! -${counterDmg}`,
        isSpiked ? '#fb7185' : '#fde047',
        isSpiked ? 2.2 : 2.1,
      );
      cb.onBurst(e.x, e.y - p.bodyH * 0.5, isSpiked ? '#fb7185' : '#fde047', isSpiked ? 22 : 16, 155);
      if (e.hp <= 0) this.killEnemy(e, cb);
    }
  }

  private fireEnemyProjectile(
    e: DungeonEnemyEntity,
    targetX: number,
    targetY: number,
    cb: EnemyUpdateCallbacks,
  ): void {
    const startX = e.x + e.facing * 14;
    const startY = e.y - e.profile.bodyH * 0.62;

    if (e.profile.ranged === 'arrow') {
      // Predictive lead aiming ahead of a moving Warrior!
      const speed = 280;
      const rawDist = Math.max(1, Math.hypot(targetX - startX, targetY - startY));
      const leadT = Math.min(0.65, rawDist / speed);
      const leadX = targetX + cb.warriorVx * leadT * 0.68;
      const leadY = targetY + cb.warriorVy * leadT * 0.28;
      const dx = leadX - startX;
      const dy = leadY - startY;
      const dist = Math.max(1, Math.hypot(dx, dy));

      this.projectiles.push({
        x: startX,
        y: startY,
        vx: (dx / dist) * speed,
        vy: Math.max(-90, Math.min(90, (dy / dist) * speed)),
        damage: e.profile.damage,
        kind: 'arrow',
        reflected: false,
        life: 0,
        maxLife: 2.2,
        radius: 6,
      });
      cb.onSound('arrow');
      return;
    }

    // Necromancer fires curving homing dark bolts!
    const dx = targetX - startX;
    const dy = targetY - startY;
    const baseAngle = Math.atan2(dy, dx);
    const speed = 182;
    for (const spread of [-0.22, 0.22]) {
      const a = baseAngle + spread;
      this.projectiles.push({
        x: startX,
        y: startY,
        vx: Math.cos(a) * speed,
        vy: Math.sin(a) * speed,
        damage: e.profile.damage,
        kind: 'necro_bolt',
        reflected: false,
        homing: true,
        life: 0,
        maxLife: 2.8,
        radius: 7,
      });
    }
    cb.onBurst(startX, startY, '#c084fc', 8, 65);
    cb.onSound('cast');
  }

  private spawnHazard(h: HazardZone): void {
    this.hazards.push(h);
    if (this.hazards.length > 20) this.hazards.shift();
  }

  private updateHazards(
    dt: number,
    wCenterX: number,
    wCenterY: number,
    cb: EnemyUpdateCallbacks,
  ): void {
    const wBox: HitRect = {
      x: cb.warriorX,
      y: cb.warriorY,
      w: cb.warriorW,
      h: cb.warriorH,
    };
    for (let i = this.hazards.length - 1; i >= 0; i--) {
      const hz = this.hazards[i];
      if (hz.warnTimer > 0) {
        hz.warnTimer -= dt;
        if (hz.warnTimer <= 0) {
          cb.onBurst(hz.x + hz.w * 0.5, hz.y, hz.purple ? '#c084fc' : '#a3f74d', 16, 130);
          if (hz.kind === 'abyssal_pillar') {
            cb.onShake(5.5, 0.2);
            cb.onSound('heavy_slam');
          } else {
            cb.onSound('cast');
          }
        }
        continue;
      }
      hz.life -= dt;
      if (hz.life <= 0) {
        this.hazards.splice(i, 1);
        continue;
      }
      hz.tickAccum -= dt;
      if (cb.warriorAlive && hz.tickAccum <= 0) {
        const hzBox: HitRect =
          hz.kind === 'cursed_sigil' || hz.kind === 'abyssal_pillar'
            ? { x: hz.x, y: hz.y - hz.h, w: hz.w, h: hz.h + 8 }
            : { x: hz.x, y: hz.y - hz.h, w: hz.w, h: hz.h + 6 };
        if (rectsOverlap(hzBox, wBox)) {
          hz.tickAccum = hz.kind === 'abyssal_pillar' || hz.kind === 'cursed_sigil' ? 0.55 : 0.65;
          const knockDir = wCenterX >= hz.x + hz.w * 0.5 ? 1 : -1;
          cb.onDamageWarrior(hz.damage, knockDir, hz.kind === 'abyssal_pillar' ? 'Abyssal Pillar' : 'Hazard', {
            poison: hz.poison,
            purple: hz.purple,
            parryable: false,
          });
        }
      }
    }
    void wCenterY;
  }

  // =========================================================================
  // NIGHTBORNE FINAL BOSS — 25 MOVES (20 CORE + 5 SURPRISE) & ADAPTIVE AI
  // =========================================================================

  private setBossMove(
    mode: NightBorneMode,
    label: string | null = null,
    unblockable = false,
  ): void {
    const b = this.boss;
    b.mode = mode;
    b.subPhase = 0;
    b.modeTimer = 0;
    b.animTime = 0;
    b.attackDidHit = false;
    b.hitCountInMove = 0;
    b.telegraphShown = false;
    b.unblockableTelegraph = unblockable;
    b.tetherActive = false;
    b.adapt.lastMove = mode;
    if (label) {
      b.moveLabel = label;
      b.moveLabelTimer = 1.65;
    }
  }

  private finishBossMove(cb: EnemyUpdateCallbacks, baseCd = 0.72): void {
    const b = this.boss;
    if (b.grabbingWarrior) {
      b.grabbingWarrior = false;
      cb.onSetWarriorGrab(null);
    }
    b.tetherActive = false;
    b.unblockableTelegraph = false;
    b.y = SANCTUM_FLOOR_Y;
    b.vx = 0;
    b.vy = 0;
    const cdMult = b.overdrive ? 0.6 : b.phase2 ? 0.74 : 1.0;
    b.mode = 'idle';
    b.modeTimer = 0.22 * cdMult;
    b.cooldown = baseCd * cdMult;
  }

  private selectNextNightBorneMove(
    dx: number,
    absDx: number,
    wCenterX: number,
    wCenterY: number,
    cb: EnemyUpdateCallbacks,
  ): void {
    const b = this.boss;
    const ad = b.adapt;

    // SURPRISE #25: Ruthless Heal / Heavy Recovery Punish!
    if ((cb.warriorHealing || cb.warriorHeavyRecovery) && ad.surpriseCooldown <= 0) {
      ad.surpriseCooldown = 4.5;
      ad.healAttempts++;
      this.setBossMove('s25_ruthless_punish', 'RUTHLESS PUNISH!');
      b.targetX = Math.max(SANCTUM_MIN_X + 46, Math.min(SANCTUM_MAX_X - 46, wCenterX - Math.sign(dx || 1) * 56));
      cb.onBurst(b.x, b.y - 44, '#e879f9', 22, 160);
      cb.onSound('telegraph');
      return;
    }

    // Check Unpredictable Surprise Moves (#21, #23, #24)
    if (ad.surpriseCooldown <= 0 && Math.random() < (b.phase2 ? 0.34 : 0.2)) {
      ad.surpriseCooldown = b.overdrive ? 4.2 : 6.2;
      const roll = Math.random();
      if (roll < 0.38) {
        // SURPRISE #21: UNDERTAKER GONG BLACKOUT!
        this.setBossMove('s21_gong_blackout', 'GONG OF THE ABYSS!');
        b.blackoutTimer = 0.68;
        b.targetX = Math.max(SANCTUM_MIN_X + 48, Math.min(SANCTUM_MAX_X - 48, wCenterX - Math.sign(dx || 1) * 58));
        cb.onSound('gong');
        cb.onShake(6, 0.35);
        cb.onCombatEvent('nightborne_gong');
        return;
      } else if (roll < 0.7) {
        // SURPRISE #23: FEINT-CANCEL INTO CHOKESLAM!
        this.setBossMove('s23_feint_chokeslam', 'FEINT -> CHOKESLAM!', true);
        cb.onSound('telegraph');
        return;
      } else {
        // SURPRISE #24: PHANTOM MIRROR CLONE AMBUSH!
        this.setBossMove('s24_mirror_clones', 'PHANTOM MIRRORS!');
        cb.onSound('boss_roar');
        cb.onBurst(b.x, b.y - 44, '#c084fc', 26, 155);
        return;
      }
    }

    // Adaptive Core Pool weighted by player habits!
    const candidates: NightBorneMode[] = [];

    // Anti-spam counters when player mashes close hits
    if (ad.spamHits >= 3) {
      candidates.push('m05_backstep_counter', 'm12_whirlwind_eclipse', 'm16_undertaker_chokeslam');
      ad.spamHits = 0;
    }

    // Anti-air counters when player jumps / camps upper ledges
    if (wCenterY < SANCTUM_FLOOR_Y - 78 || ad.airTime > 1.3) {
      candidates.push('m08_rising_uppercut', 'm09_diving_meteor', 'm19_undertaker_old_school');
      ad.airTime = 0;
    }

    // Parry-breaker / Undertaker Grabs when player fishes for parries
    if (ad.parryCount >= 2) {
      candidates.push(
        'm14_guard_breaker_thrust',
        'm16_undertaker_chokeslam',
        'm17_undertaker_tombstone',
        'm18_undertaker_last_ride',
        'm20_undertaker_hells_gate',
      );
      ad.parryCount = 0;
    }

    // Distance-aware repertoire ensuring ALL 20 core moves rotate dynamically!
    if (absDx < 115) {
      candidates.push(
        'm02_delayed_overhead',
        'm03_twin_cross_slash',
        'm04_triple_void_flurry',
        'm05_backstep_counter',
        'm12_whirlwind_eclipse',
        'm14_guard_breaker_thrust',
        'm16_undertaker_chokeslam',
        'm17_undertaker_tombstone',
        'm18_undertaker_last_ride',
        'm20_undertaker_hells_gate',
      );
    } else if (absDx < 250) {
      candidates.push(
        'm01_shadow_dash_slash',
        'm06_void_crescent',
        'm07_triple_knives',
        'm09_diving_meteor',
        'm10_ground_fissure',
        'm11_abyssal_pillars',
        'm13_blink_backstab',
        'm14_guard_breaker_thrust',
        'm16_undertaker_chokeslam',
        'm17_undertaker_tombstone',
        'm19_undertaker_old_school',
        'm20_undertaker_hells_gate',
      );
    } else {
      candidates.push(
        'm01_shadow_dash_slash',
        'm06_void_crescent',
        'm07_triple_knives',
        'm10_ground_fissure',
        'm11_abyssal_pillars',
        'm13_blink_backstab',
        'm15_shadow_tether_pull',
        'm19_undertaker_old_school',
      );
    }

    // Avoid repeating exact same move back-to-back
    const filtered = candidates.filter((m) => m !== ad.lastMove);
    const pool = filtered.length > 0 ? filtered : candidates;
    // Slight bag shuffle + random pick for authentic unpredictability
    b.moveBagIndex = (b.moveBagIndex + 1 + Math.floor(Math.random() * 3)) % pool.length;
    const pick = pool[b.moveBagIndex];

    const labelMap: Partial<Record<NightBorneMode, string>> = {
      m14_guard_breaker_thrust: 'GUARD-BREAKER THRUST!',
      m15_shadow_tether_pull: 'SHADOW TETHER!',
      m16_undertaker_chokeslam: 'CHOKESLAM FROM THE ABYSS!',
      m17_undertaker_tombstone: 'TOMBSTONE PILEDRIVER!',
      m18_undertaker_last_ride: 'THE LAST RIDE!',
      m19_undertaker_old_school: 'OLD SCHOOL LEDGE DROP!',
      m20_undertaker_hells_gate: "HELL'S GATE BIND!",
    };
    const isUnblockable =
      pick === 'm14_guard_breaker_thrust' ||
      pick === 'm16_undertaker_chokeslam' ||
      pick === 'm17_undertaker_tombstone' ||
      pick === 'm18_undertaker_last_ride' ||
      pick === 'm20_undertaker_hells_gate';

    this.setBossMove(pick, labelMap[pick] ?? null, isUnblockable);
    b.facing = dx >= 0 ? 1 : -1;
    b.targetX = wCenterX;
    b.targetY = wCenterY;
    cb.onSound('telegraph');
  }

  private updateNightBorne(
    dt: number,
    wCenterX: number,
    wCenterY: number,
    wFootY: number,
    cb: EnemyUpdateCallbacks,
  ): void {
    const b = this.boss;
    if (b.defeated) return;

    // Fade afterimages & timers
    for (let i = b.afterimages.length - 1; i >= 0; i--) {
      b.afterimages[i].alpha -= dt * 3.1;
      if (b.afterimages[i].alpha <= 0) b.afterimages.splice(i, 1);
    }
    if (b.hitFlashTimer > 0) b.hitFlashTimer = Math.max(0, b.hitFlashTimer - dt);
    if (b.parryVulnerableTimer > 0) b.parryVulnerableTimer = Math.max(0, b.parryVulnerableTimer - dt);
    if (b.poiseRegenDelay > 0) {
      b.poiseRegenDelay = Math.max(0, b.poiseRegenDelay - dt);
    } else if (b.stunTimer <= 0 && b.poise < b.maxPoise) {
      b.poise = Math.min(b.maxPoise, b.poise + 14 * dt);
    }
    if (b.blackoutTimer > 0) b.blackoutTimer = Math.max(0, b.blackoutTimer - dt);
    if (b.lightningFlashTimer > 0) b.lightningFlashTimer = Math.max(0, b.lightningFlashTimer - dt);
    if (b.moveLabelTimer > 0) {
      b.moveLabelTimer = Math.max(0, b.moveLabelTimer - dt);
      if (b.moveLabelTimer <= 0) b.moveLabel = null;
    }

    // Update Phantom Mirror Clones (Surprise #24)
    for (let i = b.clones.length - 1; i >= 0; i--) {
      const cl = b.clones[i];
      cl.life -= dt;
      cl.x += cl.vx * dt;
      if (!cl.attacked && Math.abs(cl.x - wCenterX) < 52 && Math.abs(cl.y - wFootY) < 62) {
        cl.attacked = true;
        cb.onDamageWarrior(18, cl.facing, 'Phantom Clone', { purple: true, parryable: true });
        cb.onBurst(cl.x, cl.y - 40, '#c084fc', 12, 120);
      }
      if (cl.life <= 0) b.clones.splice(i, 1);
    }

    // Update Hell's Gate Void Bind on Warrior (Move #20)
    if (b.bindTimer > 0) {
      b.bindTimer -= dt;
      b.bindTick -= dt;
      if (cb.warriorBrokeBind) {
        b.bindTimer = 0;
        cb.onSetWarriorGrab(null);
        cb.onFloatingText(wCenterX, wCenterY - 26, 'CHAINS SHATTERED!', '#75f5ff', 1.15);
        cb.onBurst(wCenterX, wCenterY, '#75f5ff', 16, 130);
        cb.onSound('poise_break');
      } else if (b.bindTimer <= 0) {
        cb.onSetWarriorGrab(null);
      } else {
        cb.onSetWarriorGrab({
          active: true,
          x: cb.warriorX,
          y: cb.warriorY,
          inverted: false,
          bound: true,
          label: "HELL'S GATE",
        });
        if (b.bindTick <= 0) {
          b.bindTick = 0.45;
          cb.onDamageWarrior(8, b.facing, "Hell's Gate", { purple: true, parryable: false, unblockable: true });
        }
      }
    }

    // Awakening trigger
    if (!b.active) {
      b.animState = 'idle';
      b.animTime += dt;
      if (cb.warriorAlive && wCenterX >= SANCTUM_TRIGGER_X) {
        b.active = true;
        b.mode = 'idle';
        b.modeTimer = 0.7;
        b.cooldown = 0.6;
        b.facing = -1;
        cb.onSound('gong');
        cb.onSound('boss_roar');
        cb.onShake(7.5, 0.42);
        cb.onBurst(b.x, b.y - 44, '#a855f7', 34, 180);
        cb.onCombatEvent('nightborne_start');
      }
      return;
    }

    // Full 23-frame Death Sequence
    if (b.mode === 'dying') {
      const meta = ENEMY_SPRITE_META.nightborne;
      b.animState = 'death';
      b.animTime += dt;
      const frame = Math.floor(b.animTime * meta.anims.death.fps);
      if (frame === 11 && b.modeTimer === 0) {
        b.modeTimer = 1;
        cb.onShake(11, 0.55);
        cb.onBurst(b.x, b.y - 48, '#c084fc', 44, 220);
        cb.onBurst(b.x, b.y - 48, '#f5d0fe', 26, 155);
      }
      if (frame >= meta.anims.death.frames) {
        b.mode = 'dead';
        b.defeated = true;
        cb.onCombatEvent('nightborne_defeated');
      }
      return;
    }

    if (!cb.warriorAlive) {
      if (b.grabbingWarrior || b.bindTimer > 0) {
        b.grabbingWarrior = false;
        b.bindTimer = 0;
        cb.onSetWarriorGrab(null);
      }
      b.animState = 'idle';
      b.animTime += dt;
      return;
    }

    // Adaptive player habit tracking
    const ad = b.adapt;
    if (ad.surpriseCooldown > 0) ad.surpriseCooldown = Math.max(0, ad.surpriseCooldown - dt);
    if (ad.spamDecay > 0) {
      ad.spamDecay -= dt;
      if (ad.spamDecay <= 0) ad.spamHits = 0;
    }
    if (!cb.warriorGrounded || wCenterY < SANCTUM_FLOOR_Y - 72) ad.airTime += dt;
    else ad.airTime = Math.max(0, ad.airTime - dt * 0.6);

    const dx = wCenterX - b.x;
    const absDx = Math.abs(dx);
    if (absDx > 210) ad.farTime += dt;
    else ad.closeTime += dt;

    // Phase 2 Transition at <= 52% HP
    if (!b.phase2 && b.hp <= b.maxHp * 0.52 && !b.grabbingWarrior) {
      b.phase2 = true;
      this.finishBossMove(cb, 0.45);
      cb.onSound('gong');
      cb.onSound('boss_roar');
      cb.onShake(9.5, 0.45);
      cb.onBurst(b.x, b.y - 46, '#c084fc', 40, 200);
      cb.onBurst(b.x, b.y - 46, '#f472b6', 20, 150);
      cb.onFloatingText(b.x, b.y - 98, 'PHASE II — VOID WRATH!', '#e879f9', 1.35);
      cb.onCombatEvent('nightborne_phase2');
      this.spawnBossVoidShockwaves(b.x);
      return;
    }

    // SURPRISE #22: UNDERTAKER SIT-UP RESURRECTION (Once per fight when HP < 18%!)
    if (!b.sitUpUsed && b.hp <= b.maxHp * 0.18 && b.mode !== 's22_situp_resurrection' && !b.grabbingWarrior) {
      b.sitUpUsed = true;
      b.hp = Math.max(120, b.hp);
      this.setBossMove('s22_situp_resurrection', 'DEFEATED...?');
      b.y = SANCTUM_FLOOR_Y;
      b.vx = 0;
      b.animState = 'hurt';
      cb.onBurst(b.x, b.y - 30, '#6b21a8', 24, 110);
      return;
    }

    // Stunned after Warrior parries NightBorne
    if (b.stunTimer > 0) {
      b.stunTimer = Math.max(0, b.stunTimer - dt);
      b.animState = 'hurt';
      b.animTime += dt;
      b.vx *= Math.max(0, 1 - 10 * dt);
      b.x = Math.max(SANCTUM_MIN_X + 26, Math.min(SANCTUM_MAX_X - 26, b.x + b.vx * dt));
      if (b.stunTimer <= 0) {
        b.mode = 'idle';
        b.modeTimer = 0.24;
      }
      return;
    }

    const speedMult = b.overdrive ? 1.35 : b.phase2 ? 1.2 : 1.0;
    const meta = ENEMY_SPRITE_META.nightborne;
    if (b.cooldown > 0) b.cooldown = Math.max(0, b.cooldown - dt);

    // Base Idle & Chase
    if (b.mode === 'idle') {
      b.animState = 'idle';
      b.animTime += dt;
      b.facing = dx >= 0 ? 1 : -1;
      b.modeTimer -= dt;
      if (b.modeTimer <= 0) b.mode = 'chase';
      return;
    }

    if (b.mode === 'chase') {
      b.animState = 'move';
      b.animTime += dt * speedMult;
      b.facing = dx >= 0 ? 1 : -1;
      const moveSpeed = 136 * speedMult;
      if (absDx > 58) {
        b.x = Math.max(SANCTUM_MIN_X + 28, Math.min(SANCTUM_MAX_X - 28, b.x + b.facing * moveSpeed * dt));
      }
      if (b.cooldown <= 0) {
        this.selectNextNightBorneMove(dx, absDx, wCenterX, wCenterY, cb);
      }
      return;
    }

    // =====================================================================
    // EXECUTE ACTIVE BOSS MOVE (ALL 25 MOVES!)
    // =====================================================================
    b.modeTimer += dt;

    // 1. SHADOW DASH SLASH
    if (b.mode === 'm01_shadow_dash_slash') {
      if (b.subPhase === 0) {
        b.animState = 'idle';
        b.facing = dx >= 0 ? 1 : -1;
        if (b.modeTimer >= 0.28 / speedMult) {
          b.subPhase = 1;
          b.animState = 'attack';
          b.animTime = 0;
          b.vx = b.facing * (360 * speedMult);
          cb.onSound('boss_slash');
        }
        return;
      }
      b.animTime += dt * speedMult;
      const frame = Math.floor(b.animTime * meta.anims.attack.fps);
      if (frame < 10) {
        b.x = Math.max(SANCTUM_MIN_X + 30, Math.min(SANCTUM_MAX_X - 30, b.x + b.vx * dt));
        b.vx *= Math.max(0, 1 - 2.4 * dt);
        this.pushBossAfterimage(meta.anims.attack.row, Math.min(11, frame));
      }
      if (!b.attackDidHit && frame >= 8 && frame <= 10) {
        b.attackDidHit = true;
        this.tryNightBorneMeleeStrike(32, 90, cb);
        cb.onShake(5, 0.16);
      }
      if (frame >= meta.anims.attack.frames) this.finishBossMove(cb, 0.78);
      return;
    }

    // 2. DELAYED PHANTOM OVERHEAD (deliberate feint-hold timing!)
    if (b.mode === 'm02_delayed_overhead') {
      if (b.subPhase === 0) {
        b.animState = 'attack';
        b.animTime = Math.min(0.28, b.animTime + dt); // freeze blade raised high!
        b.facing = dx >= 0 ? 1 : -1;
        if (b.modeTimer >= 0.54) {
          b.subPhase = 1;
          b.animTime = 0.48;
          cb.onSound('boss_slash');
        }
        return;
      }
      b.animTime += dt * 1.3;
      const frame = Math.floor(b.animTime * meta.anims.attack.fps);
      if (!b.attackDidHit && frame >= 8) {
        b.attackDidHit = true;
        this.tryNightBorneMeleeStrike(38, 92, cb);
        cb.onShake(6.5, 0.2);
        cb.onBurst(b.x + b.facing * 44, b.y - 6, '#e879f9', 18, 130);
      }
      if (frame >= meta.anims.attack.frames) this.finishBossMove(cb, 0.72);
      return;
    }

    // 3. TWIN CROSS-SLASH & 4. TRIPLE VOID FLURRY
    if (b.mode === 'm03_twin_cross_slash' || b.mode === 'm04_triple_void_flurry') {
      const totalHits = b.mode === 'm04_triple_void_flurry' ? 3 : 2;
      b.animState = 'attack';
      b.animTime += dt * (b.mode === 'm04_triple_void_flurry' ? 1.42 : 1.24) * speedMult;
      const frame = Math.floor(b.animTime * meta.anims.attack.fps);
      if (frame >= 5 && frame <= 9) {
        b.x = Math.max(SANCTUM_MIN_X + 30, Math.min(SANCTUM_MAX_X - 30, b.x + b.facing * 125 * dt));
      }
      if (!b.attackDidHit && frame >= 8) {
        b.attackDidHit = true;
        b.hitCountInMove++;
        cb.onSound('boss_slash');
        this.tryNightBorneMeleeStrike(24, 84, cb);
        cb.onShake(3.8, 0.12);
      }
      if (frame >= meta.anims.attack.frames) {
        if (b.hitCountInMove < totalHits) {
          b.facing = wCenterX >= b.x ? 1 : -1;
          b.animTime = 0.16;
          b.attackDidHit = false;
        } else {
          this.finishBossMove(cb, 0.8);
        }
      }
      return;
    }

    // 5. BACKSTEP COUNTER-CLEAVE (anti-spam!)
    if (b.mode === 'm05_backstep_counter') {
      if (b.subPhase === 0) {
        b.animState = 'move';
        b.x = Math.max(SANCTUM_MIN_X + 34, Math.min(SANCTUM_MAX_X - 34, b.x - b.facing * 265 * dt));
        this.pushBossAfterimage(1, 2);
        if (b.modeTimer >= 0.24) {
          b.subPhase = 1;
          b.animState = 'attack';
          b.animTime = 0.22;
          b.facing = wCenterX >= b.x ? 1 : -1;
          cb.onSound('boss_slash');
        }
        return;
      }
      b.animTime += dt * 1.3 * speedMult;
      const frame = Math.floor(b.animTime * meta.anims.attack.fps);
      if (frame < 9) {
        b.x = Math.max(SANCTUM_MIN_X + 30, Math.min(SANCTUM_MAX_X - 30, b.x + b.facing * 210 * dt));
      }
      if (!b.attackDidHit && frame >= 8) {
        b.attackDidHit = true;
        this.tryNightBorneMeleeStrike(30, 90, cb);
        cb.onShake(5, 0.16);
      }
      if (frame >= meta.anims.attack.frames) this.finishBossMove(cb, 0.68);
      return;
    }

    // 6. VOID BLADE CRESCENT
    if (b.mode === 'm06_void_crescent') {
      b.animState = 'attack';
      b.animTime += dt * speedMult;
      const frame = Math.floor(b.animTime * meta.anims.attack.fps);
      if (!b.attackDidHit && frame >= 8) {
        b.attackDidHit = true;
        cb.onSound('boss_slash');
        this.projectiles.push({
          x: b.x + b.facing * 32,
          y: b.y - 38,
          vx: b.facing * (b.phase2 ? 295 : 245),
          vy: 0,
          damage: 26,
          kind: 'void_crescent',
          reflected: false,
          life: 0,
          maxLife: 2.8,
          radius: 16,
        });
        cb.onBurst(b.x + b.facing * 30, b.y - 38, '#e879f9', 14, 120);
      }
      if (frame >= meta.anims.attack.frames) this.finishBossMove(cb, 0.72);
      return;
    }

    // 7. TRIPLE FAN SHADOW KNIVES
    if (b.mode === 'm07_triple_knives') {
      b.animState = 'attack';
      b.animTime += dt * speedMult;
      const frame = Math.floor(b.animTime * meta.anims.attack.fps);
      if (!b.attackDidHit && frame >= 8) {
        b.attackDidHit = true;
        cb.onSound('arrow');
        const baseAng = Math.atan2(wCenterY - (b.y - 46), wCenterX - b.x);
        const spreads = b.phase2 ? [-0.3, -0.1, 0.1, 0.3] : [-0.22, 0, 0.22];
        for (const sp of spreads) {
          const a = baseAng + sp;
          this.projectiles.push({
            x: b.x + b.facing * 18,
            y: b.y - 46,
            vx: Math.cos(a) * 265,
            vy: Math.sin(a) * 265,
            damage: 20,
            kind: 'shadow_knife',
            reflected: false,
            life: 0,
            maxLife: 2.3,
            radius: 7,
          });
        }
      }
      if (frame >= meta.anims.attack.frames) this.finishBossMove(cb, 0.72);
      return;
    }

    // 8. RISING VOID UPPERCUT (anti-air!)
    if (b.mode === 'm08_rising_uppercut') {
      if (b.subPhase === 0) {
        b.animState = 'attack';
        b.animTime = 0.32;
        if (b.modeTimer >= 0.18) {
          b.subPhase = 1;
          b.vy = -345;
          b.vx = b.facing * 120;
          cb.onSound('boss_slash');
          cb.onBurst(b.x, b.y - 20, '#e879f9', 20, 145);
        }
        return;
      }
      b.animTime += dt * 1.25;
      b.vy += 880 * dt;
      b.x = Math.max(SANCTUM_MIN_X + 30, Math.min(SANCTUM_MAX_X - 30, b.x + b.vx * dt));
      b.y = Math.min(SANCTUM_FLOOR_Y, b.y + b.vy * dt);
      this.pushBossAfterimage(2, 9);
      if (!b.attackDidHit) {
        const hitBox: HitRect = { x: b.x - 42, y: b.y - 98, w: 84, h: 98 };
        const wBox: HitRect = { x: cb.warriorX, y: cb.warriorY, w: cb.warriorW, h: cb.warriorH };
        if (rectsOverlap(hitBox, wBox)) {
          b.attackDidHit = true;
          cb.onDamageWarrior(30, b.facing, 'Void Uppercut', { purple: true, parryable: true });
        }
      }
      if (b.vy > 0 && b.y >= SANCTUM_FLOOR_Y) this.finishBossMove(cb, 0.68);
      return;
    }

    // 9. DIVING SHADOW METEOR
    if (b.mode === 'm09_diving_meteor') {
      if (b.subPhase === 0) {
        b.y -= 390 * dt;
        b.x += (wCenterX - b.x) * Math.min(1, dt * 4.5);
        this.pushBossAfterimage(1, 3);
        if (b.y <= SANCTUM_FLOOR_Y - 195 || b.modeTimer >= 0.45) {
          b.subPhase = 1;
          b.modeTimer = 0;
          b.targetX = wCenterX;
          cb.onSound('telegraph');
        }
        return;
      }
      if (b.subPhase === 1) {
        b.x += (b.targetX - b.x) * Math.min(1, dt * 6);
        if (b.modeTimer >= 0.22) {
          b.subPhase = 2;
          b.vy = 560;
          cb.onSound('boss_slash');
        }
        return;
      }
      b.y = Math.min(SANCTUM_FLOOR_Y, b.y + b.vy * dt);
      this.pushBossAfterimage(2, 9);
      if (b.y >= SANCTUM_FLOOR_Y) {
        cb.onSound('heavy_slam');
        cb.onShake(9, 0.3);
        cb.onBurst(b.x, b.y - 8, '#e879f9', 32, 185);
        this.tryNightBorneMeleeStrike(34, 88, cb, true);
        this.spawnBossVoidShockwaves(b.x);
        this.finishBossMove(cb, 0.85);
      }
      return;
    }

    // 10. GROUND VOID FISSURE
    if (b.mode === 'm10_ground_fissure') {
      b.animState = 'attack';
      b.animTime += dt * speedMult;
      const frame = Math.floor(b.animTime * meta.anims.attack.fps);
      if (!b.attackDidHit && frame >= 9) {
        b.attackDidHit = true;
        cb.onSound('heavy_slam');
        cb.onShake(7, 0.24);
        cb.onBurst(b.x, b.y - 8, '#c084fc', 26, 155);
        this.spawnBossVoidShockwaves(b.x);
      }
      if (frame >= meta.anims.attack.frames) this.finishBossMove(cb, 0.82);
      return;
    }

    // 11. ERUPTING ABYSSAL PILLARS (3 floor purple lightning columns!)
    if (b.mode === 'm11_abyssal_pillars') {
      b.animState = 'attack';
      b.animTime += dt;
      const frame = Math.floor(b.animTime * meta.anims.attack.fps);
      if (!b.attackDidHit && frame >= 7) {
        b.attackDidHit = true;
        cb.onSound('cast');
        const xs = [
          Math.max(SANCTUM_MIN_X + 55, Math.min(SANCTUM_MAX_X - 55, wCenterX)),
          Math.max(SANCTUM_MIN_X + 55, Math.min(SANCTUM_MAX_X - 55, wCenterX - 110)),
          Math.max(SANCTUM_MIN_X + 55, Math.min(SANCTUM_MAX_X - 55, wCenterX + 110)),
        ];
        for (const px of xs) {
          this.spawnHazard({
            x: px - 20,
            y: SANCTUM_FLOOR_Y,
            w: 40,
            h: 220,
            kind: 'abyssal_pillar',
            warnTimer: 0.65,
            life: 0.42,
            maxLife: 0.42,
            tickAccum: 0,
            damage: 28,
            purple: true,
          });
        }
      }
      if (frame >= meta.anims.attack.frames) this.finishBossMove(cb, 0.9);
      return;
    }

    // 12. WHIRLWIND ECLIPSE SPIN
    if (b.mode === 'm12_whirlwind_eclipse') {
      b.animState = 'attack';
      b.animTime += dt * 1.9;
      b.facing = Math.floor(b.modeTimer * 14) % 2 === 0 ? 1 : -1;
      b.x = Math.max(SANCTUM_MIN_X + 34, Math.min(SANCTUM_MAX_X - 34, b.x + Math.sign(dx || 1) * 95 * dt));
      this.pushBossAfterimage(2, 9);
      if (Math.floor(b.modeTimer * 5) > b.hitCountInMove) {
        b.hitCountInMove++;
        cb.onSound('boss_slash');
        this.tryNightBorneMeleeStrike(18, 78, cb, true);
      }
      if (b.modeTimer >= 0.72) this.finishBossMove(cb, 0.78);
      return;
    }

    // 13. BLINK BACKSTAB & SURPRISE #25 RUTHLESS PUNISH
    if (b.mode === 'm13_blink_backstab' || b.mode === 's25_ruthless_punish') {
      if (b.subPhase === 0) {
        if (b.modeTimer >= (b.mode === 's25_ruthless_punish' ? 0.18 : 0.28)) {
          b.subPhase = 1;
          b.x = Math.max(SANCTUM_MIN_X + 46, Math.min(SANCTUM_MAX_X - 46, wCenterX - Math.sign(dx || 1) * 64));
          b.facing = wCenterX >= b.x ? 1 : -1;
          b.animState = 'attack';
          b.animTime = 0.18;
          cb.onBurst(b.x, b.y - 44, '#e879f9', 22, 150);
          cb.onSound('telegraph');
        }
        return;
      }
      b.animTime += dt * 1.25 * speedMult;
      const frame = Math.floor(b.animTime * meta.anims.attack.fps);
      if (!b.attackDidHit && frame >= 8) {
        b.attackDidHit = true;
        cb.onSound('boss_slash');
        this.tryNightBorneMeleeStrike(32, 86, cb);
        cb.onShake(5, 0.16);
      }
      if (frame >= meta.anims.attack.frames) this.finishBossMove(cb, 0.74);
      return;
    }

    // 14. GUARD-BREAKER VOID THRUST (UNBLOCKABLE crimson-purple '!'!)
    if (b.mode === 'm14_guard_breaker_thrust') {
      if (b.subPhase === 0) {
        b.animState = 'idle';
        b.facing = dx >= 0 ? 1 : -1;
        if (b.modeTimer >= 0.36) {
          b.subPhase = 1;
          b.animState = 'attack';
          b.animTime = 0.35;
          b.vx = b.facing * 430;
          cb.onSound('poise_break');
          cb.onSound('boss_slash');
        }
        return;
      }
      b.animTime += dt * 1.35;
      const frame = Math.floor(b.animTime * meta.anims.attack.fps);
      if (frame < 10) {
        b.x = Math.max(SANCTUM_MIN_X + 30, Math.min(SANCTUM_MAX_X - 30, b.x + b.vx * dt));
        b.vx *= Math.max(0, 1 - 3 * dt);
        this.pushBossAfterimage(2, 9);
      }
      if (!b.attackDidHit && frame >= 7) {
        b.attackDidHit = true;
        this.tryNightBorneMeleeStrike(36, 98, cb, false, true);
        cb.onShake(6.5, 0.2);
      }
      if (frame >= meta.anims.attack.frames) this.finishBossMove(cb, 0.84);
      return;
    }

    // 15. SHADOW TETHER PULL (Purple chain yanks distant player in!)
    if (b.mode === 'm15_shadow_tether_pull') {
      b.animState = 'attack';
      b.animTime += dt;
      if (b.subPhase === 0) {
        b.tetherActive = true;
        const frac = Math.min(1, b.modeTimer / 0.28);
        b.tetherX = b.x + (b.targetX - b.x) * frac;
        b.tetherY = b.y - 42 + (b.targetY - (b.y - 42)) * frac;
        if (frac >= 0.85 && !b.attackDidHit) {
          b.attackDidHit = true;
          cb.onSound('chain_bind');
          if (Math.abs(b.tetherX - wCenterX) < 58 && Math.abs(b.tetherY - wCenterY) < 58 && !cb.warriorRolling) {
            cb.onLaunchWarrior(-b.facing * 320, -110);
            cb.onDamageWarrior(14, -b.facing, 'Shadow Tether', { purple: true, parryable: true });
            cb.onFloatingText(wCenterX, wCenterY - 24, 'PULLED!', '#e879f9', 1.15);
          }
          b.subPhase = 1;
          b.modeTimer = 0;
        }
        return;
      }
      b.tetherActive = false;
      if (b.modeTimer >= 0.24) this.finishBossMove(cb, 0.65);
      return;
    }

    // 16. [UNDERTAKER] CHOKESLAM FROM THE ABYSS & SURPRISE #23 FEINT-CANCEL INTO CHOKESLAM
    if (b.mode === 'm16_undertaker_chokeslam' || b.mode === 's23_feint_chokeslam') {
      if (b.mode === 's23_feint_chokeslam' && b.subPhase === 0) {
        // Fake overhead slash telegraph -> shadow-cancel into instant grab!
        b.animState = 'attack';
        b.animTime = Math.min(0.24, b.animTime + dt);
        b.facing = dx >= 0 ? 1 : -1;
        if (b.modeTimer >= 0.34) {
          b.subPhase = 1;
          b.modeTimer = 0;
          cb.onBurst(b.x, b.y - 44, '#e879f9', 20, 145);
          b.x = Math.max(SANCTUM_MIN_X + 46, Math.min(SANCTUM_MAX_X - 46, wCenterX - b.facing * 48));
        }
        return;
      }
      const lungePhase = b.mode === 's23_feint_chokeslam' ? 1 : 0;
      const hoistPhase = lungePhase + 1;
      const slamPhase = lungePhase + 2;

      if (b.subPhase === lungePhase) {
        b.animState = 'move';
        b.facing = dx >= 0 ? 1 : -1;
        b.x = Math.max(SANCTUM_MIN_X + 34, Math.min(SANCTUM_MAX_X - 34, b.x + b.facing * 310 * dt));
        this.pushBossAfterimage(1, 2);
        if (Math.abs(b.x - wCenterX) < 56 && Math.abs(b.y - wFootY) < 62 && !cb.warriorRolling) {
          b.grabbingWarrior = true;
          b.subPhase = hoistPhase;
          b.modeTimer = 0;
          cb.onSound('chain_bind');
          cb.onBurst(wCenterX, wCenterY, '#e879f9', 18, 130);
          return;
        }
        if (b.modeTimer >= 0.42) this.finishBossMove(cb, 0.78);
        return;
      }
      if (b.subPhase === hoistPhase) {
        // Hoist Warrior high overhead in purple void grip!
        b.animState = 'attack';
        b.animTime = 0.25;
        const lift = Math.min(1, b.modeTimer / 0.28);
        cb.onSetWarriorGrab({
          active: true,
          x: b.x + b.facing * 26 - 16,
          y: b.y - 42 - lift * 46,
          inverted: false,
          bound: false,
          label: 'CHOKESLAM!',
        });
        if (b.modeTimer >= 0.5) {
          b.subPhase = slamPhase;
          b.modeTimer = 0;
          b.grabbingWarrior = false;
          cb.onSetWarriorGrab(null);
          cb.onSound('heavy_slam');
          cb.onShake(12, 0.42);
          cb.onHitStop(0.065);
          cb.onDamageWarrior(40, b.facing, 'Chokeslam from the Abyss', {
            purple: true,
            parryable: false,
            unblockable: true,
          });
          cb.onLaunchWarrior(b.facing * 185, -140);
          cb.onBurst(b.x + b.facing * 26, SANCTUM_FLOOR_Y - 6, '#e879f9', 36, 195);
          this.spawnBossVoidShockwaves(b.x + b.facing * 26);
        }
        return;
      }
      if (b.modeTimer >= 0.34) this.finishBossMove(cb, 0.92);
      return;
    }

    // 17. [UNDERTAKER] TOMBSTONE PILEDRIVER!
    if (b.mode === 'm17_undertaker_tombstone') {
      if (b.subPhase === 0) {
        b.animState = 'move';
        b.facing = dx >= 0 ? 1 : -1;
        b.x = Math.max(SANCTUM_MIN_X + 34, Math.min(SANCTUM_MAX_X - 34, b.x + b.facing * 320 * dt));
        this.pushBossAfterimage(1, 3);
        if (Math.abs(b.x - wCenterX) < 54 && Math.abs(b.y - wFootY) < 60 && !cb.warriorRolling) {
          b.grabbingWarrior = true;
          b.subPhase = 1;
          b.modeTimer = 0;
          cb.onSound('gong');
          cb.onBurst(wCenterX, wCenterY, '#c084fc', 24, 150);
          return;
        }
        if (b.modeTimer >= 0.42) this.finishBossMove(cb, 0.8);
        return;
      }
      if (b.subPhase === 1) {
        // Leap upward holding Warrior inverted upside-down in dark purple flames!
        const arc = Math.sin(Math.min(1, b.modeTimer / 0.56) * Math.PI);
        b.y = SANCTUM_FLOOR_Y - arc * 74;
        cb.onSetWarriorGrab({
          active: true,
          x: b.x + b.facing * 14 - 16,
          y: b.y - 52,
          inverted: true,
          bound: false,
          label: 'TOMBSTONE!',
        });
        if (b.modeTimer >= 0.56) {
          b.y = SANCTUM_FLOOR_Y;
          b.grabbingWarrior = false;
          cb.onSetWarriorGrab(null);
          cb.onSound('heavy_slam');
          cb.onShake(14, 0.48);
          cb.onHitStop(0.08);
          cb.onDamageWarrior(44, b.facing, 'Tombstone Piledriver', {
            purple: true,
            parryable: false,
            unblockable: true,
          });
          cb.onLaunchWarrior(b.facing * 150, -110);
          cb.onBurst(b.x, SANCTUM_FLOOR_Y - 6, '#f5d0fe', 42, 210);
          this.spawnBossVoidShockwaves(b.x);
          b.subPhase = 2;
          b.modeTimer = 0;
        }
        return;
      }
      if (b.modeTimer >= 0.4) this.finishBossMove(cb, 0.96);
      return;
    }

    // 18. [UNDERTAKER] THE LAST RIDE POWERBOMB!
    if (b.mode === 'm18_undertaker_last_ride') {
      if (b.subPhase === 0) {
        b.animState = 'move';
        b.facing = dx >= 0 ? 1 : -1;
        b.x = Math.max(SANCTUM_MIN_X + 34, Math.min(SANCTUM_MAX_X - 34, b.x + b.facing * 295 * dt));
        if (Math.abs(b.x - wCenterX) < 56 && Math.abs(b.y - wFootY) < 62 && !cb.warriorRolling) {
          b.grabbingWarrior = true;
          b.subPhase = 1;
          b.modeTimer = 0;
          cb.onSound('chain_bind');
          return;
        }
        if (b.modeTimer >= 0.42) this.finishBossMove(cb, 0.78);
        return;
      }
      if (b.subPhase === 1) {
        const hoist = Math.min(1, b.modeTimer / 0.35);
        cb.onSetWarriorGrab({
          active: true,
          x: b.x - 16,
          y: b.y - 54 - hoist * 58,
          inverted: false,
          bound: false,
          label: 'THE LAST RIDE!',
        });
        if (Math.random() < 0.45) cb.onBurst(b.x, b.y - 92, '#e879f9', 4, 90);
        if (b.modeTimer >= 0.54) {
          b.grabbingWarrior = false;
          cb.onSetWarriorGrab(null);
          cb.onSound('heavy_slam');
          cb.onShake(11, 0.38);
          cb.onDamageWarrior(38, b.facing, 'The Last Ride', {
            purple: true,
            parryable: false,
            unblockable: true,
          });
          cb.onLaunchWarrior(b.facing * 340, -170);
          cb.onBurst(b.x + b.facing * 32, b.y - 44, '#c084fc', 30, 190);
          b.subPhase = 2;
          b.modeTimer = 0;
        }
        return;
      }
      if (b.modeTimer >= 0.34) this.finishBossMove(cb, 0.9);
      return;
    }

    // 19. [UNDERTAKER] OLD SCHOOL LEDGE WALK!
    if (b.mode === 'm19_undertaker_old_school') {
      const ledgeX = wCenterX < 8040 ? 7758 : 8328;
      const ledgeY = 778;
      if (b.subPhase === 0) {
        // Leap onto Sanctum upper ledge crackling with purple lightning!
        b.x += (ledgeX - b.x) * Math.min(1, dt * 8);
        b.y += (ledgeY - b.y) * Math.min(1, dt * 8);
        this.pushBossAfterimage(1, 2);
        if (b.modeTimer >= 0.32) {
          b.x = ledgeX;
          b.y = ledgeY;
          b.subPhase = 1;
          b.modeTimer = 0;
          cb.onBurst(b.x, b.y - 36, '#e879f9', 16, 120);
        }
        return;
      }
      if (b.subPhase === 1) {
        // Stalk across the upper ledge crackling with purple energy
        b.animState = 'move';
        b.animTime += dt;
        b.facing = wCenterX >= b.x ? 1 : -1;
        b.x += b.facing * 76 * dt;
        if (Math.random() < 0.35) cb.onBurst(b.x, b.y - 46, '#f5d0fe', 2, 65);
        if (b.modeTimer >= 0.56) {
          b.subPhase = 2;
          b.vx = (wCenterX - b.x) * 2.1;
          b.vy = 320;
          cb.onSound('boss_slash');
        }
        return;
      }
      // Diving forearm drop onto the Sanctum floor!
      b.x = Math.max(SANCTUM_MIN_X + 32, Math.min(SANCTUM_MAX_X - 32, b.x + b.vx * dt));
      b.y = Math.min(SANCTUM_FLOOR_Y, b.y + b.vy * dt);
      b.vy += 640 * dt;
      this.pushBossAfterimage(2, 9);
      if (b.y >= SANCTUM_FLOOR_Y) {
        cb.onSound('heavy_slam');
        cb.onShake(9.5, 0.32);
        cb.onBurst(b.x, SANCTUM_FLOOR_Y - 6, '#c084fc', 30, 185);
        this.tryNightBorneMeleeStrike(34, 96, cb, true);
        this.spawnBossVoidShockwaves(b.x);
        this.finishBossMove(cb, 0.84);
      }
      return;
    }

    // 20. [UNDERTAKER] HELL'S GATE VOID BIND!
    if (b.mode === 'm20_undertaker_hells_gate') {
      b.animState = 'attack';
      b.animTime += dt;
      if (!b.attackDidHit && b.modeTimer >= 0.36) {
        b.attackDidHit = true;
        cb.onSound('chain_bind');
        cb.onBurst(b.targetX, SANCTUM_FLOOR_Y - 12, '#a855f7', 24, 150);
        if (Math.abs(b.targetX - wCenterX) < 68 && Math.abs(SANCTUM_FLOOR_Y - wFootY) < 46 && !cb.warriorRolling) {
          b.bindTimer = 2.1;
          b.bindTick = 0.35;
          cb.onFloatingText(wCenterX, wCenterY - 28, "HELL'S GATE! MASH ROLL!", '#f472b6', 1.2);
        }
      }
      if (b.modeTimer >= 0.72) this.finishBossMove(cb, 0.86);
      return;
    }

    // SURPRISE #21: UNDERTAKER GONG BLACKOUT!
    if (b.mode === 's21_gong_blackout') {
      if (b.subPhase === 0) {
        b.animState = 'idle';
        // Teleport behind the Warrior under cover of pitch darkness!
        b.x = Math.max(SANCTUM_MIN_X + 46, Math.min(SANCTUM_MAX_X - 46, wCenterX - Math.sign(dx || 1) * 58));
        b.facing = wCenterX >= b.x ? 1 : -1;
        if (b.blackoutTimer <= 0.04) {
          b.subPhase = 1;
          b.lightningFlashTimer = 0.24;
          b.animState = 'attack';
          b.animTime = 0.34;
          cb.onSound('boss_slash');
          cb.onShake(8, 0.25);
        }
        return;
      }
      b.animTime += dt * 1.4;
      const frame = Math.floor(b.animTime * meta.anims.attack.fps);
      if (!b.attackDidHit && frame >= 8) {
        b.attackDidHit = true;
        this.tryNightBorneMeleeStrike(36, 94, cb);
      }
      if (frame >= meta.anims.attack.frames) this.finishBossMove(cb, 0.85);
      return;
    }

    // SURPRISE #22: UNDERTAKER SIT-UP RESURRECTION!
    if (b.mode === 's22_situp_resurrection') {
      if (b.subPhase === 0) {
        b.animState = 'hurt';
        b.animTime = 0.2;
        if (b.modeTimer >= 1.15) {
          b.subPhase = 1;
          b.modeTimer = 0;
          b.overdrive = true;
          b.hp = Math.min(b.maxHp, b.hp + Math.round(b.maxHp * 0.18));
          b.moveLabel = 'THE DEADMAN RISES!';
          b.moveLabelTimer = 2.4;
          b.lightningFlashTimer = 0.28;
          cb.onSound('situp');
          cb.onSound('boss_roar');
          cb.onShake(12, 0.5);
          cb.onBurst(b.x, b.y - 44, '#e879f9', 48, 220);
          cb.onFloatingText(b.x, b.y - 102, 'RESURRECTION — OVERDRIVE!', '#f5d0fe', 1.4);
          cb.onCombatEvent('nightborne_situp');
          this.spawnBossVoidShockwaves(b.x);
        }
        return;
      }
      b.animState = 'idle';
      b.animTime += dt;
      if (b.modeTimer >= 0.65) this.finishBossMove(cb, 0.55);
      return;
    }

    // SURPRISE #24: PHANTOM MIRROR CLONE AMBUSH!
    if (b.mode === 's24_mirror_clones') {
      if (b.subPhase === 0) {
        const leftX = Math.max(SANCTUM_MIN_X + 44, wCenterX - 155);
        const rightX = Math.min(SANCTUM_MAX_X - 44, wCenterX + 155);
        b.clones.push(
          { x: leftX, y: SANCTUM_FLOOR_Y, vx: 295, facing: 1, life: 0.72, maxLife: 0.72, attacked: false },
          { x: rightX, y: SANCTUM_FLOOR_Y, vx: -295, facing: -1, life: 0.72, maxLife: 0.72, attacked: false },
        );
        b.x = Math.random() < 0.5 ? leftX : rightX;
        b.facing = wCenterX >= b.x ? 1 : -1;
        b.subPhase = 1;
        b.modeTimer = 0;
        b.animState = 'attack';
        b.animTime = 0.15;
        return;
      }
      b.animTime += dt * 1.25;
      b.x = Math.max(SANCTUM_MIN_X + 34, Math.min(SANCTUM_MAX_X - 34, b.x + b.facing * 265 * dt));
      const frame = Math.floor(b.animTime * meta.anims.attack.fps);
      if (!b.attackDidHit && frame >= 8) {
        b.attackDidHit = true;
        cb.onSound('boss_slash');
        this.tryNightBorneMeleeStrike(30, 86, cb);
      }
      if (frame >= meta.anims.attack.frames) this.finishBossMove(cb, 0.84);
      return;
    }

    // Safety fallback
    this.finishBossMove(cb, 0.7);
  }

  private pushBossAfterimage(row: number, frame: number): void {
    if (Math.random() < 0.55) {
      this.boss.afterimages.push({
        x: this.boss.x,
        y: this.boss.y,
        facing: this.boss.facing,
        row,
        frame,
        alpha: 0.58,
      });
    }
  }

  private spawnBossVoidShockwaves(originX: number): void {
    const speed = this.boss.overdrive ? 260 : this.boss.phase2 ? 235 : 195;
    for (const dir of [-1, 1] as const) {
      this.projectiles.push({
        x: originX + dir * 24,
        y: SANCTUM_FLOOR_Y - 14,
        vx: dir * speed,
        vy: 0,
        damage: 26,
        kind: 'void_wave',
        reflected: false,
        life: 0,
        maxLife: 3.4,
        radius: 14,
      });
    }
  }

  private tryNightBorneMeleeStrike(
    damage: number,
    reach: number,
    cb: EnemyUpdateCallbacks,
    bothSides = false,
    unblockable = false,
  ): void {
    const b = this.boss;
    const hitBox: HitRect = bothSides
      ? { x: b.x - reach * 0.75, y: b.y - 88, w: reach * 1.5, h: 92 }
      : {
          x: b.facing === 1 ? b.x - 16 : b.x - reach,
          y: b.y - 84,
          w: reach + 16,
          h: 86,
        };
    const wBox: HitRect = {
      x: cb.warriorX,
      y: cb.warriorY,
      w: cb.warriorW,
      h: cb.warriorH,
    };
    if (!rectsOverlap(hitBox, wBox)) return;

    const parried = cb.onDamageWarrior(damage, b.facing, 'NightBorne', {
      purple: true,
      parryable: !unblockable,
      unblockable,
    });
    if (parried) {
      b.adapt.parryCount++;
      b.stunTimer = 1.45;
      b.parryVulnerableTimer = 2.1;
      b.poise = Math.max(0, b.poise - 48);
      b.poiseRegenDelay = 2.8;
      b.hitFlashTimer = 0.18;
      b.vx = -b.facing * 120;
      b.hp = Math.max(1, b.hp - 48);
      cb.onFloatingText(b.x, b.y - 98, 'PARRY! -48', '#fde047', 2.3);
      cb.onBurst(b.x, b.y - 44, '#fde047', 24, 175);
    }
  }

  private updateProjectiles(
    dt: number,
    wCenterX: number,
    wCenterY: number,
    cb: EnemyUpdateCallbacks,
  ): void {
    const wBox: HitRect = {
      x: cb.warriorX,
      y: cb.warriorY,
      w: cb.warriorW,
      h: cb.warriorH,
    };

    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const pr = this.projectiles[i];
      pr.life += dt;

      // Curving homing dark bolts for Necromancer
      if (pr.homing && !pr.reflected && cb.warriorAlive && pr.life < 1.35) {
        const desiredAng = Math.atan2(wCenterY - pr.y, wCenterX - pr.x);
        const curAng = Math.atan2(pr.vy, pr.vx);
        let diff = desiredAng - curAng;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        const speed = Math.hypot(pr.vx, pr.vy);
        const nextAng = curAng + Math.max(-2.1 * dt, Math.min(2.1 * dt, diff));
        pr.vx = Math.cos(nextAng) * speed;
        pr.vy = Math.sin(nextAng) * speed;
      }

      pr.x += pr.vx * dt;
      pr.y += pr.vy * dt;

      if (pr.life >= pr.maxLife) {
        this.projectiles.splice(i, 1);
        continue;
      }

      if (pr.kind !== 'void_wave' && pr.kind !== 'slam_wave') {
        let hitWall = false;
        for (const blk of DUNGEON_SOLID_BLOCKS) {
          if (pr.x >= blk.x && pr.x <= blk.x + blk.w && pr.y >= blk.y && pr.y <= blk.y + blk.h) {
            hitWall = true;
            break;
          }
        }
        if (hitWall) {
          cb.onBurst(pr.x, pr.y, pr.kind === 'arrow' ? '#d4a373' : '#c084fc', 5, 55);
          this.projectiles.splice(i, 1);
          continue;
        }
      } else if (pr.kind === 'void_wave' && (pr.x < SANCTUM_MIN_X || pr.x > SANCTUM_MAX_X)) {
        this.projectiles.splice(i, 1);
        continue;
      }

      const pBox: HitRect = {
        x: pr.x - pr.radius,
        y: pr.y - pr.radius,
        w: pr.radius * 2,
        h: pr.radius * 2,
      };

      if (!pr.reflected) {
        if (cb.warriorAlive && rectsOverlap(pBox, wBox)) {
          const knockDir = pr.vx >= 0 ? 1 : -1;
          const parried = cb.onDamageWarrior(
            pr.damage,
            knockDir,
            pr.kind === 'arrow' ? 'Arrow' : pr.kind === 'slam_wave' ? 'Ground Slam' : 'Void Magic',
            { purple: pr.kind !== 'arrow' && pr.kind !== 'slam_wave', parryable: pr.kind !== 'slam_wave' },
          );
          if (parried) {
            pr.reflected = true;
            pr.vx = -pr.vx * 1.45;
            pr.vy = -pr.vy * 1.1;
            pr.damage = Math.round(pr.damage * 1.75);
            pr.life = 0;
            cb.onFloatingText(wCenterX, wCenterY - 26, 'REFLECTED!', '#75f5ff', 1.1);
            cb.onBurst(pr.x, pr.y, '#75f5ff', 10, 110);
          } else {
            cb.onBurst(pr.x, pr.y, pr.kind === 'arrow' ? '#fde68a' : '#c084fc', 8, 80);
            this.projectiles.splice(i, 1);
          }
        }
      } else {
        let consumed = false;
        for (const e of this.enemies) {
          if (e.removed || e.state === 'death') continue;
          if (rectsOverlap(pBox, this.getEnemyHitbox(e))) {
            this.damageEnemy(e, pr.damage, true, Math.sign(pr.vx) || 1, 'heavy', cb);
            consumed = true;
            break;
          }
        }
        if (!consumed && this.boss.active && !this.boss.defeated && this.boss.mode !== 'dying') {
          if (rectsOverlap(pBox, this.getBossHitbox())) {
            this.damageNightBorne(pr.damage, true, 'heavy', cb);
            consumed = true;
          }
        }
        if (consumed) this.projectiles.splice(i, 1);
      }
    }
  }

  // =========================================================================
  // WARRIOR ATTACKS -> ENEMY GUARD, POISE, ANTI-SPAM & NIGHTBORNE DAMAGE
  // =========================================================================

  public handleWarriorAttackBox(
    attackBox: HitRect,
    damage: number,
    isCrit: boolean,
    knockDir: number,
    cb: EnemyUpdateCallbacks,
    weightClass: WeaponWeightClass = 'balanced',
  ): number {
    let hits = 0;

    for (const e of this.enemies) {
      if (e.removed || e.state === 'death') continue;
      if (rectsOverlap(attackBox, this.getEnemyHitbox(e))) {
        this.damageEnemy(e, damage, isCrit, knockDir, weightClass, cb);
        hits++;
      }
    }

    const b = this.boss;
    const invulnMode =
      b.mode === 'dying' ||
      b.mode === 's22_situp_resurrection' ||
      (b.mode === 'm13_blink_backstab' && b.subPhase === 0) ||
      (b.mode === 's25_ruthless_punish' && b.subPhase === 0) ||
      (b.mode === 's21_gong_blackout' && b.subPhase === 0);
    if (b.active && !b.defeated && !invulnMode) {
      if (rectsOverlap(attackBox, this.getBossHitbox())) {
        this.damageNightBorne(damage, isCrit, weightClass, cb);
        hits++;
      }
    }

    return hits;
  }

  private getEnemyHitbox(e: DungeonEnemyEntity): HitRect {
    const p = e.profile;
    return {
      x: e.x - p.bodyW * 0.5,
      y: p.flying ? e.y - p.bodyH * 0.5 : e.y - p.bodyH,
      w: p.bodyW,
      h: p.bodyH,
    };
  }

  private getBossHitbox(): HitRect {
    return {
      x: this.boss.x - 32,
      y: this.boss.y - 84,
      w: 64,
      h: 84,
    };
  }

  private damageEnemy(
    e: DungeonEnemyEntity,
    rawDmg: number,
    isCrit: boolean,
    knockDir: number,
    weightClass: WeaponWeightClass,
    cb: EnemyUpdateCallbacks,
  ): void {
    const hitFromFront = knockDir === -e.facing;

    // Frontal Guard check for Shadow Knight & Skeleton!
    if (e.guardTimer > 0 && hitFromFront && e.stunTimer <= 0) {
      if (weightClass === 'heavy') {
        // Heavy weapons SHATTER guard!
        e.guardTimer = 0;
        e.stunTimer = 1.15;
        cb.onSound('poise_break');
        cb.onShake(5.5, 0.18);
        cb.onHitStop(0.055);
        cb.onFloatingText(e.x, e.y - e.profile.bodyH - 12, 'GUARD BREAK!', '#ffd147', 1.25);
        cb.onBurst(e.x, e.y - e.profile.bodyH * 0.5, '#ffd147', 18, 145);
      } else {
        // Guarded! Metallic clang sparks & reduced chip damage
        const chip = Math.max(2, Math.round(rawDmg * 0.22));
        e.hp = Math.max(1, e.hp - chip);
        e.hitFlashTimer = 0.08;
        cb.onSound('guard_clang');
        cb.onFloatingText(e.x, e.y - e.profile.bodyH - 10, `BLOCKED (${chip})`, '#93c5fd', 1.0);
        cb.onBurst(e.x + e.facing * 12, e.y - e.profile.bodyH * 0.55, '#fef08a', 10, 125);
        cb.onCombatEvent('enemy_guard');
        return;
      }
    }

    // Guaranteed Critical Counter if enemy was just parried!
    const isParryRiposte = e.parryVulnerableTimer > 0;
    const effectiveCrit = isCrit || isParryRiposte;
    if (isParryRiposte) {
      e.parryVulnerableTimer = 0;
    }

    // Poise / Guard meter chip & shatter (Heavy weapons visibly shatter poise!)
    if (e.maxPoise > 0 && e.stunTimer <= 0) {
      const poiseDmg = weightClass === 'heavy' ? 44 : weightClass === 'balanced' ? 20 : 11;
      e.poise = Math.max(0, e.poise - (effectiveCrit ? poiseDmg * 1.35 : poiseDmg));
      e.poiseRegenDelay = 2.4;
      if (e.poise <= 0) {
        e.poise = e.maxPoise;
        e.guardTimer = 0;
        e.stunTimer = 1.35;
        e.parryVulnerableTimer = 1.5;
        cb.onSound('poise_break');
        cb.onShake(5.4, 0.18);
        cb.onHitStop(0.055);
        cb.onFloatingText(e.x, e.y - e.profile.bodyH - 18, 'POISE BREAK!', '#f59e0b', 2.2);
        cb.onBurst(e.x, e.y - e.profile.bodyH * 0.5, '#fbbf24', 18, 150);
      }
    }

    const dmg = Math.max(1, Math.round(rawDmg * (isParryRiposte ? 1.55 : 1.0)));
    e.hp = Math.max(0, e.hp - dmg);
    e.hitFlashTimer = 0.12;
    e.vx = knockDir * (weightClass === 'heavy' ? 195 : 135) * (1 - e.profile.knockResist);

    // Track rapid spam hits for smart anti-spam retaliation!
    e.rapidHits++;
    e.rapidHitDecay = 1.45;

    cb.onFloatingText(
      e.x + (Math.random() - 0.5) * 10,
      e.y - e.profile.bodyH - 6,
      isParryRiposte ? `CRIT ${dmg}!` : effectiveCrit ? `${dmg}!` : `${dmg}`,
      effectiveCrit ? '#fde047' : '#ffffff',
      effectiveCrit ? 2.3 : 1.7,
    );
    cb.onBurst(e.x, e.y - e.profile.bodyH * 0.5, effectiveCrit ? '#fde047' : '#f87171', effectiveCrit ? 13 : 6, 105);
    cb.onSound('hit');

    if (e.hp <= 0) {
      this.killEnemy(e, cb);
      return;
    }

    // MUSHROOM BRUTE: Releases toxic spore cloud when hit in close melee!
    if (e.kind === 'mcf_mushroom' && e.tacticalTimer <= 0) {
      e.tacticalTimer = 2.6;
      this.spawnHazard({
        x: e.x - 32,
        y: e.y - 6,
        w: 64,
        h: 44,
        kind: 'spore_cloud',
        warnTimer: 0,
        life: 2.5,
        maxLife: 2.5,
        tickAccum: 0.25,
        damage: 10,
        poison: true,
      });
      cb.onBurst(e.x, e.y - 22, '#a3f74d', 14, 95);
    }

    // ANTI-SPAM RETALIATION after 2–3 rapid hits!
    if (e.rapidHits >= (e.profile.elite ? 2 : 3)) {
      e.rapidHits = 0;
      if (e.profile.canGuard && e.guardCooldown <= 0) {
        e.guardTimer = 0.85;
        e.guardCooldown = 2.2;
        e.facing = -knockDir as 1 | -1;
        return;
      }
      if (e.profile.hyperArmor) {
        // Hyper-armor poise retaliation!
        e.hyperArmorGlow = 0.7;
        e.facing = -knockDir as 1 | -1;
        this.startEnemyAttack(e);
        cb.onFloatingText(e.x, e.y - e.profile.bodyH - 12, 'POISE!', '#fb923c', 1.05);
        return;
      }
      if (e.kind === 'oco_king' || e.kind === 'oco_necromancer') {
        e.tacticalTimer = 0; // trigger immediate shadow-step / teleport next tick!
        return;
      }
    }

    // Heavy weapons stagger even armored elites; light hits don't interrupt elite hyper-armor windups
    if (weightClass === 'heavy' || (!e.profile.elite && !e.profile.hyperArmor) || e.state !== 'attack') {
      e.hurtTimer = weightClass === 'heavy' ? 0.26 : 0.14;
      e.state = 'hurt';
      e.animTime = 0;
    }
  }

  private killEnemy(e: DungeonEnemyEntity, cb: EnemyUpdateCallbacks): void {
    if (e.state === 'death') return;
    e.state = 'death';
    e.animTime = 0;
    e.deathHoldTimer = 0;
    if (!e.countedSlain) {
      e.countedSlain = true;
      this.enemiesSlain++;
      cb.onCombatEvent('enemy_slain', this.enemiesSlain, e.profile.label);
      // Organic Dead Cells Loot Drop when an entire enemy squad is cleared!
      const squadHasSurvivors = this.enemies.some(
        (other) => other.squadId === e.squadId && !other.countedSlain && other.state !== 'death',
      );
      if (!squadHasSurvivors && cb.onSquadCleared) {
        cb.onSquadCleared(e.x, e.profile.flying ? e.baseY : e.y, e.lootTier, e.squadId);
      }
    }
    cb.onBurst(e.x, e.y - e.profile.bodyH * 0.5, e.profile.elite ? '#fbbf24' : '#ef4444', 14, 115);
    cb.onShake(e.profile.elite ? 4.5 : 2.2, 0.12);
    cb.onSound('enemy_die');
  }

  private damageNightBorne(
    rawDmg: number,
    isCrit: boolean,
    weightClass: WeaponWeightClass,
    cb: EnemyUpdateCallbacks,
  ): void {
    const b = this.boss;
    const isParryRiposte = b.parryVulnerableTimer > 0;
    const effectiveCrit = isCrit || isParryRiposte;
    if (isParryRiposte) b.parryVulnerableTimer = 0;

    // NightBorne Poise meter — heavy weapons visibly chip & break NightBorne's stance!
    if (b.stunTimer <= 0 && b.mode !== 'dying') {
      const poiseDmg = weightClass === 'heavy' ? 32 : weightClass === 'balanced' ? 15 : 8;
      b.poise = Math.max(0, b.poise - (effectiveCrit ? poiseDmg * 1.35 : poiseDmg));
      b.poiseRegenDelay = 2.6;
      if (b.poise <= 0) {
        b.poise = b.maxPoise;
        b.stunTimer = 1.45;
        b.parryVulnerableTimer = 1.6;
        cb.onSound('poise_break');
        cb.onShake(6.2, 0.22);
        cb.onHitStop(0.06);
        cb.onFloatingText(b.x, b.y - 104, 'STANCE BROKEN!', '#fbbf24', 2.4);
        cb.onBurst(b.x, b.y - 48, '#fbbf24', 22, 165);
      }
    }

    const dmg = Math.max(
      1,
      Math.round(rawDmg * (isParryRiposte ? 1.55 : b.stunTimer > 0 ? 1.28 : 1.0)),
    );
    b.hp = Math.max(0, b.hp - dmg);
    b.hitFlashTimer = 0.11;

    // Feed NightBorne's Adaptive Anti-Spam Brain!
    b.adapt.spamHits++;
    b.adapt.spamDecay = 1.4;

    cb.onFloatingText(
      b.x + (Math.random() - 0.5) * 18,
      b.y - 88,
      isParryRiposte ? `CRIT ${dmg}!` : effectiveCrit ? `${dmg}!` : `${dmg}`,
      effectiveCrit ? '#fde047' : '#ffffff',
      effectiveCrit ? 2.4 : 1.8,
    );
    cb.onBurst(b.x, b.y - 44, effectiveCrit ? '#fde047' : '#c084fc', effectiveCrit || weightClass === 'heavy' ? 16 : 8, 120);
    cb.onSound('hit');
    if (effectiveCrit || weightClass === 'heavy') cb.onHitStop(weightClass === 'heavy' ? 0.048 : 0.036);

    // Trigger Undertaker Sit-Up Resurrection instead of dying the first time!
    if (b.hp <= 0 && !b.sitUpUsed) {
      b.hp = 140;
      b.sitUpUsed = true;
      this.setBossMove('s22_situp_resurrection', 'DEFEATED...?');
      b.y = SANCTUM_FLOOR_Y;
      b.vx = 0;
      return;
    }

    if (b.hp <= 0 && b.mode !== 'dying') {
      if (b.grabbingWarrior || b.bindTimer > 0) {
        b.grabbingWarrior = false;
        b.bindTimer = 0;
        cb.onSetWarriorGrab(null);
      }
      b.mode = 'dying';
      b.modeTimer = 0;
      b.animState = 'death';
      b.animTime = 0;
      this.projectiles = [];
      this.hazards = [];
      b.clones = [];
      cb.onSound('boss_death');
      cb.onShake(8.5, 0.48);
      cb.onHitStop(0.085);
      cb.onBurst(b.x, b.y - 46, '#c084fc', 34, 170);
    }
  }

  // =========================================================================
  // CRISP PIXEL-ART RENDERING
  // =========================================================================

  public render(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    vw: number,
    vh: number,
    elapsed: number,
  ): void {
    ctx.imageSmoothingEnabled = false;

    // 0. Render Ground Hazards (Spore Clouds, Acid Puddles, Cursed Sigils, Abyssal Pillars)
    this.renderHazards(ctx, cx, cy, vw, vh, elapsed);

    // 1. Regular & Elite Enemies
    for (const e of this.enemies) {
      if (e.removed) continue;
      if (e.x < cx - 140 || e.x > cx + vw + 140 || e.y < cy - 160 || e.y > cy + vh + 160) continue;

      const sheet = this.sheets[e.kind];
      const meta = sheet.meta;
      const spec = meta.anims[e.state];
      const frame =
        e.state === 'death'
          ? Math.min(spec.frames - 1, Math.floor(e.animTime * spec.fps))
          : Math.floor(e.animTime * spec.fps) % spec.frames;

      const fadeAlpha = e.state === 'death' ? Math.max(0, 1 - e.deathHoldTimer / 1.1) : 1;

      if (!e.profile.flying && e.state !== 'death') {
        ctx.fillStyle = 'rgba(2, 6, 12, 0.55)';
        ctx.fillRect(
          Math.round(e.x - e.profile.bodyW * 0.45),
          Math.round(e.y - 2),
          Math.round(e.profile.bodyW * 0.9),
          3,
        );
      }

      const footScreenY = e.profile.flying ? e.y + 18 : e.y;
      this.drawSheetFrame(ctx, sheet, spec, frame, e.x, footScreenY, e.facing, e.hitFlashTimer > 0, fadeAlpha);

      // Active Frontal Guard Stance visual shield shimmer!
      if (e.guardTimer > 0 && e.state !== 'death') {
        const gx = Math.round(e.x + e.facing * 13);
        const gy = Math.round(e.y - e.profile.bodyH + 8);
        ctx.fillStyle = 'rgba(147, 197, 253, 0.72)';
        ctx.fillRect(gx, gy, 3, 22);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(gx + (e.facing > 0 ? 1 : 0), gy + 3, 1, 16);
      }

      // Hyper-armor orange rim flash
      if (e.hyperArmorGlow > 0 && e.state !== 'death') {
        ctx.fillStyle = 'rgba(251, 146, 60, 0.35)';
        ctx.fillRect(Math.round(e.x - 14), Math.round(e.y - e.profile.bodyH), 28, e.profile.bodyH);
      }

      if (e.state === 'attack' && frame >= e.profile.telegraphStartFrame && frame < e.profile.hitStartFrame) {
        this.drawTelegraphBang(ctx, e.x, e.y - e.profile.bodyH - 14, elapsed, false, false);
      }

      if (e.stunTimer > 0 && e.state !== 'death') {
        this.drawStunIndicator(ctx, e.x, e.y - e.profile.bodyH - 12, elapsed);
      }

      if (e.state !== 'death' && (e.hp < e.maxHp || (e.maxPoise > 0 && e.poise < e.maxPoise))) {
        const bw = e.profile.elite ? 36 : 26;
        const bx = Math.round(e.x - bw * 0.5);
        const by = Math.round((e.profile.flying ? e.y - 20 : e.y - e.profile.bodyH) - 10);
        const hasPoiseBar = e.maxPoise > 0;
        ctx.fillStyle = '#070a10';
        ctx.fillRect(bx - 1, by - 1, bw + 2, hasPoiseBar ? 8 : 5);
        ctx.fillStyle = '#291016';
        ctx.fillRect(bx, by, bw, 3);
        const fill = Math.max(1, Math.round((e.hp / e.maxHp) * bw));
        ctx.fillStyle = e.profile.elite ? '#f59e0b' : '#ef4444';
        ctx.fillRect(bx, by, fill, 3);
        // Thin Amber Poise / Guard Meter directly beneath Elite & Guarding Enemy HP bar
        if (hasPoiseBar) {
          ctx.fillStyle = '#1c150c';
          ctx.fillRect(bx, by + 4, bw, 2);
          const pFill = Math.max(0, Math.round((e.poise / e.maxPoise) * bw));
          ctx.fillStyle = e.stunTimer > 0 ? '#fde047' : '#f59e0b';
          ctx.fillRect(bx, by + 4, pFill, 2);
        }
      }
    }

    // 2. NightBorne Final Boss & Clones
    this.renderNightBorne(ctx, cx, cy, vw, vh, elapsed);

    // 3. Projectiles & Void Shockwaves
    this.renderProjectiles(ctx, elapsed);
  }

  private renderHazards(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    vw: number,
    vh: number,
    elapsed: number,
  ): void {
    for (const hz of this.hazards) {
      if (hz.x + hz.w < cx - 40 || hz.x > cx + vw + 40) continue;
      void cy;
      void vh;
      const pulse = 0.65 + Math.sin(elapsed * 16 + hz.x) * 0.35;

      if (hz.kind === 'spore_cloud') {
        ctx.fillStyle = `rgba(132, 204, 22, ${(0.28 * Math.min(1, hz.life)).toFixed(2)})`;
        ctx.fillRect(Math.round(hz.x), Math.round(hz.y - hz.h), hz.w, hz.h);
        ctx.fillStyle = `rgba(190, 242, 100, ${(0.45 * pulse).toFixed(2)})`;
        for (let k = 0; k < 5; k++) {
          const sx = Math.round(hz.x + 6 + ((k * 13 + Math.floor(elapsed * 18)) % (hz.w - 12)));
          const sy = Math.round(hz.y - 6 - ((k * 9 + Math.floor(elapsed * 14)) % (hz.h - 10)));
          ctx.fillRect(sx, sy, 3, 3);
        }
      } else if (hz.kind === 'acid_puddle') {
        ctx.fillStyle = 'rgba(132, 204, 22, 0.72)';
        ctx.fillRect(Math.round(hz.x), Math.round(hz.y), hz.w, 5);
        ctx.fillStyle = '#d9f99d';
        ctx.fillRect(Math.round(hz.x + 4), Math.round(hz.y), hz.w - 8, 2);
      } else if (hz.kind === 'cursed_sigil' || hz.kind === 'abyssal_pillar') {
        if (hz.warnTimer > 0) {
          // Glowing floor warning sigil!
          ctx.fillStyle = `rgba(232, 121, 249, ${(0.65 * pulse).toFixed(2)})`;
          ctx.fillRect(Math.round(hz.x), Math.round(hz.y - 4), hz.w, 5);
          ctx.fillStyle = '#fdf4ff';
          ctx.fillRect(Math.round(hz.x + 6), Math.round(hz.y - 3), hz.w - 12, 2);
        } else {
          // Erupting purple lightning column!
          ctx.fillStyle = 'rgba(126, 34, 206, 0.78)';
          ctx.fillRect(Math.round(hz.x), Math.round(hz.y - hz.h), hz.w, hz.h);
          ctx.fillStyle = 'rgba(216, 180, 254, 0.88)';
          ctx.fillRect(Math.round(hz.x + 8), Math.round(hz.y - hz.h), Math.max(4, hz.w - 16), hz.h);
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(Math.round(hz.x + hz.w * 0.5 - 2), Math.round(hz.y - hz.h), 4, hz.h);
        }
      }
    }
  }

  private renderNightBorne(
    ctx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    vw: number,
    vh: number,
    elapsed: number,
  ): void {
    const b = this.boss;
    if (b.defeated) return;
    if (b.x < cx - 260 || b.x > cx + vw + 260 || b.y < cy - 260 || b.y > cy + vh + 260) return;

    const sheet = this.sheets.nightborne;
    const meta = sheet.meta;

    // Phantom Mirror Clones (Surprise #24)
    for (const cl of b.clones) {
      ctx.save();
      ctx.globalAlpha = 0.52;
      this.drawSheetFrameRaw(ctx, sheet, 2, 8, cl.x, cl.y, cl.facing, false);
      ctx.restore();
    }

    // Shadow Tether Chain (Move #15)
    if (b.tetherActive) {
      const steps = 12;
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const lx = Math.round(b.x + (b.tetherX - b.x) * t);
        const ly = Math.round(b.y - 42 + (b.tetherY - (b.y - 42)) * t);
        ctx.fillStyle = i % 2 === 0 ? '#a855f7' : '#f5d0fe';
        ctx.fillRect(lx - 2, ly - 2, 4, 4);
      }
    }

    const hiddenMidBlink =
      (b.mode === 'm13_blink_backstab' && b.subPhase === 0) ||
      (b.mode === 's25_ruthless_punish' && b.subPhase === 0) ||
      (b.mode === 's21_gong_blackout' && b.subPhase === 0);

    if (!hiddenMidBlink && b.mode !== 'dying') {
      const pulse = 0.72 + Math.sin(elapsed * (b.overdrive ? 13 : b.phase2 ? 9 : 4.5)) * 0.28;
      // Smooth radial royal purple / crimson aura (zero square halo box!)
      const auraX = Math.round(b.x);
      const auraY = Math.round(b.y - 44);
      const auraR = b.overdrive ? 66 : b.phase2 ? 60 : 52;
      const grad = ctx.createRadialGradient(auraX, auraY, 4, auraX, auraY, auraR);
      if (b.overdrive) {
        grad.addColorStop(0, `rgba(244, 63, 94, ${(0.34 * pulse).toFixed(3)})`);
        grad.addColorStop(0.55, `rgba(190, 24, 93, ${(0.14 * pulse).toFixed(3)})`);
        grad.addColorStop(1, 'rgba(190, 24, 93, 0)');
      } else if (b.phase2) {
        grad.addColorStop(0, `rgba(216, 180, 254, ${(0.3 * pulse).toFixed(3)})`);
        grad.addColorStop(0.55, `rgba(168, 85, 247, ${(0.14 * pulse).toFixed(3)})`);
        grad.addColorStop(1, 'rgba(168, 85, 247, 0)');
      } else {
        grad.addColorStop(0, `rgba(168, 85, 247, ${(0.24 * pulse).toFixed(3)})`);
        grad.addColorStop(0.55, `rgba(126, 34, 206, ${(0.1 * pulse).toFixed(3)})`);
        grad.addColorStop(1, 'rgba(126, 34, 206, 0)');
      }
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(auraX, auraY, auraR, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = 'rgba(12, 4, 24, 0.7)';
      ctx.fillRect(Math.round(b.x - 28), Math.round(SANCTUM_FLOOR_Y - 3), 56, 5);
    }

    for (const img of b.afterimages) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, img.alpha * 0.62);
      this.drawSheetFrameRaw(ctx, sheet, img.row, img.frame, img.x, img.y, img.facing, true);
      ctx.restore();
    }

    if (!hiddenMidBlink) {
      const spec = meta.anims[b.animState];
      const speedMult = b.phase2 && b.animState !== 'death' ? 1.18 : 1.0;
      const frame =
        b.animState === 'death'
          ? Math.min(spec.frames - 1, Math.floor(b.animTime * spec.fps))
          : Math.floor(b.animTime * spec.fps * speedMult) % spec.frames;

      // Collapsed flat on floor during Undertaker Sit-Up fake death (subPhase 0)
      if (b.mode === 's22_situp_resurrection' && b.subPhase === 0) {
        ctx.save();
        ctx.translate(Math.round(b.x), Math.round(b.y - 12));
        ctx.rotate(b.facing * -1.42);
        this.drawSheetFrameRaw(ctx, sheet, 3, 2, 0, 26, b.facing, false);
        ctx.restore();
      } else {
        this.drawSheetFrame(ctx, sheet, spec, frame, b.x, b.y, b.facing, b.hitFlashTimer > 0, 1);
      }

      // Crimson-purple glowing eyes for real NightBorne during Mirror Clones / Overdrive
      if (b.mode === 's24_mirror_clones' || b.overdrive) {
        ctx.fillStyle = '#f43f5e';
        ctx.fillRect(Math.round(b.x + b.facing * 5), Math.round(b.y - 62), 4, 2);
      }

      // Telegraph "!" (Crimson-purple for Unblockable Grabs/Guard-Breaker!)
      if (b.unblockableTelegraph && !b.attackDidHit && !b.grabbingWarrior) {
        this.drawTelegraphBang(ctx, b.x, b.y - 98, elapsed, true, true);
      } else if (b.animState === 'attack' && frame >= 2 && frame < 8) {
        this.drawTelegraphBang(ctx, b.x, b.y - 96, elapsed, true, false);
      }

      if (b.stunTimer > 0) {
        this.drawStunIndicator(ctx, b.x, b.y - 96, elapsed);
      }
    }
  }

  private renderProjectiles(ctx: CanvasRenderingContext2D, elapsed: number): void {
    for (const pr of this.projectiles) {
      const px = Math.round(pr.x);
      const py = Math.round(pr.y);

      if (pr.kind === 'arrow') {
        const dir = pr.vx >= 0 ? 1 : -1;
        ctx.fillStyle = pr.reflected ? '#75f5ff' : '#d6a46c';
        ctx.fillRect(px - 6, py - 1, 12, 2);
        ctx.fillStyle = pr.reflected ? '#ffffff' : '#f1f5f9';
        ctx.fillRect(dir > 0 ? px + 5 : px - 8, py - 2, 3, 4);
        ctx.fillStyle = pr.reflected ? '#38bdf8' : '#ef4444';
        ctx.fillRect(dir > 0 ? px - 8 : px + 5, py - 2, 3, 1);
        ctx.fillRect(dir > 0 ? px - 8 : px + 5, py + 1, 3, 1);
      } else if (pr.kind === 'necro_bolt' || pr.kind === 'shadow_knife') {
        const pulse = Math.floor(elapsed * 18) % 2;
        ctx.fillStyle = pr.reflected ? '#38bdf8' : '#9333ea';
        ctx.fillRect(px - 6, py - 5, 12, 10);
        ctx.fillStyle = pr.reflected ? '#75f5ff' : '#e879f9';
        ctx.fillRect(px - 4, py - 3, 8, 6);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(px - 2 + pulse, py - 1, 4, 3);
      } else if (pr.kind === 'void_crescent') {
        const dir = pr.vx >= 0 ? 1 : -1;
        ctx.fillStyle = '#7e22ce';
        ctx.fillRect(px - 8, py - 22, 16, 44);
        ctx.fillStyle = '#e879f9';
        ctx.fillRect(px + (dir > 0 ? 0 : -6), py - 18, 6, 36);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(px + (dir > 0 ? 3 : -5), py - 14, 2, 28);
      } else if (pr.kind === 'slam_wave') {
        ctx.fillStyle = '#c2410c';
        ctx.fillRect(px - 10, py - 10, 20, 14);
        ctx.fillStyle = '#fb923c';
        ctx.fillRect(px - 6, py - 14, 12, 16);
        ctx.fillStyle = '#fef08a';
        ctx.fillRect(px - 3, py - 12, 6, 10);
      } else {
        const dir = pr.vx >= 0 ? 1 : -1;
        const crestH = 26 + Math.round(Math.sin(elapsed * 22) * 3);
        ctx.fillStyle = '#581c87';
        ctx.fillRect(px - 12, py - crestH + 10, 24, crestH);
        ctx.fillStyle = '#a855f7';
        ctx.fillRect(px - 8, py - crestH + 6, 16, crestH + 4);
        ctx.fillStyle = '#f5d0fe';
        ctx.fillRect(px + (dir > 0 ? 2 : -6), py - crestH + 8, 4, crestH - 2);
      }
    }
  }

  public renderEmissives(
    eCtx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    vw: number,
    vh: number,
    elapsed: number,
  ): void {
    const b = this.boss;
    if (b.active && !b.defeated) {
      if (b.x >= cx - 180 && b.x <= cx + vw + 180 && b.y >= cy - 180 && b.y <= cy + vh + 180) {
        const pulse = 0.72 + Math.sin(elapsed * 6) * 0.28;
        eCtx.fillStyle = b.overdrive
          ? `rgba(244, 63, 94, ${0.88 * pulse})`
          : b.phase2
            ? `rgba(217, 70, 239, ${0.85 * pulse})`
            : `rgba(168, 85, 247, ${0.62 * pulse})`;
        eCtx.fillRect(Math.round(b.x - 24), Math.round(b.y - 68), 48, 62);
      }
    }

    for (const pr of this.projectiles) {
      if (pr.kind === 'arrow' && !pr.reflected) continue;
      eCtx.fillStyle = pr.reflected
        ? 'rgba(117, 245, 255, 0.9)'
        : pr.kind === 'slam_wave'
          ? 'rgba(251, 146, 60, 0.9)'
          : 'rgba(192, 132, 252, 0.92)';
      eCtx.fillRect(Math.round(pr.x - pr.radius), Math.round(pr.y - pr.radius), pr.radius * 2, pr.radius * 2);
    }

    for (const hz of this.hazards) {
      if (hz.warnTimer <= 0 && (hz.kind === 'abyssal_pillar' || hz.kind === 'cursed_sigil')) {
        eCtx.fillStyle = 'rgba(216, 180, 254, 0.92)';
        eCtx.fillRect(Math.round(hz.x), Math.round(hz.y - hz.h), hz.w, hz.h);
      }
    }
  }

  private drawSheetFrame(
    ctx: CanvasRenderingContext2D,
    sheet: EnemySpriteSheet,
    spec: { row: number; frames: number; linearStart?: number },
    frame: number,
    worldX: number,
    footY: number,
    facing: 1 | -1,
    flashWhite: boolean,
    alpha: number,
  ): void {
    const meta = sheet.meta;
    let col = frame;
    let row = spec.row;
    if (meta.linearGrid && spec.linearStart !== undefined) {
      const idx = spec.linearStart + frame;
      col = idx % meta.cols;
      row = Math.floor(idx / meta.cols);
    }
    if (alpha < 0.99) {
      ctx.save();
      ctx.globalAlpha = alpha;
      this.drawSheetFrameRaw(ctx, sheet, row, col, worldX, footY, facing, flashWhite);
      ctx.restore();
    } else {
      this.drawSheetFrameRaw(ctx, sheet, row, col, worldX, footY, facing, flashWhite);
    }
  }

  private drawSheetFrameRaw(
    ctx: CanvasRenderingContext2D,
    sheet: EnemySpriteSheet,
    row: number,
    col: number,
    worldX: number,
    footY: number,
    facing: 1 | -1,
    flashWhite: boolean,
  ): void {
    if (!sheet.loaded) return;
    const meta = sheet.meta;
    const sx = col * meta.cellW;
    const sy = row * meta.cellH;
    const dw = Math.round(meta.cellW * meta.renderScale);
    const dh = Math.round(meta.cellH * meta.renderScale);
    const footOffset = Math.round(meta.footY * meta.renderScale);

    const flipX = facing !== meta.defaultFacing;
    const src: CanvasImageSource = flashWhite && sheet.flashCanvas ? sheet.flashCanvas : sheet.img;

    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.translate(Math.round(worldX), Math.round(footY));
    if (flipX) ctx.scale(-1, 1);
    ctx.drawImage(src, sx, sy, meta.cellW, meta.cellH, -Math.round(dw * 0.5), -footOffset, dw, dh);
    ctx.restore();
  }

  private drawTelegraphBang(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    elapsed: number,
    _purple: boolean,
    unblockable: boolean,
  ): void {
    // Dead Cells / Sekiro color-coded telegraphs:
    // BRIGHT YELLOW '!' = Parryable Attack | FLASHING CRIMSON-RED '!' = Unblockable / Grab (Dodge Roll!)
    const pulse = Math.floor(elapsed * 22) % 2 === 0;
    const ix = Math.round(x);
    const iy = Math.round(y);
    // Crisp dark backing outline + subtle outer flash border for unblockables
    if (unblockable) {
      ctx.fillStyle = pulse ? '#991b1b' : '#450a0a';
      ctx.fillRect(ix - 5, iy - 16, 10, 18);
    } else {
      ctx.fillStyle = '#07040d';
      ctx.fillRect(ix - 4, iy - 15, 8, 16);
    }
    ctx.fillStyle = unblockable
      ? pulse
        ? '#ef4444'
        : '#fecaca'
      : pulse
        ? '#fef08a'
        : '#facc15';
    ctx.fillRect(ix - 2, iy - 13, 4, 9);
    ctx.fillRect(ix - 2, iy - 2, 4, 2);
    // Crisp white specular pixel core for instant readability
    ctx.fillStyle = unblockable ? (pulse ? '#ffe4e6' : '#ef4444') : '#ffffff';
    ctx.fillRect(ix - 1, iy - 12, 2, 5);
  }

  private drawStunIndicator(ctx: CanvasRenderingContext2D, x: number, y: number, elapsed: number): void {
    for (let i = 0; i < 3; i++) {
      const a = elapsed * 6 + i * ((Math.PI * 2) / 3);
      const sx = Math.round(x + Math.cos(a) * 11);
      const sy = Math.round(y + Math.sin(a) * 3);
      ctx.fillStyle = i === 0 ? '#75f5ff' : '#fde047';
      ctx.fillRect(sx - 1, sy - 1, 3, 3);
    }
  }
}
