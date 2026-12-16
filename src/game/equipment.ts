import {
  SHIELD_LIST,
  WEAPON_LIST,
  type EquipItem,
  type EquipTier,
  type ShieldType,
  type WeaponType,
  type WeaponWeightClass,
} from './types';

export interface ShieldProfile {
  shield: ShieldType;
  nameEn: string;
  nameAr: string;
  weightClass: WeaponWeightClass;
  parryWindowSec: number;
  guardTailSec: number;
  blockReduction: number; // 0..1 damage reduction during guard tail
  counterBaseDmg: number;
  cooldownSec: number;
  bleedSparks: boolean;
  accentColor: string;
  descEn: string;
  descAr: string;
}

export interface WeaponDisplayMeta {
  weapon: WeaponType;
  nameEn: string;
  nameAr: string;
  weightClass: WeaponWeightClass;
  basePower: number; // Display DPS / avg swing power at Tier I
  critPct: number;
  reachLabelEn: string;
  reachLabelAr: string;
  accentColor: string;
  descEn: string;
  descAr: string;
}

export const TIER_MULTIPLIERS: Record<EquipTier, number> = {
  1: 1.0,
  2: 1.24,
  3: 1.52,
  4: 1.85,
};

export const TIER_ROMAN: Record<EquipTier, string> = {
  1: 'I',
  2: 'II',
  3: 'III',
  4: 'IV',
};

export const TIER_COLORS: Record<EquipTier, { text: string; border: string; glow: string }> = {
  1: { text: '#cbd5e1', border: '#64748b', glow: '#94a3b8' },
  2: { text: '#67e8f9', border: '#22d3ee', glow: '#38bdf8' },
  3: { text: '#e879f9', border: '#c084fc', glow: '#a855f7' },
  4: { text: '#fde047', border: '#f59e0b', glow: '#fbbf24' },
};

export const SHIELD_PROFILES: Record<ShieldType, ShieldProfile> = {
  iron_buckler: {
    shield: 'iron_buckler',
    nameEn: 'Iron Buckler',
    nameAr: 'درع حديدي خفيف',
    weightClass: 'light',
    parryWindowSec: 0.28,
    guardTailSec: 0.08,
    blockReduction: 0.35,
    counterBaseDmg: 22,
    cooldownSec: 0.58,
    bleedSparks: false,
    accentColor: '#93c5fd',
    descEn: 'Crisp fast parry stuns attackers & reflects projectiles.',
    descAr: 'صدّ سريع يشلّ المهاجمين ويعكس المقذوفات.',
  },
  spiked_shield: {
    shield: 'spiked_shield',
    nameEn: 'Spiked Shield',
    nameAr: 'درع شائك',
    weightClass: 'balanced',
    parryWindowSec: 0.26,
    guardTailSec: 0.08,
    blockReduction: 0.4,
    counterBaseDmg: 48,
    cooldownSec: 0.66,
    bleedSparks: true,
    accentColor: '#fb7185',
    descEn: 'Parry inflicts heavy spike counter-damage & bleed sparks.',
    descAr: 'الصدّ الناجح يوجّه ضرراً مضاداً قاتلاً ونزيفاً.',
  },
  obsidian_tower: {
    shield: 'obsidian_tower',
    nameEn: 'Obsidian Tower Shield',
    nameAr: 'درع الأوبسيديان الثقيل',
    weightClass: 'heavy',
    parryWindowSec: 0.38,
    guardTailSec: 0.32,
    blockReduction: 0.72,
    counterBaseDmg: 30,
    cooldownSec: 0.76,
    bleedSparks: false,
    accentColor: '#c084fc',
    descEn: 'Wide parry window + heavy 72% guard damage reduction.',
    descAr: 'نافذة صدّ أوسع وحماية ثقيلة تقلّل الضرر 72%.',
  },
};

export const WEAPON_DISPLAY_META: Record<WeaponType, WeaponDisplayMeta> = {
  katana: {
    weapon: 'katana',
    nameEn: 'Katana',
    nameAr: 'كاتانا حادة',
    weightClass: 'light',
    basePower: 25,
    critPct: 30,
    reachLabelEn: 'Long',
    reachLabelAr: 'طويل',
    accentColor: '#f0abfc',
    descEn: 'Razor-fast iaijutsu combos with high critical lethality.',
    descAr: 'ضربات سريعة متتالية بفرصة ضربة حرجة عالية.',
  },
  daggers: {
    weapon: 'daggers',
    nameEn: 'Twin Daggers',
    nameAr: 'خنجران توأم',
    weightClass: 'light',
    basePower: 22,
    critPct: 38,
    reachLabelEn: 'Close',
    reachLabelAr: 'قريب',
    accentColor: '#34d399',
    descEn: 'Ultra-light twin slashes with rapid startup & crit burst.',
    descAr: 'أسرع سلاح خفيف بضربات حرجة متلاحقة.',
  },
  broadsword: {
    weapon: 'broadsword',
    nameEn: 'Broad Sword',
    nameAr: 'سيف الفارس العريض',
    weightClass: 'balanced',
    basePower: 28,
    critPct: 18,
    reachLabelEn: 'Medium',
    reachLabelAr: 'متوسط',
    accentColor: '#93c5fd',
    descEn: 'Dependable steel arcs with clean poise break.',
    descAr: 'سيف متوازن بقوة قطع ثابتة وكسر توازن ممتاز.',
  },
  spear: {
    weapon: 'spear',
    nameEn: 'Imperial Spear',
    nameAr: 'الرمح الإمبراطوري',
    weightClass: 'balanced',
    basePower: 27,
    critPct: 22,
    reachLabelEn: 'Very Long',
    reachLabelAr: 'بعيد جداً',
    accentColor: '#38bdf8',
    descEn: 'Piercing long-range thrusts that space out elites.',
    descAr: 'طعنات بعيدة المدى تُبقي الأعداء بعيداً.',
  },
  axe: {
    weapon: 'axe',
    nameEn: 'Battle Axe',
    nameAr: 'فأس المعركة الثقيل',
    weightClass: 'heavy',
    basePower: 40,
    critPct: 24,
    reachLabelEn: 'Wide',
    reachLabelAr: 'واسع',
    accentColor: '#fb923c',
    descEn: 'Heavy overhead cleaves that crush armor & stagger elites.',
    descAr: 'ضربات ثقيلة مدمّرة تسحق الدروع وتُربك العمالقة.',
  },
  mace: {
    weapon: 'mace',
    nameEn: 'Crushing Mace',
    nameAr: 'المطرقة الساحقة',
    weightClass: 'heavy',
    basePower: 44,
    critPct: 20,
    reachLabelEn: 'Medium',
    reachLabelAr: 'متوسط',
    accentColor: '#facc15',
    descEn: 'Brutal heavy slams with devastating stagger shockwaves.',
    descAr: 'سحق ثقيل يولّد صدمة قوية ويكسر دفاع الأعداء.',
  },
};

let equipUidSeq = 1;

export function createWeaponItem(weapon: WeaponType, tier: EquipTier = 1): EquipItem {
  return {
    id: `eq_w_${weapon}_${tier}_${equipUidSeq++}`,
    kind: 'weapon',
    weapon,
    tier,
  };
}

export function createShieldItem(shield: ShieldType, tier: EquipTier = 1): EquipItem {
  return {
    id: `eq_s_${shield}_${tier}_${equipUidSeq++}`,
    kind: 'shield',
    shield,
    tier,
  };
}

export function createStarterLoadout(tier: EquipTier = 1): [EquipItem, EquipItem] {
  return [createWeaponItem('katana', tier), createShieldItem('iron_buckler', tier)];
}

export function getTierMultiplier(tier: EquipTier): number {
  return TIER_MULTIPLIERS[tier] ?? 1.0;
}

export function getEquipDisplayPower(item: EquipItem): number {
  const mult = getTierMultiplier(item.tier);
  if (item.kind === 'weapon' && item.weapon) {
    return Math.round(WEAPON_DISPLAY_META[item.weapon].basePower * mult);
  }
  if (item.kind === 'shield' && item.shield) {
    return Math.round(SHIELD_PROFILES[item.shield].counterBaseDmg * mult);
  }
  return 0;
}

export function getEquipName(item: EquipItem, lang: 'ar' | 'en'): string {
  if (item.kind === 'weapon' && item.weapon) {
    return lang === 'ar'
      ? WEAPON_DISPLAY_META[item.weapon].nameAr
      : WEAPON_DISPLAY_META[item.weapon].nameEn;
  }
  if (item.kind === 'shield' && item.shield) {
    return lang === 'ar'
      ? SHIELD_PROFILES[item.shield].nameAr
      : SHIELD_PROFILES[item.shield].nameEn;
  }
  return lang === 'ar' ? 'عتاد' : 'Gear';
}

export function getEquipWeightClass(item: EquipItem): WeaponWeightClass {
  if (item.kind === 'weapon' && item.weapon) {
    return WEAPON_DISPLAY_META[item.weapon].weightClass;
  }
  if (item.kind === 'shield' && item.shield) {
    return SHIELD_PROFILES[item.shield].weightClass;
  }
  return 'balanced';
}

export function getEquipAccentColor(item: EquipItem): string {
  if (item.kind === 'weapon' && item.weapon) {
    return WEAPON_DISPLAY_META[item.weapon].accentColor;
  }
  if (item.kind === 'shield' && item.shield) {
    return SHIELD_PROFILES[item.shield].accentColor;
  }
  return '#cbd5e1';
}

export function getEquipDesc(item: EquipItem, lang: 'ar' | 'en'): string {
  if (item.kind === 'weapon' && item.weapon) {
    return lang === 'ar'
      ? WEAPON_DISPLAY_META[item.weapon].descAr
      : WEAPON_DISPLAY_META[item.weapon].descEn;
  }
  if (item.kind === 'shield' && item.shield) {
    return lang === 'ar'
      ? SHIELD_PROFILES[item.shield].descAr
      : SHIELD_PROFILES[item.shield].descEn;
  }
  return '';
}

export function rollRandomLootItem(
  tier: EquipTier,
  currentSlots?: [EquipItem, EquipItem | null],
  preferShieldChance = 0.34,
): EquipItem {
  const slotList: EquipItem[] = currentSlots
    ? currentSlots.filter((s): s is EquipItem => s !== null)
    : [];
  const rollShield = Math.random() < preferShieldChance;
  if (rollShield) {
    const equippedShields = new Set<ShieldType>(
      slotList
        .filter((s) => s.kind === 'shield' && s.shield !== undefined)
        .map((s) => s.shield as ShieldType),
    );
    const pool = SHIELD_LIST.filter((s) => !equippedShields.has(s) || Math.random() < 0.35);
    const picked = pool[Math.floor(Math.random() * pool.length)] ?? SHIELD_LIST[0];
    return createShieldItem(picked, tier);
  }
  const equippedWeapons = new Set<WeaponType>(
    slotList
      .filter((s) => s.kind === 'weapon' && s.weapon !== undefined)
      .map((s) => s.weapon as WeaponType),
  );
  const pool = WEAPON_LIST.filter((w) => !equippedWeapons.has(w) || Math.random() < 0.25);
  const picked = pool[Math.floor(Math.random() * pool.length)] ?? WEAPON_LIST[0];
  return createWeaponItem(picked, tier);
}

/**
 * Prevents equipping 2 shields simultaneously so the player always holds at least 1 weapon.
 */
export function canEquipInSlot(
  slots: [EquipItem, EquipItem | null],
  slotIdx: 0 | 1,
  incoming: EquipItem,
): boolean {
  if (incoming.kind === 'weapon') return true;
  // Incoming is a shield: the OTHER slot must contain a weapon!
  const otherIdx: 0 | 1 = slotIdx === 0 ? 1 : 0;
  const otherItem = slots[otherIdx];
  return !!otherItem && otherItem.kind === 'weapon';
}
