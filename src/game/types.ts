export type GameState = 'TITLE' | 'PLAYING' | 'PAUSED' | 'GAME_OVER';

export type Language = 'ar' | 'en';

export type Winner = 'warrior' | 'dragon' | 'zone1_defeat' | 'zone2_defeat' | 'nightborne_victory' | null;

export type Zone2BiomeId = 'arena' | 'ramparts' | 'catacombs' | 'forge' | 'sanctum';

export type WeaponType =
  | 'broadsword'
  | 'daggers'
  | 'spear'
  | 'axe'
  | 'katana'
  | 'mace';

export type ShieldType =
  | 'iron_buckler'
  | 'spiked_shield'
  | 'obsidian_tower';

export type WeaponWeightClass = 'light' | 'balanced' | 'heavy';

export type EquipTier = 1 | 2 | 3 | 4;

export interface EquipItem {
  id: string;
  kind: 'weapon' | 'shield';
  weapon?: WeaponType;
  shield?: ShieldType;
  tier: EquipTier;
}

export interface GroundLootSnapshot {
  id: string;
  item: EquipItem;
  x: number;
  y: number;
}

export interface MinimapSnapshot {
  worldMinX: number;
  worldMaxX: number;
  worldHeight: number;
  cols: number;
  rows: number;
  visited: number[];
  playerX: number;
  playerY: number;
  playerFacing: 1 | -1;
  chests: { x: number; y: number; opened: boolean }[];
  loots: { x: number; y: number; kind: 'weapon' | 'shield'; tier: EquipTier }[];
  enemies: { x: number; y: number; elite: boolean }[];
  bossPos: { x: number; y: number; defeated: boolean };
}

export const WEAPON_LIST: WeaponType[] = [
  'broadsword',
  'daggers',
  'spear',
  'axe',
  'katana',
  'mace',
];

export const SHIELD_LIST: ShieldType[] = [
  'iron_buckler',
  'spiked_shield',
  'obsidian_tower',
];

export const BATTLE_CONFIG = {
  warriorBaseHp: 250,
  warriorAwakenedHp: 500,
  warriorDmg: 20,
  warriorHeal: 45,
  maxHealCharges: 5,
  healCooldownSec: 1.2,
  dashCooldownSec: 0.6,
  parryCooldownSec: 0.68,
  dragonMaxHp: 400,
  dragonPhase2MaxHp: 1500,
  dragonDmg: 24,
  dragonPhase2Dmg: 36,
  dragonLastDanceDmg: 42,
  nightborneMaxHp: 1350,
} as const;

export type CombatEvent =
  | { type: 'ready' }
  | { type: 'warrior_attack'; hp: number; dmg: number; crit: boolean }
  | { type: 'warrior_parry' }
  | { type: 'shield_block'; dmgReduced: number }
  | { type: 'warrior_heal'; hp: number; chargesLeft: number }
  | { type: 'dragon_attack'; hp: number; dmg: number }
  | { type: 'enemy_attack'; enemyName: string; hp: number; dmg: number }
  | { type: 'loot_drop'; item: EquipItem }
  | { type: 'chest_opened'; item: EquipItem }
  | { type: 'item_equipped'; item: EquipItem; slot: 0 | 1 }
  | { type: 'cannot_dual_shield' }
  | { type: 'dragon_fakeout' }
  | { type: 'dragon_phase2' }
  | { type: 'warrior_awakening' }
  | { type: 'dragon_furious' }
  | { type: 'last_dance' }
  | { type: 'zone2_enter' }
  | { type: 'shrine_rest' }
  | { type: 'rare_pickup'; hpGained: number; found: number; total: number }
  | { type: 'enemy_guard'; enemyName?: string }
  | { type: 'hazard_poison'; dmg: number }
  | { type: 'hazard_lava'; dmg: number }
  | { type: 'enemy_slain'; enemyName: string }
  | { type: 'nightborne_start' }
  | { type: 'nightborne_phase2' }
  | { type: 'nightborne_gong' }
  | { type: 'nightborne_situp' }
  | { type: 'nightborne_defeated' }
  | { type: 'ascent_gate_open' }
  | { type: 'ascend_to_dragon' }
  | { type: 'zone1_enter' }
  | { type: 'checkpoint_saved' }
  | { type: 'return_zone1' };

export interface HudSnapshot {
  warriorHp: number;
  warriorMaxHp: number;
  warriorShield: number;
  warriorAwakened: boolean;
  warriorPoisoned: boolean;
  warriorBound: boolean;
  healCharges: number;
  maxHealCharges: number;
  dragonHp: number;
  dragonMaxHp: number;
  healCooldown: number;
  dashCooldown: number;
  parryCooldown: number;
  comboStep: number;
  weapon: WeaponType;
  slots: [EquipItem, EquipItem | null];
  activeAttackSlot: 0 | 1;
  slotCooldowns: [number, number];
  nearbyLoot: GroundLootSnapshot | null;
  lootPromptExpanded: boolean;
  nearChest: boolean;
  minimap: MinimapSnapshot | null;
  maxJumps: number;
  dragonStunned: boolean;
  dragonPhase2: boolean;
  dragonFurious: boolean;
  dragonTransforming: boolean;
  stage: 1 | 2;
  dragonDefeated: boolean;
  inDungeon: boolean;
  zone2Biome: Zone2BiomeId;
  ascentGateOpen: boolean;
  nearAscentGate: boolean;
  nearOverlookShrine: boolean;
  nearHealShrine: boolean;
  nearReturnToZone1Gate: boolean;
  zone2CheckpointLit: boolean;
  zone2CheckpointBannerActive: boolean;
  zone2EnemiesSlain: number;
  zone2EnemiesTotal: number;
  rarePickupsFound: number;
  rarePickupsTotal: number;
  nightborneActive: boolean;
  nightborneHp: number;
  nightborneMaxHp: number;
  nightbornePoise: number;
  nightborneMaxPoise: number;
  nightbornePhase2: boolean;
  nightborneStunned: boolean;
  nightborneDefeated: boolean;
  nightborneMoveLabel: string | null;
  lastDanceCinematic: boolean;
  lastDanceBannerActive: boolean;
  lastDanceMode: boolean;
  cutsceneActive: boolean;
  battleTimeMs: number;
  battleTimerPaused: boolean;
  lastEvent: CombatEvent;
}

export interface BattleSummary {
  winner: Winner;
  durationSec: number;
  durationMs: number;
  damageDealt: number;
  damageTaken: number;
  totalHealed: number;
  attacksLanded: number;
  critsLanded: number;
  parriesLanded: number;
}
