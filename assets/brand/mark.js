/**
 * PaceFlow mark: a running route that draws a bold "P" in one stroke, rising from
 * a route-start dot and ending with a gap, like a path still in motion. Source of
 * truth for every icon and splash asset (rendered by scripts/generate-icons.js).
 *
 * Geometry is in a 1000×1000 box, optically centred on (500, 500).
 */
const STROKE = 108;
const START = { x: 352, y: 724 };

// Up the stem, round the bowl, and stop short of the stem.
const ROUTE = `M ${START.x} ${START.y} V 352 Q ${START.x} 252 452 252 H 540 A 176 176 0 0 1 540 604 H 486`;

// Optional motion streaks trailing behind the stem.
const STREAKS = [
  { x1: 176, x2: 254, y: 360 },
  { x1: 210, x2: 254, y: 450 },
];

function markSvg({ variant = 'color', scale = 1, size = 1000, background = false, streaks = true, mark = true } = {}) {
  const mono = variant === 'mono';
  const t = (1 - scale) * 500;
  // Optical centring: the bounding box with streaks spans x 156–770, without 272–770.
  const dx = streaks ? 37 : -21;
  const stroke = mono ? '#FFFFFF' : 'url(#flow)';
  const streakColor = mono ? '#FFFFFF' : '#2DD4BF';
  const bg = background
    ? `<rect width="1000" height="1000" fill="url(#bg)"/>
       <circle cx="820" cy="140" r="560" fill="url(#glow)"/>`
    : '';
  const streakEls = streaks
    ? STREAKS.map(
        (s) =>
          `<line x1="${s.x1}" y1="${s.y}" x2="${s.x2}" y2="${s.y}" stroke="${streakColor}" stroke-opacity="${mono ? 1 : 0.55}" stroke-width="40" stroke-linecap="round"/>`,
      ).join('')
    : '';
  const dot = mono
    ? `<circle cx="${START.x}" cy="${START.y}" r="78" fill="#FFFFFF"/>`
    : `<circle cx="${START.x}" cy="${START.y}" r="80" fill="#F8FAFC"/>
       <circle cx="${START.x}" cy="${START.y}" r="34" fill="#14B8A6"/>`;

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 1000 1000">
  <defs>
    <linearGradient id="flow" x1="300" y1="760" x2="740" y2="240" gradientUnits="userSpaceOnUse">
      <stop offset="0" stop-color="#14B8A6"/>
      <stop offset="0.5" stop-color="#2DD4BF"/>
      <stop offset="1" stop-color="#7DD3FC"/>
    </linearGradient>
    <linearGradient id="bg" x1="0" y1="0" x2="1000" y2="1000" gradientUnits="userSpaceOnUse">
      <stop offset="0" stop-color="#15233B"/>
      <stop offset="1" stop-color="#070B14"/>
    </linearGradient>
    <radialGradient id="glow" cx="0.5" cy="0.5" r="0.5">
      <stop offset="0" stop-color="#2DD4BF" stop-opacity="0.18"/>
      <stop offset="1" stop-color="#2DD4BF" stop-opacity="0"/>
    </radialGradient>
  </defs>
  ${bg}
  ${mark ? '' : '<!-- background only -->'}
  ${mark ? `<g transform="translate(${t + dx * scale} ${t}) scale(${scale})">
    ${streakEls}
    <path d="${ROUTE}" fill="none" stroke="${stroke}" stroke-width="${STROKE}" stroke-linecap="round" stroke-linejoin="round"/>
    ${dot}
  </g>` : ''}
</svg>`;
}

module.exports = { markSvg };
