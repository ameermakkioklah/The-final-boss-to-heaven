import {
  ARENA_SEAL_BLOCK,
  DUNGEON_BG_ARCHES,
  DUNGEON_CLIMBABLES,
  DUNGEON_HAZARD_POOLS,
  DUNGEON_OPENINGS,
  DUNGEON_PLATFORMS,
  DUNGEON_PROPS,
  DUNGEON_SHRINES,
  DUNGEON_SLOPES,
  DUNGEON_SOLID_BLOCKS,
  SANCTUM_ASCENT_GATE,
  SANCTUM_BOSS_GATE,
  ZONE2_CHECKPOINT_BRAZIER,
  ZONE2_RETURN_GATE,
  getZone2BiomeAtX,
  type ActiveRarePickup,
  type BgVaultArch,
  type Climbable,
  type DungeonOpening,
  type DungeonPlatform,
  type DungeonProp,
  type DungeonSlope,
  type HazardPool,
  type RestShrine,
  type SolidBlock,
} from './dungeonMap';
import { TIER_COLORS, TIER_ROMAN, getEquipAccentColor } from './equipment';
import type { EquipItem, EquipTier } from './types';

export interface ActiveLootChestState {
  id: string;
  x: number;
  y: number;
  tier: EquipTier;
  opened: boolean;
  openAnim: number; // 0..1 lid pop animation
}

export interface ActiveGroundLootState {
  id: string;
  item: EquipItem;
  x: number;
  y: number;
  vy: number;
  age: number;
}

export interface ActiveElevatorState {
  id: string;
  x: number;
  y: number;
  prevY: number;
  w: number;
  minY: number;
  maxY: number;
  speed: number;
  dir: 1 | -1;
}

export function getBridgeSagAt(plat: DungeonPlatform, worldX: number): number {
  if (!plat.sag || plat.w <= 0) return 0;
  const u = Math.max(0, Math.min(1, (worldX - plat.x) / plat.w));
  return plat.sag * 4 * u * (1 - u);
}

export function getDungeonDepthFactor(camX: number): number {
  if (camX <= 920) return 0;
  if (camX >= 1460) return 1;
  return (camX - 920) / (1460 - 920);
}

function hash2d(a: number, b: number): number {
  let n = (a * 374761393 + b * 668265263) | 0;
  n = ((n ^ (n >> 13)) * 1274126177) | 0;
  return ((n ^ (n >> 16)) >>> 0) % 1000;
}

function inView(
  x: number,
  y: number,
  w: number,
  h: number,
  cx: number,
  cy: number,
  vw: number,
  vh: number,
  pad = 44,
): boolean {
  return x + w >= cx - pad && x <= cx + vw + pad && y + h >= cy - pad && y <= cy + vh + pad;
}

function lerpColorHex(a: string, b: string, t: number): string {
  const clamped = Math.max(0, Math.min(1, t));
  const ar = parseInt(a.slice(1, 3), 16);
  const ag = parseInt(a.slice(3, 5), 16);
  const ab = parseInt(a.slice(5, 7), 16);
  const br = parseInt(b.slice(1, 3), 16);
  const bg = parseInt(b.slice(3, 5), 16);
  const bb = parseInt(b.slice(5, 7), 16);
  const r = Math.round(ar + (br - ar) * clamped);
  const g = Math.round(ag + (bg - ag) * clamped);
  const bl = Math.round(ab + (bb - ab) * clamped);
  return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${bl.toString(16).padStart(2, '0')}`;
}

interface BiomeSkyPalette {
  sky: [string, string, string, string, string];
  farTower: string;
  farHi: string;
  farWindow: string;
  midPillar: string;
  midHi: string;
  mist: string;
}

const BIOME_PALETTES: Record<'ramparts' | 'catacombs' | 'forge' | 'sanctum', BiomeSkyPalette> = {
  ramparts: {
    sky: ['#051018', '#081b27', '#0e2938', '#133748', '#184456'],
    farTower: '#0c2330',
    farHi: '#184054',
    farWindow: '#2f7288',
    midPillar: '#091b27',
    midHi: '#15374a',
    mist: 'rgba(56, 198, 210, 0.06)',
  },
  catacombs: {
    sky: ['#041114', '#071d1f', '#0b2c2a', '#103c32', '#144c36'],
    farTower: '#0b2421',
    farHi: '#154238',
    farWindow: '#45b864',
    midPillar: '#071a19',
    midHi: '#133b33',
    mist: 'rgba(130, 245, 58, 0.08)',
  },
  forge: {
    sky: ['#120709', '#1e0b0e', '#2d1112', '#401814', '#522014'],
    farTower: '#1f0d10',
    farHi: '#3d1917',
    farWindow: '#f97316',
    midPillar: '#16090b',
    midHi: '#361614',
    mist: 'rgba(249, 115, 22, 0.08)',
  },
  sanctum: {
    sky: ['#090414', '#130824', '#1e0d38', '#2a124c', '#35175e'],
    farTower: '#150a29',
    farHi: '#2c1552',
    farWindow: '#a855f7',
    midPillar: '#100720',
    midHi: '#27124a',
    mist: 'rgba(168, 85, 247, 0.09)',
  },
};

function getBlendedBiomePalette(centerX: number): BiomeSkyPalette {
  if (centerX < 4240) return BIOME_PALETTES.ramparts;
  if (centerX < 4780) {
    return blendPalettes(BIOME_PALETTES.ramparts, BIOME_PALETTES.catacombs, (centerX - 4240) / 540);
  }
  if (centerX < 8120) return BIOME_PALETTES.catacombs;
  if (centerX < 8680) {
    return blendPalettes(BIOME_PALETTES.catacombs, BIOME_PALETTES.forge, (centerX - 8120) / 560);
  }
  if (centerX < 11840) return BIOME_PALETTES.forge;
  if (centerX < 12200) {
    return blendPalettes(BIOME_PALETTES.forge, BIOME_PALETTES.sanctum, (centerX - 11840) / 360);
  }
  return BIOME_PALETTES.sanctum;
}

function blendPalettes(a: BiomeSkyPalette, b: BiomeSkyPalette, t: number): BiomeSkyPalette {
  return {
    sky: [
      lerpColorHex(a.sky[0], b.sky[0], t),
      lerpColorHex(a.sky[1], b.sky[1], t),
      lerpColorHex(a.sky[2], b.sky[2], t),
      lerpColorHex(a.sky[3], b.sky[3], t),
      lerpColorHex(a.sky[4], b.sky[4], t),
    ],
    farTower: lerpColorHex(a.farTower, b.farTower, t),
    farHi: lerpColorHex(a.farHi, b.farHi, t),
    farWindow: lerpColorHex(a.farWindow, b.farWindow, t),
    midPillar: lerpColorHex(a.midPillar, b.midPillar, t),
    midHi: lerpColorHex(a.midHi, b.midHi, t),
    mist: t < 0.5 ? a.mist : b.mist,
  };
}

export function drawDungeonParallaxBackdrop(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  vw: number,
  vh: number,
  elapsed: number,
  depthT: number,
): void {
  if (depthT <= 0.01) return;

  const centerX = cx + vw * 0.5;
  const pal = getBlendedBiomePalette(centerX);
  const bandH = Math.ceil(vh / 5);

  ctx.save();
  ctx.globalAlpha = depthT;

  for (let i = 0; i < 5; i++) {
    ctx.fillStyle = pal.sky[i];
    ctx.fillRect(0, i * bandH, vw, bandH + 2);
  }

  // Far Parallax (0.14x): Distant Dead Cells keeps, Gothic spires & monumental stone aqueducts
  const farX = -Math.round(cx * 0.14);
  const farY = -Math.round(cy * 0.08);
  for (let x = ((farX % 260) + 260) % 260 - 260; x < vw + 260; x += 260) {
    ctx.fillStyle = pal.farTower;
    ctx.fillRect(x + 18, 22 + farY, 54, vh + 140);
    for (let m = 0; m < 4; m++) {
      ctx.fillRect(x + 14 + m * 14, 12 + farY, 9, 10);
    }
    ctx.fillStyle = pal.farHi;
    ctx.fillRect(x + 22, 24 + farY, 8, vh + 136);
    ctx.fillStyle = pal.farWindow;
    ctx.fillRect(x + 38, 48 + farY, 5, 16);
    ctx.fillRect(x + 52, 48 + farY, 5, 16);
    ctx.fillRect(x + 45, 92 + farY, 6, 18);

    // Secondary turret
    ctx.fillStyle = pal.farTower;
    ctx.fillRect(x + 82, 50 + farY, 34, vh + 120);
    ctx.fillRect(x + 78, 42 + farY, 10, 8);
    ctx.fillRect(x + 94, 42 + farY, 10, 8);
    ctx.fillRect(x + 110, 42 + farY, 10, 8);

    // Monumental multi-arch stone aqueduct
    ctx.fillStyle = pal.farTower;
    ctx.fillRect(x + 116, 86 + farY, 146, 18);
    for (let cx2 = 0; cx2 < 144; cx2 += 12) {
      ctx.fillRect(x + 118 + cx2, 81 + farY, 7, 5);
    }
    for (let a = 0; a < 3; a++) {
      const ax = x + 120 + a * 46;
      ctx.fillStyle = pal.farTower;
      ctx.fillRect(ax, 104 + farY, 14, vh + 110);
      ctx.fillStyle = pal.farHi;
      ctx.fillRect(ax + 2, 104 + farY, 3, vh + 110);
      ctx.fillStyle = pal.farTower;
      ctx.fillRect(ax + 14, 104 + farY, 8, 12);
      ctx.fillRect(ax + 38, 104 + farY, 8, 12);
    }
  }

  // Mid Parallax (0.32x): Towering shadowed Gothic arches, colossal pillars & diagonal iron chains
  const midX = -Math.round(cx * 0.32);
  const midY = -Math.round(cy * 0.18);
  for (let x = ((midX % 280) + 280) % 280 - 280; x < vw + 280; x += 280) {
    ctx.fillStyle = pal.midPillar;
    ctx.fillRect(x + 12, 0, 30, vh + 120);
    ctx.fillRect(x + 168, 0, 24, vh + 120);
    ctx.fillStyle = pal.midHi;
    ctx.fillRect(x + 16, 0, 5, vh + 120);
    ctx.fillRect(x + 172, 0, 4, vh + 120);

    // Pointed Gothic arch rib
    ctx.fillStyle = pal.farTower;
    ctx.fillRect(x + 42, 64 + midY, 126, 12);
    ctx.fillRect(x + 42, 76 + midY, 20, 14);
    ctx.fillRect(x + 148, 76 + midY, 20, 14);

    // Hanging background chains
    ctx.fillStyle = pal.midHi;
    for (let cyLink = 0; cyLink < vh; cyLink += 6) {
      ctx.fillRect(x + 106, cyLink, 2, 4);
    }
    for (let s = 0; s < 14; s++) {
      ctx.fillRect(x + 42 + s * 9, 44 + midY + s * 4, 4, 2);
    }

    // Atmospheric volumetric mist drift
    const drift = Math.round(Math.sin(elapsed * 0.45 + x * 0.02) * 18);
    ctx.fillStyle = pal.mist;
    ctx.fillRect(x + 18 + drift, vh - 76, 196, 38);
    ctx.fillRect(x + 62 - drift, vh - 40, 160, 26);
  }

  ctx.restore();
}

export function drawDungeonWorld(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  vw: number,
  vh: number,
  elapsed: number,
  dragonDefeated: boolean,
  elevators: ActiveElevatorState[],
  sanctumSealed = false,
  activeShrineId: string | null = null,
  nearShrineId: string | null = null,
  checkpointLit = false,
  nearReturnGate = false,
  rarePickups: ActiveRarePickup[] = [],
  ascentGateOpen = false,
  nearAscentGate = false,
  chainSwayMap?: ReadonlyMap<string, number>,
): void {
  // 1. Background Subterranean Stone Walls, Gothic Pointed Arches & Sanctum Cathedral Bays
  for (const arch of DUNGEON_BG_ARCHES) {
    if (!inView(arch.x, arch.y, arch.w, arch.h, cx, cy, vw, vh, 64)) continue;
    drawBgVaultArch(ctx, arch, elapsed);
  }

  // 2. Smooth Radial Chiaroscuro Light Halos (torches, lanterns, lava & toxic pits, rune pillars)
  drawDungeonChiaroscuroPools(ctx, cx, cy, vw, vh, elapsed);

  // 3. Background Dungeon Props (barred windows, sewer pipes, chains, cages, barrels, rune pillars)
  for (const prop of DUNGEON_PROPS) {
    const pw = prop.w ?? 32;
    const ph = prop.h ?? 48;
    if (!inView(prop.x - 18, prop.y - 24, pw + 36, ph + 56, cx, cy, vw, vh, 56)) continue;
    if (
      prop.kind === 'barred_window' ||
      prop.kind === 'sewer_pipe' ||
      prop.kind === 'hanging_chain_decor' ||
      prop.kind === 'hanging_cage' ||
      prop.kind === 'barrels' ||
      prop.kind === 'gothic_arch' ||
      prop.kind === 'rune_pillar'
    ) {
      const decorSway =
        prop.kind === 'hanging_chain_decor' ? (chainSwayMap?.get(`decor_${prop.x}_${prop.y}`) ?? 0) : 0;
      drawDungeonProp(ctx, prop, elapsed, decorSway);
    }
  }

  // 4. Crumbling Stone Bridge Gothic Viaduct Piers (x: 1356..1652)
  if (inView(1340, 260, 340, 250, cx, cy, vw, vh, 48)) {
    drawBridgePiers(ctx, elapsed, dragonDefeated);
  }

  // 5. Continuous Stone Staircases & Slanted Wooden Scaffolding Ramps (DUNGEON_SLOPES)
  for (const slope of DUNGEON_SLOPES) {
    const minX = Math.min(slope.x1, slope.x2);
    const minY = Math.min(slope.y1, slope.y2);
    const maxY = Math.max(slope.y1, slope.y2, slope.baseY ?? 0);
    const rw = Math.abs(slope.x2 - slope.x1) + 40;
    const rh = maxY - minY + 48;
    if (!inView(minX - 16, minY - 16, rw, rh, cx, cy, vw, vh, 40)) continue;
    drawDungeonSlope(ctx, slope);
  }

  // 6. Climbable Stone Ladders & Long Vertical Iron Chains (with damped spring sway)
  for (const c of DUNGEON_CLIMBABLES) {
    if (!inView(c.x - 18, c.y, 36, c.h, cx, cy, vw, vh, 36)) continue;
    const extraSway = c.kind === 'chain' ? (chainSwayMap?.get(`chain_${c.x}_${c.y}`) ?? 0) : 0;
    drawClimbable(ctx, c, elapsed, extraSway);
  }

  // 7. Moving Counterweight Chain Elevators
  for (const el of elevators) {
    if (!inView(el.x - 14, el.minY - 84, el.w + 28, el.maxY - el.minY + 130, cx, cy, vw, vh, 44)) {
      continue;
    }
    drawChainElevator(ctx, el);
  }

  // 8. Platforms (Wooden Scaffolding, Hanging Bridges, Stone/Obsidian/Sanctum Ledges)
  for (const plat of DUNGEON_PLATFORMS) {
    if (!inView(plat.x, plat.y - 20, plat.w, 56, cx, cy, vw, vh, 36)) continue;
    drawDungeonPlatform(ctx, plat, elapsed);
  }

  // 9. Thick Pitch-Black Carved Rock & Masonry Solid Cutaway Blocks
  for (const blk of DUNGEON_SOLID_BLOCKS) {
    if (!inView(blk.x - 8, blk.y - 8, blk.w + 16, blk.h + 24, cx, cy, vw, vh, 36)) continue;
    drawSolidBlock(ctx, blk);
  }

  // 9b. Carved Gothic Archway Trim & Subtle Directional Shaft Indicators at Every Verified Wide Opening
  for (const op of DUNGEON_OPENINGS) {
    if (!inView(op.x - 24, op.y - 72, op.w + 48, op.h + 96, cx, cy, vw, vh, 48)) continue;
    drawDungeonOpeningFrame(ctx, op, elapsed);
  }

  // Arena / Depths Rune Seal Boundary Barrier (separates Zone 1 Depths from Zone 2 Dragon Arena)
  if (
    inView(ARENA_SEAL_BLOCK.x, ARENA_SEAL_BLOCK.y, ARENA_SEAL_BLOCK.w, ARENA_SEAL_BLOCK.h, cx, cy, vw, vh, 24)
  ) {
    drawArenaRuneSeal(ctx, ARENA_SEAL_BLOCK, elapsed, false);
  }

  // NightBorne Sanctum Purple Rune Gate (seals shut when NightBorne boss fight begins)
  if (
    sanctumSealed &&
    inView(SANCTUM_BOSS_GATE.x, SANCTUM_BOSS_GATE.y, SANCTUM_BOSS_GATE.w, SANCTUM_BOSS_GATE.h, cx, cy, vw, vh, 32)
  ) {
    drawArenaRuneSeal(ctx, SANCTUM_BOSS_GATE, elapsed, true);
  }

  // 10. Rare Random One-Time Crimson Blood Flask / Ancient Relic Heal Pickups
  for (const pickup of rarePickups) {
    if (pickup.collected) continue;
    if (!inView(pickup.x - 24, pickup.y - 44, 48, 48, cx, cy, vw, vh, 44)) continue;
    drawRareHealPickup(ctx, pickup, elapsed);
  }
  void activeShrineId;
  void nearShrineId;
  void DUNGEON_SHRINES;
  void drawRestShrine;

  // 10b. Sealed Western Ramparts Rune Barrier & Sanctum Eastern Celestial Ascent Gate to the Final Boss (Dragon)
  if (
    inView(
      SANCTUM_ASCENT_GATE.x - 56,
      SANCTUM_ASCENT_GATE.y - 132,
      112,
      140,
      cx,
      cy,
      vw,
      vh,
      48,
    )
  ) {
    drawSanctumAscentGate(
      ctx,
      SANCTUM_ASCENT_GATE.x,
      SANCTUM_ASCENT_GATE.y,
      elapsed,
      ascentGateOpen,
      nearAscentGate,
    );
  }
  void ZONE2_RETURN_GATE;
  void ZONE2_CHECKPOINT_BRAZIER;
  void drawZone1ReturnArchway;
  void drawZone2CheckpointBrazier;
  void checkpointLit;
  void nearReturnGate;

  // 11. Foreground Lit Props (torches, cyan/green/amber/purple lanterns, cobwebs, drips, spores, lava vents)
  for (const prop of DUNGEON_PROPS) {
    const pw = prop.w ?? 28;
    const ph = prop.h ?? 48;
    if (!inView(prop.x - 24, prop.y - 24, pw + 48, ph + 84, cx, cy, vw, vh, 48)) continue;
    if (
      prop.kind === 'torch' ||
      prop.kind === 'lantern_cyan' ||
      prop.kind === 'lantern_green' ||
      prop.kind === 'lantern_amber' ||
      prop.kind === 'lantern_purple' ||
      prop.kind === 'spores' ||
      prop.kind === 'drip' ||
      prop.kind === 'cobweb' ||
      prop.kind === 'lava_vent' ||
      prop.kind === 'overlook_brazier'
    ) {
      drawDungeonProp(ctx, prop, elapsed);
    }
  }

  // 12. Active Environmental Hazard Pools (Bubbling Poison Sludge & Glowing Molten Lava Pits)
  for (const pool of DUNGEON_HAZARD_POOLS) {
    if (!inView(pool.x, pool.y - 54, pool.w, pool.h + 54, cx, cy, vw, vh, 44)) continue;
    drawHazardPool(ctx, pool, elapsed);
  }
}

export function drawDungeonSmolderingArena(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  vw: number,
  vh: number,
  elapsed: number,
  dragonX: number,
  dragonY: number,
): void {
  if (inView(240, 120, 1200, 240, cx, cy, vw, vh, 40)) {
    const pulse = 0.65 + Math.sin(elapsed * 2.8) * 0.25;
    const ashSpots = [
      { x: dragonX + 12, y: dragonY + 46, w: 76 },
      { x: 560, y: 291, w: 38 },
      { x: 690, y: 291, w: 48 },
      { x: 845, y: 291, w: 42 },
      { x: 1020, y: 285, w: 34 },
      { x: 1185, y: 277, w: 42 },
      { x: 1295, y: 277, w: 46 },
    ];
    for (const s of ashSpots) {
      ctx.fillStyle = '#1e1621';
      ctx.fillRect(Math.round(s.x), Math.round(s.y - 2), s.w, 3);
      ctx.fillStyle = `rgba(249, 115, 22, ${0.46 * pulse})`;
      ctx.fillRect(Math.round(s.x + 6), Math.round(s.y - 2), Math.max(8, s.w - 14), 2);
      ctx.fillStyle = `rgba(253, 224, 71, ${0.62 * pulse})`;
      for (let gx = 4; gx < s.w - 4; gx += 10) {
        ctx.fillRect(Math.round(s.x + gx), Math.round(s.y - 2), 2, 1);
      }
    }

    if (inView(1310, 196, 84, 96, cx, cy, vw, vh, 24)) {
      ctx.fillStyle = '#070b11';
      ctx.fillRect(1332, 212, 16, 66);
      ctx.fillStyle = '#1c3445';
      ctx.fillRect(1334, 214, 5, 64);
      ctx.fillStyle = '#335d73';
      ctx.fillRect(1334, 212, 14, 3);
      ctx.fillStyle = '#25394a';
      ctx.fillRect(1346, 272, 10, 6);
      ctx.fillStyle = '#152533';
      ctx.fillRect(1352, 268, 6, 4);
      ctx.fillStyle = `rgba(251, 146, 60, ${0.38 * pulse})`;
      ctx.fillRect(1344, 276, 8, 2);
    }
  }
}

export function renderDungeonEmissives(
  eCtx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  vw: number,
  vh: number,
  elapsed: number,
  dragonDefeated: boolean,
  dragonX: number,
  dragonY: number,
  sanctumSealed = false,
  checkpointLit = false,
  rarePickups: ActiveRarePickup[] = [],
  ascentGateOpen = false,
): void {
  void checkpointLit;
  if (!dragonDefeated && inView(dragonX - 30, dragonY - 20, 140, 90, cx, cy, vw, vh, 32)) {
    const glow = 0.65 + Math.sin(elapsed * 3.4) * 0.25;
    eCtx.fillStyle = `rgba(255, 118, 42, ${0.68 * glow})`;
    eCtx.fillRect(Math.round(dragonX + 12), Math.round(dragonY + 34), 56, 14);
  }

  for (const prop of DUNGEON_PROPS) {
    if (!inView(prop.x - 24, prop.y - 28, 48, 86, cx, cy, vw, vh, 44)) continue;
    const flick = 0.82 + Math.sin(elapsed * 11 + prop.x * 0.13) * 0.18;
    if (prop.kind === 'torch') {
      eCtx.fillStyle = `rgba(255, 145, 48, ${0.95 * flick})`;
      eCtx.fillRect(prop.x - 5, prop.y - 9, 10, 11);
      eCtx.fillStyle = '#fff0a6';
      eCtx.fillRect(prop.x - 2, prop.y - 6, 4, 5);
    } else if (prop.kind === 'lantern_cyan') {
      eCtx.fillStyle = 'rgba(76, 245, 224, 0.92)';
      eCtx.fillRect(prop.x - 5, prop.y + 3, 10, 11);
      eCtx.fillStyle = '#e0fffb';
      eCtx.fillRect(prop.x - 2, prop.y + 5, 4, 6);
    } else if (prop.kind === 'lantern_green') {
      eCtx.fillStyle = 'rgba(138, 250, 52, 0.95)';
      eCtx.fillRect(prop.x - 5, prop.y + 3, 10, 11);
      eCtx.fillStyle = '#f0ffc4';
      eCtx.fillRect(prop.x - 2, prop.y + 5, 4, 6);
    } else if (prop.kind === 'lantern_amber') {
      eCtx.fillStyle = `rgba(251, 146, 60, ${0.95 * flick})`;
      eCtx.fillRect(prop.x - 5, prop.y + 3, 10, 11);
      eCtx.fillStyle = '#fef08a';
      eCtx.fillRect(prop.x - 2, prop.y + 5, 4, 6);
    } else if (prop.kind === 'lantern_purple') {
      eCtx.fillStyle = `rgba(192, 132, 252, ${0.95 * flick})`;
      eCtx.fillRect(prop.x - 6, prop.y + 2, 12, 13);
      eCtx.fillStyle = '#f3e8ff';
      eCtx.fillRect(prop.x - 2, prop.y + 5, 4, 6);
    } else if (prop.kind === 'spores') {
      const pulse = 0.55 + Math.sin(elapsed * 2.4 + prop.x) * 0.35;
      eCtx.fillStyle = `rgba(116, 247, 138, ${pulse})`;
      eCtx.fillRect(prop.x - 7, prop.y - 5, 14, 9);
    } else if (prop.kind === 'lava_vent') {
      eCtx.fillStyle = `rgba(255, 98, 26, ${0.9 * flick})`;
      eCtx.fillRect(prop.x - 8, prop.y - 6, 16, 10);
      eCtx.fillStyle = '#fde047';
      eCtx.fillRect(prop.x - 4, prop.y - 3, 8, 4);
    } else if (prop.kind === 'rune_pillar') {
      const pulse = 0.65 + Math.sin(elapsed * 3.1 + prop.x * 0.04) * 0.3;
      eCtx.fillStyle = `rgba(168, 85, 247, ${0.85 * pulse})`;
      eCtx.fillRect(prop.x + 6, prop.y + 14, 8, (prop.h ?? 110) - 24);
    } else if (prop.kind === 'overlook_brazier') {
      eCtx.fillStyle = `rgba(94, 234, 212, ${0.92 * flick})`;
      eCtx.fillRect(prop.x - 7, prop.y - 11, 14, 13);
    }
  }

  for (const pickup of rarePickups) {
    if (pickup.collected) continue;
    if (!inView(pickup.x - 24, pickup.y - 42, 48, 44, cx, cy, vw, vh, 44)) continue;
    const pulse = 0.72 + Math.sin(elapsed * 4.8 + pickup.x) * 0.28;
    const bob = Math.round(Math.sin(elapsed * 3.4 + pickup.x * 0.05) * 2);
    eCtx.fillStyle = `rgba(244, 63, 94, ${0.95 * pulse})`;
    eCtx.fillRect(pickup.x - 7, pickup.y - 24 + bob, 14, 16);
    eCtx.fillStyle = '#ffe4e6';
    eCtx.fillRect(pickup.x - 3, pickup.y - 20 + bob, 6, 8);
  }

  // Emissive celestial golden-cyan radiance for the Sanctum Ascent Gate once NightBorne falls
  if (
    ascentGateOpen &&
    inView(SANCTUM_ASCENT_GATE.x - 44, SANCTUM_ASCENT_GATE.y - 124, 88, 128, cx, cy, vw, vh, 44)
  ) {
    const pulse = 0.78 + Math.sin(elapsed * 4.8) * 0.22;
    eCtx.fillStyle = `rgba(251, 191, 36, ${0.9 * pulse})`;
    eCtx.fillRect(SANCTUM_ASCENT_GATE.x - 18, SANCTUM_ASCENT_GATE.y - 96, 36, 92);
    eCtx.fillStyle = `rgba(254, 249, 195, ${0.95 * pulse})`;
    eCtx.fillRect(SANCTUM_ASCENT_GATE.x - 8, SANCTUM_ASCENT_GATE.y - 88, 16, 84);
    eCtx.fillStyle = `rgba(103, 232, 249, ${0.75 * pulse})`;
    eCtx.fillRect(SANCTUM_ASCENT_GATE.x - 26, SANCTUM_ASCENT_GATE.y - 68, 6, 12);
    eCtx.fillRect(SANCTUM_ASCENT_GATE.x + 20, SANCTUM_ASCENT_GATE.y - 68, 6, 12);
  }

  for (const pool of DUNGEON_HAZARD_POOLS) {
    if (!inView(pool.x, pool.y - 18, pool.w, 34, cx, cy, vw, vh, 40)) continue;
    if (pool.kind === 'poison') {
      eCtx.fillStyle = 'rgba(150, 252, 54, 0.84)';
      eCtx.fillRect(pool.x, pool.y - 4, pool.w, 12);
      eCtx.fillStyle = 'rgba(218, 255, 120, 0.68)';
      eCtx.fillRect(pool.x, pool.y - 1, pool.w, 4);
    } else {
      eCtx.fillStyle = 'rgba(255, 92, 24, 0.92)';
      eCtx.fillRect(pool.x, pool.y - 6, pool.w, 16);
      eCtx.fillStyle = 'rgba(254, 240, 138, 0.82)';
      eCtx.fillRect(pool.x, pool.y - 1, pool.w, 5);
    }
  }

  if (
    sanctumSealed &&
    inView(SANCTUM_BOSS_GATE.x, SANCTUM_BOSS_GATE.y, SANCTUM_BOSS_GATE.w, SANCTUM_BOSS_GATE.h, cx, cy, vw, vh, 32)
  ) {
    const pulse = 0.7 + Math.sin(elapsed * 5.2) * 0.28;
    eCtx.fillStyle = `rgba(192, 132, 252, ${0.92 * pulse})`;
    eCtx.fillRect(SANCTUM_BOSS_GATE.x + 4, SANCTUM_BOSS_GATE.y + 8, SANCTUM_BOSS_GATE.w - 8, SANCTUM_BOSS_GATE.h - 16);
  }
}

function drawRadialLightHalo(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  rgbCore: string,
  coreAlpha: number,
  rgbOuter = rgbCore,
  midAlpha = coreAlpha * 0.44,
): void {
  const grad = ctx.createRadialGradient(x, y, 0, x, y, radius);
  grad.addColorStop(0, `rgba(${rgbCore}, ${coreAlpha.toFixed(3)})`);
  grad.addColorStop(0.45, `rgba(${rgbOuter}, ${midAlpha.toFixed(3)})`);
  grad.addColorStop(1, `rgba(${rgbOuter}, 0)`);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fill();
}

function drawDungeonChiaroscuroPools(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  vw: number,
  vh: number,
  elapsed: number,
): void {
  for (const prop of DUNGEON_PROPS) {
    if (
      prop.kind !== 'torch' &&
      prop.kind !== 'lantern_cyan' &&
      prop.kind !== 'lantern_green' &&
      prop.kind !== 'lantern_amber' &&
      prop.kind !== 'lantern_purple' &&
      prop.kind !== 'overlook_brazier'
    ) {
      continue;
    }
    if (!inView(prop.x - 78, prop.y - 78, 156, 156, cx, cy, vw, vh, 32)) continue;
    // Organic dual-harmonic flame flicker
    const flick =
      0.86 +
      Math.sin(elapsed * 8.4 + prop.x * 0.17) * 0.09 +
      Math.sin(elapsed * 17.3 + prop.y * 0.11) * 0.05;
    const x = Math.round(prop.x);
    const y = Math.round(prop.kind === 'torch' ? prop.y - 3 : prop.y + 6);

    if (prop.kind === 'torch' || prop.kind === 'lantern_amber') {
      drawRadialLightHalo(ctx, x, y, 66 * (0.94 + flick * 0.06), '253, 186, 86', 0.28 * flick, '234, 118, 38', 0.11 * flick);
    } else if (prop.kind === 'lantern_green') {
      drawRadialLightHalo(ctx, x, y, 62 * (0.95 + flick * 0.05), '163, 250, 92', 0.25 * flick, '104, 224, 52', 0.1 * flick);
    } else if (prop.kind === 'lantern_purple') {
      drawRadialLightHalo(ctx, x, y, 74 * (0.94 + flick * 0.06), '216, 180, 254', 0.29 * flick, '168, 85, 247', 0.12 * flick);
    } else {
      // Eerie cyan hanging lantern / overlook brazier
      drawRadialLightHalo(ctx, x, y, 64 * (0.95 + flick * 0.05), '104, 245, 232', 0.25 * flick, '45, 212, 191', 0.1 * flick);
    }
  }

  for (const pool of DUNGEON_HAZARD_POOLS) {
    if (!inView(pool.x - 24, pool.y - 104, pool.w + 48, 108, cx, cy, vw, vh, 36)) continue;
    const pulse = 0.88 + Math.sin(elapsed * 3.8 + pool.x * 0.02) * 0.12;
    if (pool.kind === 'poison') {
      const grad = ctx.createLinearGradient(0, pool.y, 0, pool.y - 88);
      grad.addColorStop(0, `rgba(154, 252, 64, ${(0.22 * pulse).toFixed(3)})`);
      grad.addColorStop(0.45, `rgba(116, 232, 46, ${(0.09 * pulse).toFixed(3)})`);
      grad.addColorStop(1, 'rgba(116, 232, 46, 0)');
      ctx.fillStyle = grad;
      ctx.fillRect(pool.x - 4, pool.y - 88, pool.w + 8, 88);
    } else {
      const grad = ctx.createLinearGradient(0, pool.y, 0, pool.y - 104);
      grad.addColorStop(0, `rgba(253, 224, 71, ${(0.26 * pulse).toFixed(3)})`);
      grad.addColorStop(0.28, `rgba(249, 115, 22, ${(0.18 * pulse).toFixed(3)})`);
      grad.addColorStop(0.68, `rgba(220, 38, 38, ${(0.08 * pulse).toFixed(3)})`);
      grad.addColorStop(1, 'rgba(220, 38, 38, 0)');
      ctx.fillStyle = grad;
      ctx.fillRect(pool.x - 6, pool.y - 104, pool.w + 12, 104);
    }
  }
}

function drawPointedGothicArchBay(
  ctx: CanvasRenderingContext2D,
  bx: number,
  by: number,
  bw: number,
  bh: number,
  drawLancetWindow: boolean,
  theme: 'teal' | 'obsidian' | 'sanctum',
): void {
  const midX = bx + Math.floor(bw / 2);
  const archRise = Math.min(34, Math.floor(bw * 0.44));

  const cRecess = theme === 'sanctum' ? '#0d061c' : theme === 'obsidian' ? '#16090b' : '#091822';
  const cArch = theme === 'sanctum' ? '#2c1754' : theme === 'obsidian' ? '#3d1c1b' : '#1b3e50';
  const cBevel = theme === 'sanctum' ? '#583099' : theme === 'obsidian' ? '#6e3229' : '#29576e';
  const cPilaster = theme === 'sanctum' ? '#231242' : theme === 'obsidian' ? '#2e1516' : '#163547';
  const cCap = theme === 'sanctum' ? '#6d3bb8' : theme === 'obsidian' ? '#853f30' : '#2f6278';
  const cGlass1 = theme === 'sanctum' ? '#3b1578' : theme === 'obsidian' ? '#631d14' : '#164354';
  const cGlass2 = theme === 'sanctum' ? '#7e22ce' : theme === 'obsidian' ? '#b83c1c' : '#225d70';

  ctx.fillStyle = cRecess;
  ctx.fillRect(bx + 6, by + archRise, bw - 12, bh - archRise);

  for (let row = 0; row < archRise; row++) {
    const t = row / archRise;
    const halfSpan = Math.max(2, Math.round(Math.pow(t, 0.72) * (bw * 0.5 - 6)));
    ctx.fillStyle = cRecess;
    ctx.fillRect(midX - halfSpan, by + row, halfSpan * 2, 1);
    ctx.fillStyle = cArch;
    ctx.fillRect(midX - halfSpan - 5, by + row, 5, 1);
    ctx.fillRect(midX + halfSpan, by + row, 5, 1);
    ctx.fillStyle = cBevel;
    ctx.fillRect(midX - halfSpan - 2, by + row, 2, 1);
    ctx.fillRect(midX + halfSpan, by + row, 1, 1);
  }

  ctx.fillStyle = cPilaster;
  ctx.fillRect(bx, by + archRise - 4, 8, bh - archRise + 4);
  ctx.fillRect(bx + bw - 8, by + archRise - 4, 8, bh - archRise + 4);
  ctx.fillStyle = cBevel;
  ctx.fillRect(bx + 2, by + archRise - 2, 2, bh - archRise + 2);
  ctx.fillRect(bx + bw - 6, by + archRise - 2, 2, bh - archRise + 2);
  ctx.fillStyle = cCap;
  ctx.fillRect(bx - 2, by + archRise - 5, 12, 4);
  ctx.fillRect(bx + bw - 10, by + archRise - 5, 12, 4);

  if (drawLancetWindow && bh > 110) {
    const ww = 22;
    const wh = 48;
    const wx = midX - Math.floor(ww / 2);
    const wy = by + archRise + 16;

    ctx.fillStyle = cArch;
    ctx.fillRect(wx - 2, wy + 8, ww + 4, wh - 6);
    for (let r = 0; r < 10; r++) {
      const hs = Math.max(1, Math.round((r / 10) * (ww / 2)));
      ctx.fillStyle = cArch;
      ctx.fillRect(midX - hs - 2, wy + r, (hs + 2) * 2, 1);
      ctx.fillStyle = cRecess;
      ctx.fillRect(midX - hs, wy + r + 1, hs * 2, 1);
    }
    ctx.fillStyle = '#05080f';
    ctx.fillRect(wx, wy + 10, ww, wh - 10);
    ctx.fillStyle = cGlass1;
    ctx.fillRect(wx + 2, wy + 12, ww - 4, wh - 16);
    ctx.fillStyle = cGlass2;
    ctx.fillRect(wx + 4, wy + 14, ww - 8, Math.floor((wh - 18) * 0.58));
    ctx.fillStyle = '#090c14';
    ctx.fillRect(midX - 1, wy + 6, 2, wh - 6);
    ctx.fillRect(wx + 5, wy + 10, 1, wh - 10);
    ctx.fillRect(wx + ww - 6, wy + 10, 1, wh - 10);
    ctx.fillRect(wx, wy + 24, ww, 2);
    ctx.fillRect(wx, wy + 38, ww, 2);
    ctx.fillStyle = cCap;
    ctx.fillRect(wx - 3, wy + wh, ww + 6, 3);
  }
}

function drawBgVaultArch(ctx: CanvasRenderingContext2D, arch: BgVaultArch, _elapsed: number): void {
  const { x, y, w, h, biome } = arch;
  const theme: 'teal' | 'obsidian' | 'sanctum' =
    biome === 'sanctum' ? 'sanctum' : biome === 'forge' ? 'obsidian' : 'teal';

  ctx.fillStyle =
    biome === 'sanctum'
      ? '#140a29'
      : biome === 'forge'
        ? '#1d0d0f'
        : biome === 'catacombs'
          ? '#091823'
          : '#0e2533';
  ctx.fillRect(x, y, w, h);

  const mortar = theme === 'sanctum' ? '#0b0517' : theme === 'obsidian' ? '#100608' : '#07141e';
  const hiBrick = theme === 'sanctum' ? '#211040' : theme === 'obsidian' ? '#2c1415' : '#143345';
  const darkBrick = theme === 'sanctum' ? '#100721' : theme === 'obsidian' ? '#16090b' : '#0b1f2c';

  for (let by = y + 10; by < y + h - 8; by += 16) {
    ctx.fillStyle = mortar;
    ctx.fillRect(x, by, w, 1);
    const stagger = ((by / 16) | 0) % 2 === 0 ? 0 : 14;
    for (let bx = x + stagger; bx < x + w - 24; bx += 28) {
      const n = hash2d(bx, by);
      if (n % 5 === 0) {
        ctx.fillStyle = hiBrick;
        ctx.fillRect(bx + 2, by + 2, 22, 12);
      } else if (n % 7 === 0) {
        ctx.fillStyle = darkBrick;
        ctx.fillRect(bx + 2, by + 2, 20, 12);
      }
      ctx.fillStyle = mortar;
      ctx.fillRect(bx, by, 1, 16);
    }
  }

  const bayW = biome === 'sanctum' ? 104 : biome === 'forge' ? 92 : biome === 'catacombs' ? 88 : 96;
  for (let ax = x + 12; ax < x + w - bayW + 10; ax += bayW) {
    const showWindow = biome === 'ramparts' || biome === 'catacombs' || biome === 'sanctum' || biome === 'forge';
    drawPointedGothicArchBay(ctx, ax, y + 14, bayW - 6, h - 14, showWindow, theme);
  }
}

function drawBridgePiers(ctx: CanvasRenderingContext2D, elapsed: number, open: boolean): void {
  ctx.fillStyle = '#091a24';
  ctx.fillRect(1358, 284, 292, 194);

  const pierXs = [1380, 1488, 1600];
  for (const px of pierXs) {
    ctx.fillStyle = '#122836';
    ctx.fillRect(px, 282, 28, 196);
    ctx.fillStyle = '#1f4154';
    ctx.fillRect(px + 2, 282, 7, 196);
    ctx.fillStyle = '#07131c';
    ctx.fillRect(px + 22, 282, 6, 196);
    ctx.fillStyle = '#0b1c26';
    for (let py = 294; py < 474; py += 14) {
      ctx.fillRect(px, py, 28, 1);
    }
    ctx.fillStyle = '#153142';
    ctx.fillRect(px - 26, 282, 26, 10);
    ctx.fillRect(px + 28, 282, 26, 10);
    ctx.fillRect(px - 16, 292, 16, 12);
    ctx.fillRect(px + 28, 292, 16, 12);
    ctx.fillRect(px - 8, 304, 8, 12);
    ctx.fillRect(px + 28, 304, 8, 12);
    ctx.fillStyle = '#295469';
    ctx.fillRect(px - 26, 291, 10, 1);
    ctx.fillRect(px + 44, 291, 10, 1);
  }

  for (const postX of [1368, 1438, 1504, 1616]) {
    ctx.fillStyle = '#1b384a';
    ctx.fillRect(postX, 264, 9, 15);
    ctx.fillStyle = '#336075';
    ctx.fillRect(postX + 1, 264, 3, 14);
    ctx.fillStyle = '#09151e';
    ctx.fillRect(postX + 7, 264, 2, 15);
    ctx.fillStyle = '#257d63';
    ctx.fillRect(postX, 263, 7, 2);
  }

  const drift = Math.round(Math.sin(elapsed * 0.8) * 10);
  ctx.fillStyle = open ? 'rgba(56, 204, 200, 0.08)' : 'rgba(130, 170, 185, 0.06)';
  ctx.fillRect(1364 + drift, 428, 280, 26);
  ctx.fillStyle = 'rgba(249, 115, 22, 0.06)';
  ctx.fillRect(1356, 292, 92, 48);
}

/**
 * Renders smooth Dead Cells stone staircases & diagonal wooden scaffolding ramps
 * matching the continuous DungeonSlope physics colliders pixel-for-pixel!
 */
function drawDungeonSlope(ctx: CanvasRenderingContext2D, slope: DungeonSlope): void {
  const { x1, y1, x2, y2, kind, baseY } = slope;
  const dx = x2 - x1;
  const dy = y2 - y1;
  const biome = getZone2BiomeAtX((x1 + x2) * 0.5);

  if (kind === 'stone_stairs') {
    const stepW = 14;
    const count = Math.max(4, Math.round(Math.abs(dx) / stepW));
    const fillBottom = baseY ?? Math.max(y1, y2) + 46;

    const rimBright = biome === 'sanctum' ? '#7e52c2' : biome === 'forge' ? '#7a3d33' : '#3d7994';
    const rimSpec = biome === 'sanctum' ? '#b88aff' : biome === 'forge' ? '#b8614b' : '#6cb6cf';
    const rimMid = biome === 'sanctum' ? '#3d2266' : biome === 'forge' ? '#42201d' : '#1f455c';
    const rimDark = '#04070b';

    // Solid pitch-black stone stair cutaway foundation underneath
    for (let i = 0; i < count; i++) {
      const t0 = i / count;
      const t1 = (i + 1) / count;
      const sx0 = Math.round(x1 + dx * t0);
      const sx1 = Math.round(x1 + dx * t1);
      const sy = Math.round(y1 + dy * ((t0 + t1) * 0.5));
      const sw = Math.max(2, Math.abs(sx1 - sx0) + 1);
      const lx = Math.min(sx0, sx1);

      // Pitch-black solid rock body under step
      ctx.fillStyle = rimDark;
      ctx.fillRect(lx, sy + 2, sw, Math.max(8, fillBottom - sy));

      // Chiseled stair riser + tread cap
      ctx.fillStyle = rimMid;
      ctx.fillRect(lx, sy + 1, sw, 8);
      ctx.fillStyle = rimBright;
      ctx.fillRect(lx, sy, sw, 3);
      ctx.fillStyle = rimSpec;
      ctx.fillRect(lx + 1, sy, Math.max(2, sw - 4), 1);

      // Subtle stair block mortar seam
      ctx.fillStyle = rimDark;
      ctx.fillRect(lx, sy + 2, 1, 7);
    }
    return;
  }

  // Slanted wooden scaffolding ramp (one-way drop-through & jump-through)
  const steps = Math.max(10, Math.ceil(Math.hypot(dx, dy) / 5));
  const midX = Math.round((x1 + x2) * 0.5);
  const midY = Math.round((y1 + y2) * 0.5);
  const lowestY = Math.max(y1, y2) + 12;

  // Vertical timber support stanchions
  for (const frac of [0.25, 0.5, 0.75]) {
    const px = Math.round(x1 + dx * frac);
    const py = Math.round(y1 + dy * frac);
    const postH = Math.max(10, lowestY - py);
    ctx.fillStyle = '#24140f';
    ctx.fillRect(px - 2, py + 4, 5, postH);
    ctx.fillStyle = '#4e3123';
    ctx.fillRect(px - 1, py + 4, 2, postH);
  }

  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const px = Math.round(x1 + dx * t);
    const py = Math.round(y1 + dy * t);

    // Shadow timber stringer
    ctx.fillStyle = '#1c100c';
    ctx.fillRect(px - 3, py + 3, 7, 5);
    // Warm timber diagonal tread
    ctx.fillStyle = '#633e2b';
    ctx.fillRect(px - 3, py, 7, 4);
    // Crisp top bevel highlight
    ctx.fillStyle = '#9e6b4a';
    ctx.fillRect(px - 2, py, 5, 1);

    // Handrail posts & rope rail
    if (i % 5 === 2) {
      ctx.fillStyle = '#301d15';
      ctx.fillRect(px, py - 11, 2, 11);
      ctx.fillStyle = '#754b35';
      ctx.fillRect(px, py - 11, 1, 10);
    }
    if (i > 0) {
      ctx.fillStyle = 'rgba(130, 92, 68, 0.65)';
      ctx.fillRect(px - 2, py - 10, 4, 1);
    }
  }
  // Subtle diagonal X-brace under midpoint
  ctx.fillStyle = '#382218';
  ctx.fillRect(midX - 12, midY + 12, 24, 2);
}

function drawSolidBlock(ctx: CanvasRenderingContext2D, blk: SolidBlock): void {
  const { x, y, w, h, style } = blk;
  const isWarmEdge = x < 1760;
  const isObsidian = style === 'brick_obsidian';
  const isSanctum = style === 'brick_sanctum';

  // 1. Pitch-Black Carved Rock Interior
  ctx.fillStyle = isSanctum ? '#06030d' : isObsidian ? '#080405' : '#03060a';
  ctx.fillRect(x, y, w, h);

  // 2. Jagged Carved Edges
  const jagTrim = isSanctum
    ? '#2b164f'
    : isObsidian
      ? '#381817'
      : isWarmEdge
        ? '#1d2738'
        : '#132a3b';

  if (h >= 20) {
    for (let ry = y + 6; ry < y + h - 8; ry += 8) {
      const n = hash2d(x, ry);
      const jag = n % 3 === 0 ? 4 : n % 3 === 1 ? 2 : 0;
      if (jag > 0) {
        ctx.fillStyle = '#030509';
        ctx.fillRect(x - jag, ry, jag, 6);
        ctx.fillStyle = jagTrim;
        ctx.fillRect(x - jag, ry, 1, 6);
      }
    }
    for (let ry = y + 6; ry < y + h - 8; ry += 8) {
      const n = hash2d(x + w, ry);
      const jag = n % 3 === 0 ? 4 : n % 3 === 1 ? 2 : 0;
      if (jag > 0) {
        ctx.fillStyle = '#030509';
        ctx.fillRect(x + w, ry, jag, 6);
        ctx.fillStyle = jagTrim;
        ctx.fillRect(x + w + jag - 1, ry, 1, 6);
      }
    }
  }

  // Underside jagged carved overhang teeth
  if (y + h < 1400 && w >= 24) {
    for (let rx = x + 4; rx < x + w - 8; rx += 9) {
      const n = hash2d(rx, y + h);
      const drop = n % 4 === 0 ? 6 : n % 4 === 1 ? 4 : n % 4 === 2 ? 2 : 0;
      if (drop > 0) {
        ctx.fillStyle = '#030509';
        ctx.fillRect(rx, y + h, 7, drop);
        ctx.fillStyle = jagTrim;
        ctx.fillRect(rx + 1, y + h + drop - 1, 5, 1);
      }
      if (!isObsidian && !isSanctum && n % 11 === 0) {
        const vineH = 6 + (n % 10);
        ctx.fillStyle = '#12313b';
        ctx.fillRect(rx + 3, y + h + drop, 1, vineH);
        ctx.fillStyle = '#1e5259';
        ctx.fillRect(rx + 3, y + h + drop + 2, 1, 3);
      }
    }
  }

  // 3. Internal Craggy Facets
  ctx.fillStyle = isSanctum ? '#100821' : isObsidian ? '#170a0b' : '#08121b';
  for (let by = y + 12; by < y + h - 12; by += 24) {
    const off = ((by / 24) | 0) % 2 === 0 ? 0 : 12;
    for (let bx = x + 6 + off; bx < x + w - 16; bx += 28) {
      if (hash2d(bx, by) % 3 === 0) {
        ctx.fillRect(bx, by, 14, 6);
      }
    }
  }

  // 4. Biome-Themed Chiseled Stone Rim
  const rimShadow = isSanctum
    ? '#1c0f36'
    : isObsidian
      ? '#261111'
      : isWarmEdge
        ? '#172233'
        : '#0c1f2d';
  const rimMid = isSanctum
    ? '#381e66'
    : isObsidian
      ? '#4a211d'
      : isWarmEdge
        ? '#283c4f'
        : '#1b3d52';
  const rimBright = isSanctum
    ? '#6c3bb3'
    : isObsidian
      ? '#7c392d'
      : isWarmEdge
        ? '#44687d'
        : '#316880';
  const rimSpec = isSanctum
    ? '#b580ff'
    : isObsidian
      ? '#c76948'
      : isWarmEdge
        ? '#6893a6'
        : '#539ab0';

  ctx.fillStyle = rimShadow;
  ctx.fillRect(x, y, 4, h);
  ctx.fillRect(x + w - 4, y, 4, h);
  ctx.fillStyle = rimMid;
  for (let sy = y + 4; sy < y + h - 8; sy += 12) {
    ctx.fillRect(x + 1, sy, 2, 8);
    ctx.fillRect(x + w - 3, sy + 2, 2, 7);
  }

  // 5. Walkable Top Chiseled Stone Flagstone Course
  if (y > 4) {
    ctx.fillStyle = rimShadow;
    ctx.fillRect(x, y, w, 9);
    ctx.fillStyle = rimMid;
    ctx.fillRect(x, y, w, 6);
    ctx.fillStyle = rimBright;
    ctx.fillRect(x, y, w, 2);

    for (let gx = x; gx < x + w - 4; gx += 12) {
      const segW = Math.min(11, x + w - gx - 1);
      const n = hash2d(gx, y);
      ctx.fillStyle = '#030509';
      ctx.fillRect(gx, y, 1, 7);
      if (n % 2 === 0 && segW >= 5) {
        ctx.fillStyle = rimSpec;
        ctx.fillRect(gx + 2, y, Math.min(6, segW - 2), 1);
      }
      if (isObsidian && n % 5 === 0) {
        // Subtle glowing volcanic seam in obsidian floor
        ctx.fillStyle = 'rgba(249, 115, 22, 0.55)';
        ctx.fillRect(gx + 3, y + 6, 4, 1);
      } else if (isSanctum && n % 5 === 0) {
        // Subtle purple arcane rune seam on Sanctum stone
        ctx.fillStyle = 'rgba(192, 132, 252, 0.52)';
        ctx.fillRect(gx + 3, y + 5, 5, 1);
      }
    }

    if (style === 'brick_toxic' || style === 'rock') {
      for (let mx = x + 3; mx < x + w - 8; mx += 11) {
        const n = hash2d(mx, y + 7);
        if (n % 2 === 0) {
          ctx.fillStyle = '#17594e';
          ctx.fillRect(mx, y - 1, 6, 2);
          ctx.fillStyle = '#2fa886';
          ctx.fillRect(mx + 1, y - 1, 3, 1);
          if (n % 6 === 0 && h > 20) {
            ctx.fillStyle = '#1b6b5c';
            ctx.fillRect(mx + 2, y + 1, 2, 5);
          }
        }
      }
    }
  }
}

function drawArenaRuneSeal(
  ctx: CanvasRenderingContext2D,
  seal: SolidBlock,
  elapsed: number,
  isPurpleSanctum: boolean,
): void {
  drawSolidBlock(ctx, seal);
  const pulse = 0.6 + Math.sin(elapsed * 5.0) * 0.35;
  const outer = isPurpleSanctum
    ? `rgba(168, 85, 247, ${0.72 * pulse})`
    : `rgba(117, 245, 255, ${0.48 * pulse})`;
  const inner = isPurpleSanctum
    ? `rgba(243, 232, 255, ${0.88 * pulse})`
    : `rgba(255, 245, 214, ${0.68 * pulse})`;

  if (isPurpleSanctum) {
    ctx.fillStyle = `rgba(139, 92, 246, ${0.28 * pulse})`;
    ctx.fillRect(seal.x - 4, seal.y, seal.w + 8, seal.h);
  }
  for (let ry = seal.y + 18; ry < seal.y + seal.h - 20; ry += 26) {
    ctx.fillStyle = outer;
    ctx.fillRect(seal.x + 6, ry, seal.w - 12, 11);
    ctx.fillStyle = inner;
    ctx.fillRect(seal.x + 9, ry + 3, Math.max(4, seal.w - 18), 5);
  }
}

function drawRestShrine(
  ctx: CanvasRenderingContext2D,
  shrine: RestShrine,
  elapsed: number,
  isActiveCheckpoint: boolean,
  isNearby: boolean,
): void {
  const x = Math.round(shrine.x);
  const y = Math.round(shrine.y);
  const pulse = 0.72 + Math.sin(elapsed * 4.2 + x * 0.03) * 0.28;
  const bob = Math.round(Math.sin(elapsed * 3.1) * 2);

  // Smooth radial healing aura behind shrine
  drawRadialLightHalo(
    ctx,
    x,
    y - 24,
    isActiveCheckpoint ? 46 : 38,
    '110, 255, 236',
    (isActiveCheckpoint ? 0.28 : 0.2) * pulse,
    '45, 212, 191',
    0.1 * pulse,
  );

  // Stepped carved stone altar pedestal
  ctx.fillStyle = '#091520';
  ctx.fillRect(x - 16, y - 5, 32, 5);
  ctx.fillRect(x - 12, y - 10, 24, 5);
  ctx.fillStyle = '#274f66';
  ctx.fillRect(x - 15, y - 5, 30, 2);
  ctx.fillRect(x - 11, y - 10, 22, 2);

  // Carved Gothic obelisk / monolith behind floating healing crystal
  ctx.fillStyle = '#122636';
  ctx.fillRect(x - 8, y - 34, 16, 24);
  ctx.fillStyle = '#2c5b73';
  ctx.fillRect(x - 7, y - 34, 4, 24);
  ctx.fillStyle = '#4a8ea6';
  ctx.fillRect(x - 6, y - 37, 12, 3);
  ctx.fillRect(x - 3, y - 41, 6, 4);

  // Glowing cyan-emerald crystal core
  ctx.fillStyle = '#14b8a6';
  ctx.fillRect(x - 4, y - 28 + bob, 8, 12);
  ctx.fillStyle = '#5eead4';
  ctx.fillRect(x - 3, y - 26 + bob, 6, 8);
  ctx.fillStyle = '#f0fdfa';
  ctx.fillRect(x - 1, y - 25 + bob, 2, 5);

  // Rising pixel healing sparkles
  for (let i = 0; i < 4; i++) {
    const sy = y - 12 - ((Math.floor(elapsed * 22 + i * 11) % 34));
    const sx = x - 10 + ((i * 7 + Math.floor(elapsed * 3)) % 20);
    ctx.fillStyle = i % 2 === 0 ? '#5eead4' : '#ccfbf1';
    ctx.fillRect(sx, sy, 2, 2);
  }

  // Clean in-world "[E] HEAL" prompt badge when player stands near shrine
  if (isNearby) {
    const py = y - 56 + bob;
    ctx.fillStyle = 'rgba(6, 16, 26, 0.88)';
    ctx.fillRect(x - 21, py, 42, 13);
    ctx.strokeStyle = '#5eead4';
    ctx.lineWidth = 1;
    ctx.strokeRect(x - 20.5, py + 0.5, 41, 12);
    ctx.fillStyle = '#ccfbf1';
    ctx.font = 'bold 7px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('[E] REST', x, py + 9);
    ctx.textAlign = 'left';
  }
}

function drawZone2CheckpointBrazier(
  ctx: CanvasRenderingContext2D,
  xRaw: number,
  yRaw: number,
  elapsed: number,
  lit: boolean,
): void {
  const x = Math.round(xRaw);
  const y = Math.round(yRaw);
  const flick = 0.78 + Math.sin(elapsed * 10.2) * 0.22;

  // Warm radial bonfire aura when checkpoint is lit
  if (lit) {
    drawRadialLightHalo(ctx, x, y - 26, 52, '253, 224, 71', 0.3 * flick, '245, 158, 11', 0.12 * flick);
  }

  // Stepped stone sanctuary base
  ctx.fillStyle = '#091119';
  ctx.fillRect(x - 16, y - 4, 32, 4);
  ctx.fillRect(x - 12, y - 9, 24, 5);
  ctx.fillStyle = '#2d4b5e';
  ctx.fillRect(x - 15, y - 4, 30, 2);
  ctx.fillRect(x - 11, y - 9, 22, 2);

  // Carved iron tripod & firebowl
  ctx.fillStyle = '#151c28';
  ctx.fillRect(x - 8, y - 16, 16, 7);
  ctx.fillStyle = '#3c4c63';
  ctx.fillRect(x - 11, y - 20, 22, 4);
  ctx.fillStyle = '#647b99';
  ctx.fillRect(x - 10, y - 20, 20, 1);

  // Embedded ceremonial checkpoint sword hilt rising through the brazier
  ctx.fillStyle = '#94a3b8';
  ctx.fillRect(x - 1, y - 35, 2, 16);
  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(x - 5, y - 31, 10, 2);
  ctx.fillStyle = '#f59e0b';
  ctx.fillRect(x - 2, y - 37, 4, 2);

  if (lit) {
    const flameH = Math.round(13 + Math.sin(elapsed * 14) * 3);
    // Outer orange bonfire tongue
    ctx.fillStyle = '#f97316';
    ctx.fillRect(x - 7, y - 20 - flameH + 2, 14, flameH - 1);
    ctx.fillRect(x - 5, y - 20 - flameH - 2, 10, 5);
    // Mid golden-amber core
    ctx.fillStyle = '#fbbf24';
    ctx.fillRect(x - 5, y - 20 - flameH + 4, 10, Math.max(4, flameH - 4));
    ctx.fillRect(x - 3, y - 20 - flameH, 6, 5);
    // Bright white-gold center
    ctx.fillStyle = '#fef9c3';
    ctx.fillRect(x - 2, y - 20 - Math.max(4, flameH - 6), 4, Math.max(4, flameH - 7));

    // Rising golden checkpoint embers
    for (let i = 0; i < 5; i++) {
      const sy = y - 22 - ((Math.floor(elapsed * 26 + i * 9) % 34));
      const sx = x - 8 + ((i * 5 + Math.floor(elapsed * 6)) % 17);
      ctx.fillStyle = i % 2 === 0 ? '#fde047' : '#fb923c';
      ctx.fillRect(sx, sy, 2, 2);
    }
  } else {
    // Dim unlit ash & faint ember bed before unlocking
    ctx.fillStyle = '#1f2937';
    ctx.fillRect(x - 7, y - 22, 14, 3);
    ctx.fillStyle = '#7c2d12';
    ctx.fillRect(x - 4, y - 21, 8, 2);
  }
}

function drawZone1ReturnArchway(
  ctx: CanvasRenderingContext2D,
  xRaw: number,
  yRaw: number,
  elapsed: number,
  isNearby: boolean,
): void {
  const x = Math.round(xRaw);
  const y = Math.round(yRaw);
  const pulse = 0.72 + Math.sin(elapsed * 3.8) * 0.28;
  const bob = Math.round(Math.sin(elapsed * 3.0) * 2);

  // Smooth radial warm twilight glow radiating back toward Zone 1 Dragon Arena
  drawRadialLightHalo(ctx, x, y - 34, 44, '251, 146, 60', 0.22 * pulse, '249, 115, 22', 0.09 * pulse);

  // Twin carved Gothic pillars flanking the archway
  ctx.fillStyle = '#080e16';
  ctx.fillRect(x - 22, y - 54, 10, 54);
  ctx.fillRect(x + 12, y - 54, 10, 54);
  ctx.fillStyle = '#203647';
  ctx.fillRect(x - 20, y - 52, 6, 52);
  ctx.fillRect(x + 14, y - 52, 6, 52);
  ctx.fillStyle = '#385c73';
  ctx.fillRect(x - 20, y - 52, 2, 50);
  ctx.fillRect(x + 14, y - 52, 2, 50);

  // Pointed stone arch lintel & dragon-horn crest
  ctx.fillStyle = '#080e16';
  ctx.fillRect(x - 24, y - 62, 48, 10);
  ctx.fillRect(x - 16, y - 68, 32, 6);
  ctx.fillStyle = '#264154';
  ctx.fillRect(x - 22, y - 60, 44, 6);
  ctx.fillRect(x - 14, y - 66, 28, 6);
  ctx.fillStyle = '#47728c';
  ctx.fillRect(x - 22, y - 60, 44, 2);

  // Carved crimson-amber Wyvern keystone sigil in center of arch
  ctx.fillStyle = `rgba(251, 146, 60, ${0.88 * pulse})`;
  ctx.fillRect(x - 4, y - 60, 8, 5);
  ctx.fillStyle = '#fef08a';
  ctx.fillRect(x - 2, y - 59, 4, 3);

  // Twin flickering iron sconces on the stone pillars
  const sconceH = Math.round(4 + Math.sin(elapsed * 13) * 1.5);
  for (const sx of [x - 14, x + 14]) {
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(sx - 2, y - 36, 4, 4);
    ctx.fillStyle = '#f97316';
    ctx.fillRect(sx - 2, y - 36 - sconceH, 4, sconceH);
    ctx.fillStyle = '#fef08a';
    ctx.fillRect(sx - 1, y - 35 - Math.max(2, sconceH - 2), 2, Math.max(2, sconceH - 2));
  }

  // Carved directional chevron pointing West toward Zone 1
  ctx.fillStyle = `rgba(253, 186, 116, ${0.75 * pulse})`;
  ctx.fillRect(x - 7, y - 30, 3, 2);
  ctx.fillRect(x - 5, y - 32, 2, 2);
  ctx.fillRect(x - 5, y - 28, 2, 2);
  ctx.fillRect(x - 3, y - 30, 9, 2);

  // Clean in-world "[E] ZONE 1" badge when player stands near the Return Archway
  if (isNearby) {
    const py = y - 82 + bob;
    ctx.fillStyle = 'rgba(20, 10, 18, 0.92)';
    ctx.fillRect(x - 28, py, 56, 13);
    ctx.strokeStyle = '#fb923c';
    ctx.lineWidth = 1;
    ctx.strokeRect(x - 27.5, py + 0.5, 55, 12);
    ctx.fillStyle = '#ffedd5';
    ctx.font = 'bold 7px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('[E] ZONE 1', x, py + 9);
    ctx.textAlign = 'left';
  }
}

function drawSanctumAscentGate(
  ctx: CanvasRenderingContext2D,
  xRaw: number,
  yRaw: number,
  elapsed: number,
  isOpen: boolean,
  isNearby: boolean,
): void {
  const x = Math.round(xRaw);
  const y = Math.round(yRaw);
  const pulse = 0.75 + Math.sin(elapsed * 4.5) * 0.25;
  const bob = Math.round(Math.sin(elapsed * 3.2) * 2);

  // Smooth radial celestial halo when NightBorne is defeated and the Ascent Gate to Heaven opens
  if (isOpen) {
    drawRadialLightHalo(ctx, x, y - 58, 86, '254, 240, 138', 0.28 * pulse, '251, 191, 36', 0.12 * pulse);
    drawRadialLightHalo(ctx, x, y - 56, 52, '103, 232, 249', 0.16 * pulse, '56, 189, 248', 0.06 * pulse);
  }

  // Stepped obsidian-gold Sanctum altar dais
  ctx.fillStyle = '#090414';
  ctx.fillRect(x - 36, y - 5, 72, 5);
  ctx.fillRect(x - 30, y - 10, 60, 5);
  ctx.fillStyle = isOpen ? '#b45309' : '#2e1654';
  ctx.fillRect(x - 34, y - 5, 68, 2);
  ctx.fillRect(x - 28, y - 10, 56, 2);

  // Twin monumental Gothic obsidian-and-gold pillars
  ctx.fillStyle = '#0b0517';
  ctx.fillRect(x - 32, y - 102, 12, 92);
  ctx.fillRect(x + 20, y - 102, 12, 92);
  ctx.fillStyle = '#241145';
  ctx.fillRect(x - 30, y - 100, 8, 90);
  ctx.fillRect(x + 22, y - 100, 8, 90);
  ctx.fillStyle = isOpen ? '#fbbf24' : '#6d3bb8';
  ctx.fillRect(x - 29, y - 98, 2, 86);
  ctx.fillRect(x + 23, y - 98, 2, 86);

  // Pointed Celestial Arch Crown
  ctx.fillStyle = '#0b0517';
  ctx.fillRect(x - 34, y - 112, 68, 12);
  ctx.fillRect(x - 24, y - 120, 48, 8);
  ctx.fillRect(x - 14, y - 126, 28, 6);
  ctx.fillStyle = '#2d1654';
  ctx.fillRect(x - 32, y - 110, 64, 8);
  ctx.fillRect(x - 22, y - 118, 44, 8);
  ctx.fillRect(x - 12, y - 124, 24, 6);
  ctx.fillStyle = isOpen ? '#fcd34d' : '#7e22ce';
  ctx.fillRect(x - 30, y - 110, 60, 2);
  ctx.fillRect(x - 10, y - 122, 20, 2);

  // Winged Dragon Crest Keystone at apex of arch
  ctx.fillStyle = isOpen ? '#fef08a' : '#4c1d95';
  ctx.fillRect(x - 8, y - 116, 16, 6);
  ctx.fillStyle = isOpen ? '#f97316' : '#3b0764';
  ctx.fillRect(x - 4, y - 115, 8, 4);

  if (isOpen) {
    // Blazing Heavenly Ascent Portal Aperture (golden-ivory core with ascending light rays)
    ctx.fillStyle = '#78350f';
    ctx.fillRect(x - 20, y - 100, 40, 90);
    ctx.fillStyle = `rgba(245, 158, 11, ${0.85 * pulse})`;
    ctx.fillRect(x - 18, y - 98, 36, 88);
    ctx.fillStyle = `rgba(253, 224, 71, ${0.9 * pulse})`;
    ctx.fillRect(x - 12, y - 94, 24, 84);
    ctx.fillStyle = '#fffbeb';
    ctx.fillRect(x - 6, y - 90, 12, 80);

    // Rising celestial light motes & golden ascension streaks
    for (let i = 0; i < 8; i++) {
      const my = y - 12 - ((Math.floor(elapsed * 44 + i * 13) % 86));
      const mx = x - 16 + ((i * 9 + Math.floor(elapsed * 8)) % 32);
      ctx.fillStyle = i % 3 === 0 ? '#67e8f9' : '#fef9c3';
      ctx.fillRect(mx, my, 2, i % 2 === 0 ? 5 : 3);
    }

    // Twin blazing golden checkpoint braziers flanking the open gate
    const flameH = Math.round(7 + Math.sin(elapsed * 14) * 2);
    for (const bx of [x - 26, x + 26]) {
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(bx - 4, y - 62, 8, 4);
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(bx - 3, y - 62 - flameH, 6, flameH);
      ctx.fillStyle = '#fef9c3';
      ctx.fillRect(bx - 1, y - 61 - Math.max(3, flameH - 3), 2, Math.max(3, flameH - 3));
    }

    // Crisp in-world "[E] ASCEND" badge when Warrior approaches the open Ascent Gate
    if (isNearby) {
      const py = y - 140 + bob;
      ctx.fillStyle = 'rgba(18, 10, 28, 0.94)';
      ctx.fillRect(x - 36, py, 72, 14);
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 1;
      ctx.strokeRect(x - 35.5, py + 0.5, 71, 13);
      ctx.fillStyle = '#fef08a';
      ctx.font = 'bold 7px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('[E] ASCEND', x, py + 10);
      ctx.textAlign = 'left';
    }
  } else {
    // Sealed dark obsidian gateway while NightBorne still lives
    ctx.fillStyle = '#070310';
    ctx.fillRect(x - 20, y - 100, 40, 90);
    ctx.fillStyle = '#1b0d33';
    for (let gy = y - 92; gy < y - 14; gy += 14) {
      ctx.fillRect(x - 16, gy, 32, 2);
    }
    ctx.fillStyle = 'rgba(168, 85, 247, 0.45)';
    ctx.fillRect(x - 2, y - 92, 4, 78);
    ctx.fillRect(x - 12, y - 56, 24, 4);
  }
}

function drawDungeonPlatform(
  ctx: CanvasRenderingContext2D,
  plat: DungeonPlatform,
  elapsed: number,
): void {
  const { x, y, w, kind } = plat;

  if (kind === 'rope_bridge') {
    const segW = 12;
    const count = Math.max(2, Math.floor(w / segW));
    const sway = Math.sin(elapsed * 1.4 + x * 0.01) * 0.8;

    ctx.fillStyle = '#291b16';
    ctx.fillRect(x, y - 18, 5, 22);
    ctx.fillRect(x + w - 5, y - 18, 5, 22);
    ctx.fillStyle = '#5c3c2b';
    ctx.fillRect(x + 1, y - 17, 2, 20);
    ctx.fillRect(x + w - 4, y - 17, 2, 20);

    for (let i = 0; i <= count; i++) {
      const px = x + Math.round((i * (w - segW)) / count);
      const sag = Math.round(getBridgeSagAt(plat, px + segW * 0.5) + sway * Math.sin((i / count) * Math.PI));
      const py = y + sag;

      ctx.fillStyle = '#1c120e';
      ctx.fillRect(px, py + 2, segW - 1, 5);
      ctx.fillStyle = '#6b4530';
      ctx.fillRect(px, py, segW - 1, 4);
      ctx.fillStyle = '#9e6c4a';
      ctx.fillRect(px + 1, py, segW - 3, 1);

      const railY = y - 14 + Math.round(sag * 0.7);
      ctx.fillStyle = '#56788c';
      ctx.fillRect(px + 2, railY, 4, 2);
      ctx.fillStyle = '#8ab2c4';
      ctx.fillRect(px + 3, railY, 2, 1);
      if (i % 3 === 0) {
        ctx.fillStyle = '#365263';
        ctx.fillRect(px + 4, railY + 2, 1, Math.max(2, py - railY - 2));
      }
    }
    return;
  }

  if (kind === 'wood_scaffold' || kind === 'wood_plank') {
    if (kind === 'wood_scaffold' && w >= 60) {
      ctx.fillStyle = '#241611';
      ctx.fillRect(x + 8, y + 6, 4, 22);
      ctx.fillRect(x + w - 12, y + 6, 4, 22);
      ctx.fillStyle = '#4f3324';
      ctx.fillRect(x + 9, y + 6, 1, 22);
      ctx.fillRect(x + w - 11, y + 6, 1, 22);
      ctx.fillStyle = '#3b241a';
      ctx.fillRect(x + 12, y + 7, 5, 3);
      ctx.fillRect(x + 12, y + 10, 3, 3);
      ctx.fillRect(x + w - 17, y + 7, 5, 3);
      ctx.fillRect(x + w - 15, y + 10, 3, 3);
    }

    ctx.fillStyle = '#1c110d';
    ctx.fillRect(x, y + 2, w, 6);
    ctx.fillStyle = '#66412d';
    ctx.fillRect(x, y, w, 5);
    ctx.fillStyle = '#996747';
    for (let px = x + 1; px < x + w - 4; px += 12) {
      const pw = Math.min(10, x + w - px - 1);
      ctx.fillRect(px, y, pw, 2);
      ctx.fillStyle = '#241510';
      ctx.fillRect(px + pw, y, 1, 5);
      ctx.fillStyle = '#996747';
    }
    return;
  }

  const isObs = kind === 'obsidian_bridge';
  const isSanc = kind === 'sanctum_ledge';

  ctx.fillStyle = isSanc ? '#0a0514' : isObs ? '#0d0506' : '#04080d';
  ctx.fillRect(x, y + 4, w, 10);
  ctx.fillStyle = isSanc ? '#321a5e' : isObs ? '#421d1a' : '#183649';
  ctx.fillRect(x, y, w, 8);
  ctx.fillStyle = isSanc ? '#6d3bb8' : isObs ? '#7d392d' : '#346a82';
  ctx.fillRect(x, y, w, 2);
  ctx.fillStyle = isSanc ? '#c084fc' : isObs ? '#d97742' : '#5ea2b8';
  for (let gx = x + 2; gx < x + w - 6; gx += 14) {
    ctx.fillRect(gx, y, 7, 1);
  }
  ctx.fillStyle = '#06080f';
  for (let bx = x + 12; bx < x + w; bx += 14) {
    ctx.fillRect(bx, y + 1, 1, 7);
  }
  for (let rx = x + 4; rx < x + w - 6; rx += 10) {
    const drop = hash2d(rx, y) % 3 === 0 ? 4 : 2;
    ctx.fillStyle = '#04060b';
    ctx.fillRect(rx, y + 14, 6, drop);
  }
  if (!isObs && !isSanc) {
    ctx.fillStyle = '#238268';
    for (let mx = x + 5; mx < x + w - 8; mx += 18) {
      ctx.fillRect(mx, y - 1, 5, 2);
    }
  }
}

function drawClimbable(
  ctx: CanvasRenderingContext2D,
  c: Climbable,
  elapsed: number,
  extraSway = 0,
): void {
  if (c.kind === 'ladder') {
    ctx.fillStyle = '#0c1620';
    ctx.fillRect(c.x - 7, c.y, 4, c.h);
    ctx.fillRect(c.x + 3, c.y, 4, c.h);
    ctx.fillStyle = '#785038';
    ctx.fillRect(c.x - 6, c.y, 2, c.h);
    ctx.fillRect(c.x + 4, c.y, 2, c.h);

    for (let ry = c.y + 6; ry < c.y + c.h - 4; ry += 9) {
      ctx.fillStyle = '#241711';
      ctx.fillRect(c.x - 5, ry + 1, 10, 2);
      ctx.fillStyle = '#9c6c4c';
      ctx.fillRect(c.x - 5, ry, 10, 2);
      ctx.fillStyle = '#cfa078';
      ctx.fillRect(c.x - 4, ry, 8, 1);
    }
    return;
  }

  const baseSway = Math.sin(elapsed * 1.2 + c.x * 0.05) * 1.1;
  const totalLinks = Math.max(1, Math.ceil(c.h / 7));
  for (let i = 0; i * 7 < c.h; i++) {
    const ry = c.y + i * 7;
    const t = i / totalLinks;
    // Pendulum curve: pinned at top ceiling (t=0), swings widest toward middle/bottom
    const swayAmt = baseSway * Math.min(1, i / 18) + extraSway * Math.sin(Math.min(1, t) * Math.PI * 0.85);
    const rx = Math.round(c.x + swayAmt);
    if (i % 2 === 0) {
      ctx.fillStyle = '#0a141c';
      ctx.fillRect(rx - 3, ry - 1, 6, 8);
      ctx.fillStyle = '#4e7085';
      ctx.fillRect(rx - 2, ry, 4, 6);
      ctx.fillStyle = '#85acc2';
      ctx.fillRect(rx - 2, ry, 1, 5);
      ctx.fillStyle = '#0a1620';
      ctx.fillRect(rx - 1, ry + 1, 2, 4);
    } else {
      ctx.fillStyle = '#0a141c';
      ctx.fillRect(rx - 2, ry - 1, 4, 8);
      ctx.fillStyle = '#769cb3';
      ctx.fillRect(rx - 1, ry - 1, 2, 7);
      ctx.fillStyle = '#a8cde0';
      ctx.fillRect(rx - 1, ry, 1, 4);
    }
  }
}

function drawChainElevator(ctx: CanvasRenderingContext2D, el: ActiveElevatorState): void {
  const cxLeft = el.x + 12;
  const cxRight = el.x + el.w - 12;
  const iy = Math.round(el.y);

  for (const chainX of [cxLeft, cxRight]) {
    for (let cyLink = el.minY - 56; cyLink < iy; cyLink += 6) {
      ctx.fillStyle = '#12212e';
      ctx.fillRect(chainX - 2, cyLink, 5, 5);
      ctx.fillStyle = '#496b80';
      ctx.fillRect(chainX - 1, cyLink, 3, 4);
      ctx.fillStyle = '#89b0c7';
      ctx.fillRect(chainX, cyLink, 1, 3);
    }
    ctx.fillStyle = '#0d1b26';
    ctx.fillRect(chainX - 7, el.minY - 64, 14, 12);
    ctx.fillStyle = '#36586e';
    ctx.fillRect(chainX - 5, el.minY - 62, 10, 8);
    ctx.fillStyle = '#6e9ab3';
    ctx.fillRect(chainX - 3, el.minY - 60, 6, 4);
  }

  ctx.fillStyle = '#0a1520';
  ctx.fillRect(el.x, iy, el.w, 13);
  ctx.fillStyle = '#63402d';
  ctx.fillRect(el.x + 3, iy + 2, el.w - 6, 7);
  ctx.fillStyle = '#8c5d41';
  ctx.fillRect(el.x + 3, iy + 2, el.w - 6, 2);
  ctx.fillStyle = '#4b738c';
  ctx.fillRect(el.x, iy, el.w, 2);
  ctx.fillRect(el.x, iy + 10, el.w, 3);
  ctx.fillStyle = '#54f5dc';
  ctx.fillRect(el.x + 4, iy + 4, 3, 3);
  ctx.fillRect(el.x + el.w - 7, iy + 4, 3, 3);
}

function drawDungeonProp(
  ctx: CanvasRenderingContext2D,
  prop: DungeonProp,
  elapsed: number,
  extraSway = 0,
): void {
  const x = Math.round(prop.x);
  const y = Math.round(prop.y);

  if (prop.kind === 'torch') {
    const flick = Math.floor(elapsed * 12 + x) % 3;
    ctx.fillStyle = '#1b2b38';
    ctx.fillRect(x - 3, y + 1, 6, 2);
    ctx.fillRect(x - 1, y, 2, 13);
    ctx.fillStyle = '#476175';
    ctx.fillRect(x - 2, y + 1, 4, 1);
    ctx.fillStyle = '#ea580c';
    ctx.fillRect(x - 3, y - 5 - flick, 6, 6 + flick);
    ctx.fillStyle = '#facc15';
    ctx.fillRect(x - 2, y - 4 - Math.min(1, flick), 4, 4);
    ctx.fillStyle = '#fef9c3';
    ctx.fillRect(x - 1, y - 3, 2, 2);
    return;
  }

  if (
    prop.kind === 'lantern_cyan' ||
    prop.kind === 'lantern_green' ||
    prop.kind === 'lantern_amber' ||
    prop.kind === 'lantern_purple'
  ) {
    const sway = Math.round(Math.sin(elapsed * 2.0 + x * 0.03) * 1.4);
    ctx.fillStyle = '#334d5e';
    ctx.fillRect(x, y - 18, 1, 18);
    ctx.fillStyle = '#101f2b';
    ctx.fillRect(x - 5 + sway, y, 11, 2);
    ctx.fillRect(x - 4 + sway, y + 2, 9, 10);
    ctx.fillRect(x - 5 + sway, y + 11, 11, 2);
    ctx.fillStyle = '#3d6075';
    ctx.fillRect(x - 4 + sway, y, 9, 1);

    const outer =
      prop.kind === 'lantern_green'
        ? '#86fa3c'
        : prop.kind === 'lantern_amber'
          ? '#fb923c'
          : prop.kind === 'lantern_purple'
            ? '#c084fc'
            : '#4ff5dc';
    const core =
      prop.kind === 'lantern_green'
        ? '#ebffbe'
        : prop.kind === 'lantern_amber'
          ? '#fef08a'
          : prop.kind === 'lantern_purple'
            ? '#f5d0fe'
            : '#e0fffb';
    ctx.fillStyle = outer;
    ctx.fillRect(x - 2 + sway, y + 3, 5, 7);
    ctx.fillStyle = core;
    ctx.fillRect(x - 1 + sway, y + 4, 3, 4);
    return;
  }

  if (prop.kind === 'rune_pillar') {
    const h = prop.h ?? 116;
    const pulse = 0.65 + Math.sin(elapsed * 3.1 + x * 0.05) * 0.35;
    // Tall Sanctum carved obsidian-violet rune monolith
    ctx.fillStyle = '#0e071c';
    ctx.fillRect(x, y, 20, h);
    ctx.fillStyle = '#2b1652';
    ctx.fillRect(x + 2, y + 2, 16, h - 4);
    ctx.fillStyle = '#4c268a';
    ctx.fillRect(x + 2, y + 2, 4, h - 4);
    // Moulded cap & base
    ctx.fillStyle = '#5e32a8';
    ctx.fillRect(x - 2, y, 24, 5);
    ctx.fillRect(x - 3, y + h - 6, 26, 6);
    // Glowing vertical purple runes
    ctx.fillStyle = `rgba(192, 132, 252, ${0.88 * pulse})`;
    for (let ry = y + 14; ry < y + h - 18; ry += 16) {
      ctx.fillRect(x + 8, ry, 4, 8);
      ctx.fillStyle = `rgba(245, 208, 254, ${0.9 * pulse})`;
      ctx.fillRect(x + 9, ry + 2, 2, 4);
      ctx.fillStyle = `rgba(192, 132, 252, ${0.88 * pulse})`;
    }
    return;
  }

  if (prop.kind === 'lava_vent') {
    const pulse = 0.7 + Math.sin(elapsed * 6.5 + x) * 0.3;
    ctx.fillStyle = '#1f0c0e';
    ctx.fillRect(x - 10, y - 4, 20, 8);
    ctx.fillStyle = `rgba(249, 115, 22, ${0.9 * pulse})`;
    ctx.fillRect(x - 7, y - 2, 14, 4);
    ctx.fillStyle = '#fef08a';
    ctx.fillRect(x - 4, y - 1, 8, 2);
    // Rising embers
    for (let i = 0; i < 3; i++) {
      const ey = y - 6 - ((Math.floor(elapsed * 32 + i * 13 + x) % 28));
      const ex = x - 5 + ((i * 5 + Math.floor(elapsed * 5)) % 10);
      ctx.fillStyle = i === 0 ? '#fef08a' : '#fb923c';
      ctx.fillRect(ex, ey, 2, 2);
    }
    return;
  }

  if (prop.kind === 'barred_window') {
    const w = prop.w ?? 28;
    const h = prop.h ?? 36;
    const archH = 10;
    const mid = x + Math.floor(w / 2);

    ctx.fillStyle = '#1b3b4d';
    ctx.fillRect(x, y + archH, w, h - archH);
    for (let r = 0; r < archH; r++) {
      const hs = Math.max(2, Math.round(Math.pow(r / archH, 0.72) * (w / 2)));
      ctx.fillStyle = '#1b3b4d';
      ctx.fillRect(mid - hs, y + r, hs * 2, 1);
      if (hs > 3) {
        ctx.fillStyle = '#061018';
        ctx.fillRect(mid - hs + 2, y + r + 1, (hs - 2) * 2, 1);
      }
    }
    ctx.fillStyle = '#050c14';
    ctx.fillRect(x + 3, y + archH, w - 6, h - archH - 3);
    ctx.fillStyle = '#194d5e';
    ctx.fillRect(x + 5, y + archH + 1, w - 10, Math.floor((h - archH - 6) * 0.72));
    ctx.fillStyle = '#297285';
    ctx.fillRect(x + 7, y + archH + 2, w - 14, Math.floor((h - archH - 10) * 0.42));

    ctx.fillStyle = '#0a1620';
    for (let bx = x + 6; bx < x + w - 4; bx += 5) {
      ctx.fillRect(bx, y + 3, 2, h - 6);
      ctx.fillStyle = '#33596e';
      ctx.fillRect(bx, y + 4, 1, h - 8);
      ctx.fillStyle = '#0a1620';
    }
    ctx.fillRect(x + 3, y + Math.floor(h * 0.52), w - 6, 2);
    ctx.fillStyle = '#2e5d73';
    ctx.fillRect(x - 2, y + h - 2, w + 4, 3);
    return;
  }

  if (prop.kind === 'sewer_pipe') {
    const w = prop.w ?? 88;
    const h = prop.h ?? 18;
    ctx.fillStyle = '#241410';
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = '#573224';
    ctx.fillRect(x, y + 2, w, h - 5);
    ctx.fillStyle = '#824d36';
    ctx.fillRect(x, y + 3, w, 3);
    ctx.fillStyle = '#a86b4c';
    ctx.fillRect(x + 4, y + 4, w - 12, 1);

    for (const fx of [x + 8, x + Math.floor(w * 0.5), x + w - 16]) {
      ctx.fillStyle = '#361e16';
      ctx.fillRect(fx, y - 2, 6, h + 4);
      ctx.fillStyle = '#6e402e';
      ctx.fillRect(fx + 1, y - 1, 2, h + 2);
    }

    ctx.fillStyle = '#120a08';
    ctx.fillRect(x + w - 3, y + 2, 4, h - 4);
    const dripY = y + h + (Math.floor(elapsed * 32 + x) % 34);
    ctx.fillStyle = '#8ef527';
    ctx.fillRect(x + w - 3, y + h - 4, 4, 4);
    ctx.fillRect(x + w - 2, dripY, 2, 5);
    ctx.fillStyle = '#d4ff6b';
    ctx.fillRect(x + w - 2, dripY, 1, 2);
    return;
  }

  if (prop.kind === 'hanging_cage') {
    const chainH = prop.h ?? 44;
    const sway = Math.round(Math.sin(elapsed * 1.1 + x * 0.04) * 1.2);
    ctx.fillStyle = '#2d4759';
    for (let cy = y - chainH; cy < y; cy += 6) {
      ctx.fillRect(x, cy, 2, 4);
    }
    const cx0 = x - 8 + sway;
    ctx.fillStyle = '#0d1a24';
    ctx.fillRect(cx0, y, 16, 22);
    ctx.fillStyle = '#315063';
    ctx.fillRect(cx0 - 1, y, 18, 2);
    ctx.fillRect(cx0 - 1, y + 20, 18, 2);
    ctx.fillRect(cx0, y + 9, 16, 2);
    for (let bx = cx0; bx <= cx0 + 14; bx += 4) {
      ctx.fillRect(bx, y, 2, 22);
    }
    return;
  }

  if (prop.kind === 'cobweb') {
    ctx.fillStyle = 'rgba(130, 178, 196, 0.42)';
    ctx.fillRect(x, y, 16, 1);
    ctx.fillRect(x, y, 1, 16);
    for (let i = 0; i < 14; i++) {
      ctx.fillRect(x + i, y + Math.floor(i * 0.85), 1, 1);
    }
    ctx.fillRect(x + 4, y + 1, 1, 4);
    ctx.fillRect(x + 1, y + 4, 4, 1);
    ctx.fillRect(x + 8, y + 1, 1, 7);
    ctx.fillRect(x + 1, y + 8, 7, 1);
    return;
  }

  if (prop.kind === 'barrels') {
    ctx.fillStyle = '#291911';
    ctx.fillRect(x, y, 13, 14);
    ctx.fillRect(x + 14, y + 2, 11, 12);
    ctx.fillStyle = '#633f2b';
    ctx.fillRect(x + 2, y + 2, 9, 10);
    ctx.fillRect(x + 16, y + 4, 7, 8);
    ctx.fillStyle = '#8a5a3d';
    ctx.fillRect(x + 3, y + 2, 3, 10);
    ctx.fillRect(x + 17, y + 4, 2, 8);
    ctx.fillStyle = '#294457';
    ctx.fillRect(x, y + 3, 13, 2);
    ctx.fillRect(x, y + 9, 13, 2);
    ctx.fillRect(x + 14, y + 6, 11, 2);
    return;
  }

  if (prop.kind === 'spores') {
    const pulse = 0.65 + Math.sin(elapsed * 3.1 + x) * 0.35;
    ctx.fillStyle = '#154d3f';
    ctx.fillRect(x - 6, y, 12, 4);
    ctx.fillStyle = `rgba(94, 234, 212, ${pulse})`;
    ctx.fillRect(x - 4, y - 4, 3, 4);
    ctx.fillRect(x + 1, y - 6, 3, 6);
    ctx.fillStyle = `rgba(163, 247, 77, ${pulse})`;
    ctx.fillRect(x - 1, y - 3, 2, 3);
    return;
  }

  if (prop.kind === 'drip') {
    const dropOffset = (elapsed * 48 + x * 0.7) % 94;
    ctx.fillStyle = '#1f4254';
    ctx.fillRect(x - 2, y, 5, 6);
    ctx.fillStyle = '#67f0df';
    ctx.fillRect(x, Math.round(y + 6 + dropOffset), 1, 3);
    return;
  }

  if (prop.kind === 'hanging_chain_decor') {
    const h = prop.h ?? 96;
    const baseSway = Math.sin(elapsed * 1.4 + x * 0.07) * 0.9;
    ctx.fillStyle = '#1b3545';
    for (let cyLink = y; cyLink < y + h; cyLink += 6) {
      const t = (cyLink - y) / Math.max(1, h);
      const sx = Math.round(x + (baseSway + extraSway) * t);
      ctx.fillRect(sx, cyLink, 2, 4);
    }
    return;
  }

  if (prop.kind === 'overlook_brazier') {
    ctx.fillStyle = '#1a3345';
    ctx.fillRect(x - 8, y + 6, 16, 22);
    ctx.fillStyle = '#34617a';
    ctx.fillRect(x - 10, y + 4, 20, 4);
    const flicker = Math.floor(elapsed * 9 + x) % 2;
    ctx.fillStyle = '#2dd4bf';
    ctx.fillRect(x - 6, y - 4 - flicker, 12, 8 + flicker);
    ctx.fillStyle = '#ccfbf1';
    ctx.fillRect(x - 3, y - 2, 6, 5);
  }
}

function drawHazardPool(ctx: CanvasRenderingContext2D, pool: HazardPool, elapsed: number): void {
  const { x, y, w, h, kind } = pool;

  if (kind === 'poison') {
    // Bubbling radioactive neon-green Toxic Sludge
    ctx.fillStyle = '#144d1b';
    ctx.fillRect(x, y + 18, w, Math.max(4, h - 18));
    ctx.fillStyle = '#2d8f21';
    ctx.fillRect(x, y + 9, w, 12);
    ctx.fillStyle = '#6ad921';
    ctx.fillRect(x, y + 3, w, 8);
    ctx.fillStyle = '#a9ff38';
    ctx.fillRect(x, y, w, 4);

    ctx.fillStyle = '#e2ff85';
    for (let wx = x + 4; wx < x + w - 8; wx += 16) {
      const shift = Math.round(Math.sin(elapsed * 2.6 + wx * 0.08) * 2);
      ctx.fillRect(wx + shift, y, 7, 1);
      if ((wx * 7) % 19 < 6) {
        const bubbleY = Math.round(y + 1 - Math.abs(Math.sin(elapsed * 3.6 + wx)) * 5);
        ctx.fillRect(wx + 2, bubbleY, 2, 2);
      }
    }

    for (let vx = x + 14; vx < x + w - 22; vx += 38) {
      const floatY = Math.round((elapsed * 16 + vx) % 34);
      const alpha = Math.max(0, 0.3 * (1 - floatY / 34));
      ctx.fillStyle = `rgba(148, 252, 58, ${alpha})`;
      ctx.fillRect(vx, y - 4 - floatY, 14, 4);
    }
    return;
  }

  // Molten Volcanic Lava / Magma Pit
  ctx.fillStyle = '#5c1108';
  ctx.fillRect(x, y + 18, w, Math.max(4, h - 18));
  ctx.fillStyle = '#b91c1c';
  ctx.fillRect(x, y + 9, w, 12);
  ctx.fillStyle = '#f97316';
  ctx.fillRect(x, y + 3, w, 8);
  ctx.fillStyle = '#fde047';
  ctx.fillRect(x, y, w, 4);

  // Dark cooled volcanic crust rafts & incandescent magma bubbles
  for (let wx = x + 4; wx < x + w - 10; wx += 22) {
    const shift = Math.round(Math.sin(elapsed * 1.9 + wx * 0.06) * 3);
    ctx.fillStyle = '#3b0b08';
    ctx.fillRect(wx + shift, y + 1, 9, 2);
    ctx.fillStyle = '#fef9c3';
    ctx.fillRect(wx + shift + 10, y, 6, 1);
    if ((wx * 5) % 17 < 6) {
      const pop = Math.round(Math.abs(Math.sin(elapsed * 4.4 + wx)) * 6);
      ctx.fillStyle = '#fb923c';
      ctx.fillRect(wx + 4, y - pop, 2, 2);
    }
  }

  // Rising glowing lava embers
  for (let ex = x + 16; ex < x + w - 16; ex += 28) {
    const floatY = Math.round((elapsed * 26 + ex * 1.3) % 44);
    const drift = Math.round(Math.sin(elapsed * 3 + ex) * 3);
    const alpha = Math.max(0, 0.78 * (1 - floatY / 44));
    ctx.fillStyle = `rgba(253, 224, 71, ${alpha})`;
    ctx.fillRect(ex + drift, y - 3 - floatY, 2, 2);
  }
}

function drawRareHealPickup(
  ctx: CanvasRenderingContext2D,
  pickup: ActiveRarePickup,
  elapsed: number,
): void {
  const x = Math.round(pickup.x);
  const y = Math.round(pickup.y);
  const bob = Math.round(Math.sin(elapsed * 3.4 + x * 0.05) * 2);
  const pulse = 0.65 + Math.sin(elapsed * 5.2 + x) * 0.35;

  // Small weathered stone offering plinth
  ctx.fillStyle = '#090e16';
  ctx.fillRect(x - 10, y - 4, 20, 4);
  ctx.fillStyle = '#2a3c4f';
  ctx.fillRect(x - 8, y - 6, 16, 3);
  ctx.fillStyle = '#5a788f';
  ctx.fillRect(x - 7, y - 6, 14, 1);

  // Smooth radial crimson ruby aura halo
  drawRadialLightHalo(ctx, x, y - 18 + bob, 20, '251, 113, 133', 0.34 * pulse, '225, 29, 72', 0.14 * pulse);

  // Crisp 1px-outlined Crimson Blood Flask / Ancient Relic
  const fy = y - 24 + bob;
  ctx.fillStyle = '#140819';
  ctx.fillRect(x - 2, fy - 2, 4, 3); // stopper outline
  ctx.fillRect(x - 3, fy + 1, 6, 3); // neck outline
  ctx.fillRect(x - 6, fy + 4, 12, 10); // flask body outline
  ctx.fillRect(x - 4, fy + 14, 8, 1); // base outline

  // Antique gold filigree neck & stopper
  ctx.fillStyle = '#ffd25a';
  ctx.fillRect(x - 1, fy - 1, 2, 2);
  ctx.fillStyle = '#b45309';
  ctx.fillRect(x - 2, fy + 2, 4, 2);

  // Luminous Crimson Elixir Glass
  ctx.fillStyle = '#9f1239';
  ctx.fillRect(x - 5, fy + 5, 10, 8);
  ctx.fillStyle = '#e11d48';
  ctx.fillRect(x - 4, fy + 6, 8, 6);
  ctx.fillStyle = '#fb7185';
  ctx.fillRect(x - 3, fy + 6, 4, 4);
  ctx.fillStyle = '#fff1f2';
  ctx.fillRect(x - 3, fy + 6, 2, 2); // crisp glass specular glint

  // Rising tiny ruby motes
  for (let i = 0; i < 3; i++) {
    const my = y - 10 - Math.floor((elapsed * 22 + i * 9 + x) % 24);
    const mx = x - 6 + ((i * 6 + Math.floor(elapsed * 4)) % 12);
    ctx.fillStyle = i === 0 ? '#ffe4e6' : '#fb7185';
    ctx.fillRect(mx, my, 1, 1);
  }
}

function drawDungeonOpeningFrame(
  ctx: CanvasRenderingContext2D,
  op: DungeonOpening,
  elapsed: number,
): void {
  const pulse = 0.6 + Math.sin(elapsed * 2.6 + op.x * 0.02) * 0.25;
  const trimColor =
    op.biome === 'ramparts'
      ? '#38bdf8'
      : op.biome === 'catacombs'
        ? '#4ade80'
        : '#fb923c';
  const stoneDark = '#0b131d';
  const stoneMid = '#22384a';

  // Carved stone keystone jambs framing left and right edges of the wide opening
  ctx.fillStyle = stoneDark;
  ctx.fillRect(op.x - 10, op.y - 6, 12, op.h + 10);
  ctx.fillRect(op.x + op.w - 2, op.y - 6, 12, op.h + 10);
  ctx.fillStyle = stoneMid;
  ctx.fillRect(op.x - 8, op.y - 4, 4, op.h + 6);
  ctx.fillRect(op.x + op.w + 4, op.y - 4, 4, op.h + 6);

  // Subtle vertical shaft light beam so player immediately reads the open passage
  ctx.save();
  ctx.globalAlpha = 0.09 * pulse;
  ctx.fillStyle = trimColor;
  ctx.fillRect(op.x + 14, op.y - 44, op.w - 28, op.h + 88);
  ctx.restore();

  // Crisp pixel directional chevrons at the shaft lips (pointing UP, DOWN, or BOTH)
  const midX = Math.round(op.x + op.w * 0.5);
  ctx.save();
  ctx.globalAlpha = 0.55 * pulse;
  ctx.fillStyle = trimColor;
  if (op.direction === 'up' || op.direction === 'both') {
    const ay = op.y - 20;
    ctx.fillRect(midX - 1, ay, 2, 2);
    ctx.fillRect(midX - 3, ay + 2, 6, 2);
    ctx.fillRect(midX - 5, ay + 4, 2, 2);
    ctx.fillRect(midX + 3, ay + 4, 2, 2);
  }
  if (op.direction === 'down' || op.direction === 'both') {
    const ay = op.y + 22;
    ctx.fillRect(midX - 5, ay, 2, 2);
    ctx.fillRect(midX + 3, ay, 2, 2);
    ctx.fillRect(midX - 3, ay + 2, 6, 2);
    ctx.fillRect(midX - 1, ay + 4, 2, 2);
  }
  ctx.restore();
}

export function drawDungeonLootChests(
  ctx: CanvasRenderingContext2D,
  chests: ActiveLootChestState[],
  cx: number,
  cy: number,
  vw: number,
  vh: number,
  elapsed: number,
  nearChestId: string | null,
): void {
  for (const ch of chests) {
    if (!inView(ch.x - 24, ch.y - 44, 48, 48, cx, cy, vw, vh, 48)) continue;
    const x = Math.round(ch.x);
    const y = Math.round(ch.y);
    const tierCol = TIER_COLORS[ch.tier];
    const isNear = !ch.opened && nearChestId === ch.id;
    const pulse = 0.72 + Math.sin(elapsed * 4.2 + x * 0.03) * 0.28;

    // Ground shadow
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.fillRect(x - 16, y - 2, 32, 3);

    // Subtle tier aura behind unopened chest
    if (!ch.opened) {
      ctx.save();
      ctx.globalAlpha = (isNear ? 0.34 : 0.18) * pulse;
      ctx.fillStyle = tierCol.glow;
      ctx.fillRect(x - 18, y - 26, 36, 24);
      ctx.restore();
    }

    // Chest iron outline & mahogany wood body
    ctx.fillStyle = '#0c0a12';
    ctx.fillRect(x - 14, y - 16, 28, 16);
    ctx.fillStyle = ch.opened ? '#271a16' : '#4a2518';
    ctx.fillRect(x - 12, y - 14, 24, 12);
    ctx.fillStyle = ch.opened ? '#1c120f' : '#6b3522';
    ctx.fillRect(x - 12, y - 14, 24, 4);

    // Tier-colored gothic iron bands & clasp
    ctx.fillStyle = ch.opened ? '#475569' : tierCol.border;
    ctx.fillRect(x - 12, y - 15, 3, 14);
    ctx.fillRect(x + 9, y - 15, 3, 14);
    ctx.fillRect(x - 13, y - 4, 26, 2);

    // Lid (closed vs popped open)
    if (!ch.opened) {
      ctx.fillStyle = '#0c0a12';
      ctx.fillRect(x - 15, y - 23, 30, 8);
      ctx.fillStyle = '#61301e';
      ctx.fillRect(x - 13, y - 21, 26, 5);
      ctx.fillStyle = tierCol.text;
      ctx.fillRect(x - 3, y - 17, 6, 6);
      ctx.fillStyle = '#0c0a12';
      ctx.fillRect(x - 1, y - 15, 2, 2);
    } else {
      // Open tilted back lid
      ctx.fillStyle = '#0c0a12';
      ctx.fillRect(x - 14, y - 24, 28, 7);
      ctx.fillStyle = '#331c15';
      ctx.fillRect(x - 12, y - 22, 24, 4);
      ctx.fillStyle = '#09070e';
      ctx.fillRect(x - 11, y - 15, 22, 4);
    }

    // Crisp floating [E] interaction prompt when standing near an unopened chest
    if (isNear) {
      const bob = Math.round(Math.sin(elapsed * 5.2) * 2);
      ctx.fillStyle = 'rgba(10, 12, 22, 0.92)';
      ctx.fillRect(x - 15, y - 42 + bob, 30, 13);
      ctx.strokeStyle = tierCol.text;
      ctx.lineWidth = 1;
      ctx.strokeRect(x - 14.5, y - 41.5 + bob, 29, 12);
      ctx.fillStyle = tierCol.text;
      ctx.font = 'bold 8px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`E · ${TIER_ROMAN[ch.tier]}`, x, y - 33 + bob);
      ctx.textAlign = 'left';
    }
  }
}

export function drawDungeonGroundLoots(
  ctx: CanvasRenderingContext2D,
  loots: ActiveGroundLootState[],
  cx: number,
  cy: number,
  vw: number,
  vh: number,
  elapsed: number,
  nearbyLootId: string | null,
): void {
  for (const drop of loots) {
    if (!inView(drop.x - 28, drop.y - 68, 56, 74, cx, cy, vw, vh, 48)) continue;
    const x = Math.round(drop.x);
    const y = Math.round(drop.y);
    const tierCol = TIER_COLORS[drop.item.tier];
    const accent = getEquipAccentColor(drop.item);
    const isNear = drop.id === nearbyLootId;
    const bob = Math.round(Math.sin(elapsed * 4.4 + x * 0.04) * 2.5);
    const pulse = 0.7 + Math.sin(elapsed * 5.0 + x * 0.07) * 0.3;

    // Vertical luminous loot pillar beam (Dead Cells style!)
    ctx.save();
    ctx.globalAlpha = (isNear ? 0.38 : 0.22) * pulse;
    ctx.fillStyle = tierCol.glow;
    ctx.fillRect(x - 5, y - 54, 10, 52);
    ctx.globalAlpha = (isNear ? 0.55 : 0.32) * pulse;
    ctx.fillStyle = tierCol.text;
    ctx.fillRect(x - 2, y - 46, 4, 44);
    ctx.restore();

    // Pedestal glow base
    ctx.fillStyle = tierCol.border;
    ctx.fillRect(x - 9, y - 2, 18, 2);

    // Floating pixel icon (Shield vs Weapon emblem)
    const iy = y - 22 + bob;
    ctx.fillStyle = '#090b14';
    ctx.fillRect(x - 9, iy - 9, 18, 18);
    ctx.strokeStyle = tierCol.text;
    ctx.lineWidth = 1;
    ctx.strokeRect(x - 8.5, iy - 8.5, 17, 17);

    if (drop.item.kind === 'shield') {
      // Crisp pixel shield silhouette
      ctx.fillStyle = accent;
      ctx.fillRect(x - 5, iy - 5, 10, 8);
      ctx.fillRect(x - 3, iy + 3, 6, 3);
      ctx.fillRect(x - 1, iy + 6, 2, 1);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(x - 3, iy - 3, 2, 4);
    } else {
      // Crisp pixel diagonal blade silhouette
      ctx.fillStyle = accent;
      ctx.fillRect(x + 2, iy - 6, 3, 3);
      ctx.fillRect(x, iy - 4, 3, 3);
      ctx.fillRect(x - 2, iy - 2, 3, 3);
      ctx.fillRect(x - 4, iy, 3, 3);
      ctx.fillStyle = '#fde047';
      ctx.fillRect(x - 5, iy + 2, 5, 2);
      ctx.fillRect(x - 6, iy + 4, 3, 3);
    }

    // Crisp Tier Roman tag beneath icon
    ctx.fillStyle = 'rgba(8, 11, 20, 0.9)';
    ctx.fillRect(x - 8, iy - 19, 16, 9);
    ctx.fillStyle = tierCol.text;
    ctx.font = 'bold 7px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(TIER_ROMAN[drop.item.tier], x, iy - 12);
    ctx.textAlign = 'left';
  }
}

export function renderLootEmissives(
  eCtx: CanvasRenderingContext2D,
  chests: ActiveLootChestState[],
  loots: ActiveGroundLootState[],
  cx: number,
  cy: number,
  vw: number,
  vh: number,
  elapsed: number,
): void {
  for (const ch of chests) {
    if (ch.opened) continue;
    if (!inView(ch.x - 22, ch.y - 34, 44, 38, cx, cy, vw, vh, 44)) continue;
    const pulse = 0.65 + Math.sin(elapsed * 3.8 + ch.x) * 0.3;
    eCtx.save();
    eCtx.globalAlpha = 0.72 * pulse;
    eCtx.fillStyle = TIER_COLORS[ch.tier].glow;
    eCtx.fillRect(Math.round(ch.x - 12), Math.round(ch.y - 22), 24, 16);
    eCtx.restore();
  }
  for (const drop of loots) {
    if (!inView(drop.x - 20, drop.y - 54, 40, 56, cx, cy, vw, vh, 44)) continue;
    const pulse = 0.7 + Math.sin(elapsed * 4.8 + drop.x) * 0.28;
    eCtx.save();
    eCtx.globalAlpha = 0.85 * pulse;
    eCtx.fillStyle = TIER_COLORS[drop.item.tier].glow;
    eCtx.fillRect(Math.round(drop.x - 5), Math.round(drop.y - 44), 10, 42);
    eCtx.restore();
  }
}

