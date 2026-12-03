export type DriveMode = 'field' | 'robot' | 'camera';
export type ShadowQuality = 'off' | 'medium' | 'high';
export type EffectsQuality = 'on' | 'off';

export interface SimSettings {
  /** Fraction of the robot's top speed the sticks map to. */
  translationScale: number;
  /** Fraction of the robot's max yaw rate the rotation input maps to. */
  rotationScale: number;
  /** Speed multiplier while holding the precision button. */
  precisionScale: number;
  /** Stick deadband (0..0.3). */
  deadband: number;
  /** Response curve exponent: 1 = linear, 2 = squared, 3 = cubed. */
  responseCurve: number;
  /** Driver-side slew limit on the translation command (m/s^2). 0 = off. */
  commandSlew: number;
  driveMode: DriveMode;
  shadows: ShadowQuality;
  /** Ambient occlusion + bloom post-processing. */
  effects: EffectsQuality;
  fov: number;
  showModuleOverlay: boolean;
  volume: number;
}

export const DEFAULT_SETTINGS: SimSettings = {
  translationScale: 1,
  rotationScale: 0.6,
  precisionScale: 0.35,
  deadband: 0.08,
  responseCurve: 2,
  commandSlew: 0,
  driveMode: 'field',
  shadows: 'high',
  effects: 'on',
  fov: 60,
  showModuleOverlay: true,
  volume: 0.6,
};

const KEY = 'field-oriented.settings.v1';
type Listener = (s: SimSettings) => void;

class SettingsStore {
  private value: SimSettings;
  private listeners = new Set<Listener>();

  constructor() {
    this.value = { ...DEFAULT_SETTINGS };
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) this.value = { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
    } catch {
      /* storage unavailable: keep defaults */
    }
  }

  get(): Readonly<SimSettings> {
    return this.value;
  }

  set<K extends keyof SimSettings>(key: K, v: SimSettings[K]): void {
    this.value = { ...this.value, [key]: v };
    try {
      localStorage.setItem(KEY, JSON.stringify(this.value));
    } catch {
      /* ignore */
    }
    this.listeners.forEach((l) => l(this.value));
  }

  reset(): void {
    this.value = { ...DEFAULT_SETTINGS };
    try {
      localStorage.removeItem(KEY);
    } catch {
      /* ignore */
    }
    this.listeners.forEach((l) => l(this.value));
  }

  subscribe(l: Listener): () => void {
    this.listeners.add(l);
    return () => this.listeners.delete(l);
  }
}

export const settings = new SettingsStore();
