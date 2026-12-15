import type { Zone2BiomeId } from './types';

export type SolidBlockStyle =
  | 'tunnel_rock'
  | 'dungeon_brick'
  | 'moss_stone'
  | 'obsidian_brick'
  | 'sanctum_stone'
  | 'pillar';

export interface SolidBlock {
  x: number;
  y: number;
  w: number;
  h: number;
  style: SolidBlockStyle;
}

export type DungeonPlatformKind =
  | 'bridge_stone'
  | 'bridge_plank'
  | 'scaffold_wood'
  | 'stone_ledge'
  | 'obsidian_ledge'
  | 'sanctum_ledge'
  | 'hanging_bridge';

export interface DungeonPlatform {
  x: number;
  y: number;
  w: number;
  oneWay: boolean;
  kind: DungeonPlatformKind;
  /** Optional sag in pixels for catenary hanging bridges */
  sag?: number;
}

/**
 * Continuous ramp / staircase collider ("الدروج").
 * Eliminates all corner snagging, downhill bouncing, ceiling traps, and fall-throughs!
 */
export interface DungeonSlope {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  kind: 'stone_stairs' | 'wood_ramp';
  oneWay: boolean;
  /** Optional visual masonry base depth under stone stairs */
  baseY?: number;
}

export interface Climbable {
  x: number;
  y: number;
  h: number;
  kind: 'ladder' | 'chain';
}

export interface ElevatorSpec {
  id: string;
  x: number;
  w: number;
  minY: number;
  maxY: number;
  speed: number;
  startY: number;
  dir: 1 | -1;
}

export interface HazardPool {
  x: number;
  y: number;
  w: number;
  h: number;
  kind: 'poison' | 'lava';
}

export interface RestShrine {
  id: string;
  x: number;
  y: number; // floor Y where the shrine stands
  biome: 'catacombs' | 'forge';
}

export interface RareHealPickupSpot {
  id: string;
  x: number;
  y: number; // floor Y under the glowing Crimson Blood Flask relic
  biome: 'ramparts' | 'catacombs' | 'forge';
  branch: 'upper' | 'lower' | 'secret';
}

export interface ActiveRarePickup extends RareHealPickupSpot {
  collected: boolean;
}

export type DungeonEnemyKind =
  | 'oco_knight'
  | 'oco_archer'
  | 'oco_necromancer'
  | 'oco_paladin'
  | 'oco_boss_knight'
  | 'oco_king'
  | 'mcf_skeleton'
  | 'mcf_goblin'
  | 'mcf_mushroom'
  | 'mcf_flying_eye'
  | 'slime';

export interface EnemySpawn {
  id: string;
  kind: DungeonEnemyKind;
  x: number;
  footY: number;
  patrolMinX: number;
  patrolMaxX: number;
  facing?: 1 | -1;
}

export type DungeonPropKind =
  | 'torch'
  | 'lantern_cyan'
  | 'lantern_green'
  | 'lantern_amber'
  | 'lantern_purple'
  | 'barred_window'
  | 'gothic_arch'
  | 'sewer_pipe'
  | 'spores'
  | 'barrels'
  | 'drip'
  | 'hanging_chain_decor'
  | 'hanging_cage'
  | 'cobweb'
  | 'lava_vent'
  | 'rune_pillar'
  | 'overlook_brazier';

export interface DungeonProp {
  x: number;
  y: number;
  w?: number;
  h?: number;
  flip?: boolean;
  kind: DungeonPropKind;
}

export interface BgVaultArch {
  x: number;
  y: number;
  w: number;
  h: number;
  variant: 'aqueduct' | 'cathedral' | 'cistern' | 'crypt' | 'obsidian' | 'sanctum';
}

export const ARENA_WIDTH = 1360;
export const ARENA_HEIGHT = 380;

// Massively expanded Dead Cells-scale Zone 2 world!
export const DUNGEON_WORLD_WIDTH = 8600;
export const DUNGEON_WORLD_HEIGHT = 1520;

export const SANCTUM_TRIGGER_X = 7635;
export const SANCTUM_MIN_X = 7544;
export const SANCTUM_MAX_X = 8520;
export const SANCTUM_FLOOR_Y = 860;
export const NIGHTBORNE_SPAWN_X = 8240;

// Post-Dragon Single Checkpoint Brazier & West Return Archway back to Zone 1 (Dragon Arena)
export const ZONE2_RETURN_GATE = { x: 1384, y: 278 } as const;
export const ZONE2_CHECKPOINT_BRAZIER = { x: 1528, y: 279 } as const;

// Arena sealing barrier while Dragon is alive (shatters on Dragon defeat)
export const ARENA_SEAL_BLOCK: SolidBlock = {
  x: 1344,
  y: 60,
  w: 22,
  h: 224,
  style: 'pillar',
};

// Sanctum Boss Gate that seals shut when NightBorne awakens, and opens when defeated
export const SANCTUM_BOSS_GATE: SolidBlock = {
  x: 7516,
  y: 560,
  w: 26,
  h: 300,
  style: 'sanctum_stone',
};

export function getZone2BiomeAtX(worldX: number): Zone2BiomeId {
  if (worldX < 1356) return 'arena';
  if (worldX < 3080) return 'ramparts';
  if (worldX < 5180) return 'catacombs';
  if (worldX < 7500) return 'forge';
  return 'sanctum';
}

export function getSlopeYAt(slope: DungeonSlope, x: number): number {
  const minX = Math.min(slope.x1, slope.x2);
  const maxX = Math.max(slope.x1, slope.x2);
  if (maxX <= minX) return slope.y1;
  const clamped = Math.max(minX, Math.min(maxX, x));
  const t = (clamped - slope.x1) / (slope.x2 - slope.x1);
  return slope.y1 + (slope.y2 - slope.y1) * t;
}

// =========================================================================
// CONTINUOUS STAIRCASES & WOODEN SCAFFOLDING RAMPS (100% SMOOTH WALKING)
// =========================================================================
export const DUNGEON_SLOPES: DungeonSlope[] = [
  // BIOME 1: SHATTERED RAMPARTS (x: 1360..3080)
  // Grand descending stone staircase from rocky tunnel (y=282) down to Ramparts Courtyard (y=520)
  { x1: 1840, y1: 282, x2: 2220, y2: 520, kind: 'stone_stairs', oneWay: false, baseY: 590 },
  // Wooden scaffolding ramp ascending from Courtyard (y=520) up to Upper Ramparts Deck (y=380)
  { x1: 2340, y1: 520, x2: 2540, y2: 380, kind: 'wood_ramp', oneWay: true },
  // Wooden ramp connecting Upper Ramparts Deck (y=380) to Watchtower Overlook (y=252)
  { x1: 2560, y1: 380, x2: 2740, y2: 252, kind: 'wood_ramp', oneWay: true },
  // Smooth stone stairs descending from Ramparts Gate (y=520) into Toxic Catacombs Entry (y=680)
  { x1: 2940, y1: 520, x2: 3200, y2: 680, kind: 'stone_stairs', oneWay: false, baseY: 760 },

  // BIOME 2: TOXIC CATACOMBS (x: 3080..5180)
  // Catacomb wooden zigzag ramps connecting Mid Catwalk (y=680) -> Lower Sewer Deck (y=940)
  { x1: 3340, y1: 680, x2: 3560, y2: 810, kind: 'wood_ramp', oneWay: true },
  { x1: 3580, y1: 810, x2: 3780, y2: 940, kind: 'wood_ramp', oneWay: true },
  // Upper Aqueduct ascending ramp in Central Catacombs (y=680 -> y=540)
  { x1: 3760, y1: 680, x2: 3960, y2: 540, kind: 'wood_ramp', oneWay: true },
  // Sewer ascent ramp from lower toxic path (y=1040 -> y=880 -> y=740)
  { x1: 4460, y1: 1040, x2: 4680, y2: 880, kind: 'wood_ramp', oneWay: true },
  { x1: 4700, y1: 880, x2: 4880, y2: 740, kind: 'stone_stairs', oneWay: false, baseY: 960 },

  // BIOME 3: MAGMA FORGE & OBSIDIAN HALLS (x: 5180..7500)
  // Stone staircase descending from Catacombs Shrine (y=740) into Magma Forge Entry (y=920)
  { x1: 5160, y1: 740, x2: 5420, y2: 920, kind: 'stone_stairs', oneWay: false, baseY: 1010 },
  // Forge upper balcony wooden ramp (y=920 -> y=780)
  { x1: 5560, y1: 920, x2: 5760, y2: 780, kind: 'wood_ramp', oneWay: true },
  // Obsidian Grand Hall stepped ramp (y=920 -> y=780)
  { x1: 6320, y1: 920, x2: 6520, y2: 780, kind: 'wood_ramp', oneWay: true },
  // Royal Approach stone stairs rising up toward the Pre-Boss Shrine (y=960 -> y=820)
  { x1: 6960, y1: 960, x2: 7180, y2: 820, kind: 'stone_stairs', oneWay: false, baseY: 1060 },
  // Short ceremonial steps down from Pre-Boss Shrine (y=820) into NightBorne Sanctum (y=860)
  { x1: 7440, y1: 820, x2: 7520, y2: 860, kind: 'stone_stairs', oneWay: false, baseY: 940 },
  // Extra branching ramps for Upper Battlements, Upper Catacombs Aqueduct & Upper Forge Rafters
  { x1: 2050, y1: 256, x2: 2220, y2: 170, kind: 'wood_ramp', oneWay: true },
  { x1: 3250, y1: 680, x2: 3440, y2: 530, kind: 'wood_ramp', oneWay: true },
  { x1: 3460, y1: 530, x2: 3660, y2: 416, kind: 'wood_ramp', oneWay: true },
  { x1: 5430, y1: 920, x2: 5620, y2: 740, kind: 'wood_ramp', oneWay: true },
  { x1: 5640, y1: 740, x2: 5830, y2: 560, kind: 'wood_ramp', oneWay: true },
];

// =========================================================================
// REUSABLE REST SHRINES REMOVED — REPLACED BY RARE ONE-TIME HEAL PICKUPS!
// =========================================================================
export const DUNGEON_SHRINES: RestShrine[] = [];

// 14 hidden & off-path candidate locations across Upper & Lower Zone 2 branches.
// Only 3–4 Rare Crimson Blood Flask / Ancient Relic pickups spawn randomly per run!
export const RARE_HEAL_PICKUP_CANDIDATES: RareHealPickupSpot[] = [
  // Shattered Ramparts (Upper Bell-Tower, Watchtower, Lower Undercroft Vault, Hidden Crypt)
  { id: 'rare_ramp_belltower', x: 2295, y: 170, biome: 'ramparts', branch: 'upper' },
  { id: 'rare_ramp_watchtower', x: 2910, y: 252, biome: 'ramparts', branch: 'upper' },
  { id: 'rare_ramp_undercroft', x: 2305, y: 760, biome: 'ramparts', branch: 'lower' },
  { id: 'rare_ramp_deepcrypt', x: 2040, y: 896, biome: 'ramparts', branch: 'secret' },
  // Toxic Catacombs (Upper Aqueduct High Road, Suspended Rafters, Deep Poison Vault, East Sump)
  { id: 'rare_cat_west_aqueduct', x: 3735, y: 416, biome: 'catacombs', branch: 'upper' },
  { id: 'rare_cat_central_rafter', x: 4285, y: 410, biome: 'catacombs', branch: 'upper' },
  { id: 'rare_cat_east_gallery', x: 4775, y: 560, biome: 'catacombs', branch: 'upper' },
  { id: 'rare_cat_sewer_alcove', x: 3825, y: 940, biome: 'catacombs', branch: 'lower' },
  { id: 'rare_cat_east_sump', x: 5030, y: 1020, biome: 'catacombs', branch: 'secret' },
  // Magma Forge & Obsidian Halls (Upper Smelter Rafters, Obsidian Vault, Lower Magma Under-Tunnel)
  { id: 'rare_forge_west_rafter', x: 5915, y: 560, biome: 'forge', branch: 'upper' },
  { id: 'rare_forge_high_vault', x: 6435, y: 520, biome: 'forge', branch: 'secret' },
  { id: 'rare_forge_east_rafter', x: 7090, y: 560, biome: 'forge', branch: 'upper' },
  { id: 'rare_forge_magma_ledge', x: 5545, y: 1085, biome: 'forge', branch: 'lower' },
  { id: 'rare_forge_ember_vault', x: 6515, y: 1085, biome: 'forge', branch: 'lower' },
];

export function pickRandomRarePickups(count = 4): ActiveRarePickup[] {
  const byBiome: Record<'ramparts' | 'catacombs' | 'forge', RareHealPickupSpot[]> = {
    ramparts: RARE_HEAL_PICKUP_CANDIDATES.filter((c) => c.biome === 'ramparts'),
    catacombs: RARE_HEAL_PICKUP_CANDIDATES.filter((c) => c.biome === 'catacombs'),
    forge: RARE_HEAL_PICKUP_CANDIDATES.filter((c) => c.biome === 'forge'),
  };
  const chosen: RareHealPickupSpot[] = [];
  const usedIds = new Set<string>();

  // Guarantee 1 random spot per biome first (ramparts, catacombs, forge)
  (['ramparts', 'catacombs', 'forge'] as const).forEach((b) => {
    const pool = byBiome[b];
    if (pool.length > 0 && chosen.length < count) {
      const pick = pool[Math.floor(Math.random() * pool.length)];
      chosen.push(pick);
      usedIds.add(pick.id);
    }
  });

  // Pick 4th bonus spot randomly from remaining candidates (favoring secret/upper/lower variety)
  const rest = RARE_HEAL_PICKUP_CANDIDATES.filter((c) => !usedIds.has(c.id));
  while (chosen.length < count && rest.length > 0) {
    const idx = Math.floor(Math.random() * rest.length);
    chosen.push(rest.splice(idx, 1)[0]);
  }

  return chosen.map((spot) => ({ ...spot, collected: false }));
}

// =========================================================================
// SOLID CARVED ROCK & MASONRY BLOCKS (Dead Cells Pitch-Black Cutaways)
// =========================================================================
export const DUNGEON_SOLID_BLOCKS: SolidBlock[] = [
  // === ARENA EASTERN CLIFF FOUNDATION & BRIDGE UNDERCROFT GORGE (x: 1326..1652) ===
  { x: 1326, y: 280, w: 34, h: 1240, style: 'tunnel_rock' },
  { x: 1360, y: 476, w: 292, h: 1044, style: 'tunnel_rock' },

  // === GLOBAL SUBTERRANEAN CEILING ROOF (x: 1648..8600) ===
  // Entry rocky tunnel brow (leaves generous headroom >= 120px above tunnel & stairs!)
  { x: 1648, y: 0, w: 280, h: 140, style: 'tunnel_rock' },
  { x: 1928, y: 0, w: 180, h: 170, style: 'tunnel_rock' },
  { x: 2108, y: 0, w: 180, h: 140, style: 'tunnel_rock' },
  // Ramparts open-vault ceiling (raised to reveal Upper Bell-Tower High Road!)
  { x: 2288, y: 0, w: 800, h: 48, style: 'tunnel_rock' },
  // Catacombs high subterranean roof (carved higher for Upper Aqueduct High Road!)
  { x: 3088, y: 0, w: 2092, h: 224, style: 'tunnel_rock' },
  // Magma Forge towering volcanic cavern ceiling (carved higher for Upper Smelter Rafters!)
  { x: 5180, y: 0, w: 2320, h: 312, style: 'obsidian_brick' },
  // Sanctum of the NightBorne towering gothic vault ceiling (leaves 400px tall arena: y=460..860)
  { x: 7500, y: 0, w: 1100, h: 460, style: 'sanctum_stone' },

  // =====================================================================
  // BIOME 1: SHATTERED RAMPARTS (x: 1648..3080)
  // =====================================================================
  // Tunnel entry deck (y=282) + undercroft passage (y=384..476)
  { x: 1648, y: 282, w: 196, h: 102, style: 'tunnel_rock' },
  { x: 1648, y: 476, w: 240, h: 1044, style: 'tunnel_rock' },
  // Solid foundation beneath the grand entry staircase (carved hollow below y=760 for Deep Crypt Tunnel!)
  { x: 1840, y: 580, w: 380, h: 176, style: 'tunnel_rock' },
  // Deep Crypt Secret Floor beneath Ramparts stairs (y=896, headroom y=756..896!)
  { x: 1840, y: 896, w: 420, h: 624, style: 'dungeon_brick' },

  // Ramparts Main Courtyard Floor (y=520, x=2218..2944)
  { x: 2218, y: 520, w: 726, h: 110, style: 'moss_stone' },
  // Ramparts Lower Undercroft Secret Hall (floor y=760, open headroom y=630..760, opens west into Deep Crypt!)
  { x: 2256, y: 760, w: 722, h: 760, style: 'dungeon_brick' },
  // Ramparts Upper Bell-Tower Battlements Deck (y=170)
  { x: 2218, y: 170, w: 220, h: 34, style: 'dungeon_brick' },
  // Ramparts Upper Watchtower Masonry Deck (y=252)
  { x: 2740, y: 252, w: 240, h: 36, style: 'dungeon_brick' },
  // Ramparts Eastern Gatehouse Divider Wall (wide pass-through openings above y=520 & below y=630)
  { x: 2980, y: 48, w: 56, h: 120, style: 'pillar' },
  { x: 2980, y: 310, w: 56, h: 100, style: 'pillar' },
  // Solid mass under Ramparts->Catacombs stairs
  { x: 2940, y: 740, w: 260, h: 780, style: 'tunnel_rock' },

  // =====================================================================
  // BIOME 2: TOXIC CATACOMBS (x: 3080..5180)
  // =====================================================================
  // Catacombs Entry Terrace (y=680, x=3196..3420)
  { x: 3196, y: 680, w: 224, h: 74, style: 'moss_stone' },
  // Central Catacombs Upper Aqueduct Pier (y=540, x=3956..4360)
  { x: 3956, y: 540, w: 404, h: 42, style: 'dungeon_brick' },
  // Central Catacombs Mid Island (y=740, x=3920..4280)
  { x: 3920, y: 740, w: 360, h: 46, style: 'moss_stone' },
  // Catacombs Lower Sewer Island #1 (y=940, x=3760..4040)
  { x: 3760, y: 940, w: 280, h: 64, style: 'dungeon_brick' },
  // Catacombs Lower Sewer Pier #2 (y=1040, x=4220..4464)
  { x: 4220, y: 1040, w: 244, h: 480, style: 'moss_stone' },
  // Catacombs Deep West Bedrock under Poison Pool #1
  { x: 3180, y: 1160, w: 240, h: 360, style: 'tunnel_rock' },
  // Solid Poison Basin Floor (so wading/jumping out is always solid underfoot!)
  { x: 3180, y: 1210, w: 1700, h: 310, style: 'tunnel_rock' },
  // Catacombs Mid-East Pillar Divider with wide open arches
  { x: 4380, y: 224, w: 48, h: 120, style: 'pillar' },
  { x: 4380, y: 590, w: 48, h: 110, style: 'pillar' },
  // Catacombs Upper Aqueduct High Deck (West & Central branches!)
  { x: 3656, y: 416, w: 230, h: 34, style: 'dungeon_brick' },
  { x: 4140, y: 410, w: 220, h: 34, style: 'dungeon_brick' },
  // Catacombs Eastern Upper Gallery (y=560, x=4560..4840)
  { x: 4560, y: 560, w: 280, h: 36, style: 'dungeon_brick' },
  // Catacombs Eastern Terrace Floor (y=740, x=4876..5164, carved hollow underneath for East Sump Alcove!)
  { x: 4876, y: 740, w: 288, h: 112, style: 'moss_stone' },
  // Catacombs Secret East Sump Chamber Floor (y=1020, headroom y=852..1020!)
  { x: 4876, y: 1020, w: 288, h: 500, style: 'dungeon_brick' },

  // =====================================================================
  // BIOME 3: MAGMA FORGE & OBSIDIAN HALLS (x: 5180..7500)
  // =====================================================================
  // Foundation beneath Forge Entry Stairs
  { x: 5160, y: 980, w: 260, h: 540, style: 'obsidian_brick' },
  // Magma Forge Entry Hall (y=920, x=5416..5760, carved hollow below y=980 for Lower Magma Under-Tunnel!)
  { x: 5416, y: 920, w: 344, h: 68, style: 'obsidian_brick' },
  { x: 5416, y: 1085, w: 310, h: 435, style: 'obsidian_brick' },
  // Magma Forge Upper Smelter Rafters Deck (y=560 & y=520)
  { x: 5824, y: 560, w: 240, h: 34, style: 'obsidian_brick' },
  { x: 6330, y: 520, w: 240, h: 34, style: 'obsidian_brick' },
  { x: 6960, y: 560, w: 220, h: 34, style: 'obsidian_brick' },
  // Magma Forge Upper Sniper Balcony #1 (y=780, x=5756..6040)
  { x: 5756, y: 780, w: 284, h: 42, style: 'obsidian_brick' },
  // Magma Pier #1 rising from Lava Pit #1 (y=960, x=5900..6120)
  { x: 5900, y: 960, w: 220, h: 560, style: 'obsidian_brick' },
  // Obsidian Halls Central Fortress Deck (y=920, carved hollow below y=988 for Lower Ember Vault!)
  { x: 6260, y: 920, w: 400, h: 68, style: 'obsidian_brick' },
  { x: 6320, y: 1085, w: 320, h: 435, style: 'obsidian_brick' },
  // Obsidian Halls Upper Necromancer Loft (y=780, x=6516..6820)
  { x: 6516, y: 780, w: 304, h: 40, style: 'obsidian_brick' },
  // Volcanic Divider Columns with wide arch clearances
  { x: 6260, y: 312, w: 46, h: 120, style: 'pillar' },
  { x: 6840, y: 312, w: 46, h: 140, style: 'pillar' },
  // Royal Vanguard Bridge Pier over Lava Pit #2 (y=960, x=6800..6964)
  { x: 6800, y: 960, w: 164, h: 560, style: 'obsidian_brick' },
  // Solid Magma Basin Floor beneath Lava Pits (y=1300)
  { x: 5700, y: 1300, w: 1460, h: 220, style: 'obsidian_brick' },
  // Pre-Boss Sanctum Approach Terrace (y=820, x=7176..7444)
  { x: 7176, y: 820, w: 268, h: 700, style: 'sanctum_stone' },
  // Sanctum Threshold Masonry under short steps
  { x: 7440, y: 920, w: 84, h: 600, style: 'sanctum_stone' },

  // =====================================================================
  // BIOME 4: SANCTUM OF THE NIGHTBORNE (x: 7500..8600)
  // =====================================================================
  // Grand Sanctum Boss Arena Floor (y=860, x=7516..8564)
  { x: 7516, y: 860, w: 1048, h: 660, style: 'sanctum_stone' },
  // Far Eastern World Wall sealing the Sanctum
  { x: 8564, y: 0, w: 40, h: 1520, style: 'sanctum_stone' },
];

// =========================================================================
// ONE-WAY PLATFORMS, BRIDGES & CATWALKS (Every gap comfortably reachable!)
// =========================================================================
export const DUNGEON_PLATFORMS: DungeonPlatform[] = [
  // === SOLID CRUMBLING STONE BRIDGE (x: 1356..1652, oneWay: false) ===
  { x: 1356, y: 278, w: 98, oneWay: false, kind: 'bridge_stone' },
  { x: 1454, y: 279, w: 34, oneWay: false, kind: 'bridge_plank' },
  { x: 1488, y: 279, w: 82, oneWay: false, kind: 'bridge_stone' },
  { x: 1570, y: 281, w: 32, oneWay: false, kind: 'bridge_plank' },
  { x: 1602, y: 281, w: 50, oneWay: false, kind: 'bridge_stone' },

  // === BIOME 1: SHATTERED RAMPARTS ===
  { x: 1960, y: 256, w: 112, oneWay: true, kind: 'scaffold_wood' },
  { x: 2120, y: 320, w: 120, oneWay: true, kind: 'scaffold_wood' },
  { x: 2536, y: 380, w: 184, oneWay: true, kind: 'scaffold_wood' },
  { x: 2290, y: 320, w: 140, oneWay: true, kind: 'stone_ledge' },
  { x: 2760, y: 420, w: 148, oneWay: true, kind: 'scaffold_wood' },
  // Ramparts Lower Secret Hall stepping platforms (back up to courtyard!)
  { x: 2340, y: 690, w: 120, oneWay: true, kind: 'scaffold_wood' },
  { x: 2640, y: 640, w: 132, oneWay: true, kind: 'scaffold_wood' },
  // Hanging bridge spanning from Watchtower to East Ramparts Balcony
  { x: 2980, y: 256, w: 180, oneWay: true, kind: 'hanging_bridge', sag: 8 },

  // === BIOME 2: TOXIC CATACOMBS ===
  // Hanging bridges & wooden catwalks over Poison Pool #1 (x: 3420..3760)
  { x: 3420, y: 680, w: 340, oneWay: true, kind: 'hanging_bridge', sag: 12 },
  { x: 3460, y: 1050, w: 150, oneWay: true, kind: 'bridge_plank' },
  { x: 3630, y: 1000, w: 130, oneWay: true, kind: 'scaffold_wood' },
  // Central Catacombs connecting ledges (every vertical hop <= 75px!)
  { x: 3740, y: 608, w: 120, oneWay: true, kind: 'scaffold_wood' },
  { x: 3840, y: 810, w: 110, oneWay: true, kind: 'scaffold_wood' },
  // Catwalks over Poison Pool #2 (x: 4040..4220) & Pool #3 (x: 4464..4876)
  { x: 4050, y: 980, w: 160, oneWay: true, kind: 'bridge_plank' },
  { x: 4360, y: 640, w: 196, oneWay: true, kind: 'hanging_bridge', sag: 10 },
  { x: 4320, y: 860, w: 140, oneWay: true, kind: 'scaffold_wood' },
  { x: 4520, y: 740, w: 140, oneWay: true, kind: 'scaffold_wood' },
  { x: 4680, y: 1050, w: 150, oneWay: true, kind: 'bridge_plank' },
  { x: 4720, y: 650, w: 130, oneWay: true, kind: 'stone_ledge' },

  // === BIOME 3: MAGMA FORGE & OBSIDIAN HALLS ===
  // Walkways over Lava Pit #1 (x: 5760..6260)
  { x: 5770, y: 940, w: 116, oneWay: true, kind: 'obsidian_ledge' },
  { x: 6040, y: 830, w: 136, oneWay: true, kind: 'obsidian_ledge' },
  { x: 6134, y: 940, w: 114, oneWay: true, kind: 'obsidian_ledge' },
  { x: 5860, y: 670, w: 160, oneWay: true, kind: 'scaffold_wood' },
  { x: 6080, y: 620, w: 168, oneWay: true, kind: 'hanging_bridge', sag: 10 },
  // Obsidian Halls Central Tiered Combat Walkways
  { x: 6320, y: 670, w: 164, oneWay: true, kind: 'obsidian_ledge' },
  { x: 6540, y: 650, w: 140, oneWay: true, kind: 'obsidian_ledge' },
  // Walkways over Lava Pit #2 (x: 6660..6800 & 6964..7176)
  { x: 6670, y: 936, w: 122, oneWay: true, kind: 'obsidian_ledge' },
  { x: 6820, y: 780, w: 164, oneWay: true, kind: 'hanging_bridge', sag: 9 },
  { x: 7020, y: 750, w: 132, oneWay: true, kind: 'obsidian_ledge' },

  // === BIOME 1 UPPER BELL-TOWER & LOWER DEEP CRYPT BRANCH BRIDGES ===
  { x: 2438, y: 206, w: 294, oneWay: true, kind: 'hanging_bridge', sag: 10 },
  { x: 2180, y: 828, w: 112, oneWay: true, kind: 'scaffold_wood' },

  // === BIOME 2 UPPER AQUEDUCT HIGH ROAD & EAST SUMP BRANCH BRIDGES ===
  { x: 3886, y: 418, w: 254, oneWay: true, kind: 'hanging_bridge', sag: 9 },
  { x: 4360, y: 452, w: 210, oneWay: true, kind: 'hanging_bridge', sag: 8 },
  { x: 4770, y: 1020, w: 116, oneWay: true, kind: 'bridge_plank' },

  // === BIOME 3 UPPER SMELTER RAFTERS & LOWER MAGMA UNDER-TUNNEL BRIDGES ===
  { x: 6064, y: 540, w: 264, oneWay: true, kind: 'hanging_bridge', sag: 10 },
  { x: 6570, y: 540, w: 386, oneWay: true, kind: 'hanging_bridge', sag: 12 },
  { x: 7168, y: 668, w: 140, oneWay: true, kind: 'obsidian_ledge' },
  { x: 5728, y: 1086, w: 158, oneWay: true, kind: 'obsidian_ledge' },
  { x: 6130, y: 1086, w: 178, oneWay: true, kind: 'obsidian_ledge' },
  { x: 6650, y: 1086, w: 146, oneWay: true, kind: 'obsidian_ledge' },

  // === BIOME 4: SANCTUM OF THE NIGHTBORNE (Tactical Boss Arena Platforms) ===
  // Left, Center-High, and Right floating obsidian-purple ledges (easy jump over Void Shockwaves!)
  { x: 7680, y: 778, w: 156, oneWay: true, kind: 'sanctum_ledge' },
  { x: 7960, y: 716, w: 168, oneWay: true, kind: 'sanctum_ledge' },
  { x: 8250, y: 778, w: 156, oneWay: true, kind: 'sanctum_ledge' },
];

// =========================================================================
// CLIMBABLE IRON CHAINS & STONE LADDERS
// =========================================================================
export const DUNGEON_CLIMBABLES: Climbable[] = [
  // Bridge Gorge escape chain (connects undercroft cleanly back to bridge deck)
  { x: 1472, y: 282, h: 194, kind: 'chain' },
  // Ramparts courtyard <-> upper bell-tower, watchtower & lower deep crypt
  { x: 2260, y: 170, h: 350, kind: 'chain' },
  { x: 2260, y: 520, h: 240, kind: 'ladder' },
  { x: 2210, y: 760, h: 136, kind: 'chain' },
  { x: 2870, y: 252, h: 268, kind: 'chain' },
  { x: 2870, y: 520, h: 240, kind: 'ladder' },
  // Toxic Catacombs chains & ladders (connecting Upper Aqueduct, Mid Sewers & East Sump)
  { x: 3390, y: 680, h: 430, kind: 'chain' },
  { x: 3774, y: 416, h: 524, kind: 'chain' },
  { x: 4040, y: 540, h: 200, kind: 'ladder' },
  { x: 4254, y: 410, h: 630, kind: 'chain' },
  { x: 4610, y: 560, h: 320, kind: 'chain' },
  { x: 4840, y: 560, h: 180, kind: 'ladder' },
  { x: 4930, y: 740, h: 280, kind: 'chain' },
  // Magma Forge & Obsidian Halls chains (connecting Upper Rafters, Mid Halls & Lower Magma Tunnel)
  { x: 5460, y: 920, h: 165, kind: 'chain' },
  { x: 5790, y: 560, h: 360, kind: 'chain' },
  { x: 6010, y: 780, h: 180, kind: 'ladder' },
  { x: 6490, y: 520, h: 400, kind: 'chain' },
  { x: 6365, y: 920, h: 165, kind: 'ladder' },
  { x: 6780, y: 780, h: 180, kind: 'chain' },
  { x: 7130, y: 560, h: 260, kind: 'chain' },
];

// =========================================================================
// MOVING CHAIN ELEVATORS
// =========================================================================
export const DUNGEON_ELEVATORS: ElevatorSpec[] = [
  {
    id: 'catacombs_elevator',
    x: 4436,
    w: 84,
    minY: 572,
    maxY: 1032,
    speed: 60,
    startY: 760,
    dir: 1,
  },
  {
    id: 'forge_elevator',
    x: 6164,
    w: 84,
    minY: 626,
    maxY: 932,
    speed: 58,
    startY: 780,
    dir: -1,
  },
];

// =========================================================================
// ENVIRONMENTAL HAZARD POOLS (ACTIVE POISON SLUDGE & LAVA / MAGMA PITS!)
// =========================================================================
export const DUNGEON_HAZARD_POOLS: HazardPool[] = [
  // Toxic Catacombs bubbling neon-green Poison Sludge basins
  { x: 3420, y: 1136, w: 800, h: 74, kind: 'poison' },
  { x: 4464, y: 1136, w: 412, h: 74, kind: 'poison' },

  // Magma Forge & Obsidian Halls glowing Lava / Magma pits
  { x: 5760, y: 1180, w: 140, h: 120, kind: 'lava' },
  { x: 6120, y: 1180, w: 140, h: 120, kind: 'lava' },
  { x: 6660, y: 1180, w: 140, h: 120, kind: 'lava' },
  { x: 6964, y: 1180, w: 212, h: 120, kind: 'lava' },
];

// =========================================================================
// ENEMY SPAWNS — ALL 11 ENEMY TYPES THOUGHTFULLY DISTRIBUTED ACROSS ZONE 2
// =========================================================================
export const DUNGEON_ENEMY_SPAWNS: EnemySpawn[] = [
  // --- BIOME 1: SHATTERED RAMPARTS (Starter Skirmishes: Skeletons, Goblins, OcO Knights, Archers) ---
  { id: 'ramp_skel_1', kind: 'mcf_skeleton', x: 2310, footY: 520, patrolMinX: 2230, patrolMaxX: 2430, facing: -1 },
  { id: 'ramp_gob_1', kind: 'mcf_goblin', x: 2560, footY: 520, patrolMinX: 2450, patrolMaxX: 2700, facing: -1 },
  { id: 'ramp_knight_1', kind: 'oco_knight', x: 2820, footY: 520, patrolMinX: 2710, patrolMaxX: 2920, facing: -1 },
  { id: 'ramp_archer_1', kind: 'oco_archer', x: 2630, footY: 380, patrolMinX: 2550, patrolMaxX: 2700, facing: -1 },
  { id: 'ramp_gob_2', kind: 'mcf_goblin', x: 2840, footY: 252, patrolMinX: 2755, patrolMaxX: 2960, facing: -1 },
  { id: 'ramp_skel_2', kind: 'mcf_skeleton', x: 2520, footY: 760, patrolMinX: 2260, patrolMaxX: 2860, facing: -1 },
  { id: 'ramp_knight_2', kind: 'oco_knight', x: 2740, footY: 760, patrolMinX: 2580, patrolMaxX: 2930, facing: -1 },

  // --- BIOME 2: TOXIC CATACOMBS (Slimes, Mushrooms, Flying Eyes, Skeletons, Elevated Archers) ---
  { id: 'cat_slime_1', kind: 'slime', x: 3300, footY: 680, patrolMinX: 3210, patrolMaxX: 3400, facing: -1 },
  { id: 'cat_eye_1', kind: 'mcf_flying_eye', x: 3590, footY: 620, patrolMinX: 3440, patrolMaxX: 3760, facing: -1 },
  { id: 'cat_mush_1', kind: 'mcf_mushroom', x: 3890, footY: 940, patrolMinX: 3780, patrolMaxX: 4015, facing: -1 },
  { id: 'cat_slime_2', kind: 'slime', x: 4090, footY: 740, patrolMinX: 3940, patrolMaxX: 4250, facing: -1 },
  { id: 'cat_archer_1', kind: 'oco_archer', x: 4160, footY: 540, patrolMinX: 3990, patrolMaxX: 4320, facing: -1 },
  { id: 'cat_skel_1', kind: 'mcf_skeleton', x: 4040, footY: 540, patrolMinX: 3970, patrolMaxX: 4220, facing: -1 },
  { id: 'cat_eye_2', kind: 'mcf_flying_eye', x: 4140, footY: 890, patrolMinX: 3980, patrolMaxX: 4320, facing: -1 },
  { id: 'cat_mush_2', kind: 'mcf_mushroom', x: 4340, footY: 1040, patrolMinX: 4240, patrolMaxX: 4445, facing: -1 },
  { id: 'cat_slime_3', kind: 'slime', x: 4290, footY: 1040, patrolMinX: 4235, patrolMaxX: 4435, facing: -1 },
  { id: 'cat_archer_2', kind: 'oco_archer', x: 4720, footY: 560, patrolMinX: 4580, patrolMaxX: 4820, facing: -1 },
  { id: 'cat_eye_3', kind: 'mcf_flying_eye', x: 4650, footY: 790, patrolMinX: 4490, patrolMaxX: 4830, facing: -1 },
  { id: 'cat_mush_3', kind: 'mcf_mushroom', x: 4590, footY: 740, patrolMinX: 4530, patrolMaxX: 4650, facing: -1 },

  // --- BIOME 3: MAGMA FORGE & OBSIDIAN HALLS (Archers, Necromancers, Paladins, Boss Knight, King) ---
  { id: 'forge_gob_1', kind: 'mcf_goblin', x: 5540, footY: 920, patrolMinX: 5435, patrolMaxX: 5730, facing: -1 },
  { id: 'forge_knight_1', kind: 'oco_knight', x: 5680, footY: 920, patrolMinX: 5450, patrolMaxX: 5740, facing: -1 },
  { id: 'forge_archer_1', kind: 'oco_archer', x: 5910, footY: 780, patrolMinX: 5780, patrolMaxX: 6015, facing: -1 },
  { id: 'forge_necro_1', kind: 'oco_necromancer', x: 5990, footY: 780, patrolMinX: 5790, patrolMaxX: 6025, facing: -1 },
  { id: 'forge_paladin_1', kind: 'oco_paladin', x: 6010, footY: 960, patrolMinX: 5920, patrolMaxX: 6100, facing: -1 },
  { id: 'forge_eye_1', kind: 'mcf_flying_eye', x: 6180, footY: 810, patrolMinX: 6040, patrolMaxX: 6320, facing: -1 },
  { id: 'forge_boss_knight', kind: 'oco_boss_knight', x: 6450, footY: 920, patrolMinX: 6285, patrolMaxX: 6635, facing: -1 },
  { id: 'forge_necro_2', kind: 'oco_necromancer', x: 6680, footY: 780, patrolMinX: 6540, patrolMaxX: 6800, facing: -1 },
  { id: 'forge_archer_2', kind: 'oco_archer', x: 6760, footY: 780, patrolMinX: 6550, patrolMaxX: 6805, facing: -1 },
  { id: 'forge_paladin_2', kind: 'oco_paladin', x: 6880, footY: 960, patrolMinX: 6815, patrolMaxX: 6945, facing: -1 },
  { id: 'forge_king', kind: 'oco_king', x: 7245, footY: 820, patrolMinX: 7190, patrolMaxX: 7300, facing: -1 },

  // --- EXTRA GUARDS ON NEW UPPER & LOWER BRANCHES ---
  { id: 'ramp_upper_archer', kind: 'oco_archer', x: 2350, footY: 170, patrolMinX: 2235, patrolMaxX: 2420, facing: -1 },
  { id: 'ramp_crypt_knight', kind: 'oco_knight', x: 2090, footY: 896, patrolMinX: 1885, patrolMaxX: 2225, facing: 1 },
  { id: 'cat_upper_necro', kind: 'oco_necromancer', x: 4240, footY: 410, patrolMinX: 4155, patrolMaxX: 4345, facing: -1 },
  { id: 'cat_sump_mush', kind: 'mcf_mushroom', x: 5000, footY: 1020, patrolMinX: 4900, patrolMaxX: 5130, facing: -1 },
  { id: 'forge_upper_paladin', kind: 'oco_paladin', x: 6460, footY: 520, patrolMinX: 6350, patrolMaxX: 6550, facing: -1 },
  { id: 'forge_lower_skel', kind: 'mcf_skeleton', x: 6470, footY: 1085, patrolMinX: 6340, patrolMaxX: 6620, facing: -1 },
];

// =========================================================================
// BACKGROUND GOTHIC VAULTS & BIOME WALLS
// =========================================================================
export const DUNGEON_BG_ARCHES: BgVaultArch[] = [
  // Biome 1: Shattered Ramparts (expanded upward & downward for new branches)
  { x: 1648, y: 140, w: 640, h: 760, variant: 'crypt' },
  { x: 2288, y: 48, w: 760, h: 472, variant: 'aqueduct' },
  { x: 2218, y: 520, w: 760, h: 260, variant: 'crypt' },
  // Biome 2: Toxic Catacombs
  { x: 3088, y: 224, w: 920, h: 616, variant: 'cathedral' },
  { x: 3088, y: 840, w: 2076, h: 370, variant: 'cistern' },
  { x: 4008, y: 224, w: 1172, h: 616, variant: 'cathedral' },
  // Biome 3: Magma Forge & Obsidian Halls
  { x: 5180, y: 312, w: 1100, h: 688, variant: 'obsidian' },
  { x: 6280, y: 312, w: 1220, h: 688, variant: 'obsidian' },
  { x: 5400, y: 988, w: 1820, h: 312, variant: 'obsidian' },
  // Biome 4: Sanctum of the NightBorne
  { x: 7500, y: 460, w: 1070, h: 410, variant: 'sanctum' },
];

// =========================================================================
// ATMOSPHERIC DUNGEON PROPS, LANTERNS, PIPES, CAGES, RUNE PILLARS
// =========================================================================
export const DUNGEON_PROPS: DungeonProp[] = [
  // Transition & Biome 1: Shattered Ramparts
  { x: 1406, y: 252, kind: 'torch' },
  { x: 1528, y: 254, kind: 'torch' },
  { x: 1554, y: 438, kind: 'lantern_cyan' },
  { x: 1686, y: 236, kind: 'lantern_cyan' },
  { x: 1810, y: 236, kind: 'torch' },
  { x: 1712, y: 140, kind: 'drip' },
  { x: 1656, y: 144, kind: 'cobweb' },
  { x: 2010, y: 334, kind: 'lantern_cyan' },
  { x: 2150, y: 420, kind: 'torch' },
  { x: 2310, y: 486, kind: 'torch' },
  { x: 2440, y: 506, kind: 'barrels' },
  { x: 2510, y: 468, kind: 'barred_window', w: 30, h: 38 },
  { x: 2640, y: 486, kind: 'lantern_cyan' },
  { x: 2810, y: 218, kind: 'torch' },
  { x: 2880, y: 486, kind: 'torch' },
  { x: 2400, y: 726, kind: 'lantern_cyan' },
  { x: 2560, y: 710, kind: 'barred_window', w: 30, h: 38 },
  { x: 2740, y: 746, kind: 'barrels' },
  { x: 2830, y: 726, kind: 'torch' },

  // Biome 2: Toxic Catacombs
  { x: 3240, y: 642, kind: 'lantern_green' },
  { x: 3320, y: 632, kind: 'barred_window', w: 28, h: 36 },
  { x: 3440, y: 324, kind: 'cobweb' },
  { x: 3560, y: 636, kind: 'lantern_green' },
  { x: 3680, y: 780, kind: 'hanging_cage', h: 52 },
  { x: 3820, y: 902, kind: 'lantern_green' },
  { x: 3940, y: 926, kind: 'barrels' },
  { x: 3520, y: 1094, kind: 'sewer_pipe', w: 96, h: 18 },
  { x: 3680, y: 1120, kind: 'spores' },
  { x: 4040, y: 500, kind: 'lantern_cyan' },
  { x: 4160, y: 492, kind: 'barred_window', w: 32, h: 40 },
  { x: 4280, y: 500, kind: 'lantern_green' },
  { x: 4020, y: 702, kind: 'lantern_green' },
  { x: 4180, y: 726, kind: 'barrels' },
  { x: 4280, y: 1002, kind: 'lantern_green' },
  { x: 4380, y: 1026, kind: 'spores' },
  { x: 4540, y: 1094, kind: 'sewer_pipe', w: 96, h: 18 },
  { x: 4640, y: 522, kind: 'lantern_cyan' },
  { x: 4760, y: 514, kind: 'barred_window', w: 30, h: 38 },
  { x: 4800, y: 770, kind: 'hanging_cage', h: 48 },
  { x: 4920, y: 702, kind: 'lantern_cyan' },
  { x: 5080, y: 702, kind: 'lantern_cyan' },

  // Biome 3: Magma Forge & Obsidian Halls
  { x: 5300, y: 790, kind: 'torch' },
  { x: 5470, y: 886, kind: 'torch' },
  { x: 5580, y: 874, kind: 'barred_window', w: 30, h: 38 },
  { x: 5680, y: 886, kind: 'lantern_amber' },
  { x: 5830, y: 742, kind: 'torch' },
  { x: 5960, y: 742, kind: 'lantern_amber' },
  { x: 5990, y: 924, kind: 'torch' },
  { x: 5820, y: 1152, kind: 'lava_vent' },
  { x: 6180, y: 1152, kind: 'lava_vent' },
  { x: 6320, y: 886, kind: 'torch' },
  { x: 6440, y: 870, kind: 'barred_window', w: 32, h: 40 },
  { x: 6560, y: 886, kind: 'lantern_amber' },
  { x: 6610, y: 742, kind: 'lantern_purple' },
  { x: 6750, y: 742, kind: 'torch' },
  { x: 6720, y: 1152, kind: 'lava_vent' },
  { x: 6880, y: 924, kind: 'lantern_amber' },
  { x: 7040, y: 1152, kind: 'lava_vent' },
  { x: 7220, y: 786, kind: 'torch' },
  { x: 7410, y: 786, kind: 'lantern_purple' },

  // Biome 4: Sanctum of the NightBorne (Purple Gothic Boss Chamber)
  { x: 7600, y: 860, h: 360, kind: 'rune_pillar' },
  { x: 7840, y: 860, h: 360, kind: 'rune_pillar' },
  { x: 8080, y: 860, h: 360, kind: 'rune_pillar' },
  { x: 8320, y: 860, h: 360, kind: 'rune_pillar' },
  { x: 8480, y: 860, h: 360, kind: 'rune_pillar' },
  { x: 7660, y: 816, kind: 'lantern_purple' },
  { x: 7900, y: 816, kind: 'lantern_purple' },
  { x: 8140, y: 816, kind: 'lantern_purple' },
  { x: 8380, y: 816, kind: 'lantern_purple' },
  { x: 7740, y: 730, kind: 'lantern_purple' },
  { x: 8040, y: 668, kind: 'lantern_purple' },
  { x: 8320, y: 730, kind: 'lantern_purple' },
];
