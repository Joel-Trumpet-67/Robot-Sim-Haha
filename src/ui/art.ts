/**
 * Season artwork: original vector illustrations (no external assets), one per season id.
 * 640×360 viewBox; drawn with gradients so they read like key art on the season cards.
 */
const frame = (id: string, body: string, c1: string, c2: string) => `
<svg viewBox="0 0 640 360" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="xMidYMid slice" role="img" aria-hidden="true">
  <defs>
    <linearGradient id="${id}-bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${c1}"/><stop offset="1" stop-color="${c2}"/></linearGradient>
    <radialGradient id="${id}-glow" cx="0.7" cy="0.35" r="0.6"><stop offset="0" stop-color="#ffffff" stop-opacity="0.35"/><stop offset="1" stop-color="#ffffff" stop-opacity="0"/></radialGradient>
    <pattern id="${id}-grid" width="32" height="32" patternUnits="userSpaceOnUse"><path d="M32 0H0V32" fill="none" stroke="#ffffff" stroke-opacity="0.06"/></pattern>
  </defs>
  <rect width="640" height="360" fill="url(#${id}-bg)"/>
  <rect width="640" height="360" fill="url(#${id}-grid)"/>
  <rect width="640" height="360" fill="url(#${id}-glow)"/>
  ${body}
</svg>`;

function crescendo(): string {
  const ring = (cx: number, cy: number, rx: number, ry: number, rot: number, o = 1) => `
    <g transform="translate(${cx} ${cy}) rotate(${rot})" opacity="${o}">
      <ellipse rx="${rx}" ry="${ry}" fill="none" stroke="#7a2e00" stroke-width="${rx * 0.36}" transform="translate(0 ${ry * 0.18})"/>
      <ellipse rx="${rx}" ry="${ry}" fill="none" stroke="url(#cr-ring)" stroke-width="${rx * 0.34}"/>
      <ellipse rx="${rx}" ry="${ry}" fill="none" stroke="#ffd2a8" stroke-opacity="0.55" stroke-width="${rx * 0.06}" transform="translate(${-rx * 0.05} ${-ry * 0.12}) scale(1.02)"/>
    </g>`;
  return frame(
    'cr',
    `<defs><linearGradient id="cr-ring" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffb066"/><stop offset="1" stop-color="#ff6a13"/></linearGradient></defs>
     <g opacity="0.9">
       <path d="M430 40 h170 v150 h-60 l-35 -40 h-75 z" fill="#140a26" stroke="#8a3ffc" stroke-width="3"/>
       <path d="M450 150 h120" stroke="#ff7a1a" stroke-width="6"/>
       <path d="M450 60 h130 M450 85 h130 M450 110 h130" stroke="#8a3ffc" stroke-opacity="0.4" stroke-width="2"/>
     </g>
     <path d="M0 300 C 120 260, 220 330, 340 290 S 560 250, 640 290 V360 H0z" fill="#0b0618" opacity="0.65"/>
     ${ring(200, 210, 110, 44, -12)}
     ${ring(395, 255, 64, 25, 8, 0.85)}
     ${ring(520, 300, 40, 16, -4, 0.7)}
     <g fill="#ffffff" opacity="0.18"><circle cx="90" cy="70" r="3"/><circle cx="150" cy="40" r="2"/><circle cx="310" cy="60" r="2.5"/></g>`,
    '#2a0e4f',
    '#c2410c',
  );
}

function reefscape(): string {
  const branch = (x: number, y: number, h: number) =>
    `<path d="M${x} ${y} v-${h}" stroke="#b46bff" stroke-width="7" stroke-linecap="round"/><path d="M${x} ${y - h * 0.45} l26 -22 M${x} ${y - h * 0.75} l26 -22" stroke="#b46bff" stroke-width="6" stroke-linecap="round"/>`;
  return frame(
    'rf',
    `<path d="M0 290 C 160 250, 300 320, 460 280 S 600 270, 640 280 V360 H0z" fill="#03222e" opacity="0.8"/>
     <g transform="translate(330 300)">
       <polygon points="-150,0 -75,-40 75,-40 150,0 75,40 -75,40" fill="#3b1a5a" stroke="#d6a6ff" stroke-width="3"/>
       <polygon points="-150,0 -75,-40 75,-40 150,0 75,40 -75,40" fill="none" stroke="#5f2d8c" stroke-width="10" transform="translate(0 -16)" opacity="0.6"/>
     </g>
     ${branch(250, 280, 170)}${branch(300, 270, 190)}${branch(360, 270, 190)}${branch(410, 280, 170)}
     <g transform="translate(325 104) rotate(-30)"><rect x="-38" y="-13" width="76" height="26" rx="8" fill="#f6f3ea" stroke="#c9c3b5" stroke-width="3"/><ellipse cx="38" cy="0" rx="6" ry="13" fill="#d8d2c4"/></g>
     <g transform="translate(206 150) rotate(20)"><rect x="-34" y="-12" width="68" height="24" rx="8" fill="#f6f3ea" stroke="#c9c3b5" stroke-width="3"/></g>
     <circle cx="470" cy="170" r="46" fill="url(#rf-algae)"/>
     <circle cx="120" cy="250" r="30" fill="url(#rf-algae)" opacity="0.8"/>
     <defs><radialGradient id="rf-algae" cx="0.35" cy="0.3" r="0.8"><stop offset="0" stop-color="#8ef5c4"/><stop offset="1" stop-color="#0f8a5f"/></radialGradient></defs>
     <g fill="#ffffff" opacity="0.25"><circle cx="560" cy="60" r="6"/><circle cx="585" cy="95" r="4"/><circle cx="545" cy="120" r="3"/><circle cx="80" cy="80" r="5"/></g>`,
    '#04364a',
    '#0d7f8c',
  );
}

function rebuilt(): string {
  const ball = (x: number, y: number, r: number, o = 1) => `<circle cx="${x}" cy="${y}" r="${r}" fill="url(#rb-fuel)" opacity="${o}"/><circle cx="${x - r * 0.3}" cy="${y - r * 0.35}" r="${r * 0.25}" fill="#fff6c4" opacity="${0.6 * o}"/>`;
  return frame(
    'rb',
    `<defs><radialGradient id="rb-fuel" cx="0.4" cy="0.35" r="0.75"><stop offset="0" stop-color="#ffe866"/><stop offset="1" stop-color="#d49a00"/></radialGradient></defs>
     <path d="M0 300 L640 270 V360 H0z" fill="#16140f" opacity="0.8"/>
     <g transform="translate(320 200)">
       <path d="M-90 100 L-90 -20 L-120 -70 L120 -70 L90 -20 L90 100 Z" fill="#23262b" stroke="#ffd400" stroke-width="4"/>
       <polygon points="-110,-70 -60,-95 60,-95 110,-70 60,-45 -60,-45" fill="#0f1114" stroke="#ffd400" stroke-width="3"/>
       <path d="M-90 30 h180 M-90 60 h180" stroke="#ffd400" stroke-opacity="0.35" stroke-width="3"/>
     </g>
     <g stroke="#9aa3ad" stroke-width="7" stroke-linecap="round"><path d="M520 300 V110 M590 300 V110"/><path d="M505 250 H605 M505 195 H605 M505 140 H605" stroke="#ffd400"/></g>
     <path d="M40 300 L120 270 H210 L250 300 Z" fill="#ffd400" opacity="0.25"/>
     ${ball(300, 80, 22)}${ball(350, 58, 16, 0.9)}${ball(260, 118, 13, 0.8)}${ball(130, 230, 26)}${ball(175, 255, 20)}${ball(95, 270, 18)}${ball(420, 300, 17)}${ball(455, 285, 13)}`,
    '#2b2f36',
    '#6b5300',
  );
}

const ART: Record<string, () => string> = { 'crescendo-2024': crescendo, 'reefscape-2025': reefscape, 'rebuilt-2026': rebuilt };
export const seasonArt = (id: string) => (ART[id] ?? crescendo)();
