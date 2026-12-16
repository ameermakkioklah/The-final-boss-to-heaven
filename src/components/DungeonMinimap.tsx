import { useEffect, useRef } from 'react';
import {
  DUNGEON_CLIMBABLES,
  DUNGEON_HAZARD_POOLS,
  DUNGEON_OPENINGS,
  DUNGEON_PLATFORMS,
  DUNGEON_SOLID_BLOCKS,
} from '../game/dungeonMap';
import { TIER_COLORS } from '../game/equipment';
import type { Language, MinimapSnapshot } from '../game/types';

interface DungeonMinimapProps {
  lang: Language;
  minimap: MinimapSnapshot;
}

const MAP_W = 212;
const MAP_H = 88;
// Local zoomed neighborhood window around player (~2,200px wide x ~920px tall) for crisp Dead Cells readability
const VIEW_SPAN_X = 2240;
const VIEW_SPAN_Y = 920;

export function DungeonMinimap({ lang, minimap }: DungeonMinimapProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, MAP_W, MAP_H);

    // Compute camera-centered local world window clamped cleanly to dungeon bounds
    const halfW = VIEW_SPAN_X * 0.5;
    const halfH = VIEW_SPAN_Y * 0.5;
    const winX = Math.max(
      minimap.worldMinX - 80,
      Math.min(minimap.worldMaxX - VIEW_SPAN_X + 80, minimap.playerX - halfW),
    );
    const winY = Math.max(
      0,
      Math.min(Math.max(0, minimap.worldHeight - VIEW_SPAN_Y), minimap.playerY - halfH),
    );

    const sx = MAP_W / VIEW_SPAN_X;
    const sy = MAP_H / VIEW_SPAN_Y;
    const toX = (wx: number) => (wx - winX) * sx;
    const toY = (wy: number) => (wy - winY) * sy;

    // 0. Base stone chamber slate background (shows immediate local chamber silhouette)
    ctx.fillStyle = '#09111a';
    ctx.fillRect(0, 0, MAP_W, MAP_H);

    const worldSpanX = Math.max(1, minimap.worldMaxX - minimap.worldMinX);
    const cellWorldW = worldSpanX / Math.max(1, minimap.cols);
    const cellWorldH = minimap.worldHeight / Math.max(1, minimap.rows);
    const visitedSet = new Set<number>(minimap.visited);

    // 1. Explored corridor chambers (crisp luminous slate-teal Dead Cells interior)
    ctx.fillStyle = '#1e3a4d';
    for (const key of minimap.visited) {
      const gx = key % minimap.cols;
      const gy = Math.floor(key / minimap.cols);
      const wx = minimap.worldMinX + gx * cellWorldW;
      const wy = gy * cellWorldH;
      if (
        wx + cellWorldW < winX ||
        wx > winX + VIEW_SPAN_X ||
        wy + cellWorldH < winY ||
        wy > winY + VIEW_SPAN_Y
      ) {
        continue;
      }
      const rx = Math.floor(toX(wx));
      const ry = Math.floor(toY(wy));
      const rw = Math.ceil(cellWorldW * sx) + 1;
      const rh = Math.ceil(cellWorldH * sy) + 1;
      ctx.fillRect(rx, ry, rw, rh);
    }

    // Immediate live vision halo around player so surrounding corridor is ALWAYS legible
    const liveX = Math.floor(toX(minimap.playerX - 380));
    const liveY = Math.floor(toY(minimap.playerY - 210));
    ctx.fillStyle = '#24455c';
    ctx.fillRect(liveX, liveY, Math.ceil(760 * sx), Math.ceil(420 * sy));

    const isVisibleOrRevealed = (wx: number, wy: number) => {
      if (Math.abs(wx - minimap.playerX) < 520 && Math.abs(wy - minimap.playerY) < 320) {
        return true;
      }
      const gx = Math.max(
        0,
        Math.min(minimap.cols - 1, Math.floor((wx - minimap.worldMinX) / cellWorldW)),
      );
      const gy = Math.max(0, Math.min(minimap.rows - 1, Math.floor(wy / cellWorldH)));
      return visitedSet.has(gy * minimap.cols + gx);
    };

    // 2. Solid stone blocks & carved corridors with subtle top-surface trim
    for (const blk of DUNGEON_SOLID_BLOCKS) {
      if (
        blk.x + blk.w < winX ||
        blk.x > winX + VIEW_SPAN_X ||
        blk.y + blk.h < winY ||
        blk.y > winY + VIEW_SPAN_Y
      ) {
        continue;
      }
      const bx = Math.floor(toX(blk.x));
      const by = Math.floor(toY(blk.y));
      const bw = Math.max(1, Math.ceil(blk.w * sx));
      const bh = Math.max(1, Math.ceil(blk.h * sy));
      ctx.fillStyle = '#070a12';
      ctx.fillRect(bx, by, bw, bh);
      // Crisp stone floor/ceiling edge outline so walkable paths pop immediately!
      ctx.fillStyle = '#385c75';
      ctx.fillRect(bx, by, bw, 1);
    }

    // 3. One-way wooden scaffolding & bridges (subtle warm brown ledges)
    ctx.fillStyle = '#7c573c';
    for (const pl of DUNGEON_PLATFORMS) {
      if (
        pl.x + pl.w < winX ||
        pl.x > winX + VIEW_SPAN_X ||
        pl.y < winY ||
        pl.y > winY + VIEW_SPAN_Y
      ) {
        continue;
      }
      if (!isVisibleOrRevealed(pl.x + pl.w * 0.5, pl.y)) continue;
      ctx.fillRect(Math.floor(toX(pl.x)), Math.round(toY(pl.y)), Math.max(2, Math.ceil(pl.w * sx)), 1);
    }

    // 4. Hazard pools (toxic green / molten orange strips)
    for (const pool of DUNGEON_HAZARD_POOLS) {
      if (
        pool.x + pool.w < winX ||
        pool.x > winX + VIEW_SPAN_X ||
        pool.y + pool.h < winY ||
        pool.y > winY + VIEW_SPAN_Y
      ) {
        continue;
      }
      ctx.fillStyle = pool.kind === 'poison' ? '#84cc16' : '#f97316';
      ctx.fillRect(
        Math.floor(toX(pool.x)),
        Math.round(toY(pool.y)),
        Math.max(2, Math.ceil(pool.w * sx)),
        2,
      );
    }

    // 5. Open vertical shafts & drop-through passages (bright amber/cyan markers!)
    for (const op of DUNGEON_OPENINGS) {
      if (
        op.x + op.w < winX ||
        op.x > winX + VIEW_SPAN_X ||
        op.y < winY - 30 ||
        op.y > winY + VIEW_SPAN_Y + 30
      ) {
        continue;
      }
      const ox = Math.floor(toX(op.x));
      const oy = Math.round(toY(op.y));
      const ow = Math.max(4, Math.ceil(op.w * sx));
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(ox, oy - 1, ow, 2);
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(ox + Math.floor(ow * 0.5) - 1, oy - 1, 2, 2);
    }

    // 6. Climbable ladders & vertical iron chains (bright cyan vertical lines)
    for (const cl of DUNGEON_CLIMBABLES) {
      if (
        cl.x < winX - 16 ||
        cl.x > winX + VIEW_SPAN_X + 16 ||
        cl.y + cl.h < winY ||
        cl.y > winY + VIEW_SPAN_Y
      ) {
        continue;
      }
      const cx = Math.round(toX(cl.x));
      const cy = Math.floor(toY(cl.y));
      const ch = Math.max(3, Math.ceil(cl.h * sy));
      ctx.fillStyle = cl.kind === 'ladder' ? '#fbbf24' : '#5eead4';
      ctx.fillRect(cx, cy, 2, ch);
    }

    // 7. Unopened chests (bright gold dots)
    for (const ch of minimap.chests) {
      if (ch.opened) continue;
      if (ch.x < winX || ch.x > winX + VIEW_SPAN_X || ch.y < winY || ch.y > winY + VIEW_SPAN_Y) {
        continue;
      }
      const mx = Math.round(toX(ch.x));
      const my = Math.round(toY(ch.y - 16));
      ctx.fillStyle = '#09070f';
      ctx.fillRect(mx - 2, my - 2, 5, 5);
      ctx.fillStyle = '#facc15';
      ctx.fillRect(mx - 1, my - 1, 3, 3);
    }

    // 8. Ground loot items (tier-colored glints)
    for (const lt of minimap.loots) {
      if (lt.x < winX || lt.x > winX + VIEW_SPAN_X || lt.y < winY || lt.y > winY + VIEW_SPAN_Y) {
        continue;
      }
      const mx = Math.round(toX(lt.x));
      const my = Math.round(toY(lt.y - 12));
      ctx.fillStyle = TIER_COLORS[lt.tier].border;
      ctx.fillRect(mx - 1, my - 1, 3, 3);
    }

    // 9. Living Enemy & Elite Crimson Pings
    for (const en of minimap.enemies) {
      if (en.x < winX || en.x > winX + VIEW_SPAN_X || en.y < winY || en.y > winY + VIEW_SPAN_Y) {
        continue;
      }
      const ex = Math.round(toX(en.x));
      const ey = Math.round(toY(en.y - 18));
      if (en.elite) {
        ctx.fillStyle = '#7f1d1d';
        ctx.fillRect(ex - 2, ey - 2, 5, 5);
        ctx.fillStyle = '#fb923c';
        ctx.fillRect(ex - 1, ey - 1, 3, 3);
      } else {
        ctx.fillStyle = '#ef4444';
        ctx.fillRect(ex - 1, ey - 1, 3, 3);
      }
    }

    // 10. Sanctum NightBorne Boss Beacon (or directional edge chevron if off-screen!)
    if (!minimap.bossPos.defeated) {
      const bxRaw = toX(minimap.bossPos.x);
      const byRaw = toY(minimap.bossPos.y - 40);
      if (bxRaw >= 4 && bxRaw <= MAP_W - 4 && byRaw >= 4 && byRaw <= MAP_H - 4) {
        const bx = Math.round(bxRaw);
        const by = Math.round(byRaw);
        ctx.fillStyle = '#581c87';
        ctx.fillRect(bx - 4, by - 4, 8, 8);
        ctx.fillStyle = '#e879f9';
        ctx.fillRect(bx - 3, by - 3, 6, 6);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(bx - 1, by - 1, 2, 2);
      } else {
        // Clamp directional boss indicator to edge of minimap pointing toward Sanctum!
        const ex = Math.max(6, Math.min(MAP_W - 6, Math.round(bxRaw)));
        const ey = Math.max(6, Math.min(MAP_H - 6, Math.round(byRaw)));
        ctx.fillStyle = '#4c1d95';
        ctx.fillRect(ex - 4, ey - 4, 8, 8);
        ctx.fillStyle = '#e879f9';
        ctx.fillRect(ex - 3, ey - 3, 6, 6);
        ctx.fillStyle = '#ffffff';
        // Right-pointing arrow pixel glyph toward eastern Sanctum
        ctx.fillRect(ex - 1, ey - 2, 2, 5);
        ctx.fillRect(ex + 1, ey - 1, 2, 3);
      }
    }

    // 11. Bright White Directional Player Arrow
    const px = Math.round(toX(minimap.playerX));
    const py = Math.round(toY(minimap.playerY - 18));
    const dir = minimap.playerFacing;
    ctx.fillStyle = '#09070f';
    ctx.fillRect(px - 4, py - 4, 8, 8);
    ctx.fillStyle = '#ffffff';
    // Crisp 5x5 directional chevron facing left or right
    ctx.fillRect(px - dir * 2, py - 2, 2, 5);
    ctx.fillRect(px, py - 1, 2, 3);
    ctx.fillRect(px + dir * 2, py, 2, 1);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(px - dir * 2, py, 1, 1);
  }, [minimap]);

  return (
    <div
      dir="ltr"
      className="bg-[#0b0e17]/92 border-2 border-[#3f5970] p-1 pixel-frame shadow-[0_8px_20px_rgba(0,0,0,0.68)]"
      aria-label={lang === 'ar' ? 'خريطة السراديب' : 'Dungeon Minimap'}
    >
      <div className="flex items-center justify-between px-0.5 pb-0.5 text-[9px] font-mono-num uppercase tracking-wider text-[#9db6c9]">
        <span>{lang === 'ar' ? 'الخريطة' : 'MAP'}</span>
        <span className="flex items-center gap-1.5">
          <span className="inline-block w-1.5 h-1.5 bg-red-500" title="Enemies" />
          <span className="inline-block w-1.5 h-1.5 bg-amber-300" title="Chests" />
          <span className="inline-block w-1.5 h-1.5 bg-cyan-300" title="Shafts" />
          <span className="inline-block w-1.5 h-1.5 bg-fuchsia-400" title="Boss" />
        </span>
      </div>
      <canvas
        ref={canvasRef}
        width={MAP_W}
        height={MAP_H}
        className="w-[180px] h-[75px] sm:w-[212px] sm:h-[88px] pixelated block border border-[#24394a]"
      />
    </div>
  );
}
