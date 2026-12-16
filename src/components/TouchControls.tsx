import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { ArrowUp, Heart, Package, Shield, Sword, Wind } from 'lucide-react';
import type { HudSnapshot, Language } from '../game/types';

interface TouchControlsProps {
  lang: Language;
  hud: HudSnapshot;
  disabled?: boolean;
  onMoveLeft: (held: boolean) => void;
  onMoveRight: (held: boolean) => void;
  onDownHeld: (held: boolean) => void;
  onJumpPress: () => void;
  onJumpRelease: () => void;
  onAttack: () => void;
  onParry: () => void;
  onDash: () => void;
  onHeal: () => void;
  onInteract: () => void;
}

const TOUCH_LABELS = {
  ar: {
    attack: 'هجوم',
    jump: 'قفز',
    dash: 'دحرجة',
    parry: 'صد',
    heal: 'علاج',
    pickup: 'التقاط',
    slamHint: 'انقضاض',
  },
  en: {
    attack: 'Attack',
    jump: 'Jump',
    dash: 'Roll',
    parry: 'Parry',
    heal: 'Heal',
    pickup: 'Grab',
    slamHint: 'Slam',
  },
} as const;

export function TouchControls({
  lang,
  hud,
  disabled = false,
  onMoveLeft,
  onMoveRight,
  onDownHeld,
  onJumpPress,
  onJumpRelease,
  onAttack,
  onParry,
  onDash,
  onHeal,
  onInteract,
}: TouchControlsProps) {
  const labels = TOUCH_LABELS[lang];
  const stickZoneRef = useRef<HTMLDivElement | null>(null);
  const activePointerIdRef = useRef<number | null>(null);
  const jumpPointerIdRef = useRef<number | null>(null);

  const [knobOffset, setKnobOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [stickActive, setStickActive] = useState(false);
  const [activeDir, setActiveDir] = useState<{ left: boolean; right: boolean; down: boolean }>({
    left: false,
    right: false,
    down: false,
  });

  const sentDirRef = useRef({ left: false, right: false, down: false });

  const syncDirection = useCallback(
    (left: boolean, right: boolean, down: boolean) => {
      const prev = sentDirRef.current;
      if (left !== prev.left) {
        prev.left = left;
        onMoveLeft(left);
      }
      if (right !== prev.right) {
        prev.right = right;
        onMoveRight(right);
      }
      if (down !== prev.down) {
        prev.down = down;
        onDownHeld(down);
      }
      setActiveDir((curr) =>
        curr.left === left && curr.right === right && curr.down === down
          ? curr
          : { left, right, down },
      );
    },
    [onDownHeld, onMoveLeft, onMoveRight],
  );

  const resetJoystick = useCallback(() => {
    activePointerIdRef.current = null;
    setStickActive(false);
    setKnobOffset({ x: 0, y: 0 });
    syncDirection(false, false, false);
  }, [syncDirection]);

  useEffect(() => {
    if (disabled) {
      resetJoystick();
      if (jumpPointerIdRef.current !== null) {
        jumpPointerIdRef.current = null;
        onJumpRelease();
      }
    }
  }, [disabled, onJumpRelease, resetJoystick]);

  useEffect(() => {
    const onBlur = () => {
      resetJoystick();
      if (jumpPointerIdRef.current !== null) {
        jumpPointerIdRef.current = null;
        onJumpRelease();
      }
    };
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('blur', onBlur);
    };
  }, [onJumpRelease, resetJoystick]);

  const updateStickFromClient = useCallback(
    (clientX: number, clientY: number) => {
      const el = stickZoneRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const centerX = rect.left + rect.width / 2;
      const centerY = rect.top + rect.height / 2;
      const maxRadius = Math.max(28, rect.width * 0.36);

      const rawDx = clientX - centerX;
      const rawDy = clientY - centerY;
      const dist = Math.hypot(rawDx, rawDy);
      const clampedDist = Math.min(dist, maxRadius);
      const angle = dist > 0.001 ? Math.atan2(rawDy, rawDx) : 0;

      const offsetX = dist > 0.001 ? Math.cos(angle) * clampedDist : 0;
      const offsetY = dist > 0.001 ? Math.sin(angle) * clampedDist : 0;

      const normX = offsetX / maxRadius;
      const normY = offsetY / maxRadius;

      setKnobOffset({ x: offsetX, y: offsetY });
      syncDirection(normX < -0.24, normX > 0.24, normY > 0.56);
    },
    [syncDirection],
  );

  const handleStickPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    if (disabled) return;
    if (activePointerIdRef.current !== null && activePointerIdRef.current !== e.pointerId) {
      return;
    }
    activePointerIdRef.current = e.pointerId;
    setStickActive(true);
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore capture errors on browsers without pointer capture
    }
    updateStickFromClient(e.clientX, e.clientY);
  };

  const handleStickPointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (activePointerIdRef.current !== e.pointerId || disabled) return;
    e.stopPropagation();
    updateStickFromClient(e.clientX, e.clientY);
  };

  const handleStickPointerEnd = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (activePointerIdRef.current !== e.pointerId) return;
    e.stopPropagation();
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // Ignore release errors
    }
    resetJoystick();
  };

  const slot2Item = hud.slots[1];
  const slot2IsWeapon = slot2Item?.kind === 'weapon';
  const slot2Cooldown = hud.slotCooldowns[1];

  const hasInteractReady = Boolean(
    hud.nearChest ||
      hud.nearbyLoot ||
      hud.nearAscentGate ||
      hud.nearReturnToZone1Gate ||
      hud.nearHealShrine ||
      hud.nearOverlookShrine,
  );
  const interactLabel = hud.nearAscentGate
    ? lang === 'ar'
      ? 'صعود'
      : 'Ascend'
    : hud.nearReturnToZone1Gate
      ? lang === 'ar'
        ? 'السراديب'
        : 'Zone 1'
      : hud.nearChest
        ? lang === 'ar'
          ? 'صندوق'
          : 'Chest'
        : hud.nearbyLoot
          ? lang === 'ar'
            ? 'مقارنة'
            : 'Loot'
          : hud.nearHealShrine || hud.nearOverlookShrine
            ? lang === 'ar'
              ? 'مزار'
              : 'Rest'
            : labels.pickup;

  return (
    <div
      dir="ltr"
      className={`flex items-end justify-between gap-2 w-full px-1 sm:px-2 pb-0.5 select-none touch-none ${
        disabled ? 'pointer-events-none opacity-35' : 'pointer-events-none'
      }`}
    >
      {/* Left Thumb Zone: Translucent Floating-Feel Virtual Analog Joystick */}
      <div className="pointer-events-auto flex flex-col items-center">
        <div
          ref={stickZoneRef}
          role="slider"
          aria-label="Movement Joystick"
          aria-valuetext={
            activeDir.left ? 'Left' : activeDir.right ? 'Right' : activeDir.down ? 'Down' : 'Center'
          }
          onPointerDown={handleStickPointerDown}
          onPointerMove={handleStickPointerMove}
          onPointerUp={handleStickPointerEnd}
          onPointerCancel={handleStickPointerEnd}
          onLostPointerCapture={() => resetJoystick()}
          className={`relative w-[96px] h-[96px] sm:w-[116px] sm:h-[116px] md:w-[126px] md:h-[126px] rounded-full border-2 backdrop-blur-[2px] flex items-center justify-center touch-none cursor-grab active:cursor-grabbing transition-colors duration-150 ${
            stickActive
              ? 'border-amber-300/65 bg-[#120e1e]/42 shadow-[0_0_18px_rgba(251,191,36,0.16)]'
              : 'border-white/25 bg-[#120e1e]/28'
          }`}
        >
          {/* Subtle Inner Crosshair & Cardinal Guides */}
          <div
            aria-hidden="true"
            className="absolute inset-2.5 rounded-full border border-white/12 pointer-events-none"
          />
          <span
            aria-hidden="true"
            className={`absolute left-2 top-1/2 -translate-y-1/2 text-[10px] font-bold pointer-events-none transition-opacity ${
              activeDir.left ? 'text-amber-300 opacity-100' : 'text-white/40 opacity-75'
            }`}
          >
            ◀
          </span>
          <span
            aria-hidden="true"
            className={`absolute right-2 top-1/2 -translate-y-1/2 text-[10px] font-bold pointer-events-none transition-opacity ${
              activeDir.right ? 'text-amber-300 opacity-100' : 'text-white/40 opacity-75'
            }`}
          >
            ▶
          </span>
          <span
            aria-hidden="true"
            className={`absolute bottom-1.5 left-1/2 -translate-x-1/2 text-[9px] font-bold pointer-events-none transition-opacity ${
              activeDir.down ? 'text-amber-300 opacity-100' : 'text-white/40 opacity-75'
            }`}
          >
            ▼
          </span>

          {/* Movable Translucent Thumb Knob */}
          <div
            aria-hidden="true"
            style={{
              transform: `translate3d(${knobOffset.x}px, ${knobOffset.y}px, 0)`,
            }}
            className={`w-10 h-10 sm:w-12 sm:h-12 md:w-[52px] md:h-[52px] rounded-full border-2 pointer-events-none transition-colors duration-100 ${
              stickActive
                ? 'bg-amber-300/45 border-amber-200/85 shadow-[0_0_14px_rgba(251,191,36,0.38)]'
                : 'bg-white/22 border-white/45'
            }`}
          />
        </div>
      </div>

      {/* Right Thumb Zone: Evenly Distributed 3x2 Translucent Combat Pad */}
      <div className="pointer-events-auto grid grid-cols-3 gap-2 sm:gap-2.5 md:gap-3 items-center justify-items-center">
        {/* Top Row: Interact (Chest/Loot/Gate) · Slot 2 (Shield or Weapon 2) · Heal */}
        <button
          type="button"
          aria-label={interactLabel}
          onPointerDown={(e) => {
            e.stopPropagation();
            if (!disabled) onInteract();
          }}
          className={`w-[50px] h-[50px] sm:w-[58px] sm:h-[58px] md:w-[64px] md:h-[64px] rounded-full border-2 backdrop-blur-[2px] flex flex-col items-center justify-center gap-0.5 active:scale-95 transition-transform duration-100 cursor-pointer touch-none ${
            hasInteractReady
              ? 'border-amber-300/85 bg-amber-900/50 text-amber-100 shadow-[0_0_12px_rgba(251,191,36,0.32)]'
              : 'border-white/25 bg-[#120e1e]/30 text-white/85'
          }`}
        >
          <Package className="w-4 h-4 sm:w-[18px] sm:h-[18px] shrink-0" />
          <span className="text-[9px] sm:text-[10px] font-bold leading-none whitespace-nowrap">
            {interactLabel}
          </span>
        </button>

        <button
          type="button"
          aria-label={slot2IsWeapon ? (lang === 'ar' ? 'سلاح 2' : 'Slot 2') : labels.parry}
          disabled={slot2Cooldown > 0 || !slot2Item}
          onPointerDown={(e) => {
            e.stopPropagation();
            if (!disabled) onParry();
          }}
          className={`w-[50px] h-[50px] sm:w-[58px] sm:h-[58px] md:w-[64px] md:h-[64px] rounded-full border-2 disabled:opacity-40 backdrop-blur-[2px] flex flex-col items-center justify-center gap-0.5 active:scale-95 transition-transform duration-100 cursor-pointer touch-none ${
            slot2IsWeapon
              ? 'border-orange-300/70 bg-[#5e2214]/45 text-orange-100'
              : 'border-amber-300/60 bg-[#4a3515]/38 active:bg-amber-500/45 text-amber-100'
          }`}
        >
          {slot2IsWeapon ? (
            <Sword className="w-4 h-4 sm:w-[18px] sm:h-[18px] shrink-0" />
          ) : (
            <Shield className="w-4 h-4 sm:w-[18px] sm:h-[18px] shrink-0" />
          )}
          <span className="text-[9px] sm:text-[10px] font-bold leading-none whitespace-nowrap">
            {slot2Cooldown > 0
              ? `${slot2Cooldown.toFixed(1)}s`
              : slot2IsWeapon
                ? lang === 'ar'
                  ? 'سلاح 2'
                  : 'Slot 2'
                : labels.parry}
          </span>
        </button>

        <button
          type="button"
          aria-label={labels.heal}
          disabled={hud.healCooldown > 0 || hud.healCharges <= 0}
          onPointerDown={(e) => {
            e.stopPropagation();
            if (!disabled) onHeal();
          }}
          className="w-[50px] h-[50px] sm:w-[58px] sm:h-[58px] md:w-[64px] md:h-[64px] rounded-full border-2 border-emerald-300/60 bg-[#145e43]/38 active:bg-emerald-500/45 disabled:opacity-35 disabled:border-white/20 disabled:bg-[#161124]/25 backdrop-blur-[2px] text-emerald-100 flex flex-col items-center justify-center gap-0.5 active:scale-95 transition-transform duration-100 cursor-pointer touch-none"
        >
          <Heart className="w-4 h-4 sm:w-[18px] sm:h-[18px] shrink-0" />
          <span className="text-[9px] sm:text-[10px] font-mono-num font-bold leading-none whitespace-nowrap">
            {hud.healCooldown > 0
              ? `${hud.healCooldown.toFixed(1)}s`
              : `${labels.heal} ${hud.healCharges}`}
          </span>
        </button>

        {/* Bottom Row: Dash/Roll · Jump · Primary Attack */}
        <button
          type="button"
          aria-label={labels.dash}
          disabled={hud.dashCooldown > 0}
          onPointerDown={(e) => {
            e.stopPropagation();
            if (!disabled) onDash();
          }}
          className="w-[50px] h-[50px] sm:w-[58px] sm:h-[58px] md:w-[64px] md:h-[64px] rounded-full border-2 border-sky-300/60 bg-[#183354]/38 active:bg-sky-500/45 disabled:opacity-40 backdrop-blur-[2px] text-sky-100 flex flex-col items-center justify-center gap-0.5 active:scale-95 transition-transform duration-100 cursor-pointer touch-none"
        >
          <Wind className="w-4 h-4 sm:w-[18px] sm:h-[18px] shrink-0" />
          <span className="text-[9px] sm:text-[10px] font-bold leading-none whitespace-nowrap">
            {hud.dashCooldown > 0 ? `${hud.dashCooldown.toFixed(1)}s` : labels.dash}
          </span>
        </button>

        <button
          type="button"
          aria-label={labels.jump}
          onPointerDown={(e) => {
            e.stopPropagation();
            if (disabled) return;
            jumpPointerIdRef.current = e.pointerId;
            try {
              e.currentTarget.setPointerCapture(e.pointerId);
            } catch {
              // Ignore capture errors
            }
            onJumpPress();
          }}
          onPointerUp={(e) => {
            if (jumpPointerIdRef.current !== e.pointerId) return;
            jumpPointerIdRef.current = null;
            onJumpRelease();
          }}
          onPointerCancel={(e) => {
            if (jumpPointerIdRef.current !== e.pointerId) return;
            jumpPointerIdRef.current = null;
            onJumpRelease();
          }}
          onLostPointerCapture={(e) => {
            if (jumpPointerIdRef.current !== e.pointerId) return;
            jumpPointerIdRef.current = null;
            onJumpRelease();
          }}
          className="w-[50px] h-[50px] sm:w-[58px] sm:h-[58px] md:w-[64px] md:h-[64px] rounded-full border-2 border-amber-200/60 bg-[#271d42]/40 active:bg-amber-300/35 backdrop-blur-[2px] text-amber-100 flex flex-col items-center justify-center gap-0.5 active:scale-95 transition-transform duration-100 cursor-pointer touch-none"
        >
          <ArrowUp className="w-4 h-4 sm:w-[18px] sm:h-[18px] shrink-0" />
          <span className="text-[9px] sm:text-[10px] font-bold leading-none whitespace-nowrap">
            {labels.jump}
          </span>
        </button>

        <button
          type="button"
          aria-label={labels.attack}
          onPointerDown={(e) => {
            e.stopPropagation();
            if (!disabled) onAttack();
          }}
          className="w-[56px] h-[56px] sm:w-[64px] sm:h-[64px] md:w-[70px] md:h-[70px] rounded-full border-2 border-amber-300/75 bg-[#b82d2d]/48 active:bg-rose-500/60 backdrop-blur-[2px] text-white flex flex-col items-center justify-center gap-0.5 active:scale-95 shadow-[0_0_16px_rgba(220,38,38,0.28)] transition-transform duration-100 cursor-pointer touch-none"
        >
          <Sword className="w-5 h-5 sm:w-[22px] sm:h-[22px] shrink-0" />
          <span className="text-[10px] sm:text-[11px] font-bold leading-none whitespace-nowrap">
            {hud.comboStep > 0 ? `${labels.attack} ${hud.comboStep}/3` : labels.attack}
          </span>
        </button>
      </div>
    </div>
  );
}
