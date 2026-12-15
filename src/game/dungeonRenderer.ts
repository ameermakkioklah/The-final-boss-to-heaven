import {
  ARENA_SEAL_BLOCK,
  DUNGEON_BG_ARCHES,
  DUNGEON_CLIMBABLES,
  DUNGEON_PLATFORMS,
  DUNGEON_PROPS,
  DUNGEON_SOLID_BLOCKS,
  DUNGEON_TOXIC_POOLS,
  type BgVaultArch,
  type Climbable,
  type DungeonPlatform,
  type DungeonProp,
  type SolidBlock,
} from './dungeonMap';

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
  if (camX <= 980) return 0;
  if (camX >= 1720) return 1;
  return (camX - 980) / (1720 - 980);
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
  pad = 40,
): boolean {
  return x + w >= cx - pad && x <= cx + vw + pad && y + h >= cy - pad && y <= cy + vh + pad;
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

  ctx.save();
  ctx.globalAlpha = depthT;

  // Deep subterranean cyan / teal / eerie indigo cavern bands
  const verticalDepth = Math.max(0, Math.min(1, cy / 560));
  const bands = [
    { y: 0, h: 48, c: '#050912' },
    { y: 48, h: 52, c: '#081320' },
    { y: 100, h: 54, c: '#0b1e2c' },
    { y: 154, h: 58, c: '#0d2938' },
    { y: 212, h: 58, c: verticalDepth > 0.45 ? '#0f363c' : '#103240' },
  ];
  for (const b of bands) {
    ctx.fillStyle = b.c;
    ctx.fillRect(0, b.y, vw, b.h);
  }

  // Far Parallax: Endless ancient subterranean castle towers, spires & giant arches
  const farX = -Math.round(cx * 0.14);
  const farY = -Math.round(cy * 0.12);
  for (let x = ((farX % 220) + 220) % 220 - 220; x < vw + 220; x += 220) {
    ctx.fillStyle = '#0d2230';
    // Distant keep silhouette
    ctx.fillRect(x + 24, 34 + farY, 44, 240);
    ctx.fillRect(x + 18, 26 + farY, 12, 10);
    ctx.fillRect(x + 38, 26 + farY, 12, 10);
    ctx.fillRect(x + 58, 26 + farY, 12, 10);

    // Distant gothic aqueduct span
    ctx.fillStyle = '#112b3b';
    ctx.fillRect(x + 86, 86 + farY, 124, 18);
    ctx.fillRect(x + 98, 104 + farY, 16, 170);
    ctx.fillRect(x + 178, 104 + farY, 16, 170);
    ctx.fillRect(x + 124, 104 + farY, 44, 8);

    // Faint distant cyan slit windows
    ctx.fillStyle = '#235e6e';
    ctx.fillRect(x + 42, 62 + farY, 6, 14);
    ctx.fillRect(x + 42, 98 + farY, 6, 14);
  }

  // Mid Parallax: Monumental dungeon pillars, suspended chains & ruined arches
  const midX = -Math.round(cx * 0.36);
  const midY = -Math.round(cy * 0.28);
  for (let x = ((midX % 260) + 260) % 260 - 260; x < vw + 260; x += 260) {
    ctx.fillStyle = '#091824';
    ctx.fillRect(x + 16, 0, 28, vh + 120);
    ctx.fillRect(x + 156, 0, 22, vh + 120);
    ctx.fillStyle = '#122c3c';
    ctx.fillRect(x + 20, 0, 5, vh + 120);
    ctx.fillRect(x + 160, 0, 4, vh + 120);

    // Mid-distance ruined arch rib
    ctx.fillStyle = '#0d2230';
    ctx.fillRect(x + 44, 72 + midY, 112, 14);
    ctx.fillRect(x + 56, 86 + midY, 88, 8);

    // Distant hanging iron chain silhouette
    ctx.fillStyle = '#143040';
    for (let cyLink = 0; cyLink < vh; cyLink += 6) {
      ctx.fillRect(x + 104, cyLink, 2, 4);
    }

    // Drifting subtle green-cyan mist band in deep underground
    if (verticalDepth > 0.25) {
      const drift = Math.round(Math.sin(elapsed * 0.5 + x * 0.02) * 14);
      ctx.fillStyle = 'rgba(45, 212, 191, 0.06)';
      ctx.fillRect(x + 20 + drift, vh - 64, 180, 32);
      ctx.fillStyle = 'rgba(134, 239, 172, 0.05)';
      ctx.fillRect(x + 50 - drift, vh - 40, 140, 24);
    }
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
): void {
  // 1. Background Vault Arches & Cutaway Chamber Walls (only visible in dungeon region)
  for (const arch of DUNGEON_BG_ARCHES) {
    if (!inView(arch.x, arch.y, arch.w, arch.h, cx, cy, vw, vh, 64)) continue;
    drawBgVaultArch(ctx, arch);
  }

  // 2. Decorative Background Dungeon Props (barred windows, pipes, hanging chains, barrels)
  for (const prop of DUNGEON_PROPS) {
    const pw = prop.w ?? 32;
    const ph = prop.h ?? 36;
    if (!inView(prop.x - 16, prop.y - 24, pw + 32, ph + 48, cx, cy, vw, vh, 48)) continue;
    if (
      prop.kind === 'barred_window' ||
      prop.kind === 'sewer_pipe' ||
      prop.kind === 'hanging_chain_decor' ||
      prop.kind === 'barrels' ||
      prop.kind === 'gothic_arch'
    ) {
      drawDungeonProp(ctx, prop, elapsed);
    }
  }

  // 3. Crumbling Stone Bridge Arch Piers (x: 1360..1650 extending down into misty chasm)
  if (inView(1350, 270, 320, 220, cx, cy, vw, vh, 40)) {
    drawBridgePiers(ctx, elapsed, dragonDefeated);
  }

  // 4. Climbable Stone Ladders & Hanging Iron Chains
  for (const c of DUNGEON_CLIMBABLES) {
    if (!inView(c.x - 12, c.y, 24, c.h, cx, cy, vw, vh, 32)) continue;
    drawClimbable(ctx, c, elapsed);
  }

  // 5. Moving Chain Elevators & Overhead Winch Chains
  for (const el of elevators) {
    if (!inView(el.x - 12, el.minY - 80, el.w + 24, el.maxY - el.minY + 120, cx, cy, vw, vh, 40)) {
      continue;
    }
    drawChainElevator(ctx, el);
  }

  // 6. Platforms: Scaffolding, Hanging Bridges, Stone Ledges, Bridge Planks
  for (const plat of DUNGEON_PLATFORMS) {
    if (!inView(plat.x, plat.y - 16, plat.w, 48, cx, cy, vw, vh, 32)) continue;
    drawDungeonPlatform(ctx, plat, elapsed);
  }

  // 7. Solid Masonry Cutaway Blocks (Dead Cells thick obsidian rock silhouettes with chiseled bevels)
  for (const blk of DUNGEON_SOLID_BLOCKS) {
    if (!inView(blk.x, blk.y, blk.w, blk.h, cx, cy, vw, vh, 24)) continue;
    drawSolidBlock(ctx, blk);
  }

  // Boss Arena Seal Barrier (only exists while Dragon is alive; crumbles open on defeat)
  if (!dragonDefeated && inView(ARENA_SEAL_BLOCK.x, ARENA_SEAL_BLOCK.y, ARENA_SEAL_BLOCK.w, ARENA_SEAL_BLOCK.h, cx, cy, vw, vh, 24)) {
    drawArenaRuneSeal(ctx, ARENA_SEAL_BLOCK, elapsed);
  }

  // 8. Foreground Lit Props (torches, lanterns, dripping water, bioluminescent spores, braziers)
  for (const prop of DUNGEON_PROPS) {
    const pw = prop.w ?? 24;
    const ph = prop.h ?? 48;
    if (!inView(prop.x - 20, prop.y - 20, pw + 40, ph + 80, cx, cy, vw, vh, 48)) continue;
    if (
      prop.kind === 'torch' ||
      prop.kind === 'lantern_cyan' ||
      prop.kind === 'lantern_green' ||
      prop.kind === 'spores' ||
      prop.kind === 'drip' ||
      prop.kind === 'overlook_brazier'
    ) {
      drawDungeonProp(ctx, prop, elapsed);
    }
  }

  // 9. Toxic Green & Cyan Pools at the Bottom Depths
  for (const pool of DUNGEON_TOXIC_POOLS) {
    if (!inView(pool.x, pool.y - 40, pool.w, pool.h + 40, cx, cy, vw, vh, 40)) continue;
    drawToxicPool(ctx, pool.x, pool.y, pool.w, pool.h, pool.hue, elapsed);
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
  // Subtle warm ash piles & ember glow around collapsed dragon & shattered arches in the left arena
  if (inView(240, 120, 1080, 240, cx, cy, vw, vh, 40)) {
    const pulse = 0.65 + Math.sin(elapsed * 2.8) * 0.25;
    const ashSpots = [
      { x: dragonX + 12, y: dragonY + 46, w: 72 },
      { x: 560, y: 291, w: 34 },
      { x: 690, y: 291, w: 46 },
      { x: 845, y: 291, w: 38 },
      { x: 1020, y: 285, w: 28 },
      { x: 1210, y: 277, w: 32 },
    ];
    for (const s of ashSpots) {
      ctx.fillStyle = '#2a1c28';
      ctx.fillRect(Math.round(s.x), Math.round(s.y - 2), s.w, 3);
      ctx.fillStyle = `rgba(249, 115, 22, ${0.42 * pulse})`;
      ctx.fillRect(Math.round(s.x + 6), Math.round(s.y - 2), Math.max(8, s.w - 14), 2);
      ctx.fillStyle = `rgba(253, 224, 71, ${0.55 * pulse})`;
      for (let gx = 4; gx < s.w - 4; gx += 11) {
        ctx.fillRect(Math.round(s.x + gx), Math.round(s.y - 2), 2, 1);
      }
    }

    // Glowing archway breach sign on the far right of arena leading onto the bridge
    if (inView(1310, 200, 80, 90, cx, cy, vw, vh, 24)) {
      ctx.fillStyle = '#4f3a47';
      ctx.fillRect(1334, 214, 14, 64);
      ctx.fillStyle = '#735862';
      ctx.fillRect(1336, 216, 4, 62);
      // Warm fallen rubble beside open gate
      ctx.fillStyle = '#37324d';
      ctx.fillRect(1346, 272, 10, 6);
      ctx.fillRect(1352, 268, 6, 4);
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
): void {
  if (dragonDefeated && inView(dragonX - 30, dragonY - 20, 140, 90, cx, cy, vw, vh, 32)) {
    const glow = 0.65 + Math.sin(elapsed * 3.4) * 0.25;
    eCtx.fillStyle = `rgba(255, 118, 42, ${0.65 * glow})`;
    eCtx.fillRect(Math.round(dragonX + 12), Math.round(dragonY + 34), 54, 14);
  }

  for (const prop of DUNGEON_PROPS) {
    if (!inView(prop.x - 16, prop.y - 24, 32, 48, cx, cy, vw, vh, 40)) continue;
    const flick = 0.8 + Math.sin(elapsed * 11 + prop.x * 0.13) * 0.2;
    if (prop.kind === 'torch') {
      eCtx.fillStyle = `rgba(255, 148, 56, ${0.95 * flick})`;
      eCtx.fillRect(prop.x - 4, prop.y - 8, 8, 10);
      eCtx.fillStyle = '#ffe58f';
      eCtx.fillRect(prop.x - 2, prop.y - 6, 4, 5);
    } else if (prop.kind === 'lantern_cyan') {
      eCtx.fillStyle = 'rgba(79, 240, 216, 0.9)';
      eCtx.fillRect(prop.x - 4, prop.y + 4, 8, 10);
      eCtx.fillStyle = '#d4fff8';
      eCtx.fillRect(prop.x - 2, prop.y + 6, 4, 5);
    } else if (prop.kind === 'lantern_green') {
      eCtx.fillStyle = 'rgba(134, 239, 60, 0.9)';
      eCtx.fillRect(prop.x - 4, prop.y + 4, 8, 10);
      eCtx.fillStyle = '#e7ffbe';
      eCtx.fillRect(prop.x - 2, prop.y + 6, 4, 5);
    } else if (prop.kind === 'spores') {
      const pulse = 0.55 + Math.sin(elapsed * 2.4 + prop.x) * 0.35;
      eCtx.fillStyle = `rgba(82, 235, 178, ${pulse})`;
      eCtx.fillRect(prop.x - 6, prop.y - 4, 12, 8);
    } else if (prop.kind === 'overlook_brazier') {
      eCtx.fillStyle = `rgba(94, 234, 212, ${0.9 * flick})`;
      eCtx.fillRect(prop.x - 6, prop.y - 10, 12, 12);
    }
  }

  for (const pool of DUNGEON_TOXIC_POOLS) {
    if (!inView(pool.x, pool.y - 12, pool.w, 24, cx, cy, vw, vh, 32)) continue;
    eCtx.fillStyle = pool.hue === 'green' ? 'rgba(154, 245, 71, 0.72)' : 'rgba(45, 212, 191, 0.72)';
    eCtx.fillRect(pool.x, pool.y - 2, pool.w, 8);
  }
}

function drawBgVaultArch(ctx: CanvasRenderingContext2D, arch: BgVaultArch): void {
  const { x, y, w, h, variant } = arch;
  // Subtle recessed back-masonry wall
  ctx.fillStyle = variant === 'crypt' ? '#09131e' : '#0b1824';
  ctx.fillRect(x, y, w, h);

  // Faint brick course lines
  ctx.fillStyle = '#112334';
  for (let by = y + 18; by < y + h - 8; by += 22) {
    ctx.fillRect(x + 8, by, w - 16, 1);
  }

  const colSpacing = variant === 'aqueduct' ? 88 : 104;
  for (let ax = x + 16; ax < x + w - 48; ax += colSpacing) {
    const colW = 14;
    const spanW = colSpacing - colW;
    ctx.fillStyle = '#142a3c';
    ctx.fillRect(ax, y + 14, colW, h - 14);
    ctx.fillStyle = '#1b384d';
    ctx.fillRect(ax + 2, y + 14, 3, h - 14);

    // Arch crown between pillars
    ctx.fillStyle = '#142a3c';
    ctx.fillRect(ax + colW, y + 14, spanW, 12);
    ctx.fillRect(ax + colW, y + 26, 10, 10);
    ctx.fillRect(ax + colW + spanW - 10, y + 26, 10, 10);

    // Gothic slit window inside arch bay
    if (variant === 'cathedral' || variant === 'crypt') {
      const wx = ax + Math.floor(colSpacing / 2) - 4;
      const wy = y + 48;
      ctx.fillStyle = '#060c14';
      ctx.fillRect(wx, wy, 14, 34);
      ctx.fillRect(wx + 3, wy - 6, 8, 6);
      ctx.fillStyle = '#1d4c5c';
      ctx.fillRect(wx + 3, wy + 4, 8, 26);
      ctx.fillStyle = '#0a131f';
      ctx.fillRect(wx + 6, wy + 2, 2, 30);
    }
  }
}

function drawBridgePiers(ctx: CanvasRenderingContext2D, elapsed: number, open: boolean): void {
  const pierXs = [1386, 1492, 1606];
  for (const px of pierXs) {
    ctx.fillStyle = '#232036';
    ctx.fillRect(px, 282, 26, 220);
    ctx.fillStyle = '#363352';
    ctx.fillRect(px + 2, 282, 7, 220);
    ctx.fillStyle = '#151226';
    ctx.fillRect(px + 20, 282, 6, 220);

    // Arch brace under bridge span
    ctx.fillStyle = '#2c2944';
    ctx.fillRect(px - 22, 282, 22, 12);
    ctx.fillRect(px + 26, 282, 22, 12);
    ctx.fillRect(px - 10, 294, 10, 14);
    ctx.fillRect(px + 26, 294, 10, 14);
  }

  // Ruined stone parapet posts along crumbling bridge
  for (const postX of [1368, 1440, 1506, 1618]) {
    ctx.fillStyle = '#3d3959';
    ctx.fillRect(postX, 264, 8, 15);
    ctx.fillStyle = '#5c587c';
    ctx.fillRect(postX + 1, 264, 3, 14);
    ctx.fillStyle = '#2c8258';
    ctx.fillRect(postX, 263, 7, 2);
  }

  // Subtle amber-to-cyan drifting mist under the chasm
  const drift = Math.round(Math.sin(elapsed * 0.9) * 8);
  ctx.fillStyle = open ? 'rgba(94, 234, 212, 0.08)' : 'rgba(130, 170, 185, 0.06)';
  ctx.fillRect(1360 + drift, 355, 290, 24);
}

function drawSolidBlock(ctx: CanvasRenderingContext2D, blk: SolidBlock): void {
  const { x, y, w, h, style } = blk;
  const isWarmTransition = x < 1940;

  // Deep cutaway rock/masonry interior
  ctx.fillStyle = isWarmTransition ? '#11101d' : '#060b12';
  ctx.fillRect(x, y, w, h);

  // Subtle internal masonry stone blocks (only sparse courses for crisp Dead Cells readability)
  ctx.fillStyle = isWarmTransition ? '#1a1a2c' : '#0d1724';
  const stepY = 26;
  const stepX = 32;
  for (let by = y + 10; by < y + h - 10; by += stepY) {
    const offset = ((by / stepY) | 0) % 2 === 0 ? 0 : 14;
    for (let bx = x + 8 + offset; bx < x + w - 18; bx += stepX) {
      ctx.fillRect(bx, by, 18, 9);
    }
  }

  // Chiseled outer stone rim (top, left, right, bottom)
  const rimDark = isWarmTransition ? '#2a2640' : '#132638';
  const rimMid = isWarmTransition ? '#433e61' : '#1f3b52';
  const rimHighlight = isWarmTransition ? '#665f87' : '#315a78';

  ctx.fillStyle = rimDark;
  ctx.fillRect(x, y, w, 6);
  if (h > 14) ctx.fillRect(x, y + h - 5, w, 5);
  ctx.fillRect(x, y, 5, h);
  ctx.fillRect(x + w - 5, y, 5, h);

  ctx.fillStyle = rimMid;
  ctx.fillRect(x + 1, y + 1, Math.max(0, w - 2), 3);
  ctx.fillRect(x + 1, y + 1, 3, Math.max(0, h - 2));

  // Top surface stone cap & subtle moss/lichen highlights
  ctx.fillStyle = rimHighlight;
  for (let gx = x + 2; gx < x + w - 6; gx += 14) {
    ctx.fillRect(gx, y + 1, 8, 1);
  }

  if (style === 'moss_stone' || style === 'tunnel_rock') {
    ctx.fillStyle = isWarmTransition ? '#2d7d57' : '#1f6b5c';
    ctx.fillRect(x, y, w, 2);
    ctx.fillStyle = isWarmTransition ? '#4eb873' : '#2ea885';
    for (let mx = x + 3; mx < x + w - 8; mx += 11) {
      ctx.fillRect(mx, y - 1, 5, 2);
      if ((mx * 7) % 13 === 0 && h > 24) {
        ctx.fillRect(mx + 2, y + 2, 2, 5);
      }
    }
  } else if (style === 'stair_step') {
    // Crisp carved stone step nosing
    ctx.fillStyle = '#476b85';
    ctx.fillRect(x, y, w, 2);
    ctx.fillStyle = '#244157';
    ctx.fillRect(x, y + 2, w, 5);
    ctx.fillStyle = '#101d2b';
    ctx.fillRect(x + w - 2, y, 2, 12);
  }
}

function drawArenaRuneSeal(ctx: CanvasRenderingContext2D, seal: SolidBlock, elapsed: number): void {
  drawSolidBlock(ctx, seal);
  const pulse = 0.55 + Math.sin(elapsed * 4.5) * 0.35;
  ctx.fillStyle = `rgba(117, 245, 255, ${0.45 * pulse})`;
  for (let ry = seal.y + 18; ry < seal.y + seal.h - 20; ry += 26) {
    ctx.fillRect(seal.x + 6, ry, 8, 10);
    ctx.fillStyle = `rgba(255, 245, 214, ${0.65 * pulse})`;
    ctx.fillRect(seal.x + 8, ry + 3, 4, 4);
    ctx.fillStyle = `rgba(117, 245, 255, ${0.45 * pulse})`;
  }
}

function drawDungeonPlatform(
  ctx: CanvasRenderingContext2D,
  plat: DungeonPlatform,
  elapsed: number,
): void {
  const { x, y, w, kind } = plat;

  if (kind === 'hanging_bridge') {
    const segW = 12;
    const count = Math.max(2, Math.floor(w / segW));
    const sway = Math.sin(elapsed * 1.4 + x * 0.01) * 0.8;

    // Suspension chain anchor posts at both ends
    ctx.fillStyle = '#3a2b26';
    ctx.fillRect(x, y - 18, 5, 22);
    ctx.fillRect(x + w - 5, y - 18, 5, 22);

    // Overhead draped handrail chain & vertical drop chains
    ctx.fillStyle = '#4a6475';
    for (let i = 0; i <= count; i++) {
      const px = x + Math.round((i * (w - segW)) / count);
      const sag = Math.round(getBridgeSagAt(plat, px + segW * 0.5) + sway * Math.sin((i / count) * Math.PI));
      const py = y + sag;

      // Plank deck
      ctx.fillStyle = '#291c18';
      ctx.fillRect(px, py + 2, segW - 1, 5);
      ctx.fillStyle = '#6b4734';
      ctx.fillRect(px, py, segW - 1, 4);
      ctx.fillStyle = '#916347';
      ctx.fillRect(px + 1, py, segW - 3, 1);

      // Handrail chain dots
      const railY = y - 14 + Math.round(sag * 0.7);
      ctx.fillStyle = '#607d91';
      ctx.fillRect(px + 2, railY, 4, 2);
      if (i % 3 === 0) {
        ctx.fillStyle = '#3d5466';
        ctx.fillRect(px + 4, railY + 2, 1, Math.max(2, py - railY - 2));
      }
    }
    return;
  }

  if (kind === 'scaffold_wood' || kind === 'bridge_plank') {
    // Support posts underneath scaffolding
    if (kind === 'scaffold_wood') {
      ctx.fillStyle = '#32221c';
      ctx.fillRect(x + 8, y + 6, 4, 28);
      ctx.fillRect(x + w - 12, y + 6, 4, 28);
      ctx.fillStyle = '#473026';
      ctx.fillRect(x + 9, y + 6, 1, 28);
      ctx.fillRect(x + w - 11, y + 6, 1, 28);
    }

    // Timber deck planks
    ctx.fillStyle = '#261915';
    ctx.fillRect(x, y + 2, w, 6);
    ctx.fillStyle = '#634232';
    ctx.fillRect(x, y, w, 5);
    ctx.fillStyle = '#8c6045';
    for (let px = x + 1; px < x + w - 4; px += 14) {
      ctx.fillRect(px, y, 11, 2);
      ctx.fillStyle = '#2b1c17';
      ctx.fillRect(px + 11, y, 1, 5);
      ctx.fillStyle = '#8c6045';
    }
    return;
  }

  // stone_ledge or bridge_stone
  ctx.fillStyle = '#0e1b29';
  ctx.fillRect(x, y + 3, w, 11);
  ctx.fillStyle = '#1f394f';
  ctx.fillRect(x, y, w, 8);
  ctx.fillStyle = '#355c78';
  ctx.fillRect(x, y, w, 2);
  ctx.fillStyle = '#0a141f';
  for (let bx = x + 12; bx < x + w; bx += 14) {
    ctx.fillRect(bx, y + 1, 1, 7);
  }
  ctx.fillStyle = '#257863';
  for (let mx = x + 4; mx < x + w - 6; mx += 16) {
    ctx.fillRect(mx, y - 1, 6, 2);
  }
}

function drawClimbable(ctx: CanvasRenderingContext2D, c: Climbable, elapsed: number): void {
  if (c.kind === 'ladder') {
    // Twin iron-wood rails
    ctx.fillStyle = '#162533';
    ctx.fillRect(c.x - 6, c.y, 3, c.h);
    ctx.fillRect(c.x + 4, c.y, 3, c.h);
    ctx.fillStyle = '#6c4f3d';
    ctx.fillRect(c.x - 5, c.y, 2, c.h);
    ctx.fillRect(c.x + 4, c.y, 2, c.h);

    // Rungs
    for (let ry = c.y + 6; ry < c.y + c.h - 4; ry += 10) {
      ctx.fillStyle = '#8c6b52';
      ctx.fillRect(c.x - 5, ry, 11, 2);
      ctx.fillStyle = '#b58d6b';
      ctx.fillRect(c.x - 4, ry, 8, 1);
    }
    return;
  }

  // Hanging iron chain with subtle sway
  const sway = Math.sin(elapsed * 1.3 + c.x * 0.05) * 1.2;
  for (let i = 0; i * 7 < c.h; i++) {
    const ry = c.y + i * 7;
    const rx = Math.round(c.x + sway * Math.min(1, i / 16));
    if (i % 2 === 0) {
      ctx.fillStyle = '#4f6d82';
      ctx.fillRect(rx - 2, ry, 4, 6);
      ctx.fillStyle = '#0e1924';
      ctx.fillRect(rx - 1, ry + 1, 2, 4);
    } else {
      ctx.fillStyle = '#7395ab';
      ctx.fillRect(rx - 1, ry - 1, 2, 7);
    }
  }
}

function drawChainElevator(ctx: CanvasRenderingContext2D, el: ActiveElevatorState): void {
  const cxLeft = el.x + 12;
  const cxRight = el.x + el.w - 12;
  const iy = Math.round(el.y);

  // Twin elevator shaft chains from overhead winch down to platform
  for (const chainX of [cxLeft, cxRight]) {
    ctx.fillStyle = '#3c5569';
    for (let cyLink = el.minY - 56; cyLink < iy; cyLink += 6) {
      ctx.fillRect(chainX - 1, cyLink, 3, 4);
      ctx.fillStyle = '#6d8da3';
      ctx.fillRect(chainX, cyLink, 1, 3);
      ctx.fillStyle = '#3c5569';
    }
    // Overhead winch pulley
    ctx.fillStyle = '#1b2f40';
    ctx.fillRect(chainX - 6, el.minY - 62, 12, 10);
    ctx.fillStyle = '#4e738c';
    ctx.fillRect(chainX - 4, el.minY - 60, 8, 6);
  }

  // Heavy iron-bound wooden elevator platform
  ctx.fillStyle = '#152433';
  ctx.fillRect(el.x, iy, el.w, 12);
  ctx.fillStyle = '#5e3f30';
  ctx.fillRect(el.x + 3, iy + 2, el.w - 6, 6);
  ctx.fillStyle = '#466a82';
  ctx.fillRect(el.x, iy, el.w, 2);
  ctx.fillRect(el.x, iy + 9, el.w, 3);
  // Glowing cyan guide rivet on side
  ctx.fillStyle = '#4ff0d8';
  ctx.fillRect(el.x + 4, iy + 4, 3, 3);
  ctx.fillRect(el.x + el.w - 7, iy + 4, 3, 3);
}

function drawDungeonProp(ctx: CanvasRenderingContext2D, prop: DungeonProp, elapsed: number): void {
  const x = Math.round(prop.x);
  const y = Math.round(prop.y);

  if (prop.kind === 'torch') {
    const flick = Math.floor(elapsed * 12 + x) % 3;
    ctx.fillStyle = '#40343a';
    ctx.fillRect(x - 1, y, 2, 12);
    ctx.fillStyle = '#f97316';
    ctx.fillRect(x - 3, y - 5 - flick, 6, 6 + flick);
    ctx.fillStyle = '#fde047';
    ctx.fillRect(x - 1, y - 4, 3, 4);
    ctx.fillStyle = 'rgba(251, 146, 60, 0.16)';
    ctx.fillRect(x - 12, y - 14, 24, 24);
    return;
  }

  if (prop.kind === 'lantern_cyan' || prop.kind === 'lantern_green') {
    const isGreen = prop.kind === 'lantern_green';
    const sway = Math.round(Math.sin(elapsed * 2.1 + x * 0.03) * 1.5);
    ctx.fillStyle = '#384c5c';
    ctx.fillRect(x, y - 14, 1, 14);
    ctx.fillStyle = '#1d2d3b';
    ctx.fillRect(x - 4 + sway, y, 9, 12);
    ctx.fillStyle = isGreen ? '#74f74a' : '#4ff0d8';
    ctx.fillRect(x - 2 + sway, y + 2, 5, 7);
    ctx.fillStyle = isGreen ? '#e6ffbe' : '#d6fff9';
    ctx.fillRect(x - 1 + sway, y + 4, 3, 3);
    ctx.fillStyle = isGreen ? 'rgba(116, 247, 74, 0.12)' : 'rgba(79, 240, 216, 0.13)';
    ctx.fillRect(x - 14 + sway, y - 6, 28, 26);
    return;
  }

  if (prop.kind === 'barred_window') {
    const w = prop.w ?? 26;
    const h = prop.h ?? 30;
    ctx.fillStyle = '#182b3b';
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = '#050a11';
    ctx.fillRect(x + 3, y + 3, w - 6, h - 6);
    ctx.fillStyle = '#133b4a';
    ctx.fillRect(x + 5, y + 5, w - 10, Math.floor((h - 10) * 0.65));
    ctx.fillStyle = '#2b475c';
    for (let bx = x + 6; bx < x + w - 4; bx += 5) {
      ctx.fillRect(bx, y + 3, 1, h - 6);
    }
    ctx.fillRect(x + 3, y + Math.floor(h / 2), w - 6, 1);
    return;
  }

  if (prop.kind === 'sewer_pipe') {
    const w = prop.w ?? 68;
    const h = prop.h ?? 16;
    ctx.fillStyle = '#2d1e1c';
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = '#5c3b2e';
    ctx.fillRect(x, y + 2, w, h - 5);
    ctx.fillStyle = '#855640';
    ctx.fillRect(x, y + 3, w, 3);
    // Flange rings
    ctx.fillStyle = '#3d2822';
    ctx.fillRect(x + 8, y - 2, 6, h + 4);
    ctx.fillRect(x + w - 14, y - 2, 6, h + 4);
    // Dripping toxic residue from open mouth
    const dripY = y + h + ((Math.floor(elapsed * 28 + x) % 24));
    ctx.fillStyle = '#7ef74a';
    ctx.fillRect(x + w - 4, y + h - 4, 4, 4);
    ctx.fillRect(x + w - 3, dripY, 2, 4);
    return;
  }

  if (prop.kind === 'barrels') {
    ctx.fillStyle = '#38241a';
    ctx.fillRect(x, y, 12, 14);
    ctx.fillRect(x + 13, y + 2, 10, 12);
    ctx.fillStyle = '#664230';
    ctx.fillRect(x + 2, y + 2, 8, 10);
    ctx.fillRect(x + 15, y + 4, 6, 8);
    ctx.fillStyle = '#253947';
    ctx.fillRect(x, y + 3, 12, 2);
    ctx.fillRect(x, y + 9, 12, 2);
    return;
  }

  if (prop.kind === 'spores') {
    const pulse = 0.65 + Math.sin(elapsed * 3.1 + x) * 0.35;
    ctx.fillStyle = '#185449';
    ctx.fillRect(x - 6, y, 12, 4);
    ctx.fillStyle = `rgba(94, 234, 212, ${pulse})`;
    ctx.fillRect(x - 4, y - 4, 3, 4);
    ctx.fillRect(x + 1, y - 6, 3, 6);
    ctx.fillStyle = `rgba(163, 247, 77, ${pulse})`;
    ctx.fillRect(x - 1, y - 3, 2, 3);
    return;
  }

  if (prop.kind === 'drip') {
    const dropOffset = (elapsed * 46 + x * 0.7) % 92;
    ctx.fillStyle = '#244559';
    ctx.fillRect(x - 2, y, 5, 6);
    ctx.fillStyle = '#5eead4';
    ctx.fillRect(x, Math.round(y + 6 + dropOffset), 1, 3);
    return;
  }

  if (prop.kind === 'hanging_chain_decor') {
    const h = prop.h ?? 96;
    ctx.fillStyle = '#1c3242';
    for (let cyLink = y; cyLink < y + h; cyLink += 6) {
      ctx.fillRect(x, cyLink, 2, 4);
    }
    return;
  }

  if (prop.kind === 'overlook_brazier') {
    ctx.fillStyle = '#1f3647';
    ctx.fillRect(x - 8, y + 6, 16, 22);
    ctx.fillStyle = '#335870';
    ctx.fillRect(x - 10, y + 4, 20, 4);
    const flicker = Math.floor(elapsed * 9 + x) % 2;
    ctx.fillStyle = '#2dd4bf';
    ctx.fillRect(x - 6, y - 4 - flicker, 12, 8 + flicker);
    ctx.fillStyle = '#ccfbf1';
    ctx.fillRect(x - 3, y - 2, 6, 5);
  }
}

function drawToxicPool(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  hue: 'green' | 'cyan',
  elapsed: number,
): void {
  const deep = hue === 'green' ? '#133d1f' : '#0b3642';
  const mid = hue === 'green' ? '#2c8c32' : '#127d82';
  const bright = hue === 'green' ? '#7ce83a' : '#2dd4bf';
  const crest = hue === 'green' ? '#c8ff6b' : '#99f6e4';

  ctx.fillStyle = deep;
  ctx.fillRect(x, y + 10, w, h - 10);
  ctx.fillStyle = mid;
  ctx.fillRect(x, y + 3, w, 10);
  ctx.fillStyle = bright;
  ctx.fillRect(x, y, w, 4);

  // Shimmering wave crests & bubbling spores
  ctx.fillStyle = crest;
  for (let wx = x + 4; wx < x + w - 8; wx += 18) {
    const shift = Math.round(Math.sin(elapsed * 2.5 + wx * 0.08) * 2);
    ctx.fillRect(wx + shift, y, 7, 1);
  }

  // Drifting vapor wisps above the toxic pool
  for (let vx = x + 16; vx < x + w - 24; vx += 44) {
    const floatY = Math.round(((elapsed * 14 + vx) % 26));
    const alpha = Math.max(0, 0.24 * (1 - floatY / 26));
    ctx.fillStyle =
      hue === 'green' ? `rgba(134, 239, 60, ${alpha})` : `rgba(45, 212, 191, ${alpha})`;
    ctx.fillRect(vx, y - 4 - floatY, 12, 3);
  }
}
