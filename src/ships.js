/* High-performance top-down Plato Sea Battle ship artwork.
 * Zero heavy SVG <feDropShadow> filters (uses crisp strokes & vector depth instead),
 * and caches generated SVG strings per (kind, horiz) so repeated renders cost ~0ms. */

export const FLEET = [
  { id: 0, kind: 'carrier',    name: 'Carrier',     w: 2, h: 5 },
  { id: 1, kind: 'battleship', name: 'Battleship',  w: 1, h: 5 },
  { id: 2, kind: 'cruiser',    name: 'Cruiser',     w: 1, h: 4 },
  { id: 3, kind: 'destroyer',  name: 'Destroyer',   w: 1, h: 3 },
  { id: 4, kind: 'patrol',     name: 'Patrol Boat', w: 1, h: 2 },
  { id: 5, kind: 'patrol',     name: 'Patrol Boat', w: 1, h: 2 }
];

export const shipDims = (spec, horiz) => (horiz ? { cols: spec.h, rows: spec.w } : { cols: spec.w, rows: spec.h });

export function shipCells(spec, r, c, horiz) {
  const { cols, rows } = shipDims(spec, horiz);
  const out = [];
  for (let dr = 0; dr < rows; dr++) for (let dc = 0; dc < cols; dc++) out.push([r + dr, c + dc]);
  return out;
}

const SVG_CACHE = new Map();
let svgUid = 0;

export function shipSvg(kind, horiz = false) {
  const cacheKey = `${kind}:${horiz ? 1 : 0}`;
  let tpl = SVG_CACHE.get(cacheKey);
  if (!tpl) {
    const u = '__U__';
  const jetSvg = (cx, cy) => `
    <g transform="translate(${cx},${cy})">
      <polygon points="0,-30 5,-10 24,8 24,14 6,8 5,18 14,25 14,29 0,24 -14,29 -14,25 -5,18 -6,8 -24,14 -24,8 -5,-10" fill="#eef3f8" stroke="#2c3c4c" stroke-width="2.2" stroke-linejoin="round"/>
      <ellipse cx="0" cy="-10" rx="2.8" ry="8" fill="#4f7496"/>
      <line x1="-18" y1="8" x2="-6" y2="3" stroke="#9eb2c4" stroke-width="1.5"/>
      <line x1="18" y1="8" x2="6" y2="3" stroke="#9eb2c4" stroke-width="1.5"/>
    </g>`;

  const dualTurret = (cx, cy, rot = 0, scale = 1) => `
    <g transform="translate(${cx},${cy}) rotate(${rot}) scale(${scale})">
      <rect x="-5.5" y="-22" width="4" height="16" rx="1.5" fill="#d8e1ea" stroke="#2c3a47" stroke-width="1.6"/>
      <rect x="1.5" y="-22" width="4" height="16" rx="1.5" fill="#d8e1ea" stroke="#2c3a47" stroke-width="1.6"/>
      <ellipse cx="0" cy="0" rx="10" ry="11" fill="url(#${u}turret)" stroke="#2c3a47" stroke-width="2"/>
      <circle cx="0" cy="2" r="3.5" fill="#8b9aa8"/>
    </g>`;

  const bigGun = (cx, cy, rot = 0, scale = 1) => `
    <g transform="translate(${cx},${cy}) rotate(${rot}) scale(${scale})">
      <rect x="-4.5" y="-36" width="9" height="28" rx="3" fill="url(#${u}barrel)" stroke="#2c3a47" stroke-width="1.8"/>
      <circle cx="0" cy="0" r="14" fill="url(#${u}turret)" stroke="#2c3a47" stroke-width="2.2"/>
      <circle cx="0" cy="1" r="6" fill="#7c8d9c" stroke="#3b4b59" stroke-width="1.4"/>
    </g>`;

  const sidePod = (cx, cy, flip = 1) => `
    <g transform="translate(${cx},${cy}) scale(${flip},1)">
      <rect x="-12" y="-3" width="10" height="6" rx="2" fill="#cbd6e2" stroke="#2c3a47" stroke-width="1.4"/>
      <circle cx="0" cy="0" r="6" fill="#9fb0bf" stroke="#2c3a47" stroke-width="1.6"/>
    </g>`;

  const defs = `
    <defs>
      <linearGradient id="${u}deck" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0%" stop-color="#606d7a"/><stop offset="50%" stop-color="#7c8a98"/><stop offset="100%" stop-color="#5a6672"/>
      </linearGradient>
      <linearGradient id="${u}hull" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0%" stop-color="#aebac6"/><stop offset="30%" stop-color="#e3ebf2"/><stop offset="70%" stop-color="#cbd6e1"/><stop offset="100%" stop-color="#8796a5"/>
      </linearGradient>
      <linearGradient id="${u}turret" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#edf2f7"/><stop offset="100%" stop-color="#8f9fad"/>
      </linearGradient>
      <linearGradient id="${u}barrel" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0%" stop-color="#9aa8b6"/><stop offset="50%" stop-color="#eef4f9"/><stop offset="100%" stop-color="#7a8896"/>
      </linearGradient>
      <linearGradient id="${u}wood" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#c9a875"/><stop offset="100%" stop-color="#9c7b4b"/>
      </linearGradient>
    </defs>`;

  const dims = { carrier: [200, 500], battleship: [100, 500], cruiser: [100, 400], destroyer: [100, 300], patrol: [100, 200] };
  const [W, H] = dims[kind] || dims.patrol;
  const vb = horiz ? `0 0 ${H} ${W}` : `0 0 ${W} ${H}`;
  const wrapOpen = horiz ? `<g transform="translate(${H},0) rotate(90)">` : '<g>';
  let body;

  switch (kind) {
    case 'carrier':
      body = `
        <path d="M 24,20 L 84,20 L 88,98 L 112,98 L 116,20 L 176,20 L 184,62 L 184,458 Q 184,488 156,492 L 46,492 Q 18,488 18,458 L 18,62 Z" fill="rgba(4,22,40,0.38)"/>
        <path d="M 24,14 L 84,14 L 88,92 L 112,92 L 116,14 L 176,14 L 182,56 L 182,452 Q 182,482 154,486 L 46,486 Q 18,482 18,452 L 18,56 Z"
              fill="url(#${u}hull)" stroke="#233240" stroke-width="4.5" stroke-linejoin="round"/>
        <path d="M 34,20 L 76,20 L 82,102 L 118,102 L 124,20 L 166,20 L 166,448 Q 166,472 146,474 L 54,474 Q 34,472 34,448 Z"
              fill="url(#${u}deck)" stroke="#394654" stroke-width="2.5"/>
        ${[60,115,170,225,280,335,390].map(y => `
          <rect x="20" y="${y}" width="12" height="28" fill="#2c3947"/>
          <rect x="168" y="${y}" width="12" height="28" fill="#2c3947"/>
        `).join('')}
        <line x1="100" y1="120" x2="100" y2="375" stroke="#eef5fb" stroke-width="4" stroke-dasharray="14 12" opacity="0.9"/>
        <circle cx="100" cy="116" r="14" fill="url(#${u}turret)" stroke="#263544" stroke-width="2.5"/>
        <circle cx="100" cy="116" r="6" fill="#6b7f92"/>
        ${jetSvg(62, 185)}${jetSvg(138, 185)}${jetSvg(62, 285)}${jetSvg(138, 285)}
        <g transform="translate(76,385) rotate(-18)">
          <ellipse cx="0" cy="-26" rx="14" ry="11" fill="#2b3845" stroke="#d8e3ed" stroke-width="3"/>
          <path d="M -14,-24 L -18,22 Q 0,34 18,22 L 14,-24 Z" fill="url(#${u}turret)" stroke="#263544" stroke-width="2.5"/>
        </g>
        <g transform="translate(124,385) rotate(18)">
          <ellipse cx="0" cy="-26" rx="14" ry="11" fill="#2b3845" stroke="#d8e3ed" stroke-width="3"/>
          <path d="M -14,-24 L -18,22 Q 0,34 18,22 L 14,-24 Z" fill="url(#${u}turret)" stroke="#263544" stroke-width="2.5"/>
        </g>
        <rect x="44" y="428" width="112" height="44" rx="14" fill="#4f5d6b" stroke="#263544" stroke-width="2.5"/>
        ${dualTurret(72, 464, 180, 1.15)}${dualTurret(128, 464, 180, 1.15)}
        ${sidePod(19, 86, 1)}${sidePod(181, 86, -1)}
        ${sidePod(19, 250, 1)}${sidePod(181, 250, -1)}
        ${sidePod(19, 412, 1)}${sidePod(181, 412, -1)}`;
      break;

    case 'battleship':
      body = `
        <path d="M 52,18 C 68,61 78,126 79,211 L 79,426 C 79,468 69,490 52,494 C 35,490 25,468 25,426 L 25,211 C 26,126 36,61 52,18 Z" fill="rgba(4,22,40,0.38)"/>
        <path d="M 50,12 C 66,55 76,120 77,205 L 77,420 C 77,462 67,484 50,488 C 33,484 23,462 23,420 L 23,205 C 24,120 34,55 50,12 Z"
              fill="url(#${u}hull)" stroke="#233240" stroke-width="3.6" stroke-linejoin="round"/>
        <path d="M 50,28 C 61,68 68,125 69,205 L 69,416 C 69,450 61,470 50,474 C 39,470 31,450 31,416 L 31,205 C 32,125 39,68 50,28 Z"
              fill="#7f8b84" stroke="#3c4944" stroke-width="2"/>
        ${[155,215,270,295,320,345].map(y => `
          <rect x="12" y="${y}" width="13" height="4.5" rx="2" fill="#d8e3ed" stroke="#263544" stroke-width="1.3"/>
          <rect x="75" y="${y}" width="13" height="4.5" rx="2" fill="#d8e3ed" stroke="#263544" stroke-width="1.3"/>
        `).join('')}
        ${bigGun(50, 125, 0, 1.05)}
        ${dualTurret(32, 210, -25, 0.78)}${dualTurret(68, 210, 25, 0.78)}
        ${dualTurret(32, 245, -15, 0.78)}${dualTurret(68, 245, 15, 0.78)}
        <rect x="33" y="315" width="34" height="106" rx="10" fill="#3a454d" stroke="#232c33" stroke-width="2.2"/>
        <rect x="39" y="330" width="22" height="34" rx="5" fill="#596670"/>
        <circle cx="50" cy="392" r="10" fill="#232c33" stroke="#9aa8b6" stroke-width="2"/>
        ${dualTurret(50, 466, 180, 0.95)}`;
      break;

    case 'cruiser':
      body = `
        <path d="M 52,20 C 72,64 82,118 82,191 L 82,326 C 82,366 70,388 52,394 C 34,388 22,366 22,326 L 22,191 C 22,118 32,64 52,20 Z" fill="rgba(4,22,40,0.38)"/>
        <path d="M 50,14 C 70,58 80,112 80,185 L 80,320 C 80,360 68,382 50,388 C 32,382 20,360 20,320 L 20,185 C 20,112 30,58 50,14 Z"
              fill="url(#${u}hull)" stroke="#233240" stroke-width="3.6"/>
        <path d="M 50,30 C 64,68 71,116 71,185 L 71,316 C 71,348 62,368 50,373 C 38,368 29,348 29,316 L 29,185 C 29,116 36,68 50,30 Z"
              fill="#5e687c" stroke="#333c4c" stroke-width="2"/>
        ${dualTurret(31, 108, -22, 0.8)}${dualTurret(69, 108, 22, 0.8)}
        ${dualTurret(34, 140, -10, 0.72)}${dualTurret(66, 140, 10, 0.72)}
        <rect x="34" y="166" width="32" height="58" rx="4" fill="url(#${u}wood)" stroke="#4c3920" stroke-width="2"/>
        ${[178,190,202,214].map(y => `<line x1="35" y1="${y}" x2="65" y2="${y}" stroke="#6f532d" stroke-width="2"/>`).join('')}
        ${bigGun(50, 270, 0, 1.0)}
        <circle cx="50" cy="358" r="10" fill="url(#${u}turret)" stroke="#263544" stroke-width="2"/>
        <rect x="47" y="362" width="6" height="18" rx="2" fill="#d8e3ed" stroke="#263544" stroke-width="1.6"/>`;
      break;

    case 'destroyer':
      body = `
        <path d="M 52,22 C 76,42 86,88 86,156 C 86,231 76,280 52,292 C 28,280 18,231 18,156 C 18,88 28,42 52,22 Z" fill="rgba(4,22,40,0.38)"/>
        <path d="M 50,16 C 74,36 84,82 84,150 C 84,225 74,274 50,286 C 26,274 16,225 16,150 C 16,82 26,36 50,16 Z"
              fill="url(#${u}hull)" stroke="#233240" stroke-width="3.6"/>
        <path d="M 50,32 C 67,48 74,88 74,150 C 74,215 67,258 50,270 C 33,258 26,215 26,150 C 26,88 33,48 50,32 Z"
              fill="#677482" stroke="#36424d" stroke-width="2"/>
        ${dualTurret(50, 44, 0, 1.15)}
        <rect x="31" y="106" width="38" height="86" rx="10" fill="#8c9ba8" stroke="#36424d" stroke-width="2"/>
        ${dualTurret(50, 148, 0, 0.95)}
        <rect x="33" y="206" width="14" height="18" rx="3" fill="url(#${u}wood)" stroke="#4c3920" stroke-width="1.5"/>
        <rect x="53" y="206" width="14" height="18" rx="3" fill="url(#${u}wood)" stroke="#4c3920" stroke-width="1.5"/>
        ${bigGun(50, 250, 180, 0.72)}`;
      break;

    default:
      body = `
        <path d="M 52,22 C 77,44 86,84 85,134 C 84,172 70,192 52,194 C 34,192 20,172 19,134 C 18,84 27,44 52,22 Z" fill="rgba(4,22,40,0.38)"/>
        <path d="M 50,16 C 75,38 84,78 83,128 C 82,166 68,186 50,188 C 32,186 18,166 17,128 C 16,78 25,38 50,16 Z"
              fill="url(#${u}hull)" stroke="#233240" stroke-width="3.6"/>
        <path d="M 50,30 C 67,48 74,82 73,126 C 72,156 62,172 50,174 C 38,172 28,156 27,126 C 26,82 33,48 50,30 Z"
              fill="#687684" stroke="#36424d" stroke-width="2"/>
        ${dualTurret(50, 42, 0, 1.05)}
        ${dualTurret(34, 98, -18, 0.7)}${dualTurret(66, 98, 18, 0.7)}
        <rect x="31" y="130" width="16" height="22" rx="3" fill="url(#${u}wood)" stroke="#4c3920" stroke-width="1.6" transform="rotate(-10 39 141)"/>
        <rect x="53" y="130" width="16" height="22" rx="3" fill="url(#${u}wood)" stroke="#4c3920" stroke-width="1.6" transform="rotate(10 61 141)"/>`;
  }
    tpl = `<svg viewBox="${vb}" class="ship-svg" aria-hidden="true">${defs}${wrapOpen}${body}</g></svg>`;
    SVG_CACHE.set(cacheKey, tpl);
  }
  return tpl.replaceAll('__U__', `s${++svgUid}_`);
}

export function jetFlyoverSvg() {
  return `<svg viewBox="0 0 100 100" class="jet-fly-svg" aria-hidden="true">
    <g transform="translate(50,50) rotate(90)">
      <polygon points="0,-42 7,-14 38,10 38,18 9,10 7,26 22,36 22,42 0,34 -22,42 -22,36 -7,26 -9,10 -38,18 -38,10 -7,-14"
               fill="#f4f9ff" stroke="#1e2f40" stroke-width="3" stroke-linejoin="round"/>
      <ellipse cx="0" cy="-14" rx="4" ry="11" fill="#38a1f3"/>
      <ellipse cx="0" cy="40" rx="5" ry="10" fill="#ff9f1c" opacity="0.9"/>
    </g>
  </svg>`;
}
