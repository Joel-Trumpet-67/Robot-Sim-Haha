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
  | 'confirm';

const KEY_ACTIONS: Record<string, InputAction> = {
  KeyC: 'cycleCamera',
  KeyF: 'cycleDriveMode',
  KeyR: 'resetRobot',
  KeyG: 'zeroGyro',
  Escape: 'pause',
  KeyH: 'toggleHelp',
  Enter: 'confirm',
};

/** Standard-mapping gamepad buttons. */
const PAD_ACTIONS: Record<number, InputAction> = {
  0: 'confirm', // A
  3: 'cycleCamera', // Y
  1: 'cycleDriveMode', // B
  8: 'zeroGyro', // Back / View
  9: 'pause', // Start / Menu
  12: 'resetRobot', // D-pad up
};

export class InputManager {
  private keys = new Set<string>();
  private actionQueue: InputAction[] = [];
  private padPrev: boolean[] = [];
  private lastSource: DriverInput['source'] = 'keyboard';
  /** When false, driving keys are ignored (menus open). Actions are still delivered. */
  enabled = true;

  constructor(target: Window = window) {
    target.addEventListener('keydown', (e) => {
      if (isTextField(e.target)) return;
      if (!e.repeat && KEY_ACTIONS[e.code]) this.actionQueue.push(KEY_ACTIONS[e.code]);
      if (DRIVE_KEYS.has(e.code)) e.preventDefault();
      this.keys.add(e.code);
      this.lastSource = 'keyboard';
    });
    target.addEventListener('keyup', (e) => this.keys.delete(e.code));
    target.addEventListener('blur', () => this.keys.clear());
  }

  /** Drain discrete actions (edge-triggered) gathered since the last call. */
  pollActions(): InputAction[] {
    const pad = this.gamepad();
    if (pad) {
      pad.buttons.forEach((b, i) => {
        const was = this.padPrev[i] ?? false;
        if (b.pressed && !was && PAD_ACTIONS[i]) {
          this.actionQueue.push(PAD_ACTIONS[i]);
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
    const out: DriverInput = { x: 0, y: 0, rot: 0, precision: false, brakeLock: false, source: this.lastSource };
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
      const lb = pad.buttons[4]?.pressed ?? false;
      const rt = (pad.buttons[7]?.value ?? 0) > 0.5;
      if (lb || rt) out.precision = true;
      if (pad.buttons[2]?.pressed) out.brakeLock = true; // X button
      out.source = this.lastSource;
    }
    return out;
  }
}

const DRIVE_KEYS = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyQ', 'KeyE', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space']);

function isTextField(t: EventTarget | null): boolean {
  return t instanceof HTMLInputElement || t instanceof HTMLTextAreaElement || t instanceof HTMLSelectElement;
}
