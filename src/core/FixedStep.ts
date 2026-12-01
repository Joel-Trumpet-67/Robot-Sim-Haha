/**
 * Fixed-timestep accumulator. Physics always advances in exact `dt` increments regardless of
 * the display refresh rate; rendering interpolates between the last two physics states.
 */
export class FixedStep {
  private acc = 0;
  /** Max real time consumed per frame, prevents a spiral of death after a tab stall. */
  maxFrame = 0.1;

  constructor(readonly dt: number) {}

  /** Returns the number of steps to run and the interpolation alpha for rendering. */
  advance(frameSeconds: number): { steps: number; alpha: number } {
    this.acc += Math.min(frameSeconds, this.maxFrame);
    let steps = 0;
    while (this.acc >= this.dt) {
      this.acc -= this.dt;
      steps++;
    }
    return { steps, alpha: this.acc / this.dt };
  }

  reset() {
    this.acc = 0;
  }
}
