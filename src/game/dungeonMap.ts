import type { EquipTier, Zone2BiomeId } from './types';

export type SolidBlockStyle =
  | 'rock'
  | 'brick_teal'
  | 'brick_toxic'
  | 'brick_obsidian'
  | 'brick_sanctum'
  | 'pillar';

export interface SolidBlock {
  x: number;
  y: number;
  w: number;
  h: number;
  style: SolidBlockStyle;
}

export type DungeonPlatformKind =
  | 'stone_bridge'
  | 'wood_scaffold'
  | 'wood_plank'
  | 'rope_bridge'
  | 'stone_ledge'
  | 'obsidian_bridge'
  | 'sanctum_ledge';

export interface DungeonPlatform {
  x: number;
  y: number;
  w: number;
  h: number;
  oneWay: boolean;
  kind: DungeonPlatformKind;
  sag?: number;
}

export interface DungeonSlope {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  kind: 'wood_ramp' | 'stone_stairs' | 'obsidian_stairs';
  oneWay: boolean;
  baseY?: number;
}

export interface Climbable {
  x: number;
  y: number;
  h: number;
  kind: 'chain' | 'ladder';
}

export interface ElevatorSpec {
  id: string;
  x: number;
  w: number;
  minY: number;
  maxY: number;
  startY: number;
  speed: number;
  dir: 1 | -1;
}

export interface HazardPool {
  x: number;
  y: number;
  w: number;
  h: number;
  kind: 'poison' | 'lava';
}

export interface DungeonOpening {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  direction: 'up' | 'down' | 'both';
  biome: Zone2BiomeId;
  labelEn: string;
  labelAr: string;
}

export interface LootChestSpec {
  id: string;
  x: number;
  y: number; // Floor Y where chest base rests
  tier: EquipTier;
  biome: Zone2BiomeId;
  preferShieldChance?: number;
}

export interface RestShrine {
  id: string;
  x: number;
  y: number;
  biome: Zone2BiomeId;
}

export interface RareHealPickupSpot {
  id: string;
  x: number;
  y: number;
  biome: Zone2BiomeId;
  hintEn: string;
  hintAr: string;
}

export interface ActiveRarePickup extends RareHealPickupSpot {
  collected: boolean;
}

export type DungeonEnemyKind =
  | 'mcf_skeleton'
  | 'mcf_goblin'
  | 'mcf_mushroom'
  | 'mcf_flying_eye'
  | 'slime'
  | 'oco_knight'
  | 'oco_archer'
  | 'oco_necromancer'
  | 'oco_paladin'
  | 'oco_boss_knight'
  | 'oco_king';

export interface EnemySpawn {
  id: string;
  kind: DungeonEnemyKind;
  x: number;
  footY: number; // Foot Y for ground enemies; center Y for flying eye
  patrolMinX: number;
  patrolMaxX: number;
  facing?: 1 | -1;
  biome: Zone2BiomeId;
  squadId: string;
  lootTier: EquipTier;
}

export type DungeonPropKind =
  | 'torch'
  | 'lantern_cyan'
  | 'lantern_green'
  | 'lantern_amber'
  | 'lantern_purple'
  | 'barred_window'
  | 'sewer_pipe'
  | 'hanging_chain_decor'
  | 'hanging_cage'
  | 'barrels'
  | 'gothic_arch'
  | 'spores'
  | 'drip'
  | 'cobweb'
  | 'lava_vent'
  | 'rune_pillar'
  | 'overlook_brazier';

export interface DungeonProp {
  kind: DungeonPropKind;
  x: number;
  y: number;
  w?: number;
  h?: number;
  color?: string;
}

export interface BgVaultArch {
  x: number;
  y: number;
  w: number;
  h: number;
  depth: 1 | 2;
  biome?: Zone2BiomeId;
}

export const ARENA_WIDTH = 1360;
export const ARENA_HEIGHT = 380;

// Zone 1 ("The Cursed Depths") expanded Dead Cells multi-tiered labyrinth dimensions
export const DUNGEON_WORLD_WIDTH = 13400;
export const DUNGEON_WORLD_HEIGHT = 2360;

export const SANCTUM_MIN_X = 12146;
export const SANCTUM_TRIGGER_X = 12265;
export const SANCTUM_MAX_X = 13260;
export const SANCTUM_FLOOR_Y = 1080;
export const NIGHTBORNE_SPAWN_X = 12860;

// Zone 1 Entry + Sanctum Ascent Gate + Zone 2 Return Gate
export const ZONE1_START_POS = { x: 1528, y: 279 } as const;
export const SANCTUM_ASCENT_GATE = { x: 13170, y: SANCTUM_FLOOR_Y } as const;
export const ZONE2_RETURN_TO_DEPTHS_GATE = { x: 64, y: 274 } as const;
export const ZONE2_RETURN_GATE = { x: 1384, y: 278 } as const;
export const ZONE2_CHECKPOINT_BRAZIER = { x: 1528, y: 279 } as const;

// Solid wall that seals the eastern edge of Zone 2 Dragon Arena
export const ARENA_SEAL_BLOCK: SolidBlock = {
  x: 1356,
  y: 0,
  w: 24,
  h: 380,
  style: 'rock',
};

// Glowing purple arcane barrier sealing NightBorne's Sanctum during the boss fight
export const SANCTUM_BOSS_GATE: SolidBlock = {
  x: 12120,
  y: 660,
  w: 26,
  h: 420,
  style: 'brick_sanctum',
};

export function getZone2BiomeAtX(worldX: number): Zone2BiomeId {
  if (worldX < 1356) return 'arena';
  if (worldX < 4520) return 'ramparts';
  if (worldX < 8420) return 'catacombs';
  if (worldX < 12110) return 'forge';
  return 'sanctum';
}

export function getSlopeYAt(slope: DungeonSlope, x: number): number {
  const dx = slope.x2 - slope.x1;
  if (Math.abs(dx) < 0.001) return Math.min(slope.y1, slope.y2);
  const t = Math.max(0, Math.min(1, (x - slope.x1) / dx));
  return slope.y1 + (slope.y2 - slope.y1) * t;
}

// ---------------------------------------------------------------------------
// EXPLICIT WIDE VERIFIED OPENINGS (180–240px unobstructed vertical passages)
// Every horizontal floor/ceiling slab is mathematically split around these gaps!
// ---------------------------------------------------------------------------
export const DUNGEON_OPENINGS: DungeonOpening[] = [
  // Ramparts Region (x = 2400..4520)
  {
    id: 'open_ramparts_up_1',
    x: 2680,
    y: 620,
    w: 210,
    h: 56,
    direction: 'up',
    biome: 'ramparts',
    labelEn: 'Watchtower Ascent',
    labelAr: 'صعود برج المراقبة',
  },
  {
    id: 'open_ramparts_up_attic',
    x: 3340,
    y: 320,
    w: 200,
    h: 56,
    direction: 'up',
    biome: 'ramparts',
    labelEn: 'Watchtower Attic',
    labelAr: 'عليّة البرج',
  },
  {
    id: 'open_ramparts_up_return',
    x: 4120,
    y: 620,
    w: 220,
    h: 56,
    direction: 'both',
    biome: 'ramparts',
    labelEn: 'East Rampart Shaft',
    labelAr: 'ممر السور الشرقي',
  },
  {
    id: 'open_ramparts_dn_1',
    x: 3040,
    y: 1040,
    w: 220,
    h: 56,
    direction: 'down',
    biome: 'ramparts',
    labelEn: 'Undercroft Drop',
    labelAr: 'هبوط السرداب السفلي',
  },
  {
    id: 'open_ramparts_dn_return',
    x: 4180,
    y: 1040,
    w: 210,
    h: 56,
    direction: 'both',
    biome: 'ramparts',
    labelEn: 'Crypt Return Shaft',
    labelAr: 'مصعد العودة من السرداب',
  },

  // Catacombs & Grand Pillared Hall Region (x = 4520..8420)
  {
    id: 'open_catacombs_up_1',
    x: 4920,
    y: 620,
    w: 220,
    h: 56,
    direction: 'up',
    biome: 'catacombs',
    labelEn: 'Hanging Rafters Shaft',
    labelAr: 'صعود العوارض المعلقة',
  },
  {
    id: 'open_catacombs_up_bell',
    x: 6120,
    y: 320,
    w: 210,
    h: 56,
    direction: 'up',
    biome: 'catacombs',
    labelEn: 'Bell-Tower Attic',
    labelAr: 'عليّة برج الجرس',
  },
  {
    id: 'open_catacombs_up_return',
    x: 7520,
    y: 620,
    w: 220,
    h: 56,
    direction: 'both',
    biome: 'catacombs',
    labelEn: 'Cathedral Drop',
    labelAr: 'هبوط الكاتدرائية',
  },
  {
    id: 'open_catacombs_dn_1',
    x: 5340,
    y: 1040,
    w: 240,
    h: 56,
    direction: 'down',
    biome: 'catacombs',
    labelEn: 'Toxic Sewer Shaft',
    labelAr: 'فتحة المجاري السامة',
  },
  {
    id: 'open_catacombs_dn_deep',
    x: 6360,
    y: 1500,
    w: 240,
    h: 56,
    direction: 'down',
    biome: 'catacombs',
    labelEn: 'Sunken Ossuary Drop',
    labelAr: 'هبوط مدفن العظام الغارق',
  },
  {
    id: 'open_catacombs_dn_ret_low',
    x: 7860,
    y: 1500,
    w: 220,
    h: 56,
    direction: 'both',
    biome: 'catacombs',
    labelEn: 'Ossuary Ascent',
    labelAr: 'صعود المدفن الغارق',
  },
  {
    id: 'open_catacombs_dn_ret_mid',
    x: 7860,
    y: 1040,
    w: 220,
    h: 56,
    direction: 'both',
    biome: 'catacombs',
    labelEn: 'Sewer Return Shaft',
    labelAr: 'مصعد المجاري السامة',
  },

  // Magma Forge & Obsidian Chasm Region (x = 8420..12110)
  {
    id: 'open_forge_up_1',
    x: 8840,
    y: 620,
    w: 220,
    h: 56,
    direction: 'up',
    biome: 'forge',
    labelEn: 'Sniper Battlements',
    labelAr: 'شرفات القناصة العليا',
  },
  {
    id: 'open_forge_up_gallery',
    x: 9960,
    y: 320,
    w: 210,
    h: 56,
    direction: 'up',
    biome: 'forge',
    labelEn: 'Secret Treasure Gallery',
    labelAr: 'رواق الكنوز السري',
  },
  {
    id: 'open_forge_up_return',
    x: 11260,
    y: 620,
    w: 220,
    h: 56,
    direction: 'both',
    biome: 'forge',
    labelEn: 'Obsidian Watch Drop',
    labelAr: 'ممر الحراسة الشرقي',
  },
  {
    id: 'open_forge_dn_1',
    x: 9240,
    y: 1040,
    w: 240,
    h: 56,
    direction: 'down',
    biome: 'forge',
    labelEn: 'Deep Magma Veins',
    labelAr: 'عروق الحمم العميقة',
  },
  {
    id: 'open_forge_dn_vault',
    x: 10200,
    y: 1500,
    w: 240,
    h: 56,
    direction: 'down',
    biome: 'forge',
    labelEn: 'Subterranean Forge Vault',
    labelAr: 'قبو المسبك السفلي',
  },
  {
    id: 'open_forge_dn_ret_low',
    x: 11520,
    y: 1500,
    w: 220,
    h: 56,
    direction: 'both',
    biome: 'forge',
    labelEn: 'Forge Vault Ascent',
    labelAr: 'صعود قبو المسبك',
  },
  {
    id: 'open_forge_dn_ret_mid',
    x: 11520,
    y: 1040,
    w: 220,
    h: 56,
    direction: 'both',
    biome: 'forge',
    labelEn: 'Sanctum Approach Shaft',
    labelAr: 'ممر بوابة المذبح',
  },
];

// Deterministic horizontal slab splitter — guarantees ZERO solid block overlaps any opening!
function splitHorizontalSlab(
  xStart: number,
  xEnd: number,
  y: number,
  h: number,
  style: SolidBlockStyle,
  gaps: { x: number; w: number }[],
): SolidBlock[] {
  const sorted = [...gaps]
    .filter((g) => g.x + g.w > xStart && g.x < xEnd)
    .sort((a, b) => a.x - b.x);
  const blocks: SolidBlock[] = [];
  let cursor = xStart;
  for (const gap of sorted) {
    const segEnd = Math.min(xEnd, gap.x);
    if (segEnd - cursor >= 16) {
      blocks.push({ x: cursor, y, w: segEnd - cursor, h, style });
    }
    cursor = Math.max(cursor, gap.x + gap.w);
  }
  if (xEnd - cursor >= 16) {
    blocks.push({ x: cursor, y, w: xEnd - cursor, h, style });
  }
  return blocks;
}

function openingsAtLevel(yTarget: number): { x: number; w: number }[] {
  return DUNGEON_OPENINGS.filter((o) => Math.abs(o.y - yTarget) <= 10).map((o) => ({
    x: o.x,
    w: o.w,
  }));
}

// ---------------------------------------------------------------------------
// SOLID STONE WALLS & TIERED CEILINGS/FLOORS
// ---------------------------------------------------------------------------
export const DUNGEON_SOLID_BLOCKS: SolidBlock[] = [
  // =========================================================================
  // 0. ENTRY DESCENT BRIDGE & STEPPED TERRACES (x = 1356..2440)
  // Smooth warm-up descent from Zone 1 Start (x=1528, y=279) down to Main Spine (y=1040)
  // =========================================================================
  // Top roof over entry corridor
  { x: 1356, y: 0, w: 1280, h: 92, style: 'rock' },
  // Left boundary wall below entry bridge (prevents falling left below x=1356)
  { x: 1340, y: 280, w: 36, h: 2080, style: 'rock' },

  // Entry terrace landing (x=1356..1680, floor y=280)
  { x: 1356, y: 280, w: 324, h: 120, style: 'brick_teal' },
  // Entry terrace 2 (x=1810..2020, floor y=460)
  { x: 1810, y: 460, w: 210, h: 120, style: 'brick_teal' },
  // Entry terrace 3 (x=2140..2360, floor y=640)
  { x: 2140, y: 640, w: 220, h: 120, style: 'brick_teal' },
  // Entry terrace 4 (x=2020..2260, floor y=840 — wraps back neatly, spacious drop to 1040)
  { x: 1860, y: 840, w: 250, h: 90, style: 'brick_teal' },
  // Left solid rock under entry terraces so player can't slip under left corner
  { x: 1376, y: 400, w: 410, h: 640, style: 'rock' },
  { x: 1376, y: 1040, w: 1040, h: 1320, style: 'rock' },

  // =========================================================================
  // 1. TOPMOST WORLD CEILING CAP (y = 0..84)
  // =========================================================================
  { x: 2636, y: 0, w: 1900, h: 72, style: 'brick_teal' },
  { x: 4536, y: 0, w: 3900, h: 72, style: 'brick_toxic' },
  { x: 8436, y: 0, w: 3684, h: 72, style: 'brick_obsidian' },
  { x: 12120, y: 0, w: 1280, h: 660, style: 'brick_sanctum' },

  // =========================================================================
  // 2. UPPER-2 ATTIC & SECRET GALLERY FLOOR SLABS (y = 320, h = 48)
  // Watchtower Attic (2960..4040), Bell-Tower Attic (5680..7260), Secret Gallery (9560..11160)
  // =========================================================================
  ...splitHorizontalSlab(2960, 4040, 320, 48, 'brick_teal', openingsAtLevel(320)),
  ...splitHorizontalSlab(5680, 7260, 320, 48, 'brick_toxic', openingsAtLevel(320)),
  ...splitHorizontalSlab(9560, 11160, 320, 48, 'brick_obsidian', openingsAtLevel(320)),

  // Attic side end-walls (gives cozy distinct secret rooms with 248px headroom y=72..320)
  { x: 2912, y: 72, w: 48, h: 296, style: 'brick_teal' },
  { x: 4040, y: 72, w: 48, h: 296, style: 'brick_teal' },
  { x: 5632, y: 72, w: 48, h: 296, style: 'brick_toxic' },
  { x: 7260, y: 72, w: 48, h: 296, style: 'brick_toxic' },
  { x: 9512, y: 72, w: 48, h: 296, style: 'brick_obsidian' },
  { x: 11160, y: 72, w: 48, h: 296, style: 'brick_obsidian' },

  // =========================================================================
  // 3. UPPER-1 BRANCH FLOOR SLABS (y = 620, h = 52)
  // Watchtower Ramparts (2540..4460), Hanging Rafters (4760..7920), Sniper Battlements (8680..11680)
  // =========================================================================
  ...splitHorizontalSlab(2540, 4460, 620, 52, 'brick_teal', openingsAtLevel(620)),
  ...splitHorizontalSlab(4760, 7920, 620, 52, 'brick_toxic', openingsAtLevel(620)),
  ...splitHorizontalSlab(8680, 11680, 620, 52, 'brick_obsidian', openingsAtLevel(620)),

  // Biome bulkhead walls ONLY in the Upper-1 layer (leaving Main Spine completely open!)
  { x: 4460, y: 72, w: 76, h: 600, style: 'rock' },
  { x: 7920, y: 72, w: 80, h: 600, style: 'rock' },
  { x: 11680, y: 72, w: 80, h: 600, style: 'rock' },

  // =========================================================================
  // 4. MAIN MIDDLE SPINE FLOOR SLABS (y = 1040, h = 56)
  // Shattered Ramparts -> Grand Pillared Hall -> Obsidian Chasm -> Gate of NightBorne
  // =========================================================================
  ...splitHorizontalSlab(2380, 4520, 1040, 56, 'brick_teal', openingsAtLevel(1040)),
  ...splitHorizontalSlab(4520, 8420, 1040, 56, 'brick_toxic', openingsAtLevel(1040)),
  ...splitHorizontalSlab(8420, 12120, 1040, 56, 'brick_obsidian', openingsAtLevel(1040)),

  // =========================================================================
  // 5. LOWER-1 BRANCH FLOOR SLABS (y = 1500, h = 56)
  // Undercroft Crypt (2840..4480), Deep Toxic Sewers (5120..8180), Deep Magma Veins (9020..11860)
  // =========================================================================
  ...splitHorizontalSlab(2840, 4480, 1500, 56, 'brick_teal', openingsAtLevel(1500)),
  // Poison basin pit cutout inside Deep Toxic Sewers (x=6880..7220 drops 48px into acid)
  ...splitHorizontalSlab(5120, 8180, 1500, 56, 'brick_toxic', [
    ...openingsAtLevel(1500),
    { x: 6880, w: 340 },
  ]),
  { x: 6880, y: 1556, w: 340, h: 52, style: 'brick_toxic' },

  // Lava basin cutout inside Deep Magma Veins (x=10760..11120 drops 48px into molten lava)
  ...splitHorizontalSlab(9020, 11860, 1500, 56, 'brick_obsidian', [
    ...openingsAtLevel(1500),
    { x: 10760, w: 360 },
  ]),
  { x: 10760, y: 1556, w: 360, h: 52, style: 'brick_obsidian' },

  // Lower-1 left/right rock boundary walls
  { x: 2416, y: 1096, w: 424, h: 1264, style: 'rock' },
  { x: 4480, y: 1096, w: 640, h: 1264, style: 'rock' },
  { x: 8180, y: 1096, w: 840, h: 1264, style: 'rock' },
  { x: 11860, y: 1096, w: 260, h: 1264, style: 'rock' },

  // Undercroft bottom bedrock seal (below y=1556 in Ramparts lower-1)
  { x: 2840, y: 1556, w: 1640, h: 804, style: 'rock' },

  // =========================================================================
  // 6. LOWER-2 DEEP SUB-BRANCH FLOORS (y = 1940, h = 64) + BEDROCK (y = 2120..2360)
  // Sunken Ossuary & Flooded Acid Cisterns (5560..8180)
  // Subterranean Forge Vault (9480..11860)
  // =========================================================================
  // Catacombs Lower-2 left wall
  { x: 5120, y: 1556, w: 440, h: 804, style: 'rock' },
  // Sunken Ossuary floor with acid cistern basin (x=6900..7420)
  ...splitHorizontalSlab(5560, 8180, 1940, 64, 'brick_toxic', [{ x: 6900, w: 520 }]),
  { x: 6900, y: 2012, w: 520, h: 80, style: 'brick_toxic' },
  { x: 5560, y: 2092, w: 2620, h: 268, style: 'rock' },

  // Forge Lower-2 left wall
  { x: 9020, y: 1556, w: 460, h: 804, style: 'rock' },
  // Subterranean Forge floor with magma pit basin (x=10640..11160)
  ...splitHorizontalSlab(9480, 11860, 1940, 64, 'brick_obsidian', [{ x: 10640, w: 520 }]),
  { x: 10640, y: 2012, w: 520, h: 80, style: 'brick_obsidian' },
  { x: 9480, y: 2092, w: 2380, h: 268, style: 'rock' },

  // =========================================================================
  // 7. SANCTUM OF THE NIGHTBORNE (x = 12120..13400, floor y = 1080)
  // =========================================================================
  // Step down seamlessly from 1040 -> 1080 into the grand Sanctum
  { x: 12120, y: 1080, w: 1280, h: 1280, style: 'brick_sanctum' },
  // Eastern stone boundary wall of Sanctum
  { x: 13270, y: 660, w: 130, h: 420, style: 'brick_sanctum' },
];

// ---------------------------------------------------------------------------
// PLATFORMS: Wooden One-Way Grates over Drop-Shafts, Scaffolding, Bridges & Boss Ledges
// ---------------------------------------------------------------------------
export const DUNGEON_PLATFORMS: DungeonPlatform[] = [
  // Entry Ramparts stepping ledges (positioned cleanly beside descending stone staircases — zero stair clipping)
  { x: 1836, y: 356, w: 124, h: 14, oneWay: true, kind: 'wood_scaffold' },
  { x: 2164, y: 536, w: 124, h: 14, oneWay: true, kind: 'wood_scaffold' },
  { x: 2110, y: 742, w: 160, h: 14, oneWay: true, kind: 'wood_scaffold' },
  { x: 2120, y: 944, w: 170, h: 14, oneWay: true, kind: 'wood_scaffold' },

  // --- ONE-WAY WOODEN DROP-THROUGH GRATES across EVERY vertical opening ---
  // (Allows running smoothly across the corridor OR pressing S / Down to drop straight down!)
  ...DUNGEON_OPENINGS.map(
    (o): DungeonPlatform => ({
      x: o.x + 8,
      y: o.y,
      w: o.w - 16,
      h: 12,
      oneWay: true,
      kind: o.biome === 'forge' ? 'obsidian_bridge' : 'wood_plank',
    }),
  ),

  // Mid-shaft stepping platforms inside tall vertical shafts so players can also jump-climb without chains!
  // Ramparts Up 1 (2680..2890, y 1040->620)
  { x: 2700, y: 900, w: 92, h: 12, oneWay: true, kind: 'wood_scaffold' },
  { x: 2786, y: 760, w: 92, h: 12, oneWay: true, kind: 'wood_scaffold' },
  // Ramparts Attic Up (3340..3540, y 620->320)
  { x: 3360, y: 472, w: 110, h: 12, oneWay: true, kind: 'wood_scaffold' },
  // Ramparts Up Return (4120..4340, y 1040->620)
  { x: 4140, y: 896, w: 94, h: 12, oneWay: true, kind: 'wood_scaffold' },
  { x: 4226, y: 756, w: 94, h: 12, oneWay: true, kind: 'wood_scaffold' },
  // Ramparts Down 1 (3040..3260, y 1040->1500)
  { x: 3060, y: 1200, w: 96, h: 12, oneWay: true, kind: 'wood_scaffold' },
  { x: 3148, y: 1352, w: 96, h: 12, oneWay: true, kind: 'wood_scaffold' },
  // Ramparts Down Return (4180..4390, y 1040->1500)
  { x: 4200, y: 1352, w: 94, h: 12, oneWay: true, kind: 'wood_scaffold' },
  { x: 4282, y: 1200, w: 94, h: 12, oneWay: true, kind: 'wood_scaffold' },

  // Catacombs Up 1 (4920..5140, y 1040->620)
  { x: 4940, y: 896, w: 96, h: 12, oneWay: true, kind: 'wood_scaffold' },
  { x: 5026, y: 756, w: 96, h: 12, oneWay: true, kind: 'wood_scaffold' },
  // Catacombs Bell-Tower Up (6120..6330, y 620->320)
  { x: 6140, y: 472, w: 110, h: 12, oneWay: true, kind: 'wood_scaffold' },
  // Catacombs Up Return (7520..7740, y 1040->620)
  { x: 7540, y: 896, w: 96, h: 12, oneWay: true, kind: 'wood_scaffold' },
  { x: 7626, y: 756, w: 96, h: 12, oneWay: true, kind: 'wood_scaffold' },
  // Catacombs Down 1 (5340..5580, y 1040->1500)
  { x: 5360, y: 1200, w: 100, h: 12, oneWay: true, kind: 'wood_scaffold' },
  { x: 5460, y: 1352, w: 100, h: 12, oneWay: true, kind: 'wood_scaffold' },
  // Catacombs Down Deep (6360..6600, y 1500->1940)
  { x: 6380, y: 1650, w: 100, h: 12, oneWay: true, kind: 'wood_scaffold' },
  { x: 6480, y: 1796, w: 100, h: 12, oneWay: true, kind: 'wood_scaffold' },
  // Catacombs Deep Return Shaft (7860..8080, y 1940->1500->1040)
  { x: 7880, y: 1796, w: 96, h: 12, oneWay: true, kind: 'wood_scaffold' },
  { x: 7966, y: 1648, w: 96, h: 12, oneWay: true, kind: 'wood_scaffold' },
  { x: 7880, y: 1352, w: 96, h: 12, oneWay: true, kind: 'wood_scaffold' },
  { x: 7966, y: 1200, w: 96, h: 12, oneWay: true, kind: 'wood_scaffold' },

  // Forge Up 1 (8840..9060, y 1040->620)
  { x: 8860, y: 896, w: 96, h: 12, oneWay: true, kind: 'obsidian_bridge' },
  { x: 8946, y: 756, w: 96, h: 12, oneWay: true, kind: 'obsidian_bridge' },
  // Forge Gallery Up (9960..10170, y 620->320)
  { x: 9980, y: 472, w: 110, h: 12, oneWay: true, kind: 'obsidian_bridge' },
  // Forge Up Return (11260..11480, y 1040->620)
  { x: 11280, y: 896, w: 96, h: 12, oneWay: true, kind: 'obsidian_bridge' },
  { x: 11366, y: 756, w: 96, h: 12, oneWay: true, kind: 'obsidian_bridge' },
  // Forge Down 1 (9240..9480, y 1040->1500)
  { x: 9260, y: 1200, w: 100, h: 12, oneWay: true, kind: 'obsidian_bridge' },
  { x: 9360, y: 1352, w: 100, h: 12, oneWay: true, kind: 'obsidian_bridge' },
  // Forge Down Vault (10200..10440, y 1500->1940)
  { x: 10220, y: 1650, w: 100, h: 12, oneWay: true, kind: 'obsidian_bridge' },
  { x: 10320, y: 1796, w: 100, h: 12, oneWay: true, kind: 'obsidian_bridge' },
  // Forge Deep Return Shaft (11520..11740, y 1940->1500->1040)
  { x: 11540, y: 1796, w: 96, h: 12, oneWay: true, kind: 'obsidian_bridge' },
  { x: 11626, y: 1648, w: 96, h: 12, oneWay: true, kind: 'obsidian_bridge' },
  { x: 11540, y: 1352, w: 96, h: 12, oneWay: true, kind: 'obsidian_bridge' },
  { x: 11626, y: 1200, w: 96, h: 12, oneWay: true, kind: 'obsidian_bridge' },

  // --- COMBAT & ACROBATICS LEDGES INSIDE MAIN HALLS & HAZARD CROSSINGS ---
  // Grand Pillared Hall tactical balconies (Main Spine)
  { x: 5820, y: 910, w: 220, h: 14, oneWay: true, kind: 'stone_ledge' },
  { x: 6580, y: 890, w: 240, h: 14, oneWay: true, kind: 'stone_ledge' },
  { x: 7100, y: 920, w: 180, h: 14, oneWay: true, kind: 'wood_scaffold' },

  // Rope bridge over Deep Toxic Sewer acid pit (x=6880..7220, y=1500)
  { x: 6888, y: 1478, w: 324, h: 12, oneWay: true, kind: 'rope_bridge', sag: 14 },

  // Stepping stones over Flooded Acid Cistern (x=6900..7420, y=1940)
  { x: 6960, y: 1898, w: 110, h: 14, oneWay: true, kind: 'stone_ledge' },
  { x: 7130, y: 1868, w: 110, h: 14, oneWay: true, kind: 'stone_ledge' },
  { x: 7290, y: 1898, w: 100, h: 14, oneWay: true, kind: 'stone_ledge' },

  // Obsidian Chasm tactical balconies (Main Spine)
  { x: 9740, y: 912, w: 230, h: 14, oneWay: true, kind: 'obsidian_bridge' },
  { x: 10480, y: 890, w: 250, h: 14, oneWay: true, kind: 'obsidian_bridge' },

  // Hanging bridge over Deep Magma Veins lava pit (x=10760..11120, y=1500)
  { x: 10768, y: 1476, w: 344, h: 12, oneWay: true, kind: 'rope_bridge', sag: 15 },

  // Stepping pillars over Subterranean Forge molten basin (x=10640..11160, y=1940)
  { x: 10700, y: 1896, w: 112, h: 14, oneWay: true, kind: 'obsidian_bridge' },
  { x: 10870, y: 1866, w: 112, h: 14, oneWay: true, kind: 'obsidian_bridge' },
  { x: 11030, y: 1896, w: 104, h: 14, oneWay: true, kind: 'obsidian_bridge' },

  // NightBorne Sanctum Boss Arena elevated dodge ledges (cleanly spaced above floor y=1080)
  { x: 12300, y: 952, w: 164, h: 14, oneWay: true, kind: 'sanctum_ledge' },
  { x: 12640, y: 924, w: 164, h: 14, oneWay: true, kind: 'sanctum_ledge' },
  { x: 12960, y: 952, w: 164, h: 14, oneWay: true, kind: 'sanctum_ledge' },
];

// ---------------------------------------------------------------------------
// SMOOTH CARVED STAIRCASES & RAMPS
// ---------------------------------------------------------------------------
export const DUNGEON_SLOPES: DungeonSlope[] = [
  // Entry smooth descent stairs from Bridge -> Shattered Ramparts Spine
  { x1: 1676, y1: 280, x2: 1814, y2: 460, kind: 'stone_stairs', oneWay: true },
  { x1: 2016, y1: 460, x2: 2144, y2: 640, kind: 'stone_stairs', oneWay: true },
  { x1: 2320, y1: 640, x2: 2490, y2: 1040, kind: 'wood_ramp', oneWay: true },
  // Gentle step-down into NightBorne's Sanctum (1040 -> 1080)
  { x1: 12040, y1: 1040, x2: 12150, y2: 1080, kind: 'obsidian_stairs', oneWay: true },
];

// ---------------------------------------------------------------------------
// CLIMBABLE IRON CHAINS & LADDERS (100% centered inside wide verified openings!)
// ---------------------------------------------------------------------------
export const DUNGEON_CLIMBABLES: Climbable[] = [
  // Ramparts
  { x: 2785, y: 584, h: 450, kind: 'chain' },
  { x: 3440, y: 284, h: 330, kind: 'ladder' },
  { x: 4230, y: 584, h: 450, kind: 'chain' },
  { x: 3150, y: 1004, h: 490, kind: 'chain' },
  { x: 4285, y: 1004, h: 490, kind: 'chain' },

  // Catacombs
  { x: 5030, y: 584, h: 450, kind: 'chain' },
  { x: 6225, y: 284, h: 330, kind: 'ladder' },
  { x: 7630, y: 584, h: 450, kind: 'chain' },
  { x: 5460, y: 1004, h: 490, kind: 'chain' },
  { x: 6480, y: 1464, h: 470, kind: 'chain' },
  // Full 2-story continuous return chain in Catacombs East Shaft!
  { x: 7970, y: 1004, h: 930, kind: 'chain' },

  // Forge
  { x: 8950, y: 584, h: 450, kind: 'chain' },
  { x: 10065, y: 284, h: 330, kind: 'ladder' },
  { x: 11370, y: 584, h: 450, kind: 'chain' },
  { x: 9360, y: 1004, h: 490, kind: 'chain' },
  { x: 10320, y: 1464, h: 470, kind: 'chain' },
  // Full 2-story continuous return chain in Forge East Shaft!
  { x: 11630, y: 1004, h: 930, kind: 'chain' },
];

// ---------------------------------------------------------------------------
// COUNTERWEIGHT ELEVATORS
// ---------------------------------------------------------------------------
export const DUNGEON_ELEVATORS: ElevatorSpec[] = [
  {
    id: 'elev_catacombs_east',
    x: 7874,
    w: 74,
    minY: 1044,
    maxY: 1496,
    startY: 1496,
    speed: 112,
    dir: -1,
  },
  {
    id: 'elev_forge_east',
    x: 11534,
    w: 74,
    minY: 1044,
    maxY: 1496,
    startY: 1044,
    speed: 118,
    dir: 1,
  },
];

// ---------------------------------------------------------------------------
// ENVIRONMENTAL HAZARD POOLS (Deep Toxic Acid & Molten Lava Basins)
// ---------------------------------------------------------------------------
export const DUNGEON_HAZARD_POOLS: HazardPool[] = [
  { x: 6884, y: 1528, w: 332, h: 28, kind: 'poison' },
  { x: 6904, y: 1978, w: 512, h: 34, kind: 'poison' },
  { x: 10764, y: 1528, w: 352, h: 28, kind: 'lava' },
  { x: 10644, y: 1978, w: 512, h: 34, kind: 'lava' },
];

// No free refill shrines — survival relies on rare Blood Relics + smart combat!
export const DUNGEON_SHRINES: RestShrine[] = [];

// ---------------------------------------------------------------------------
// 12 EXPLORATION LOOT CHESTS (Escalating Tier I -> IV across all branches!)
// ---------------------------------------------------------------------------
export const DUNGEON_CHESTS: LootChestSpec[] = [
  // Ramparts (Tier I -> II)
  { id: 'chest_ramparts_spine', x: 3560, y: 1040, tier: 1, biome: 'ramparts', preferShieldChance: 0.35 },
  { id: 'chest_watchtower_attic', x: 3820, y: 320, tier: 2, biome: 'ramparts', preferShieldChance: 0.4 },
  { id: 'chest_undercroft_crypt', x: 3680, y: 1500, tier: 2, biome: 'ramparts', preferShieldChance: 0.35 },

  // Catacombs (Tier II -> III)
  { id: 'chest_pillared_hall', x: 6760, y: 1040, tier: 2, biome: 'catacombs', preferShieldChance: 0.32 },
  { id: 'chest_bell_tower_attic', x: 6920, y: 320, tier: 3, biome: 'catacombs', preferShieldChance: 0.38 },
  { id: 'chest_toxic_sewers', x: 5980, y: 1500, tier: 2, biome: 'catacombs', preferShieldChance: 0.35 },
  { id: 'chest_sunken_ossuary', x: 5820, y: 1940, tier: 3, biome: 'catacombs', preferShieldChance: 0.32 },

  // Magma Forge & Obsidian Chasm (Tier III -> IV)
  { id: 'chest_obsidian_chasm', x: 10180, y: 1040, tier: 3, biome: 'forge', preferShieldChance: 0.35 },
  { id: 'chest_sniper_battlements', x: 9420, y: 620, tier: 3, biome: 'forge', preferShieldChance: 0.3 },
  { id: 'chest_secret_gallery', x: 10840, y: 320, tier: 4, biome: 'forge', preferShieldChance: 0.35 },
  { id: 'chest_subterranean_vault', x: 9740, y: 1940, tier: 4, biome: 'forge', preferShieldChance: 0.4 },
  { id: 'chest_sanctum_antechamber', x: 11920, y: 1040, tier: 4, biome: 'forge', preferShieldChance: 0.35 },
];

// ---------------------------------------------------------------------------
// RARE ONE-TIME BLOOD RELIC HEAL PICKUPS (4–5 randomly spawned per run)
// ---------------------------------------------------------------------------
export const RARE_HEAL_PICKUP_CANDIDATES: RareHealPickupSpot[] = [
  { id: 'relic_watchtower_west', x: 3060, y: 320, biome: 'ramparts', hintEn: 'Watchtower Attic', hintAr: 'عليّة برج المراقبة' },
  { id: 'relic_undercroft', x: 3420, y: 1500, biome: 'ramparts', hintEn: 'Undercroft Crypt', hintAr: 'السرداب السفلي' },
  { id: 'relic_bell_attic', x: 5840, y: 320, biome: 'catacombs', hintEn: 'Bell-Tower Attic', hintAr: 'عليّة برج الجرس' },
  { id: 'relic_rafters_east', x: 7160, y: 620, biome: 'catacombs', hintEn: 'Hanging Rafters', hintAr: 'العوارض المعلقة' },
  { id: 'relic_acid_ossuary', x: 7620, y: 1940, biome: 'catacombs', hintEn: 'Sunken Ossuary', hintAr: 'مدفن العظام الغارق' },
  { id: 'relic_secret_gallery', x: 9680, y: 320, biome: 'forge', hintEn: 'Secret Gallery', hintAr: 'الرواق السري' },
  { id: 'relic_magma_veins', x: 9840, y: 1500, biome: 'forge', hintEn: 'Deep Magma Veins', hintAr: 'عروق الحمم' },
  { id: 'relic_forge_vault', x: 11340, y: 1940, biome: 'forge', hintEn: 'Forge Vault', hintAr: 'قبو المسبك' },
  { id: 'relic_sanctum_gate', x: 11840, y: 1040, biome: 'forge', hintEn: 'Gate of NightBorne', hintAr: 'بوابة نايتبورن' },
];

export function pickRandomRarePickups(count = 5): ActiveRarePickup[] {
  const pool = [...RARE_HEAL_PICKUP_CANDIDATES];
  const ramparts = pool.filter((p) => p.biome === 'ramparts');
  const catacombs = pool.filter((p) => p.biome === 'catacombs');
  const forge = pool.filter((p) => p.biome === 'forge');
  const chosen: RareHealPickupSpot[] = [];

  const takeRandom = (arr: RareHealPickupSpot[]) => {
    if (arr.length === 0) return;
    const idx = Math.floor(Math.random() * arr.length);
    const picked = arr.splice(idx, 1)[0];
    if (picked) chosen.push(picked);
  };

  takeRandom(ramparts);
  takeRandom(catacombs);
  takeRandom(catacombs);
  takeRandom(forge);
  takeRandom(forge);

  const rest = [...ramparts, ...catacombs, ...forge];
  while (chosen.length < count && rest.length > 0) {
    takeRandom(rest);
  }
  return chosen.slice(0, count).map((p) => ({ ...p, collected: false }));
}

// ---------------------------------------------------------------------------
// 52 SMART ENEMIES GROUPED INTO 16 TACTICAL SQUADS (squadId -> drops Tier I..IV Loot!)
// Gentle opening -> escalating population across Upper, Main, and Lower labyrinth branches
// ---------------------------------------------------------------------------
export const DUNGEON_ENEMY_SPAWNS: EnemySpawn[] = [
  // === SQUAD 1: Shattered Ramparts Warm-Up (Main Spine, Tier I) — gentle 3-enemy opener ===
  { id: 'e_r1_1', kind: 'mcf_skeleton', x: 2560, footY: 1040, patrolMinX: 2440, patrolMaxX: 2660, biome: 'ramparts', squadId: 'sq_ramparts_intro', lootTier: 1 },
  { id: 'e_r1_2', kind: 'mcf_goblin', x: 2940, footY: 1040, patrolMinX: 2890, patrolMaxX: 3020, biome: 'ramparts', squadId: 'sq_ramparts_intro', lootTier: 1 },
  { id: 'e_r1_3', kind: 'slime', x: 3380, footY: 1040, patrolMinX: 3290, patrolMaxX: 3500, biome: 'ramparts', squadId: 'sq_ramparts_intro', lootTier: 1 },

  // === SQUAD 2: East Ramparts Garrison (Main Spine, Tier I) ===
  { id: 'e_r2_1', kind: 'mcf_skeleton', x: 3740, footY: 1040, patrolMinX: 3600, patrolMaxX: 3900, biome: 'ramparts', squadId: 'sq_ramparts_east', lootTier: 1 },
  { id: 'e_r2_2', kind: 'oco_archer', x: 3980, footY: 1040, patrolMinX: 3860, patrolMaxX: 4120, biome: 'ramparts', squadId: 'sq_ramparts_east', lootTier: 1 },
  { id: 'e_r2_3', kind: 'oco_knight', x: 4440, footY: 1040, patrolMinX: 4400, patrolMaxX: 4680, biome: 'ramparts', squadId: 'sq_ramparts_east', lootTier: 1 },

  // === SQUAD 3: Watchtower Ramparts (Upper-1, Tier II) ===
  { id: 'e_ru1_1', kind: 'mcf_goblin', x: 3040, footY: 620, patrolMinX: 2920, patrolMaxX: 3240, biome: 'ramparts', squadId: 'sq_watchtower', lootTier: 2 },
  { id: 'e_ru1_2', kind: 'oco_archer', x: 3680, footY: 620, patrolMinX: 3560, patrolMaxX: 3900, biome: 'ramparts', squadId: 'sq_watchtower', lootTier: 2 },
  { id: 'e_ru1_3', kind: 'mcf_flying_eye', x: 3880, footY: 490, patrolMinX: 3580, patrolMaxX: 4080, biome: 'ramparts', squadId: 'sq_watchtower', lootTier: 2 },

  // === SQUAD 4: Watchtower Attic Guard (Upper-2, Tier II) ===
  { id: 'e_ru2_1', kind: 'oco_knight', x: 3180, footY: 320, patrolMinX: 3020, patrolMaxX: 3320, biome: 'ramparts', squadId: 'sq_watchtower_attic', lootTier: 2 },
  { id: 'e_ru2_2', kind: 'oco_archer', x: 3700, footY: 320, patrolMinX: 3580, patrolMaxX: 3960, biome: 'ramparts', squadId: 'sq_watchtower_attic', lootTier: 2 },

  // === SQUAD 5: Undercroft Crypt (Lower-1, Tier II) ===
  { id: 'e_rd1_1', kind: 'slime', x: 3020, footY: 1500, patrolMinX: 2880, patrolMaxX: 3240, biome: 'ramparts', squadId: 'sq_undercroft', lootTier: 2 },
  { id: 'e_rd1_2', kind: 'mcf_mushroom', x: 3540, footY: 1500, patrolMinX: 3340, patrolMaxX: 3780, biome: 'ramparts', squadId: 'sq_undercroft', lootTier: 2 },
  { id: 'e_rd1_3', kind: 'mcf_skeleton', x: 3960, footY: 1500, patrolMinX: 3800, patrolMaxX: 4160, biome: 'ramparts', squadId: 'sq_undercroft', lootTier: 2 },

  // === SQUAD 6: Grand Pillared Hall West (Main Spine, Tier II) ===
  { id: 'e_c1_1', kind: 'mcf_goblin', x: 4780, footY: 1040, patrolMinX: 4620, patrolMaxX: 4960, biome: 'catacombs', squadId: 'sq_catacombs_west', lootTier: 2 },
  { id: 'e_c1_2', kind: 'mcf_mushroom', x: 5180, footY: 1040, patrolMinX: 5000, patrolMaxX: 5320, biome: 'catacombs', squadId: 'sq_catacombs_west', lootTier: 2 },
  { id: 'e_c1_3', kind: 'oco_archer', x: 5760, footY: 1040, patrolMinX: 5620, patrolMaxX: 5980, biome: 'catacombs', squadId: 'sq_catacombs_west', lootTier: 2 },

  // === SQUAD 7: Grand Pillared Hall East (Main Spine, Tier II) ===
  { id: 'e_c2_1', kind: 'oco_knight', x: 6260, footY: 1040, patrolMinX: 6040, patrolMaxX: 6520, biome: 'catacombs', squadId: 'sq_catacombs_east', lootTier: 2 },
  { id: 'e_c2_2', kind: 'oco_necromancer', x: 6960, footY: 1040, patrolMinX: 6760, patrolMaxX: 7220, biome: 'catacombs', squadId: 'sq_catacombs_east', lootTier: 2 },
  { id: 'e_c2_3', kind: 'mcf_flying_eye', x: 6620, footY: 820, patrolMinX: 6280, patrolMaxX: 7020, biome: 'catacombs', squadId: 'sq_catacombs_east', lootTier: 2 },
  { id: 'e_c2_4', kind: 'mcf_skeleton', x: 7420, footY: 1040, patrolMinX: 7260, patrolMaxX: 7740, biome: 'catacombs', squadId: 'sq_catacombs_east', lootTier: 2 },

  // === SQUAD 8: Upper Hanging Rafters (Upper-1, Tier III) ===
  { id: 'e_cu1_1', kind: 'mcf_flying_eye', x: 5380, footY: 490, patrolMinX: 5180, patrolMaxX: 5660, biome: 'catacombs', squadId: 'sq_hanging_rafters', lootTier: 3 },
  { id: 'e_cu1_2', kind: 'oco_archer', x: 5640, footY: 620, patrolMinX: 5400, patrolMaxX: 5940, biome: 'catacombs', squadId: 'sq_hanging_rafters', lootTier: 3 },
  { id: 'e_cu1_3', kind: 'oco_knight', x: 6580, footY: 620, patrolMinX: 6360, patrolMaxX: 6880, biome: 'catacombs', squadId: 'sq_hanging_rafters', lootTier: 3 },
  { id: 'e_cu1_4', kind: 'oco_necromancer', x: 7180, footY: 620, patrolMinX: 6940, patrolMaxX: 7460, biome: 'catacombs', squadId: 'sq_hanging_rafters', lootTier: 3 },

  // === SQUAD 9: Crumbling Bell-Tower Attic (Upper-2, Tier III) ===
  { id: 'e_cu2_1', kind: 'oco_paladin', x: 6540, footY: 320, patrolMinX: 6360, patrolMaxX: 6860, biome: 'catacombs', squadId: 'sq_bell_tower', lootTier: 3 },
  { id: 'e_cu2_2', kind: 'mcf_flying_eye', x: 6780, footY: 205, patrolMinX: 6420, patrolMaxX: 7120, biome: 'catacombs', squadId: 'sq_bell_tower', lootTier: 3 },
  { id: 'e_cu2_3', kind: 'oco_archer', x: 5920, footY: 320, patrolMinX: 5720, patrolMaxX: 6080, biome: 'catacombs', squadId: 'sq_bell_tower', lootTier: 3 },

  // === SQUAD 10: Deep Toxic Sewers (Lower-1, Tier II) ===
  { id: 'e_cd1_1', kind: 'slime', x: 5680, footY: 1500, patrolMinX: 5480, patrolMaxX: 5920, biome: 'catacombs', squadId: 'sq_toxic_sewers', lootTier: 2 },
  { id: 'e_cd1_2', kind: 'mcf_mushroom', x: 6160, footY: 1500, patrolMinX: 5960, patrolMaxX: 6340, biome: 'catacombs', squadId: 'sq_toxic_sewers', lootTier: 2 },
  { id: 'e_cd1_3', kind: 'slime', x: 6720, footY: 1500, patrolMinX: 6620, patrolMaxX: 6850, biome: 'catacombs', squadId: 'sq_toxic_sewers', lootTier: 2 },
  { id: 'e_cd1_4', kind: 'oco_necromancer', x: 7460, footY: 1500, patrolMinX: 7260, patrolMaxX: 7740, biome: 'catacombs', squadId: 'sq_toxic_sewers', lootTier: 2 },

  // === SQUAD 11: Sunken Ossuary & Acid Cisterns (Lower-2, Tier III) ===
  { id: 'e_cd2_1', kind: 'mcf_skeleton', x: 6020, footY: 1940, patrolMinX: 5700, patrolMaxX: 6300, biome: 'catacombs', squadId: 'sq_sunken_ossuary', lootTier: 3 },
  { id: 'e_cd2_2', kind: 'oco_boss_knight', x: 6680, footY: 1940, patrolMinX: 6520, patrolMaxX: 6860, biome: 'catacombs', squadId: 'sq_sunken_ossuary', lootTier: 3 },
  { id: 'e_cd2_3', kind: 'mcf_flying_eye', x: 7160, footY: 1740, patrolMinX: 6820, patrolMaxX: 7500, biome: 'catacombs', squadId: 'sq_sunken_ossuary', lootTier: 3 },
  { id: 'e_cd2_4', kind: 'mcf_mushroom', x: 7640, footY: 1940, patrolMinX: 7460, patrolMaxX: 7840, biome: 'catacombs', squadId: 'sq_sunken_ossuary', lootTier: 3 },

  // === SQUAD 12: Obsidian Chasm Bridge West (Main Spine, Tier III) ===
  { id: 'e_f1_1', kind: 'oco_knight', x: 8660, footY: 1040, patrolMinX: 8480, patrolMaxX: 8920, biome: 'forge', squadId: 'sq_forge_west', lootTier: 3 },
  { id: 'e_f1_2', kind: 'oco_archer', x: 9080, footY: 1040, patrolMinX: 8940, patrolMaxX: 9220, biome: 'forge', squadId: 'sq_forge_west', lootTier: 3 },
  { id: 'e_f1_3', kind: 'oco_paladin', x: 9740, footY: 1040, patrolMinX: 9520, patrolMaxX: 10020, biome: 'forge', squadId: 'sq_forge_west', lootTier: 3 },

  // === SQUAD 13: Gate of NightBorne Vanguard (Main Spine, Tier IV) ===
  { id: 'e_f2_1', kind: 'oco_necromancer', x: 10440, footY: 1040, patrolMinX: 10220, patrolMaxX: 10720, biome: 'forge', squadId: 'sq_forge_vanguard', lootTier: 4 },
  { id: 'e_f2_2', kind: 'oco_boss_knight', x: 10940, footY: 1040, patrolMinX: 10740, patrolMaxX: 11220, biome: 'forge', squadId: 'sq_forge_vanguard', lootTier: 4 },
  { id: 'e_f2_3', kind: 'mcf_flying_eye', x: 11120, footY: 840, patrolMinX: 10780, patrolMaxX: 11440, biome: 'forge', squadId: 'sq_forge_vanguard', lootTier: 4 },
  { id: 'e_f2_4', kind: 'oco_king', x: 11840, footY: 1040, patrolMinX: 11720, patrolMaxX: 12020, biome: 'forge', squadId: 'sq_forge_vanguard', lootTier: 4 },

  // === SQUAD 14: High Sniper Battlements (Upper-1, Tier III) ===
  { id: 'e_fu1_1', kind: 'oco_archer', x: 9260, footY: 620, patrolMinX: 9100, patrolMaxX: 9560, biome: 'forge', squadId: 'sq_sniper_battlements', lootTier: 3 },
  { id: 'e_fu1_2', kind: 'oco_knight', x: 9720, footY: 620, patrolMinX: 9520, patrolMaxX: 9960, biome: 'forge', squadId: 'sq_sniper_battlements', lootTier: 3 },
  { id: 'e_fu1_3', kind: 'oco_archer', x: 10480, footY: 620, patrolMinX: 10240, patrolMaxX: 10780, biome: 'forge', squadId: 'sq_sniper_battlements', lootTier: 3 },
  { id: 'e_fu1_4', kind: 'oco_paladin', x: 10960, footY: 620, patrolMinX: 10760, patrolMaxX: 11220, biome: 'forge', squadId: 'sq_sniper_battlements', lootTier: 3 },

  // === SQUAD 15: Secret Treasure Gallery (Upper-2, Tier IV) ===
  { id: 'e_fu2_1', kind: 'oco_boss_knight', x: 10440, footY: 320, patrolMinX: 10200, patrolMaxX: 10740, biome: 'forge', squadId: 'sq_secret_gallery', lootTier: 4 },
  { id: 'e_fu2_2', kind: 'oco_necromancer', x: 10940, footY: 320, patrolMinX: 10740, patrolMaxX: 11100, biome: 'forge', squadId: 'sq_secret_gallery', lootTier: 4 },

  // === SQUAD 16: Deep Magma Veins & Subterranean Forge Vault (Lower-1 & Lower-2, Tier IV) ===
  { id: 'e_fd1_1', kind: 'mcf_goblin', x: 9640, footY: 1500, patrolMinX: 9480, patrolMaxX: 9900, biome: 'forge', squadId: 'sq_magma_veins', lootTier: 3 },
  { id: 'e_fd1_2', kind: 'oco_paladin', x: 10040, footY: 1500, patrolMinX: 9840, patrolMaxX: 10180, biome: 'forge', squadId: 'sq_magma_veins', lootTier: 3 },
  { id: 'e_fd1_3', kind: 'oco_knight', x: 11300, footY: 1500, patrolMinX: 11160, patrolMaxX: 11500, biome: 'forge', squadId: 'sq_magma_veins', lootTier: 3 },
  { id: 'e_fd2_1', kind: 'oco_king', x: 10020, footY: 1940, patrolMinX: 9640, patrolMaxX: 10240, biome: 'forge', squadId: 'sq_forge_vault', lootTier: 4 },
  { id: 'e_fd2_2', kind: 'oco_boss_knight', x: 10480, footY: 1940, patrolMinX: 10300, patrolMaxX: 10620, biome: 'forge', squadId: 'sq_forge_vault', lootTier: 4 },
  { id: 'e_fd2_3', kind: 'oco_necromancer', x: 11340, footY: 1940, patrolMinX: 11180, patrolMaxX: 11520, biome: 'forge', squadId: 'sq_forge_vault', lootTier: 4 },
];

// ---------------------------------------------------------------------------
// ARCHITECTURAL BACKGROUND GOTHIC VAULT ARCHES (All Tiers!)
// ---------------------------------------------------------------------------
export const DUNGEON_BG_ARCHES: BgVaultArch[] = (() => {
  const arches: BgVaultArch[] = [];
  // Main Spine Grand Gothic Arches (y = 690..1040)
  for (let x = 2480; x <= 11880; x += 420) {
    arches.push({
      x,
      y: 700,
      w: 230,
      h: 340,
      depth: x % 840 === 0 ? 1 : 2,
      biome: getZone2BiomeAtX(x),
    });
  }
  // Upper-1 Arches (y = 380..620)
  for (let x = 2640; x <= 11340; x += 520) {
    arches.push({
      x,
      y: 386,
      w: 190,
      h: 234,
      depth: 2,
      biome: getZone2BiomeAtX(x),
    });
  }
  // Lower-1 Arches (y = 1160..1500)
  for (let x = 2920; x <= 11520; x += 480) {
    if ((x > 4420 && x < 5160) || (x > 8120 && x < 9060)) continue;
    arches.push({
      x,
      y: 1170,
      w: 220,
      h: 330,
      depth: 1,
      biome: getZone2BiomeAtX(x),
    });
  }
  // Lower-2 Deep Vault Arches (y = 1600..1940)
  for (let x = 5640; x <= 7840; x += 440) {
    arches.push({ x, y: 1610, w: 200, h: 330, depth: 2, biome: 'catacombs' });
  }
  for (let x = 9580; x <= 11500; x += 440) {
    arches.push({ x, y: 1610, w: 200, h: 330, depth: 2, biome: 'forge' });
  }
  // Sanctum of NightBorne Grand Arches
  for (let x = 12220; x <= 13060; x += 280) {
    arches.push({ x, y: 710, w: 220, h: 370, depth: 1, biome: 'sanctum' });
  }
  return arches;
})();

// ---------------------------------------------------------------------------
// ENVIRONMENTAL PROPS: Lanterns, Torches, Cages, Crates, Pipes, Spores, Lava Vents
// ---------------------------------------------------------------------------
export const DUNGEON_PROPS: DungeonProp[] = (() => {
  const props: DungeonProp[] = [
    // Entry overlook brazier & warm torches transitioning into cool cyan ramparts
    { kind: 'overlook_brazier', x: 1528, y: 279 },
    { kind: 'torch', x: 1460, y: 230 },
    { kind: 'torch', x: 1620, y: 230 },
    { kind: 'lantern_cyan', x: 1900, y: 370 },
    { kind: 'lantern_cyan', x: 2240, y: 540 },
    { kind: 'gothic_arch', x: 2520, y: 780, w: 64, h: 120 },
    { kind: 'gothic_arch', x: 4680, y: 780, w: 64, h: 120 },
    { kind: 'gothic_arch', x: 8620, y: 780, w: 64, h: 120 },
    // Sanctum Arcane Rune Pillars
    { kind: 'rune_pillar', x: 12280, y: 890, h: 190 },
    { kind: 'rune_pillar', x: 12620, y: 890, h: 190 },
    { kind: 'rune_pillar', x: 12960, y: 890, h: 190 },
  ];

  // Glowing guiding lanterns flanking EVERY wide vertical opening!
  for (const op of DUNGEON_OPENINGS) {
    const lanternKind: DungeonPropKind =
      op.biome === 'ramparts'
        ? 'lantern_cyan'
        : op.biome === 'catacombs'
          ? 'lantern_green'
          : 'lantern_amber';
    props.push({ kind: lanternKind, x: op.x - 14, y: op.y - 54 });
    props.push({ kind: lanternKind, x: op.x + op.w + 14, y: op.y - 54 });
    props.push({ kind: 'cobweb', x: op.x + 6, y: op.y + 44 });
  }

  // Main Spine torches, barrels, barred iron windows
  for (let x = 2580; x <= 11960; x += 380) {
    const b = getZone2BiomeAtX(x);
    props.push({
      kind: b === 'ramparts' ? 'lantern_cyan' : b === 'catacombs' ? 'lantern_green' : 'torch',
      x,
      y: 940,
    });
    if (x % 760 === 0) {
      props.push({ kind: 'barred_window', x: x + 120, y: 820 });
    }
    if (x % 1140 === 0) {
      props.push({ kind: 'barrels', x: x - 48, y: 1040 });
    }
  }

  // Upper-1 hanging cages & lanterns
  for (let x = 2860; x <= 11460; x += 540) {
    const b = getZone2BiomeAtX(x);
    props.push({
      kind: b === 'forge' ? 'lantern_amber' : 'lantern_cyan',
      x,
      y: 520,
    });
    if (x % 1080 === 0) {
      props.push({ kind: 'hanging_cage', x: x + 140, y: 410 });
    }
  }

  // Lower-1 Toxic Sewers pipes/spores & Magma lava vents
  for (let x = 5240; x <= 7960; x += 380) {
    props.push({ kind: 'sewer_pipe', x, y: 1240 });
    props.push({ kind: 'spores', x: x + 90, y: 1470 });
    props.push({ kind: 'drip', x: x + 40, y: 1110 });
  }
  for (let x = 5740; x <= 7760; x += 420) {
    props.push({ kind: 'lantern_green', x, y: 1840 });
    props.push({ kind: 'spores', x: x + 110, y: 1910 });
  }
  for (let x = 9180; x <= 11640; x += 380) {
    props.push({ kind: 'lava_vent', x, y: 1496 });
    props.push({ kind: 'lantern_amber', x: x + 80, y: 1380 });
  }
  for (let x = 9680; x <= 11420; x += 400) {
    props.push({ kind: 'lava_vent', x, y: 1936 });
    props.push({ kind: 'torch', x: x + 60, y: 1860 });
  }

  // Sanctum purple lanterns
  for (let x = 12260; x <= 13140; x += 220) {
    props.push({ kind: 'lantern_purple', x, y: 740 });
  }

  return props;
})();
