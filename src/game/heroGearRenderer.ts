import { ShieldType, WeaponType } from './types';

export type HeroGearPose =
  | 'idle'
  | 'run'
  | 'jump'
  | 'fall'
  | 'windup'
  | 'active'
  | 'recovery'
  | 'parry'
  | 'guard'
  | 'hurt'
  | 'dive'
  | 'roll'
  | 'death';

export interface HeroGearDrawOpts {
  footX: number;
  footY: number;
  facing: 1 | -1;
  pose: HeroGearPose;
  elapsed: number;
  animFrame: number;
  weapon: WeaponType;
  secondaryWeapon: WeaponType | null;
  shield: ShieldType | null;
  comboStep: number;
  phaseProgress: number; // 0..1 inside windup / active / recovery / parry
  awakened: boolean;
  flash: boolean;
}

export interface HeroWeaponSlashOpts {
  x: number;
  y: number;
  facing: 1 | -1;
  weapon: WeaponType;
  comboStep: number;
  progress: number; // 0..1
  isCrit: boolean;
  awakened: boolean;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  return [c, ctx];
}

function px(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  color: string,
): void {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, h);
}

interface WeaponSpriteAsset {
  canvas: HTMLCanvasElement;
  pivotX: number;
  pivotY: number;
}

interface ShieldSpriteAsset {
  canvas: HTMLCanvasElement;
  pivotX: number;
  pivotY: number;
}

const OUTLINE = '#120b1e';

function buildKatanaSprite(): WeaponSpriteAsset {
  const [c, ctx] = makeCanvas(44, 11);
  // Tsuka (crimson-wrapped handle)
  px(ctx, 1, 5, 9, 4, OUTLINE);
  px(ctx, 2, 6, 7, 2, '#7f1d1d');
  px(ctx, 3, 6, 1, 2, '#dc2626');
  px(ctx, 5, 6, 1, 2, '#dc2626');
  px(ctx, 7, 6, 1, 2, '#dc2626');
  px(ctx, 1, 6, 1, 2, '#fbbf24'); // pommel cap

  // Golden Tsuba guard
  px(ctx, 9, 3, 4, 8, OUTLINE);
  px(ctx, 10, 4, 2, 6, '#f59e0b');
  px(ctx, 10, 4, 1, 2, '#fef08a');

  // Sleek subtly curved silver-steel blade
  px(ctx, 12, 4, 14, 5, OUTLINE);
  px(ctx, 25, 3, 12, 5, OUTLINE);
  px(ctx, 36, 2, 7, 4, OUTLINE);
  // Spine (cool slate)
  px(ctx, 13, 5, 13, 1, '#94a3b8');
  px(ctx, 26, 4, 11, 1, '#94a3b8');
  px(ctx, 37, 3, 4, 1, '#cbd5e1');
  // Razor edge (bright gleaming silver-white)
  px(ctx, 13, 6, 13, 2, '#e2e8f0');
  px(ctx, 26, 5, 11, 2, '#f1f5f9');
  px(ctx, 37, 4, 5, 1, '#ffffff');
  px(ctx, 15, 7, 10, 1, '#ffffff');
  px(ctx, 27, 6, 10, 1, '#ffffff');
  px(ctx, 41, 3, 2, 1, '#ffffff'); // razor tip

  return { canvas: c, pivotX: 7, pivotY: 7 };
}

function buildBroadswordSprite(): WeaponSpriteAsset {
  const [c, ctx] = makeCanvas(46, 15);
  // Pommel & leather grip
  px(ctx, 0, 5, 4, 5, OUTLINE);
  px(ctx, 1, 6, 2, 3, '#cbd5e1');
  px(ctx, 1, 6, 1, 1, '#ffffff');
  px(ctx, 3, 5, 7, 5, OUTLINE);
  px(ctx, 4, 6, 5, 3, '#5c3a21');
  px(ctx, 5, 6, 1, 3, '#8c5a32');
  px(ctx, 7, 6, 1, 3, '#8c5a32');

  // Broad knightly crossguard
  px(ctx, 9, 1, 5, 13, OUTLINE);
  px(ctx, 10, 2, 3, 11, '#94a3b8');
  px(ctx, 10, 2, 2, 2, '#fde047');
  px(ctx, 10, 11, 2, 2, '#fde047');
  px(ctx, 10, 6, 3, 3, '#f59e0b');
  px(ctx, 11, 7, 1, 1, '#fef08a');

  // Wide knightly greatsword blade
  px(ctx, 13, 3, 27, 9, OUTLINE);
  px(ctx, 39, 4, 4, 7, OUTLINE);
  px(ctx, 42, 5, 3, 5, OUTLINE);
  px(ctx, 44, 6, 2, 3, OUTLINE);
  // Top bright bevel
  px(ctx, 14, 4, 25, 2, '#e2e8f0');
  px(ctx, 15, 4, 23, 1, '#ffffff');
  // Central fuller groove
  px(ctx, 14, 6, 22, 2, '#64748b');
  px(ctx, 15, 7, 20, 1, '#475569');
  // Bottom steel bevel
  px(ctx, 14, 8, 25, 3, '#94a3b8');
  px(ctx, 16, 10, 22, 1, '#cbd5e1');
  // Tip gleam
  px(ctx, 39, 5, 3, 5, '#e2e8f0');
  px(ctx, 42, 6, 2, 3, '#ffffff');
  px(ctx, 44, 7, 1, 1, '#ffffff');

  return { canvas: c, pivotX: 8, pivotY: 7 };
}

function buildDaggerSprite(): WeaponSpriteAsset {
  const [c, ctx] = makeCanvas(22, 10);
  // Crimson pommel & wrapped hilt
  px(ctx, 0, 4, 6, 4, OUTLINE);
  px(ctx, 1, 5, 1, 2, '#ef4444');
  px(ctx, 2, 5, 3, 2, '#334155');
  // Small fierce guard
  px(ctx, 5, 2, 3, 7, OUTLINE);
  px(ctx, 6, 3, 1, 5, '#94a3b8');
  // Wicked curved assassin blade with emerald-white edge
  px(ctx, 7, 3, 9, 5, OUTLINE);
  px(ctx, 15, 2, 6, 4, OUTLINE);
  px(ctx, 8, 4, 8, 1, '#475569');
  px(ctx, 8, 5, 8, 2, '#a7f3d0');
  px(ctx, 10, 6, 6, 1, '#ecfdf5');
  px(ctx, 16, 3, 4, 2, '#6ee7b7');
  px(ctx, 18, 3, 3, 1, '#ffffff');

  return { canvas: c, pivotX: 4, pivotY: 5 };
}

function buildSpearSprite(): WeaponSpriteAsset {
  const [c, ctx] = makeCanvas(68, 13);
  // Butt iron spike
  px(ctx, 0, 5, 5, 3, OUTLINE);
  px(ctx, 1, 6, 3, 1, '#94a3b8');

  // Long reinforced dark oak & iron-banded shaft
  px(ctx, 4, 4, 44, 5, OUTLINE);
  px(ctx, 5, 5, 42, 3, '#6b3e26');
  px(ctx, 5, 5, 42, 1, '#9c6644');
  // Iron grip collars
  px(ctx, 16, 4, 4, 5, OUTLINE);
  px(ctx, 17, 5, 2, 3, '#94a3b8');
  px(ctx, 32, 4, 4, 5, OUTLINE);
  px(ctx, 33, 5, 2, 3, '#94a3b8');

  // Crimson silk war tassel hanging under spear collar
  px(ctx, 43, 8, 7, 5, OUTLINE);
  px(ctx, 44, 9, 5, 3, '#dc2626');
  px(ctx, 45, 9, 3, 1, '#f87171');
  px(ctx, 44, 11, 2, 1, '#991b1b');

  // Broad diamond dark-steel spearhead
  px(ctx, 47, 3, 6, 7, OUTLINE);
  px(ctx, 52, 2, 8, 9, OUTLINE);
  px(ctx, 59, 3, 5, 7, OUTLINE);
  px(ctx, 63, 4, 4, 5, OUTLINE);
  px(ctx, 66, 5, 2, 3, OUTLINE);
  // Spearhead shading
  px(ctx, 48, 4, 4, 5, '#64748b');
  px(ctx, 49, 5, 2, 3, '#fbbf24'); // gold collar band
  px(ctx, 53, 3, 7, 3, '#e2e8f0');
  px(ctx, 54, 3, 5, 1, '#ffffff');
  px(ctx, 53, 6, 9, 1, '#ffffff'); // center gleam ridge
  px(ctx, 53, 7, 7, 3, '#64748b');
  px(ctx, 54, 9, 5, 1, '#94a3b8');
  px(ctx, 60, 4, 4, 5, '#cbd5e1');
  px(ctx, 63, 5, 3, 3, '#f1f5f9');
  px(ctx, 66, 6, 1, 1, '#ffffff');

  return { canvas: c, pivotX: 25, pivotY: 6 };
}

function buildAxeSprite(): WeaponSpriteAsset {
  const [c, ctx] = makeCanvas(50, 26);
  // Heavy iron-bound wooden battle haft
  px(ctx, 0, 10, 4, 6, OUTLINE);
  px(ctx, 1, 11, 2, 4, '#94a3b8'); // pommel
  px(ctx, 3, 10, 42, 6, OUTLINE);
  px(ctx, 4, 11, 40, 4, '#5c3317');
  px(ctx, 4, 11, 40, 1, '#8c5228');
  // Grip leather straps
  px(ctx, 9, 11, 2, 4, '#991b1b');
  px(ctx, 13, 11, 2, 4, '#991b1b');
  px(ctx, 22, 11, 2, 4, '#334155');
  // Top finial spike
  px(ctx, 44, 11, 5, 4, OUTLINE);
  px(ctx, 45, 12, 3, 2, '#cbd5e1');

  // Massive double-headed crescent battle axe head
  // Upper blade
  px(ctx, 28, 2, 16, 9, OUTLINE);
  px(ctx, 26, 4, 19, 7, OUTLINE);
  px(ctx, 30, 1, 12, 3, OUTLINE);
  // Lower blade
  px(ctx, 28, 15, 16, 9, OUTLINE);
  px(ctx, 26, 15, 19, 7, OUTLINE);
  px(ctx, 30, 22, 12, 3, OUTLINE);
  // Central forged iron collar & ember rune
  px(ctx, 31, 9, 10, 8, OUTLINE);
  px(ctx, 32, 10, 8, 6, '#334155');
  px(ctx, 34, 11, 4, 4, '#f97316');
  px(ctx, 35, 12, 2, 2, '#fef08a');

  // Upper blade dark iron fill + razor steel edge
  px(ctx, 28, 4, 15, 6, '#475569');
  px(ctx, 30, 3, 12, 3, '#94a3b8');
  px(ctx, 29, 2, 14, 2, '#e2e8f0');
  px(ctx, 31, 2, 10, 1, '#ffffff');
  px(ctx, 27, 5, 2, 4, '#e2e8f0');
  px(ctx, 42, 4, 2, 5, '#cbd5e1');

  // Lower blade dark iron fill + razor steel edge
  px(ctx, 28, 16, 15, 6, '#334155');
  px(ctx, 30, 20, 12, 3, '#94a3b8');
  px(ctx, 29, 22, 14, 2, '#e2e8f0');
  px(ctx, 31, 23, 10, 1, '#ffffff');
  px(ctx, 27, 17, 2, 4, '#cbd5e1');
  px(ctx, 42, 17, 2, 5, '#cbd5e1');

  return { canvas: c, pivotX: 11, pivotY: 13 };
}

function buildMaceSprite(): WeaponSpriteAsset {
  const [c, ctx] = makeCanvas(46, 22);
  // Heavy iron-riveted shaft
  px(ctx, 0, 8, 4, 6, OUTLINE);
  px(ctx, 1, 9, 2, 4, '#f59e0b'); // gold pommel
  px(ctx, 3, 8, 27, 6, OUTLINE);
  px(ctx, 4, 9, 25, 4, '#475569');
  px(ctx, 4, 9, 25, 1, '#94a3b8');
  px(ctx, 8, 9, 8, 4, '#78350f');
  px(ctx, 24, 8, 4, 6, OUTLINE);
  px(ctx, 25, 9, 2, 4, '#fbbf24'); // golden collar

  // Massive spiked iron morningstar head
  px(ctx, 28, 4, 14, 14, OUTLINE);
  px(ctx, 30, 2, 10, 18, OUTLINE);
  px(ctx, 27, 6, 16, 10, OUTLINE);
  // Head iron body & highlights
  px(ctx, 29, 5, 12, 12, '#334155');
  px(ctx, 31, 4, 8, 14, '#475569');
  px(ctx, 30, 6, 10, 4, '#64748b');
  px(ctx, 32, 5, 5, 3, '#cbd5e1');
  px(ctx, 33, 6, 2, 2, '#ffffff');
  // Gold central bands
  px(ctx, 34, 5, 2, 12, '#d97706');
  px(ctx, 29, 10, 12, 2, '#d97706');
  px(ctx, 34, 10, 2, 2, '#fef08a');

  // Protruding gleaming steel spikes
  // Top spike
  px(ctx, 33, 0, 4, 4, OUTLINE);
  px(ctx, 34, 1, 2, 2, '#f1f5f9');
  // Bottom spike
  px(ctx, 33, 18, 4, 4, OUTLINE);
  px(ctx, 34, 19, 2, 2, '#cbd5e1');
  // Front tip spike
  px(ctx, 41, 9, 5, 4, OUTLINE);
  px(ctx, 42, 10, 3, 2, '#ffffff');
  // Diagonal corner spikes
  px(ctx, 40, 3, 4, 4, OUTLINE);
  px(ctx, 41, 4, 2, 2, '#e2e8f0');
  px(ctx, 40, 15, 4, 4, OUTLINE);
  px(ctx, 41, 16, 2, 2, '#cbd5e1');
  px(ctx, 26, 3, 4, 4, OUTLINE);
  px(ctx, 27, 4, 2, 2, '#e2e8f0');
  px(ctx, 26, 15, 4, 4, OUTLINE);
  px(ctx, 27, 16, 2, 2, '#94a3b8');

  return { canvas: c, pivotX: 10, pivotY: 11 };
}

function buildIronBucklerSprite(): ShieldSpriteAsset {
  const [c, ctx] = makeCanvas(14, 16);
  // Crisp round iron buckler
  px(ctx, 3, 0, 8, 16, OUTLINE);
  px(ctx, 1, 2, 12, 12, OUTLINE);
  px(ctx, 0, 4, 14, 8, OUTLINE);
  // Outer steel rim
  px(ctx, 4, 1, 6, 14, '#94a3b8');
  px(ctx, 2, 3, 10, 10, '#94a3b8');
  px(ctx, 1, 5, 12, 6, '#cbd5e1');
  px(ctx, 4, 1, 5, 2, '#f1f5f9');
  // Dark forged inner face
  px(ctx, 4, 3, 6, 10, '#334155');
  px(ctx, 3, 5, 8, 6, '#475569');
  // Central brass boss rivet
  px(ctx, 5, 6, 4, 4, OUTLINE);
  px(ctx, 6, 7, 2, 2, '#fbbf24');
  px(ctx, 6, 7, 1, 1, '#fef08a');
  // Rim rivets
  px(ctx, 7, 2, 1, 1, '#ffffff');
  px(ctx, 7, 13, 1, 1, '#e2e8f0');
  px(ctx, 11, 7, 1, 2, '#ffffff');

  return { canvas: c, pivotX: 6, pivotY: 8 };
}

function buildSpikedShieldSprite(): ShieldSpriteAsset {
  const [c, ctx] = makeCanvas(18, 20);
  // Jagged war-shield body
  px(ctx, 3, 2, 10, 16, OUTLINE);
  px(ctx, 1, 4, 13, 12, OUTLINE);
  // Dark forged iron rim
  px(ctx, 4, 3, 8, 14, '#475569');
  px(ctx, 2, 5, 11, 10, '#64748b');
  // Crimson war plate
  px(ctx, 4, 5, 7, 10, '#991b1b');
  px(ctx, 5, 6, 5, 8, '#dc2626');
  px(ctx, 6, 7, 3, 4, '#f87171');
  // Protruding gleaming steel spikes
  // Top spike
  px(ctx, 6, 0, 4, 4, OUTLINE);
  px(ctx, 7, 1, 2, 2, '#f1f5f9');
  // Bottom spike
  px(ctx, 6, 16, 4, 4, OUTLINE);
  px(ctx, 7, 17, 2, 2, '#cbd5e1');
  // Forward boss spike
  px(ctx, 11, 8, 7, 4, OUTLINE);
  px(ctx, 12, 9, 5, 2, '#e2e8f0');
  px(ctx, 14, 9, 3, 1, '#ffffff');
  // Upper/lower front studs
  px(ctx, 11, 4, 5, 3, OUTLINE);
  px(ctx, 12, 5, 3, 1, '#f8fafc');
  px(ctx, 11, 13, 5, 3, OUTLINE);
  px(ctx, 12, 14, 3, 1, '#cbd5e1');

  return { canvas: c, pivotX: 7, pivotY: 10 };
}

function buildObsidianTowerSprite(): ShieldSpriteAsset {
  const [c, ctx] = makeCanvas(17, 29);
  // Tall gothic kite-tower shield silhouette
  px(ctx, 3, 0, 11, 3, OUTLINE);
  px(ctx, 1, 2, 15, 21, OUTLINE);
  px(ctx, 2, 22, 13, 4, OUTLINE);
  px(ctx, 4, 25, 9, 3, OUTLINE);
  px(ctx, 6, 27, 5, 2, OUTLINE);

  // Heavy silver-steel gothic frame
  px(ctx, 4, 1, 9, 2, '#cbd5e1');
  px(ctx, 2, 3, 13, 19, '#64748b');
  px(ctx, 3, 3, 11, 2, '#e2e8f0');
  px(ctx, 12, 4, 3, 17, '#94a3b8');
  px(ctx, 13, 5, 1, 15, '#f1f5f9');
  px(ctx, 3, 22, 11, 3, '#64748b');
  px(ctx, 5, 25, 7, 2, '#94a3b8');

  // Deep obsidian-violet fortress face
  px(ctx, 4, 5, 8, 17, '#1e1b4b');
  px(ctx, 5, 6, 6, 15, '#312e81');
  px(ctx, 5, 22, 6, 2, '#1e1b4b');

  // Glowing arcane amethyst rune spine & cross
  px(ctx, 7, 6, 3, 15, '#a855f7');
  px(ctx, 8, 7, 1, 13, '#f3e8ff');
  px(ctx, 5, 11, 7, 3, '#c084fc');
  px(ctx, 6, 12, 5, 1, '#ffffff');
  // Corner gold studs
  px(ctx, 3, 4, 1, 1, '#fde047');
  px(ctx, 13, 4, 1, 1, '#fde047');
  px(ctx, 8, 25, 1, 2, '#e9d5ff');

  return { canvas: c, pivotX: 7, pivotY: 14 };
}

let cachedWeapons: Record<WeaponType, WeaponSpriteAsset> | null = null;
let cachedShields: Record<ShieldType, ShieldSpriteAsset> | null = null;

function getWeaponAssets(): Record<WeaponType, WeaponSpriteAsset> {
  if (!cachedWeapons) {
    cachedWeapons = {
      katana: buildKatanaSprite(),
      broadsword: buildBroadswordSprite(),
      daggers: buildDaggerSprite(),
      spear: buildSpearSprite(),
      axe: buildAxeSprite(),
      mace: buildMaceSprite(),
    };
  }
  return cachedWeapons;
}

function getShieldAssets(): Record<ShieldType, ShieldSpriteAsset> {
  if (!cachedShields) {
    cachedShields = {
      iron_buckler: buildIronBucklerSprite(),
      spiked_shield: buildSpikedShieldSprite(),
      obsidian_tower: buildObsidianTowerSprite(),
    };
  }
  return cachedShields;
}

function blitSprite(
  ctx: CanvasRenderingContext2D,
  canvas: HTMLCanvasElement,
  pivotX: number,
  pivotY: number,
  x: number,
  y: number,
  facing: 1 | -1,
  angleRad: number,
  scale = 1,
): void {
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.translate(Math.round(x), Math.round(y));
  if (facing === -1) ctx.scale(-1, 1);
  if (angleRad !== 0) ctx.rotate(angleRad);
  if (scale !== 1) ctx.scale(scale, scale);
  ctx.drawImage(canvas, -pivotX, -pivotY);
  ctx.restore();
}

/**
 * Draws secondary slung weapon (when dual-wielding 2 weapons) OR slung shield
 * behind Martial Hero's back/rear shoulder, plus off-hand twin dagger.
 */
export function drawHeroBackGear(
  ctx: CanvasRenderingContext2D,
  opts: HeroGearDrawOpts,
): void {
  if (opts.pose === 'death') return;
  const weapons = getWeaponAssets();
  const shields = getShieldAssets();
  const dir = opts.facing;
  const bob = opts.pose === 'run' ? (opts.animFrame % 2 === 0 ? -1 : 1) : 0;
  const idleBob = opts.pose === 'idle' ? (Math.sin(opts.elapsed * 4.2) > 0.25 ? -1 : 0) : 0;

  // If player has a shield equipped and is NOT actively blocking/parrying,
  // sling it neatly across his back/rear shoulder behind his sprite (never pasted over his chest!)
  if (opts.shield && opts.pose !== 'parry' && opts.pose !== 'guard') {
    const sAsset = shields[opts.shield];
    const sScale = opts.shield === 'obsidian_tower' ? 0.88 : 0.92;
    blitSprite(
      ctx,
      sAsset.canvas,
      sAsset.pivotX,
      sAsset.pivotY,
      opts.footX - dir * 8,
      opts.footY - 25 + bob + idleBob,
      dir,
      0.16,
      sScale,
    );
  }

  // If player holds 2 weapons (no shield), sling the inactive slot's weapon across Martial Hero's back
  if (opts.secondaryWeapon && !opts.shield) {
    const sec = weapons[opts.secondaryWeapon];
    const scale = opts.secondaryWeapon === 'spear' ? 0.84 : 0.9;
    blitSprite(
      ctx,
      sec.canvas,
      sec.pivotX,
      sec.pivotY,
      opts.footX - dir * 7,
      opts.footY - 26 + bob + idleBob,
      dir,
      -2.25,
      scale,
    );
  }

  // Twin Daggers: off-hand dagger held ready in rear hand during idle/run/jump/fall/windup
  if (opts.weapon === 'daggers' && opts.pose !== 'parry' && opts.pose !== 'guard') {
    const dag = weapons.daggers;
    let ox = opts.footX - dir * 6;
    let oy = opts.footY - 20 + bob + idleBob;
    let ang = 2.45;
    if (opts.pose === 'windup') {
      ox = opts.footX - dir * 4;
      oy = opts.footY - 25;
      ang = -1.95;
    } else if (opts.pose === 'active') {
      ox = opts.footX + dir * 13;
      oy = opts.footY - 20;
      ang = opts.comboStep === 2 ? -0.45 : 0.38;
    } else if (opts.pose === 'recovery') {
      ox = opts.footX + dir * 8;
      oy = opts.footY - 19;
      ang = 0.72;
    }
    blitSprite(ctx, dag.canvas, dag.pivotX, dag.pivotY, ox, oy, dir, ang, 1.0);
  }
}

/**
 * Draws Martial Hero's custom non-Katana weapon cleanly anchored at his shoulder/weapon hand
 * AND snaps his equipped shield boldly in front ONLY when actively Parrying or Guarding.
 * When active weapon is Katana, his native sprite katana shines with zero double-sword overlay!
 */
export function drawHeroEquippedGear(
  ctx: CanvasRenderingContext2D,
  opts: HeroGearDrawOpts,
): void {
  if (opts.pose === 'death') return;
  const weapons = getWeaponAssets();
  const shields = getShieldAssets();
  const dir = opts.facing;
  const idleBob = Math.sin(opts.elapsed * 4.2) > 0.25 ? -1 : 0;
  const runBob = opts.animFrame % 2 === 0 ? -1 : 1;

  // --- 1. MAIN HAND WEAPON (SKIP FOR KATANA — NATIVE SPRITE ALREADY HOLDS KATANA!) ---
  if (opts.weapon !== 'katana') {
    const wAsset = weapons[opts.weapon];
    let wx = opts.footX + dir * 3;
    let wy = opts.footY - 24 + idleBob;
    let wAngle = -1.15;

    const isHeavy = opts.weapon === 'axe' || opts.weapon === 'mace';
    const isSpear = opts.weapon === 'spear';
    const isDaggers = opts.weapon === 'daggers';

    switch (opts.pose) {
      case 'idle':
        if (isHeavy) {
          // Battle Axe / Heavy Mace rested heroically over rear shoulder
          wx = opts.footX - dir * 1;
          wy = opts.footY - 26 + idleBob;
          wAngle = -1.26;
        } else if (isSpear) {
          // Diagonal war-lance carry over shoulder (never horizontal through waist)
          wx = opts.footX + dir * 1;
          wy = opts.footY - 24 + idleBob;
          wAngle = -0.68;
        } else if (isDaggers) {
          // Reverse/low grip cleanly angled at weapon hand
          wx = opts.footX + dir * 7;
          wy = opts.footY - 19 + idleBob;
          wAngle = 0.56;
        } else {
          // Broadsword rested cleanly up over rear shoulder
          wx = opts.footX - dir * 1;
          wy = opts.footY - 25 + idleBob;
          wAngle = -1.18;
        }
        break;

      case 'run':
      case 'roll':
        if (isHeavy) {
          wx = opts.footX - dir * 1;
          wy = opts.footY - 26 + runBob;
          wAngle = -1.42;
        } else if (isSpear) {
          wx = opts.footX + dir * 3;
          wy = opts.footY - 24 + runBob;
          wAngle = -0.46;
        } else if (isDaggers) {
          wx = opts.footX + dir * 8;
          wy = opts.footY - 19 + runBob;
          wAngle = 0.44;
        } else {
          // Broadsword angled back cleanly while sprinting
          wx = opts.footX - dir * 2;
          wy = opts.footY - 24 + runBob;
          wAngle = -1.36;
        }
        break;

      case 'jump':
      case 'fall':
        if (isHeavy) {
          wx = opts.footX - dir * 1;
          wy = opts.footY - 28;
          wAngle = opts.pose === 'jump' ? -1.52 : -0.95;
        } else if (isSpear) {
          wx = opts.footX + dir * 3;
          wy = opts.footY - 26;
          wAngle = opts.pose === 'jump' ? -0.62 : 0.28;
        } else if (isDaggers) {
          wx = opts.footX + dir * 8;
          wy = opts.footY - 22;
          wAngle = opts.pose === 'jump' ? -0.35 : 0.52;
        } else {
          wx = opts.footX + dir * 1;
          wy = opts.footY - 27;
          wAngle = opts.pose === 'jump' ? -1.32 : -0.58;
        }
        break;

      case 'dive':
        wx = opts.footX + dir * 4;
        wy = opts.footY - 14;
        wAngle = 1.48; // Plunging straight downward!
        break;

      case 'windup': {
        const p = Math.max(0, Math.min(1, opts.phaseProgress));
        if (isHeavy) {
          // Visibly heft massive Battle Axe / Heavy Mace HIGH back over shoulder!
          wx = opts.footX - dir * (4 + p * 6);
          wy = opts.footY - (29 + p * 9);
          wAngle = -1.42 - p * 1.02;
        } else if (isSpear) {
          // Pull spear shaft back cleanly at shoulder height ready to lunge
          wx = opts.footX - dir * (3 + p * 10);
          wy = opts.footY - 24;
          wAngle = -0.06;
        } else if (isDaggers) {
          wx = opts.footX + dir * (3 - p * 5);
          wy = opts.footY - (23 + p * 3);
          wAngle = opts.comboStep === 2 ? 0.95 : -1.2;
        } else {
          // Broadsword overhead/low draw coil
          wx = opts.footX - dir * (3 + p * 5);
          wy = opts.footY - (26 + p * 6);
          wAngle = opts.comboStep === 2 ? 1.15 : -2.02;
        }
        break;
      }

      case 'active': {
        const p = Math.max(0, Math.min(1, opts.phaseProgress));
        if (isHeavy) {
          // Brutal overhead-to-ground smash!
          wx = opts.footX + dir * (9 + p * 5);
          wy = opts.footY - (28 - p * 11);
          wAngle = -0.58 + p * 1.24;
        } else if (isSpear) {
          // Explosive long forward lance thrust!
          const lunge = Math.sin(Math.min(1, p * 1.35) * Math.PI * 0.5);
          wx = opts.footX + dir * (6 + lunge * 16);
          wy = opts.footY - 24;
          wAngle = 0.0;
        } else if (isDaggers) {
          wx = opts.footX + dir * (11 + p * 5);
          wy = opts.footY - 22;
          wAngle = opts.comboStep === 2 ? -0.48 + p * 0.96 : 0.52 - p * 0.96;
        } else {
          // Broadsword sweeping arc
          wx = opts.footX + dir * (10 + p * 5);
          wy = opts.footY - 24;
          wAngle = opts.comboStep === 2 ? 0.58 - p * 1.22 : -0.62 + p * 1.32;
        }
        break;
      }

      case 'recovery': {
        const p = Math.max(0, Math.min(1, opts.phaseProgress));
        if (isHeavy) {
          // Heavy follow-through held low near floor before lifting back to shoulder
          wx = opts.footX + dir * (10 - p * 8);
          wy = opts.footY - (16 + p * 8);
          wAngle = 0.68 - p * 1.35;
        } else if (isSpear) {
          wx = opts.footX + dir * (18 - p * 14);
          wy = opts.footY - 24;
          wAngle = -0.52 * p;
        } else if (isDaggers) {
          wx = opts.footX + dir * (10 - p * 3);
          wy = opts.footY - 20;
          wAngle = (opts.comboStep === 2 ? -0.35 : 0.58) * (1 - p * 0.35);
        } else {
          wx = opts.footX + dir * (10 - p * 9);
          wy = opts.footY - (22 + p * 3);
          wAngle = (opts.comboStep === 2 ? -0.48 : 0.62) * (1 - p) - 1.1 * p;
        }
        break;
      }

      case 'parry':
      case 'guard':
        // Weapon tucked cleanly behind shoulder while shield is raised front-and-center
        wx = opts.footX - dir * 3;
        wy = opts.footY - 25;
        wAngle = isHeavy ? -1.48 : -1.22;
        break;

      case 'hurt':
        wx = opts.footX - dir * 4;
        wy = opts.footY - 23;
        wAngle = -1.25;
        break;
    }

    // Draw the equipped custom weapon
    blitSprite(ctx, wAsset.canvas, wAsset.pivotX, wAsset.pivotY, wx, wy, dir, wAngle, 1.0);

    // Heavy wind-up anticipation glint at weapon head (Axe / Mace)
    if (opts.pose === 'windup' && isHeavy) {
      const pulse = Math.floor(opts.elapsed * 24) % 2 === 0;
      const tipDist = opts.weapon === 'axe' ? 28 : 26;
      const gx = Math.round(wx + Math.cos(wAngle) * tipDist * dir);
      const gy = Math.round(wy + Math.sin(wAngle) * tipDist);
      ctx.fillStyle = pulse ? '#fff7d6' : '#fbbf24';
      ctx.fillRect(gx - 5, gy, 11, 1);
      ctx.fillRect(gx, gy - 5, 1, 11);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(gx - 1, gy - 1, 3, 3);
    }
  }

  // --- 2. EQUIPPED SHIELD: SNAP BOLDLY IN FRONT ONLY ON ACTIVE PARRY OR GUARD! ---
  if (opts.shield && (opts.pose === 'parry' || opts.pose === 'guard')) {
    const sAsset = shields[opts.shield];
    const sx = opts.footX + dir * (opts.pose === 'parry' ? 16 : 14);
    const sy = opts.footY - (opts.pose === 'parry' ? 24 : 23);
    const sAngle = opts.pose === 'parry' ? -0.06 : 0;

    blitSprite(ctx, sAsset.canvas, sAsset.pivotX, sAsset.pivotY, sx, sy, dir, sAngle, 1.05);

    // Bright metallic edge glint & parry sheen while parrying or guarding!
    const flashAlpha = opts.pose === 'parry' ? Math.max(0.32, 1 - opts.phaseProgress * 0.62) : 0.45;
    ctx.save();
    ctx.globalAlpha = flashAlpha;
    const rimColor =
      opts.shield === 'spiked_shield'
        ? '#fb7185'
        : opts.shield === 'obsidian_tower'
          ? '#d8b4fe'
          : '#fef08a';
    const rimH = opts.shield === 'obsidian_tower' ? 26 : opts.shield === 'spiked_shield' ? 18 : 14;
    const rx = Math.round(sx + dir * 7);
    const ry = Math.round(sy - rimH / 2);
    ctx.fillStyle = rimColor;
    ctx.fillRect(rx, ry, 2, rimH);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(rx + dir, ry + 2, 1, Math.max(4, rimH - 4));
    // Crisp metallic star glint on upper shield edge during parry
    if (opts.pose === 'parry' && opts.phaseProgress < 0.65) {
      const gx = rx + dir;
      const gy = ry + 3;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(gx - 3, gy, 7, 1);
      ctx.fillRect(gx, gy - 3, 1, 7);
    }
    ctx.restore();
  }
}

/**
 * Draws crisp, weapon-distinct pixel-art slash / thrust / X-cross / cleave / overhead-smash VFX.
 */
export function drawHeroWeaponSlashVfx(
  ctx: CanvasRenderingContext2D,
  opts: HeroWeaponSlashOpts,
): void {
  const { x, y, facing: dir, weapon, comboStep, progress: p, isCrit, awakened } = opts;
  const sx = Math.round(x);
  const sy = Math.round(y);
  const fade = Math.max(0, 1 - p);
  if (fade <= 0.04) return;

  ctx.save();
  ctx.imageSmoothingEnabled = false;

  if (weapon === 'spear') {
    // Piercing forward lance streak + crisp sonic wind chevrons
    const len = Math.round((comboStep === 3 ? 64 : 54) * (0.72 + 0.28 * fade));
    const xStart = dir === 1 ? sx - 6 : sx + 6 - len;
    const outer = awakened ? '#ff7b24' : isCrit ? '#ffd147' : '#60a5fa';
    const mid = awakened ? '#fde047' : '#bae6fd';
    const core = '#ffffff';

    ctx.fillStyle = outer;
    ctx.fillRect(xStart, sy - 3, len, 6);
    ctx.fillStyle = mid;
    ctx.fillRect(xStart + (dir === 1 ? 4 : 2), sy - 2, Math.max(4, len - 6), 4);
    if (p < 0.72) {
      ctx.fillStyle = core;
      ctx.fillRect(xStart + (dir === 1 ? 8 : 2), sy - 1, Math.max(4, len - 10), 2);
    }
    // Sonic piercing tip diamond
    const tipX = dir === 1 ? xStart + len : xStart - 4;
    ctx.fillStyle = core;
    ctx.fillRect(tipX, sy - 1, 4, 2);
    // Air-cone shock chevrons along thrust
    for (let c = 0; c < 2; c++) {
      const cx = sx + dir * (16 + c * 18);
      ctx.fillStyle = mid;
      ctx.fillRect(cx, sy - 7 + c * 2, 2, 2);
      ctx.fillRect(cx - dir * 2, sy - 5 + c * 2, 2, 2);
      ctx.fillRect(cx, sy + 5 - c * 2, 2, 2);
      ctx.fillRect(cx - dir * 2, sy + 3 - c * 2, 2, 2);
    }
    ctx.restore();
    return;
  }

  if (weapon === 'daggers') {
    // Rapid X-cross dual razor streaks!
    const outer = awakened ? '#ff7b24' : isCrit ? '#ffd147' : '#10b981';
    const inner = awakened ? '#fef08a' : '#ecfdf5';
    const len = comboStep === 3 ? 28 : 22;
    for (let i = -len / 2; i <= len / 2; i += 2) {
      const dx = Math.round(i * dir);
      const dy = Math.round(i * 0.65);
      // Slash 1 (\)
      ctx.fillStyle = outer;
      ctx.fillRect(sx + dir * 10 + dx, sy + dy - 1, 3, 3);
      if (p < 0.7) {
        ctx.fillStyle = inner;
        ctx.fillRect(sx + dir * 10 + dx + dir, sy + dy, 2, 1);
      }
      // Slash 2 (/) — slight offset for authentic twin-dagger X cross!
      ctx.fillStyle = outer;
      ctx.fillRect(sx + dir * 14 + dx, sy - dy - 1, 3, 3);
      if (p < 0.7) {
        ctx.fillStyle = inner;
        ctx.fillRect(sx + dir * 14 + dx + dir, sy - dy, 2, 1);
      }
    }
    ctx.restore();
    return;
  }

  if (weapon === 'katana') {
    // Crisp white-cyan razor crescent slash!
    const outer = awakened ? '#ff7b24' : isCrit ? '#fbbf24' : '#38bdf8';
    const mid = awakened ? '#fde047' : '#bae6fd';
    const core = '#ffffff';
    const span = comboStep === 3 ? 22 : 18;
    for (let i = -span; i <= span; i += 1) {
      const norm = 1 - Math.abs(i) / span;
      const curve = Math.round(Math.pow(norm, 0.72) * 32) * dir;
      const yOff = comboStep === 2 ? -i : i;
      const thickness = norm > 0.35 ? 4 : 2;
      ctx.fillStyle = outer;
      ctx.fillRect(sx + curve - (dir === 1 ? 2 : 1), sy + yOff, thickness + 2, 2);
      ctx.fillStyle = mid;
      ctx.fillRect(sx + curve, sy + yOff, thickness, 2);
      if (p < 0.72 && norm > 0.25) {
        ctx.fillStyle = core;
        ctx.fillRect(sx + curve + dir, sy + yOff, 2, 1);
      }
    }
    ctx.restore();
    return;
  }

  if (weapon === 'broadsword') {
    // Bold wide sweeping knightly steel arc!
    const outer = awakened ? '#ff7b24' : isCrit ? '#fbbf24' : '#64748b';
    const mid = awakened ? '#fde047' : '#cbd5e1';
    const core = '#f8fafc';
    const span = comboStep === 3 ? 24 : 20;
    for (let i = -span; i <= span; i += 1) {
      const norm = 1 - Math.abs(i) / span;
      const curve = Math.round(Math.pow(norm, 0.68) * 34) * dir;
      const yOff = comboStep === 2 ? -i : i;
      const thick = norm > 0.3 ? 6 : 3;
      ctx.fillStyle = outer;
      ctx.fillRect(sx + curve - (dir === 1 ? 3 : 2), sy + yOff, thick + 2, 2);
      ctx.fillStyle = mid;
      ctx.fillRect(sx + curve, sy + yOff, thick, 2);
      if (p < 0.7 && norm > 0.2) {
        ctx.fillStyle = core;
        ctx.fillRect(sx + curve + dir * 2, sy + yOff, 2, 2);
      }
    }
    ctx.restore();
    return;
  }

  if (weapon === 'axe') {
    // Massive fiery glowing brutal overhead cleave!
    const outer = isCrit ? '#ef4444' : '#ea580c';
    const mid = '#fb923c';
    const inner = '#fde047';
    const core = '#fff7ed';
    const span = comboStep === 3 ? 28 : 24;
    for (let i = -span; i <= span; i += 1) {
      const norm = 1 - Math.abs(i) / span;
      const curve = Math.round(Math.pow(norm, 0.65) * 40) * dir;
      const yOff = i;
      const thick = norm > 0.25 ? 8 : 4;
      ctx.fillStyle = outer;
      ctx.fillRect(sx + curve - (dir === 1 ? 4 : 3), sy + yOff, thick + 3, 2);
      ctx.fillStyle = mid;
      ctx.fillRect(sx + curve - dir, sy + yOff, thick, 2);
      if (norm > 0.35) {
        ctx.fillStyle = inner;
        ctx.fillRect(sx + curve + dir, sy + yOff, Math.max(2, thick - 3), 2);
      }
      if (p < 0.68 && norm > 0.45) {
        ctx.fillStyle = core;
        ctx.fillRect(sx + curve + dir * 3, sy + yOff, 2, 1);
      }
    }
    ctx.restore();
    return;
  }

  // Heavy Mace: crushing golden overhead smash wave + ground shockwave burst!
  const outer = isCrit ? '#f59e0b' : '#d97706';
  const mid = '#fbbf24';
  const core = '#fef9c3';
  const span = comboStep === 3 ? 26 : 22;
  for (let i = -span; i <= span; i += 1) {
    const norm = 1 - Math.abs(i) / span;
    const curve = Math.round(Math.pow(norm, 0.62) * 34) * dir;
    const thick = norm > 0.3 ? 7 : 4;
    ctx.fillStyle = outer;
    ctx.fillRect(sx + curve - (dir === 1 ? 3 : 2), sy + i, thick + 2, 2);
    ctx.fillStyle = mid;
    ctx.fillRect(sx + curve, sy + i, thick, 2);
    if (p < 0.72 && norm > 0.35) {
      ctx.fillStyle = core;
      ctx.fillRect(sx + curve + dir * 2, sy + i, 2, 2);
    }
  }
  // Impact shockwave burst ring at the crush point
  const impactX = sx + dir * 30;
  const impactY = sy + 12;
  const r = Math.round(6 + p * 18);
  ctx.fillStyle = mid;
  ctx.fillRect(impactX - r, impactY - 2, 4, 4);
  ctx.fillRect(impactX + r - 4, impactY - 2, 4, 4);
  ctx.fillStyle = core;
  ctx.fillRect(impactX - Math.round(r * 0.6), impactY - 5, 3, 2);
  ctx.fillRect(impactX + Math.round(r * 0.6) - 3, impactY - 5, 3, 2);

  ctx.restore();
}
