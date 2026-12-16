export type ControllerBrand = 'xbox' | 'ps4' | 'ps5' | 'generic';

export type ControllerFamily = 'xbox' | 'playstation';

export interface ConnectedControllerInfo {
  index: number;
  id: string;
  brand: ControllerBrand;
  family: ControllerFamily;
  shortLabel: string;
}

export interface GamepadActionHandlers {
  isBlocked: () => boolean;
  isMenuOverlayOpen?: () => boolean;
  getGameState: () => 'TITLE' | 'PLAYING' | 'PAUSED' | 'GAME_OVER';
  isCutsceneActive: () => boolean;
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
  onTogglePause: () => void;
  onSkipCutscene: () => void;
  onStartOrConfirm: () => void;
  onRestartBattle: () => void;
  onReturnToTitle: () => void;
  onMenuUp?: () => void;
  onMenuDown?: () => void;
  onMenuLeft?: () => void;
  onMenuRight?: () => void;
  onMenuConfirm?: () => void;
  onMenuBack?: () => void;
  onConnectionChange: (info: ConnectedControllerInfo | null) => void;
}

interface NormalizedPadState {
  left: boolean;
  right: boolean;
  up: boolean;
  down: boolean;
  jump: boolean;
  attack: boolean;
  parry: boolean;
  dash: boolean;
  heal: boolean;
  interact: boolean;
  start: boolean;
  select: boolean;
}

const EMPTY_PAD_STATE: NormalizedPadState = {
  left: false,
  right: false,
  up: false,
  down: false,
  jump: false,
  attack: false,
  parry: false,
  dash: false,
  heal: false,
  interact: false,
  start: false,
  select: false,
};

export function detectControllerInfo(gamepad: Gamepad): ConnectedControllerInfo {
  const id = gamepad.id || '';
  const lower = id.toLowerCase();

  if (
    lower.includes('dualsense') ||
    lower.includes('0ce6') ||
    lower.includes('0df2') ||
    lower.includes('ps5')
  ) {
    return {
      index: gamepad.index,
      id,
      brand: 'ps5',
      family: 'playstation',
      shortLabel: 'PS5',
    };
  }

  if (
    lower.includes('dualshock') ||
    lower.includes('05c4') ||
    lower.includes('09cc') ||
    lower.includes('0ba0') ||
    lower.includes('ps4') ||
    lower.includes('054c') ||
    (lower.includes('sony') && lower.includes('wireless controller')) ||
    lower === 'wireless controller'
  ) {
    return {
      index: gamepad.index,
      id,
      brand: 'ps4',
      family: 'playstation',
      shortLabel: 'PS4',
    };
  }

  if (
    lower.includes('xbox') ||
    lower.includes('xinput') ||
    lower.includes('x-box') ||
    lower.includes('045e')
  ) {
    return {
      index: gamepad.index,
      id,
      brand: 'xbox',
      family: 'xbox',
      shortLabel: 'Xbox',
    };
  }

  return {
    index: gamepad.index,
    id,
    brand: 'generic',
    family: 'xbox',
    shortLabel: 'Pad',
  };
}

function isBtnPressed(btn: GamepadButton | undefined, threshold = 0.38): boolean {
  if (!btn) return false;
  return btn.pressed || btn.value >= threshold;
}

function decodeHatAxis(axisVal: number): {
  up: boolean;
  down: boolean;
  left: boolean;
  right: boolean;
} {
  // Neutral on Linux/Android DirectInput Sony hat switch is > 1.1 (commonly ~3.28)
  if (!Number.isFinite(axisVal) || Math.abs(axisVal) > 1.08) {
    return { up: false, down: false, left: false, right: false };
  }
  // 8-way normalized hat switch: -1 (N), -0.71 (NE), -0.43 (E), -0.14 (SE), 0.14 (S), 0.43 (SW), 0.71 (W), 1.0 (NW)
  if (axisVal < -0.85) return { up: true, down: false, left: false, right: false };
  if (axisVal < -0.57) return { up: true, down: false, left: false, right: true };
  if (axisVal < -0.28) return { up: false, down: false, left: false, right: true };
  if (axisVal < 0.0) return { up: false, down: true, left: false, right: true };
  if (axisVal < 0.28) return { up: false, down: true, left: false, right: false };
  if (axisVal < 0.57) return { up: false, down: true, left: true, right: false };
  if (axisVal < 0.85) return { up: false, down: false, left: true, right: false };
  return { up: true, down: false, left: true, right: false };
}

function normalizeGamepadState(gamepad: Gamepad, info: ConnectedControllerInfo): NormalizedPadState {
  const buttons = gamepad.buttons;
  const axes = gamepad.axes;
  const lx = axes[0] ?? 0;
  const ly = axes[1] ?? 0;

  const isNonStandardSony =
    gamepad.mapping !== 'standard' && info.family === 'playstation';

  if (isNonStandardSony) {
    // Sony DirectInput fallback: 0=Square, 1=Cross, 2=Circle, 3=Triangle, 4=L1, 5=R1, 6=L2, 7=R2, 8=Share, 9=Options
    const hat = axes.length >= 10 ? decodeHatAxis(axes[9]) : { up: false, down: false, left: false, right: false };
    const dpadUp = isBtnPressed(buttons[12]) || hat.up;
    const dpadDown = isBtnPressed(buttons[13]) || hat.down;
    const dpadLeft = isBtnPressed(buttons[14]) || hat.left;
    const dpadRight = isBtnPressed(buttons[15]) || hat.right;

    const l2Val = Math.max(
      buttons[6]?.value ?? 0,
      axes.length >= 4 && axes[3] > -0.95 ? (axes[3] + 1) * 0.5 : 0,
    );
    const r2Val = Math.max(
      buttons[7]?.value ?? 0,
      axes.length >= 5 && axes[4] > -0.95 ? (axes[4] + 1) * 0.5 : 0,
    );

    const south = isBtnPressed(buttons[1]); // Cross
    const east = isBtnPressed(buttons[2]); // Circle
    const west = isBtnPressed(buttons[0]); // Square
    const north = isBtnPressed(buttons[3]); // Triangle
    const l1 = isBtnPressed(buttons[4]);
    const r1 = isBtnPressed(buttons[5]);
    const l2 = isBtnPressed(buttons[6]) || l2Val >= 0.42;
    const r2 = isBtnPressed(buttons[7]) || r2Val >= 0.42;
    const select = isBtnPressed(buttons[8]);
    const start = isBtnPressed(buttons[9]);

    return {
      left: lx < -0.26 || dpadLeft,
      right: lx > 0.26 || dpadRight,
      up: ly < -0.55 || dpadUp,
      down: ly > 0.58 || dpadDown,
      jump: south,
      attack: west || r1,
      parry: l1 || l2,
      dash: east,
      heal: r2 || dpadUp,
      interact: north,
      start,
      select,
    };
  }

  // Standard W3C Gamepad mapping (Xbox One/Series/360, PS4 DualShock 4, PS5 DualSense, Switch/Generic)
  const dpadUp = isBtnPressed(buttons[12]);
  const dpadDown = isBtnPressed(buttons[13]);
  const dpadLeft = isBtnPressed(buttons[14]);
  const dpadRight = isBtnPressed(buttons[15]);

  const south = isBtnPressed(buttons[0]); // Xbox A / PS Cross
  const east = isBtnPressed(buttons[1]); // Xbox B / PS Circle
  const west = isBtnPressed(buttons[2]); // Xbox X / PS Square
  const north = isBtnPressed(buttons[3]); // Xbox Y / PS Triangle
  const l1 = isBtnPressed(buttons[4]); // Xbox LB / PS L1
  const r1 = isBtnPressed(buttons[5]); // Xbox RB / PS R1
  const l2 = isBtnPressed(buttons[6], 0.35); // Xbox LT / PS L2
  const r2 = isBtnPressed(buttons[7], 0.35); // Xbox RT / PS R2
  const select = isBtnPressed(buttons[8]); // View / Share / Create
  const start = isBtnPressed(buttons[9]); // Menu / Options

  return {
    left: lx < -0.26 || dpadLeft,
    right: lx > 0.26 || dpadRight,
    up: ly < -0.55 || dpadUp,
    down: ly > 0.58 || dpadDown,
    jump: south,
    attack: west || r1,
    parry: l1 || l2,
    dash: east,
    heal: r2 || dpadUp,
    interact: north,
    start,
    select,
  };
}

function hasAnyGamepadActivity(pad: NormalizedPadState): boolean {
  return (
    pad.left ||
    pad.right ||
    pad.up ||
    pad.down ||
    pad.jump ||
    pad.attack ||
    pad.parry ||
    pad.dash ||
    pad.heal ||
    pad.interact ||
    pad.start ||
    pad.select
  );
}

export class GamepadManager {
  private handlers: GamepadActionHandlers;
  private rafId: number | null = null;
  private running = false;
  private activeIndex: number | null = null;
  private activeInfo: ConnectedControllerInfo | null = null;
  private prevState: NormalizedPadState = { ...EMPTY_PAD_STATE };
  private heldSentLeft = false;
  private heldSentRight = false;
  private heldSentDown = false;
  private heldSentJump = false;
  private lastRumbleAt = 0;
  private lastMenuNavDir: 'up' | 'down' | 'left' | 'right' | null = null;
  private nextMenuNavAt = 0;

  private readonly onConnected = (e: GamepadEvent) => {
    const info = detectControllerInfo(e.gamepad);
    this.activeIndex = e.gamepad.index;
    this.setActiveInfo(info);
  };

  private readonly onDisconnected = (e: GamepadEvent) => {
    if (this.activeIndex === e.gamepad.index) {
      this.activeIndex = null;
      this.releaseMovementHolds();
      this.prevState = { ...EMPTY_PAD_STATE };
      this.refreshConnectedInfo();
    }
  };

  private readonly onWindowBlur = () => {
    this.releaseMovementHolds();
    this.prevState = { ...EMPTY_PAD_STATE };
  };

  constructor(handlers: GamepadActionHandlers) {
    this.handlers = handlers;
  }

  public updateHandlers(handlers: GamepadActionHandlers): void {
    this.handlers = handlers;
  }

  public start(): void {
    if (this.running || typeof window === 'undefined') return;
    this.running = true;
    window.addEventListener('gamepadconnected', this.onConnected);
    window.addEventListener('gamepaddisconnected', this.onDisconnected);
    window.addEventListener('blur', this.onWindowBlur);
    this.refreshConnectedInfo();

    const loop = () => {
      if (!this.running) return;
      this.poll();
      this.rafId = window.requestAnimationFrame(loop);
    };
    this.rafId = window.requestAnimationFrame(loop);
  }

  public stop(): void {
    this.running = false;
    if (this.rafId !== null) {
      window.cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    if (typeof window !== 'undefined') {
      window.removeEventListener('gamepadconnected', this.onConnected);
      window.removeEventListener('gamepaddisconnected', this.onDisconnected);
      window.removeEventListener('blur', this.onWindowBlur);
    }
    this.releaseMovementHolds();
  }

  public releaseMovementHolds(): void {
    if (this.heldSentLeft) {
      this.heldSentLeft = false;
      this.handlers.onMoveLeft(false);
    }
    if (this.heldSentRight) {
      this.heldSentRight = false;
      this.handlers.onMoveRight(false);
    }
    if (this.heldSentDown) {
      this.heldSentDown = false;
      this.handlers.onDownHeld(false);
    }
    if (this.heldSentJump) {
      this.heldSentJump = false;
      this.handlers.onJumpRelease();
    }
  }

  public rumble(durationMs: number, weakMagnitude: number, strongMagnitude: number): void {
    if (typeof navigator === 'undefined' || typeof navigator.getGamepads !== 'function') return;
    const now = performance.now();
    if (now - this.lastRumbleAt < 45) return;
    this.lastRumbleAt = now;

    const pad = this.findActiveGamepad();
    if (!pad) return;
    const actuator = pad.vibrationActuator;
    if (!actuator || typeof actuator.playEffect !== 'function') return;

    try {
      void actuator
        .playEffect('dual-rumble', {
          startDelay: 0,
          duration: Math.max(25, Math.min(350, durationMs)),
          weakMagnitude: Math.max(0, Math.min(1, weakMagnitude)),
          strongMagnitude: Math.max(0, Math.min(1, strongMagnitude)),
        })
        .catch(() => {
          // Ignore unsupported browser haptic rejections
        });
    } catch {
      // Ignore browser haptic errors
    }
  }

  private setActiveInfo(info: ConnectedControllerInfo | null): void {
    const prev = this.activeInfo;
    if (
      prev?.index === info?.index &&
      prev?.brand === info?.brand &&
      prev?.id === info?.id
    ) {
      return;
    }
    this.activeInfo = info;
    this.handlers.onConnectionChange(info);
  }

  private getConnectedPads(): Gamepad[] {
    if (typeof navigator === 'undefined' || typeof navigator.getGamepads !== 'function') {
      return [];
    }
    try {
      const list = navigator.getGamepads();
      const valid: Gamepad[] = [];
      for (let i = 0; i < list.length; i++) {
        const gp = list[i];
        if (gp && gp.connected) valid.push(gp);
      }
      return valid;
    } catch {
      return [];
    }
  }

  private refreshConnectedInfo(): Gamepad | null {
    const pads = this.getConnectedPads();
    if (pads.length === 0) {
      this.activeIndex = null;
      this.setActiveInfo(null);
      return null;
    }
    const chosen =
      (this.activeIndex !== null ? pads.find((p) => p.index === this.activeIndex) : undefined) ??
      pads[0];
    this.activeIndex = chosen.index;
    const info = detectControllerInfo(chosen);
    this.setActiveInfo(info);
    return chosen;
  }

  private findActiveGamepad(): Gamepad | null {
    const pads = this.getConnectedPads();
    if (pads.length === 0) {
      if (this.activeInfo) {
        this.activeIndex = null;
        this.setActiveInfo(null);
      }
      return null;
    }

    // If user starts pressing buttons on a different plugged-in controller (e.g. P2 slot), switch seamlessly
    for (const gp of pads) {
      if (gp.index === this.activeIndex) continue;
      const info = detectControllerInfo(gp);
      if (hasAnyGamepadActivity(normalizeGamepadState(gp, info))) {
        this.activeIndex = gp.index;
        this.setActiveInfo(info);
        return gp;
      }
    }

    const chosen =
      (this.activeIndex !== null ? pads.find((p) => p.index === this.activeIndex) : undefined) ??
      pads[0];
    this.activeIndex = chosen.index;
    this.setActiveInfo(detectControllerInfo(chosen));
    return chosen;
  }

  private poll(): void {
    const gp = this.findActiveGamepad();
    if (!gp || !this.activeInfo) {
      this.releaseMovementHolds();
      this.prevState = { ...EMPTY_PAD_STATE };
      return;
    }

    if (typeof document !== 'undefined' && !document.hasFocus()) {
      this.releaseMovementHolds();
      this.prevState = { ...EMPTY_PAD_STATE };
      return;
    }

    const curr = normalizeGamepadState(gp, this.activeInfo);
    const prev = this.prevState;

    if (this.handlers.isBlocked()) {
      this.releaseMovementHolds();
      this.prevState = curr;
      return;
    }

    const justJump = curr.jump && !prev.jump;
    const justAttack = curr.attack && !prev.attack;
    const justDash = curr.dash && !prev.dash;
    const justParry = curr.parry && !prev.parry;
    const justHeal = curr.heal && !prev.heal;
    const justInteract = curr.interact && !prev.interact;
    const justStart = curr.start && !prev.start;
    const justSelect = curr.select && !prev.select;

    const state = this.handlers.getGameState();
    const overlayOpen = this.handlers.isMenuOverlayOpen?.() ?? false;

    const handleMenuDirectionalNav = () => {
      const now = performance.now();
      const dir: 'up' | 'down' | 'left' | 'right' | null = curr.up
        ? 'up'
        : curr.down
          ? 'down'
          : curr.left
            ? 'left'
            : curr.right
              ? 'right'
              : null;
      if (!dir) {
        this.lastMenuNavDir = null;
        this.nextMenuNavAt = 0;
        return;
      }
      const isFreshDir = dir !== this.lastMenuNavDir;
      if (isFreshDir || now >= this.nextMenuNavAt) {
        this.lastMenuNavDir = dir;
        this.nextMenuNavAt = now + (isFreshDir ? 260 : 145);
        if (dir === 'up') this.handlers.onMenuUp?.();
        else if (dir === 'down') this.handlers.onMenuDown?.();
        else if (dir === 'left') this.handlers.onMenuLeft?.();
        else if (dir === 'right') this.handlers.onMenuRight?.();
      }
    };

    if (overlayOpen) {
      this.releaseMovementHolds();
      handleMenuDirectionalNav();
      if (justJump || justStart) {
        this.handlers.onMenuConfirm?.();
      } else if (justDash) {
        this.handlers.onMenuBack?.();
      }
      this.prevState = curr;
      return;
    }

    if (state === 'TITLE') {
      this.releaseMovementHolds();
      handleMenuDirectionalNav();
      if (justJump || justStart) {
        if (this.handlers.onMenuConfirm) {
          this.handlers.onMenuConfirm();
        } else {
          this.handlers.onStartOrConfirm();
        }
      } else if (justDash) {
        this.handlers.onMenuBack?.();
      }
      this.prevState = curr;
      return;
    }

    if (state === 'GAME_OVER') {
      this.releaseMovementHolds();
      if (justJump || justStart) {
        this.handlers.onStartOrConfirm();
      } else if (justDash) {
        this.handlers.onReturnToTitle();
      }
      this.prevState = curr;
      return;
    }

    if (state === 'PAUSED') {
      this.releaseMovementHolds();
      handleMenuDirectionalNav();
      if (justJump) {
        if (this.handlers.onMenuConfirm) {
          this.handlers.onMenuConfirm();
        } else {
          this.handlers.onTogglePause();
        }
      } else if (justStart || justDash) {
        if (this.handlers.onMenuBack) {
          this.handlers.onMenuBack();
        } else {
          this.handlers.onTogglePause();
        }
      }
      this.prevState = curr;
      return;
    }

    this.lastMenuNavDir = null;
    this.nextMenuNavAt = 0;

    if (state !== 'PLAYING') {
      this.releaseMovementHolds();
      this.prevState = curr;
      return;
    }

    if (justStart) {
      this.releaseMovementHolds();
      this.handlers.onTogglePause();
      this.prevState = curr;
      return;
    }

    if (this.handlers.isCutsceneActive()) {
      this.releaseMovementHolds();
      if (justSelect || justInteract) {
        this.handlers.onSkipCutscene();
      }
      this.prevState = curr;
      return;
    }

    // Edge-synced directional holds (only send transitions so keyboard/touch aren't overwritten)
    if (curr.left !== this.heldSentLeft) {
      this.heldSentLeft = curr.left;
      this.handlers.onMoveLeft(curr.left);
    }
    if (curr.right !== this.heldSentRight) {
      this.heldSentRight = curr.right;
      this.handlers.onMoveRight(curr.right);
    }
    if (curr.down !== this.heldSentDown) {
      this.heldSentDown = curr.down;
      this.handlers.onDownHeld(curr.down);
    }

    if (justJump) {
      this.heldSentJump = true;
      this.handlers.onJumpPress();
    } else if (!curr.jump && this.heldSentJump) {
      this.heldSentJump = false;
      this.handlers.onJumpRelease();
    }

    if (justAttack) this.handlers.onAttack();
    if (justParry) this.handlers.onParry();
    if (justDash) this.handlers.onDash();
    if (justHeal) this.handlers.onHeal();
    if (justInteract) this.handlers.onInteract();

    this.prevState = curr;
  }
}
