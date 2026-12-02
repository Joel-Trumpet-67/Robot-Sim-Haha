import { deadband, expo } from '../util/math';
import type { SimSettings } from './Settings';

/** Normalized driver intent, independent of the device it came from. */
export interface DriverInput {
  /** Translation intent: +x = "forward" in the active drive frame, +y = left. Magnitude <= 1. */
  x: number;
  y: number;
  /** Rotation intent: +1 = full CCW. */
  rot: number;
  precision: boolean;
  brakeLock: boolean;
  /** Run the intake (hold). */
  intake: boolean;
  /** Aim + shoot / score (hold): auto-aligns and fires when ready. */
  shoot: boolean;
  /** Secondary action (hold): pass / eject / season-specific. */
  alt: boolean;
  /** Which device produced the last meaningful input. */
  source: 'keyboard' | 'gamepad';
}

export type InputAction =
  | 'cycleCamera'
  | 'cycleDriveMode'
  | 'resetRobot'
  | 'zeroGyro'
  | 'pause'
  | 'toggleHelp'
  | 'confirm'
  | 'climb'
  | 'stowIntake'
  | 'cycleMode'
  | 'level1'
  | 'level2'
  | 'level3'
  | 'level4'
  | 'levelUp'
  | 'levelDown';

const KEY_ACTIONS: Record<string, InputAction> = {
  KeyC: 'cycleCamera',
  KeyF: 'cycleDriveMode',
  KeyR: 'resetRobot',
  KeyG: 'zeroGyro',
  Escape: 'pause',
  KeyH: 'toggleHelp',
  Enter: 'confirm',
  KeyL: 'climb',
  KeyV: 'stowIntake',
  KeyT: 'cycleMode',
  Digit1: 'level1',
  Digit2: 'level2',
  Digit3: 'level3',
  Digit4: 'level4',
};

/** Standard-mapping gamepad buttons. */
const PAD_ACTIONS: Record<number, InputAction> = {
  0: 'confirm', // A
  1: 'cycleMode', // B
  3: 'climb', // Y
  8: 'zeroGyro', // Back / View
  9: 'pause', // Start / Menu
  10: 'stowIntake', // Left stick press
  12: 'levelUp', // D-pad up
  13: 'levelDown', // D-pad down
  14: 'cycleDriveMode', // D-pad left
  15: 'cycleCamera', // D-pad right
};

export class InputManager {
  private keys = new Set<string>();
  /** Mouse buttons held over the 3D view (0 = left: shoot, 2 = right: intake). */
  private mouseButtons = new Set<number>();

  /** Mouse shooting/intake only when the camera isn't using the mouse to orbit. */
  attachMouse(canvas: HTMLElement, allowed: () => boolean) {
    canvas.addEventListener('pointerdown', (e) => {
      if (allowed()) this.mouseButtons.add(e.button);
    });
    window.addEventListener('pointerup', (e) => this.mouseButtons.delete(e.button));
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  }
  private actionQueue: { action: InputAction; pad: boolean }[] = [];
  private padPrev: boolean[] = [];
  private lastSource: DriverInput['source'] = 'keyboard';
  /** When false, driving keys are ignored (menus open). Actions are still delivered. */
  enabled = true;

  constructor(target: Window = window) {
    target.addEventListener('keydown', (e) => {
      if (isTextField(e.target)) return;
      if (!e.repeat && KEY_ACTIONS[e.code]) this.actionQueue.push({ action: KEY_ACTIONS[e.code], pad: false });
      if (DRIVE_KEYS.has(e.code)) e.preventDefault();
      this.keys.add(e.code);
      this.lastSource = 'keyboard';
    });
    target.addEventListener('keyup', (e) => this.keys.delete(e.code));
    target.addEventListener('blur', () => {
      this.keys.clear();
      this.mouseButtons.clear();
    });
  }

  /** Drain discrete actions (edge-triggered) gathered since the last call. */
  pollActions(): { action: InputAction; pad: boolean }[] {
    const pad = this.gamepad();
    if (pad) {
      pad.buttons.forEach((b, i) => {
        const was = this.padPrev[i] ?? false;
        if (b.pressed && !was && PAD_ACTIONS[i]) {
          this.actionQueue.push({ action: PAD_ACTIONS[i], pad: true });
          this.lastSource = 'gamepad';
        }
        this.padPrev[i] = b.pressed;
      });
    }
    const out = this.actionQueue;
    this.actionQueue = [];
    return out;
  }

  gamepadConnected(): boolean {
    return this.gamepad() !== null;
  }

  private gamepad(): Gamepad | null {
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    for (const p of pads) if (p && p.connected) return p;
    return null;
  }

  read(s: SimSettings): DriverInput {
    const out: DriverInput = { x: 0, y: 0, rot: 0, precision: false, brakeLock: false, intake: false, shoot: false, alt: false, source: this.lastSource };
    if (!this.enabled) return out;

    // Keyboard: digital, normalized so diagonals aren't faster.
    const k = (c: string) => (this.keys.has(c) ? 1 : 0);
    let kx = k('KeyW') - k('KeyS');
    let ky = k('KeyA') - k('KeyD');
    const kmag = Math.hypot(kx, ky);
    if (kmag > 1) {
      kx /= kmag;
      ky /= kmag;
    }
    const krot = k('KeyQ') + k('ArrowLeft') - k('KeyE') - k('ArrowRight');
    out.x = kx;
    out.y = ky;
    out.rot = krot;
    out.precision = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');
    out.brakeLock = this.keys.has('KeyX');
    out.intake = this.keys.has('Space') || this.mouseButtons.has(2);
    out.shoot = this.keys.has('KeyK') || this.keys.has('ArrowUp') || this.mouseButtons.has(0);
    out.alt = this.keys.has('KeyJ') || this.keys.has('ArrowDown');

    // Gamepad (standard mapping): left stick translate, right stick X rotate.
    const pad = this.gamepad();
    if (pad) {
      const lx = pad.axes[0] ?? 0;
      const ly = pad.axes[1] ?? 0;
      const rx = pad.axes[2] ?? 0;
      // Radial deadband keeps diagonal response smooth.
      const mag = Math.hypot(lx, ly);
      const shaped = expo(deadband(Math.min(1, mag), s.deadband), s.responseCurve);
      const px = mag > 0 ? (-ly / mag) * shaped : 0;
      const py = mag > 0 ? (-lx / mag) * shaped : 0;
      const prot = -expo(deadband(rx, s.deadband), s.responseCurve);
      if (Math.abs(px) + Math.abs(py) + Math.abs(prot) > 0) {
        out.x = px;
        out.y = py;
        out.rot = prot;
        this.lastSource = 'gamepad';
      }
      if (pad.buttons[4]?.pressed) out.precision = true; // LB
      if ((pad.buttons[6]?.value ?? 0) > 0.4) out.intake = true; // LT
      if ((pad.buttons[7]?.value ?? 0) > 0.4) out.shoot = true; // RT
      if (pad.buttons[5]?.pressed) out.alt = true; // RB
      if (pad.buttons[2]?.pressed) out.brakeLock = true; // X button
      out.source = this.lastSource;
    }
    return out;
  }
}

const DRIVE_KEYS = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyQ', 'KeyE', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space', 'Tab']);

function isTextField(t: EventTarget | null): boolean {
  return t instanceof HTMLInputElement || t instanceof HTMLTextAreaElement || t instanceof HTMLSelectElement;
}
