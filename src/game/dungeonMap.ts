export type SolidBlockStyle =
  | 'tunnel_rock'
  | 'dungeon_brick'
  | 'moss_stone'
  | 'pillar'
  | 'stair_step';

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

export interface ToxicPool {
  x: number;
  y: number;
  w: number;
  h: number;
  hue: 'green' | 'cyan';
}

export type DungeonPropKind =
  | 'torch'
  | 'lantern_cyan'
  | 'lantern_green'
  | 'barred_window'
  | 'gothic_arch'
  | 'sewer_pipe'
  | 'spores'
  | 'barrels'
  | 'drip'
  | 'hanging_chain_decor'
  | 'overlook_brazier';

export interface DungeonProp {
  x: number;
  y: number;
  w?: number;
  h?: number;
  kind: DungeonPropKind;
}

export interface BgVaultArch {
  x: number;
  y: number;
  w: number;
  h: number;
  variant: 'aqueduct' | 'cathedral' | 'cistern' | 'crypt';
}

export const ARENA_WIDTH = 1360;
export const ARENA_HEIGHT = 380;
export const DUNGEON_WORLD_WIDTH = 5200;
export const DUNGEON_WORLD_HEIGHT = 960;

// Arena sealing barrier while Dragon is alive (shatters on Dragon defeat)
export const ARENA_SEAL_BLOCK: SolidBlock = {
  x: 1344,
  y: 60,
  w: 22,
  h: 224,
  style: 'pillar',
};

function buildStairSteps(
  startX: number,
  startY: number,
  stepCount: number,
  stepW: number,
  stepDy: number,
  bottomY: number,
): SolidBlock[] {
  const blocks: SolidBlock[] = [];
  for (let i = 0; i < stepCount; i++) {
    const x = startX + i * stepW;
    const y = startY + i * stepDy;
    blocks.push({
      x,
      y,
      w: stepW + 2,
      h: Math.max(24, bottomY - y),
      style: 'stair_step',
    });
  }
  return blocks;
}

function buildDiagonalWoodStair(
  startX: number,
  startY: number,
  steps: number,
  stepDx: number,
  stepDy: number,
  plankW: number,
): DungeonPlatform[] {
  const plats: DungeonPlatform[] = [];
  for (let i = 0; i < steps; i++) {
    plats.push({
      x: startX + i * stepDx,
      y: startY + i * stepDy,
      w: plankW,
      oneWay: true,
      kind: 'scaffold_wood',
    });
  }
  return plats;
}

export const DUNGEON_SOLID_BLOCKS: SolidBlock[] = [
  // === TRANSITION: CRUMBLING BRIDGE ABUTMENT & ROCKY TUNNEL (x: 1620..1920) ===
  // Rocky Tunnel Ceiling & Cavern Brow
  { x: 1648, y: 0, w: 268, h: 158, style: 'tunnel_rock' },
  { x: 1916, y: 0, w: 120, h: 196, style: 'tunnel_rock' },
  { x: 2036, y: 0, w: 120, h: 242, style: 'tunnel_rock' },
  { x: 2156, y: 0, w: 108, h: 288, style: 'tunnel_rock' },

  // Rocky Tunnel Bedrock Floor (y=284 down to 960)
  { x: 1648, y: 284, w: 236, h: 676, style: 'tunnel_rock' },

  // Winding Stone Steps & Carved Cavernous Ramps (x: 1884..2264, y: 284 -> 480)
  // Upper steps sit above y=544 so a secret hidden corridor runs cleanly underneath at y=544..640!
  ...buildStairSteps(1884, 294, 14, 27, 13, 544),
  // Left wall closing the hidden corridor safely on the west
  { x: 1884, y: 540, w: 56, h: 420, style: 'tunnel_rock' },

  // === GLOBAL SUBTERRANEAN VAULT CEILING (x: 2264..5200) ===
  { x: 2264, y: 0, w: 2936, h: 56, style: 'tunnel_rock' },
  // Hanging stalactite masonry bosses along vault roof
  { x: 2460, y: 56, w: 92, h: 36, style: 'dungeon_brick' },
  { x: 2920, y: 56, w: 132, h: 64, style: 'dungeon_brick' },
  { x: 3440, y: 56, w: 420, h: 34, style: 'dungeon_brick' },
  { x: 4040, y: 56, w: 140, h: 58, style: 'dungeon_brick' },
  { x: 4620, y: 56, w: 130, h: 54, style: 'dungeon_brick' },
  { x: 5020, y: 56, w: 180, h: 48, style: 'dungeon_brick' },

  // === DISTRICT A: SUNKEN AQUEDUCT & ATRIUM (x: 2264..3052) ===
  // Entry Landing Plaza (leaves secret passage open below at y=544..640)
  { x: 2262, y: 480, w: 262, h: 64, style: 'moss_stone' },
  // Hidden Corridor Floor & Sub-foundation
  { x: 1940, y: 640, w: 860, h: 56, style: 'dungeon_brick' },
  // Left foundation beneath pool edge
  { x: 1940, y: 696, w: 560, h: 264, style: 'tunnel_rock' },

  // Grand Aqueduct Upper Span (bridge deck at y=224)
  { x: 2340, y: 224, w: 460, h: 26, style: 'dungeon_brick' },
  // Watchtower Roof Buttresses (walkable floor at y=128)
  { x: 2520, y: 128, w: 220, h: 22, style: 'dungeon_brick' },

  // Atrium Lower Pier overlooking toxic pool
  { x: 2500, y: 804, w: 180, h: 156, style: 'moss_stone' },

  // Shaft #1 Left Framing Masonry (with wide pass-through gaps at y=250..380, 480..540, 696..804)
  { x: 2800, y: 250, w: 32, h: 148, style: 'pillar' },
  { x: 2800, y: 492, w: 32, h: 68, style: 'pillar' },

  // Shaft #1 Right Divider Wall (x: 2980..3052) with 3 wide archways:
  // Open at y=120..210, y=280..410, y=490..740? Wait: keep clear doorways at y=170..268, y=380..476, y=730..860!
  { x: 2980, y: 120, w: 72, h: 66, style: 'pillar' },
  { x: 2980, y: 282, w: 72, h: 110, style: 'pillar' },
  { x: 2980, y: 492, w: 72, h: 244, style: 'pillar' },
  { x: 2980, y: 856, w: 72, h: 104, style: 'pillar' },

  // === DISTRICT B: HANGING BRIDGES & CENTRAL CITADEL (x: 3052..4120) ===
  // Secret Upper Vault Floor (y=152, accessed via chain at x=3500)
  { x: 3536, y: 152, w: 340, h: 28, style: 'dungeon_brick' },

  // Central Citadel Mid-Upper Hall (y=328)
  { x: 3460, y: 328, w: 440, h: 32, style: 'dungeon_brick' },
  // Carved Stone Steps descending out of Citadel Hall toward Right Atrium (x: 3900..4040)
  ...buildStairSteps(3900, 342, 7, 24, 14, 464),

  // Citadel Mid-Lower Tiered Masonry Islands
  { x: 3460, y: 468, w: 180, h: 32, style: 'moss_stone' },
  { x: 3536, y: 584, w: 220, h: 36, style: 'dungeon_brick' },
  { x: 3820, y: 644, w: 280, h: 38, style: 'dungeon_brick' },

  // Hidden Crawl Corridor Roof & Floor (crawl space y=748..832)
  { x: 3620, y: 706, w: 420, h: 42, style: 'tunnel_rock' },
  { x: 3540, y: 832, w: 580, h: 128, style: 'dungeon_brick' },

  // Plunging Chasm Bottom Piers beside Toxic Pool
  { x: 3052, y: 862, w: 112, h: 98, style: 'moss_stone' },
  { x: 3392, y: 862, w: 148, h: 98, style: 'moss_stone' },

  // === DISTRICT C: TWIN BELFRY TOWERS, CISTERNS & EASTERN OVERLOOK (x: 4120..5200) ===
  // Tower Divider Columns with clean archways
  { x: 4100, y: 114, w: 44, h: 110, style: 'pillar' },
  { x: 4100, y: 330, w: 44, h: 96, style: 'pillar' },
  { x: 4100, y: 540, w: 44, h: 164, style: 'pillar' },

  // Left Belfry Tower Floors
  { x: 4144, y: 260, w: 216, h: 24, style: 'dungeon_brick' },
  { x: 4144, y: 484, w: 216, h: 26, style: 'dungeon_brick' },
  { x: 4144, y: 660, w: 236, h: 28, style: 'moss_stone' },

  // Right Belfry Tower Floors
  { x: 4480, y: 184, w: 220, h: 24, style: 'dungeon_brick' },
  { x: 4480, y: 384, w: 220, h: 26, style: 'dungeon_brick' },
  { x: 4480, y: 576, w: 220, h: 28, style: 'dungeon_brick' },

  // Lower Hidden Cistern Floor beneath Towers (y=836)
  { x: 4120, y: 836, w: 560, h: 124, style: 'moss_stone' },

  // Shaft #2 Framing Pillar (x: 4680..4724) with open doors at y=184..280, 440..540, 740..840
  { x: 4680, y: 110, w: 44, h: 74, style: 'pillar' },
  { x: 4680, y: 294, w: 44, h: 148, style: 'pillar' },
  { x: 4680, y: 556, w: 44, h: 184, style: 'pillar' },
  { x: 4680, y: 848, w: 44, h: 112, style: 'pillar' },

  // Eastern Shaft Wall (x: 4880..4924) with open top overlook & bottom cistern doors
  { x: 4880, y: 56, w: 44, h: 100, style: 'pillar' },
  { x: 4880, y: 266, w: 44, h: 488, style: 'pillar' },

  // Far Eastern Overlook Sanctuary Balcony (y=236) & Lower Cistern Pier (y=852)
  { x: 4924, y: 236, w: 248, h: 36, style: 'moss_stone' },
  { x: 4924, y: 852, w: 248, h: 108, style: 'moss_stone' },

  // Far Eastern World Boundary Wall
  { x: 5172, y: 0, w: 32, h: 960, style: 'tunnel_rock' },
];

export const DUNGEON_PLATFORMS: DungeonPlatform[] = [
  // === CRUMBLING STONE BRIDGE (x: 1360..1650) ===
  { x: 1358, y: 278, w: 96, oneWay: false, kind: 'bridge_stone' },
  { x: 1454, y: 280, w: 34, oneWay: true, kind: 'bridge_plank' },
  { x: 1488, y: 279, w: 82, oneWay: false, kind: 'bridge_stone' },
  { x: 1570, y: 282, w: 32, oneWay: true, kind: 'bridge_plank' },
  { x: 1602, y: 282, w: 50, oneWay: false, kind: 'bridge_stone' },

  // === ROCKY TUNNEL UPPER RAFT & ENTRY SCAFFOLDING ===
  { x: 1968, y: 246, w: 92, oneWay: true, kind: 'scaffold_wood' },
  { x: 2110, y: 318, w: 106, oneWay: true, kind: 'scaffold_wood' },

  // === DISTRICT A: SCAFFOLDING & WATCHTOWER PLATFORMS ===
  { x: 2348, y: 416, w: 132, oneWay: true, kind: 'scaffold_wood' },
  { x: 2472, y: 352, w: 146, oneWay: true, kind: 'scaffold_wood' },
  { x: 2318, y: 288, w: 148, oneWay: true, kind: 'scaffold_wood' },
  { x: 2568, y: 564, w: 176, oneWay: true, kind: 'scaffold_wood' },
  { x: 2580, y: 860, w: 210, oneWay: true, kind: 'bridge_plank' },

  // Shaft #1 Staggered Stone Ledges (for climbing/descending alongside Elevator #1)
  { x: 2832, y: 326, w: 54, oneWay: true, kind: 'stone_ledge' },
  { x: 2926, y: 404, w: 54, oneWay: true, kind: 'stone_ledge' },
  { x: 2832, y: 486, w: 54, oneWay: true, kind: 'stone_ledge' },
  { x: 2926, y: 582, w: 54, oneWay: true, kind: 'stone_ledge' },
  { x: 2832, y: 676, w: 54, oneWay: true, kind: 'stone_ledge' },
  { x: 2926, y: 766, w: 54, oneWay: true, kind: 'stone_ledge' },

  // === DISTRICT B: HANGING BRIDGES & SCAFFOLDING LABYRINTH ===
  // Upper Catenary Hanging Bridge #1
  { x: 3052, y: 256, w: 408, oneWay: true, kind: 'hanging_bridge', sag: 14 },
  // Middle Catenary Hanging Bridge #2
  { x: 3052, y: 468, w: 408, oneWay: true, kind: 'hanging_bridge', sag: 12 },

  // Diagonal Wooden Scaffolding Stairs inside Citadel (y: 328 -> 456)
  ...buildDiagonalWoodStair(3736, 356, 5, 28, 22, 42),
  // Extra Citadel Scaffolding Tiers
  { x: 3496, y: 248, w: 128, oneWay: true, kind: 'scaffold_wood' },
  { x: 3748, y: 238, w: 122, oneWay: true, kind: 'scaffold_wood' },
  { x: 3632, y: 518, w: 174, oneWay: true, kind: 'scaffold_wood' },
  { x: 3918, y: 544, w: 164, oneWay: true, kind: 'scaffold_wood' },

  // Central Chasm Perches & Bottom Pool Catwalks
  { x: 3144, y: 584, w: 94, oneWay: true, kind: 'stone_ledge' },
  { x: 3294, y: 676, w: 94, oneWay: true, kind: 'stone_ledge' },
  { x: 3144, y: 774, w: 94, oneWay: true, kind: 'stone_ledge' },
  { x: 3164, y: 862, w: 228, oneWay: true, kind: 'bridge_plank' },

  // === DISTRICT C: TWIN BELFRY TOWERS & EASTERN SHAFT ===
  { x: 4168, y: 176, w: 148, oneWay: true, kind: 'scaffold_wood' },
  { x: 4176, y: 374, w: 158, oneWay: true, kind: 'scaffold_wood' },
  { x: 4176, y: 576, w: 158, oneWay: true, kind: 'scaffold_wood' },
  { x: 4186, y: 748, w: 162, oneWay: true, kind: 'scaffold_wood' },

  // Bridging Hanging Bridge & Arch between Twin Towers
  { x: 4360, y: 262, w: 120, oneWay: true, kind: 'hanging_bridge', sag: 8 },
  { x: 4360, y: 484, w: 120, oneWay: true, kind: 'bridge_stone' },

  { x: 4512, y: 288, w: 152, oneWay: true, kind: 'scaffold_wood' },
  { x: 4512, y: 482, w: 152, oneWay: true, kind: 'scaffold_wood' },
  { x: 4496, y: 696, w: 174, oneWay: true, kind: 'scaffold_wood' },

  // Shaft #2 Staggered Stone Ledges (beside Elevator #2)
  { x: 4724, y: 320, w: 50, oneWay: true, kind: 'stone_ledge' },
  { x: 4830, y: 414, w: 50, oneWay: true, kind: 'stone_ledge' },
  { x: 4724, y: 512, w: 50, oneWay: true, kind: 'stone_ledge' },
  { x: 4830, y: 614, w: 50, oneWay: true, kind: 'stone_ledge' },
  { x: 4724, y: 716, w: 50, oneWay: true, kind: 'stone_ledge' },
  { x: 4830, y: 798, w: 50, oneWay: true, kind: 'stone_ledge' },
];

export const DUNGEON_CLIMBABLES: Climbable[] = [
  // Hidden upper loft ladder near winding steps
  { x: 1998, y: 246, h: 120, kind: 'ladder' },
  // Watchtower stone ladder
  { x: 2592, y: 128, h: 98, kind: 'ladder' },
  // Atrium iron chain & lower stone ladder
  { x: 2624, y: 250, h: 230, kind: 'chain' },
  { x: 2772, y: 480, h: 162, kind: 'ladder' },
  // Shaft #1 full climbable iron chain
  { x: 2956, y: 224, h: 632, kind: 'chain' },
  // Central Chasm plunging iron chain
  { x: 3252, y: 468, h: 394, kind: 'chain' },
  // Secret Upper Vault iron chain
  { x: 3502, y: 152, h: 176, kind: 'chain' },
  // Citadel ladders
  { x: 3566, y: 328, h: 142, kind: 'ladder' },
  { x: 3882, y: 464, h: 182, kind: 'ladder' },
  { x: 3604, y: 584, h: 164, kind: 'ladder' },
  // Twin Belfry Tower ladders & chain
  { x: 4192, y: 176, h: 308, kind: 'ladder' },
  { x: 4326, y: 484, h: 352, kind: 'ladder' },
  { x: 4588, y: 184, h: 392, kind: 'chain' },
  { x: 4646, y: 576, h: 260, kind: 'ladder' },
  // Shaft #2 full climbable iron chain
  { x: 4740, y: 236, h: 616, kind: 'chain' },
];

export const DUNGEON_ELEVATORS: ElevatorSpec[] = [
  {
    id: 'west_shaft_elevator',
    x: 2852,
    w: 84,
    minY: 232,
    maxY: 852,
    speed: 58,
    startY: 480,
    dir: 1,
  },
  {
    id: 'east_shaft_elevator',
    x: 4756,
    w: 88,
    minY: 236,
    maxY: 848,
    speed: 62,
    startY: 540,
    dir: -1,
  },
];

export const DUNGEON_TOXIC_POOLS: ToxicPool[] = [
  { x: 2500, y: 896, w: 660, h: 64, hue: 'green' },
  { x: 3160, y: 896, w: 380, h: 64, hue: 'cyan' },
  { x: 4680, y: 896, w: 492, h: 64, hue: 'cyan' },
];

export const DUNGEON_BG_ARCHES: BgVaultArch[] = [
  { x: 2320, y: 120, w: 500, h: 240, variant: 'aqueduct' },
  { x: 2360, y: 420, w: 420, h: 260, variant: 'cathedral' },
  { x: 3080, y: 140, w: 360, h: 340, variant: 'aqueduct' },
  { x: 3480, y: 210, w: 420, h: 320, variant: 'cathedral' },
  { x: 3120, y: 520, w: 340, h: 350, variant: 'cistern' },
  { x: 4160, y: 140, w: 520, h: 420, variant: 'cathedral' },
  { x: 4200, y: 580, w: 460, h: 260, variant: 'crypt' },
  { x: 4930, y: 120, w: 230, h: 320, variant: 'aqueduct' },
  { x: 4930, y: 560, w: 230, h: 300, variant: 'cistern' },
];

export const DUNGEON_PROPS: DungeonProp[] = [
  // Transition: Bridge Torches -> Tunnel Lanterns
  { x: 1406, y: 252, kind: 'torch' },
  { x: 1528, y: 254, kind: 'torch' },
  { x: 1666, y: 236, kind: 'lantern_cyan' },
  { x: 1796, y: 226, kind: 'lantern_cyan' },
  { x: 1712, y: 158, kind: 'drip' },
  { x: 1838, y: 158, kind: 'drip' },
  { x: 1938, y: 268, kind: 'torch' },
  { x: 2116, y: 368, kind: 'lantern_cyan' },
  { x: 2212, y: 432, kind: 'spores' },

  // District A Props
  { x: 2040, y: 604, kind: 'lantern_green' },
  { x: 2200, y: 604, kind: 'barred_window', w: 26, h: 28 },
  { x: 2340, y: 604, kind: 'lantern_cyan' },
  { x: 2440, y: 616, kind: 'barrels' },
  { x: 2380, y: 448, kind: 'torch' },
  { x: 2440, y: 196, kind: 'lantern_cyan' },
  { x: 2628, y: 100, kind: 'overlook_brazier' },
  { x: 2680, y: 198, kind: 'barrels' },
  { x: 2610, y: 536, kind: 'torch' },
  { x: 2700, y: 590, kind: 'barred_window', w: 28, h: 32 },
  { x: 2560, y: 774, kind: 'sewer_pipe', w: 72, h: 18 },
  { x: 2630, y: 786, kind: 'spores' },
  { x: 2890, y: 120, kind: 'hanging_chain_decor', h: 120 },

  // District B Props
  { x: 3140, y: 218, kind: 'lantern_cyan' },
  { x: 3360, y: 218, kind: 'lantern_cyan' },
  { x: 3250, y: 428, kind: 'lantern_green' },
  { x: 3620, y: 118, kind: 'torch' },
  { x: 3740, y: 128, kind: 'barrels' },
  { x: 3650, y: 288, kind: 'barred_window', w: 30, h: 34 },
  { x: 3560, y: 298, kind: 'torch' },
  { x: 3820, y: 298, kind: 'lantern_cyan' },
  { x: 3540, y: 440, kind: 'barrels' },
  { x: 3660, y: 548, kind: 'lantern_green' },
  { x: 3920, y: 612, kind: 'torch' },
  { x: 3720, y: 794, kind: 'lantern_green' },
  { x: 3880, y: 796, kind: 'barred_window', w: 26, h: 24 },
  { x: 3970, y: 806, kind: 'spores' },
  { x: 3200, y: 836, kind: 'spores' },
  { x: 3430, y: 836, kind: 'sewer_pipe', w: 68, h: 18 },

  // District C Props
  { x: 4250, y: 224, kind: 'barred_window', w: 28, h: 32 },
  { x: 4280, y: 230, kind: 'torch' },
  { x: 4240, y: 450, kind: 'lantern_cyan' },
  { x: 4290, y: 632, kind: 'barrels' },
  { x: 4416, y: 224, kind: 'lantern_cyan' },
  { x: 4540, y: 152, kind: 'torch' },
  { x: 4580, y: 348, kind: 'barred_window', w: 28, h: 30 },
  { x: 4550, y: 544, kind: 'lantern_green' },
  { x: 4320, y: 798, kind: 'lantern_green' },
  { x: 4480, y: 808, kind: 'sewer_pipe', w: 74, h: 18 },
  { x: 4610, y: 814, kind: 'spores' },
  { x: 4780, y: 112, kind: 'hanging_chain_decor', h: 110 },
  { x: 5004, y: 204, kind: 'lantern_cyan' },
  { x: 5082, y: 208, kind: 'overlook_brazier' },
  { x: 5028, y: 820, kind: 'lantern_green' },
  { x: 5110, y: 828, kind: 'spores' },
];
