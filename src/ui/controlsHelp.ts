/** Single source of truth for the control reference (HUD help + pause menu). */
export const CONTROLS: { section: string; rows: [string, string][] }[] = [
  {
    section: 'Keyboard',
    rows: [
      ['<span class="kbd">W</span><span class="kbd">A</span><span class="kbd">S</span><span class="kbd">D</span>', 'Translate'],
      ['<span class="kbd">Q</span><span class="kbd">E</span> / <span class="kbd">←</span><span class="kbd">→</span>', 'Rotate'],
      ['<span class="kbd">Space</span> / right mouse', 'Intake (hold)'],
      ['<span class="kbd">V</span>', 'Bring the intake in (robots whose intake stays out, e.g. 4414)'],
      ['<span class="kbd">K</span> <span class="kbd">↑</span> / left mouse', 'Score / shoot (hold): auto-aligns, fires when ready'],
      ['<span class="kbd">J</span> <span class="kbd">↓</span>', 'Secondary action (pass / algae / eject)'],
      ['<span class="kbd">T</span>', 'Switch game-piece mode'],
      ['<span class="kbd">1</span>–<span class="kbd">4</span>', 'Select scoring level'],
      ['<span class="kbd">L</span>', 'Climb / release'],
      ['<span class="kbd">Shift</span>', 'Precision (slow) mode'],
      ['<span class="kbd">X</span>', 'X-lock wheels (hold)'],
      ['<span class="kbd">F</span>', 'Cycle drive mode'],
      ['<span class="kbd">G</span>', 'Zero gyro (field-relative)'],
      ['<span class="kbd">C</span>', 'Cycle camera'],
      ['<span class="kbd">R</span>', 'Reset robot to start'],
      ['<span class="kbd">H</span>', 'Toggle this help'],
      ['<span class="kbd">Esc</span>', 'Pause / settings'],
    ],
  },
  {
    section: 'Controller',
    rows: [
      ['Left stick', 'Translate'],
      ['Right stick X', 'Rotate'],
      ['LT', 'Intake'],
      ['L3 (left stick press)', 'Bring the intake in'],
      ['RT', 'Score / shoot'],
      ['RB', 'Secondary action'],
      ['B', 'Switch game-piece mode'],
      ['D-pad ↑ ↓', 'Scoring level'],
      ['Y', 'Climb'],
      ['LB', 'Precision mode'],
      ['X', 'X-lock wheels'],
      ['D-pad ←', 'Cycle drive mode'],
      ['D-pad →', 'Cycle camera'],
      ['Back / View', 'Zero gyro'],
      ['Start / Menu', 'Pause'],
    ],
  },
  {
    section: 'Mouse',
    rows: [
      ['Drag', 'Orbit (Orbit cam); middle-drag in Chase'],
      ['Wheel', 'Zoom'],
      ['Double-click', 'Re-center chase cam'],
    ],
  },
];

export function controlsTable(): string {
  return `<table>${CONTROLS.map(
    (s) => `<tr><td colspan="2" class="sect">${s.section.toUpperCase()}</td></tr>${s.rows.map(([k, v]) => `<tr><td>${k}</td><td>${v}</td></tr>`).join('')}`,
  ).join('')}</table>`;
}
