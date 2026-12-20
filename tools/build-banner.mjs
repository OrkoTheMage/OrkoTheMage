#!/usr/bin/env node
/**
 * build-banner.mjs — generates the CRT/DOS banner(s) for the profile README.
 *
 * The glyphs are the real 8x16 VGA console font that ships with the system
 * (/usr/share/consolefonts/Lat15-VGA16.psf.gz), parsed straight out of the
 * PSF1 file. Every character on screen is a hand-placed phosphor pixel, so
 * the result is a genuine 80x25 text-mode screen rather than a font that
 * merely looks blocky.
 *
 * Content lives in profile.json, never in this file, so the banner can be
 * regenerated without touching the renderer.
 *
 * Usage:
 *   node tools/build-banner.mjs                 # assets/banner.svg          (identity card)
 *   node tools/build-banner.mjs --layout listing # assets/banner-listing.svg (dir listing)
 *   node tools/build-banner.mjs --palette amber  # same layouts, amber phosphor
 *   node tools/build-banner.mjs --check           # drift check against README.md
 */

import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..');
const FONT = '/usr/share/consolefonts/Lat15-VGA16.psf.gz';

const COLS = 80;
const ROWS = 25;
const CELL_W = 8;
const CELL_H = 16;
const INNER = COLS - 2;

/**
 * Phosphor palettes. `green` is the Grue terminal green (#39ff14); `amber`
 * is the classic amber CRT. Pick with --palette.
 */
const PALETTES = {
  green: {
    hot: '#d9ffca',   // brightest: the ASCII art, the prompt, the cursor
    body: '#39ff14',  // Grue neon green, the main phosphor
    dim: '#1c8a0c',   // frame rules and dither
    tube: ['#060906', '#030503', '#010201'],
    label: 'P1 GREEN PHOSPHOR',
  },
  amber: {
    hot: '#ffe9a8',
    body: '#ffb000',
    dim: '#e09a00',
    tube: ['#130f08', '#0b0905', '#060504'],
    label: 'AMBER PHOSPHOR',
  },
};

let P = PALETTES.green;

const profile = JSON.parse(fs.readFileSync(path.join(ROOT, 'profile.json'), 'utf8'));

/* ------------------------------------------------------------------ font -- */

function loadFont(file) {
  const raw = zlib.gunzipSync(fs.readFileSync(file));
  if (raw[0] !== 0x36 || raw[1] !== 0x04) throw new Error('not a PSF1 font');

  const GLYPHS = 256;
  const HEADER = 6; // magic(2) + mode(1) + charsize(2), as laid out by this font
  const glyphData = raw.subarray(HEADER, HEADER + GLYPHS * CELL_H);

  const tableStart = HEADER + GLYPHS * CELL_H;
  const count = Math.floor((raw.length - tableStart) / 2);
  const u16 = new Uint16Array(raw.buffer, raw.byteOffset + tableStart, count);

  const map = new Map();
  let glyph = 0;
  let i = 0;
  while (i < u16.length) {
    if (u16[i] === 0xffff) {
      if (u16[i + 1] === 0xffff) break;
      glyph++;
      i++;
      continue;
    }
    if (!map.has(u16[i])) map.set(u16[i], glyph);
    i++;
  }

  const glyphFor = (ch) => {
    const cp = ch.codePointAt(0);
    if (cp >= 0x20 && cp <= 0x7e) return cp; // ASCII is CP437-ordered
    const g = map.get(cp);
    if (g === undefined) {
      console.warn(`  ! no glyph for ${JSON.stringify(ch)} (U+${cp.toString(16)})`);
      return 0x3f;
    }
    return g;
  };

  /**
   * 16 rows of one byte each (MSB = leftmost pixel).
   * The console font draws the box-drawing characters with stray marks in
   * the last two rows (the feet of the double-line characters), which read as
   * a dotted line on screen. Those rows are cleared, except for the vertical
   * stroke of the glyphs that have one, so the rules stay unbroken.
   */
  const bitmap = (ch) => {
    const cp = ch.codePointAt(0);
    const g = glyphFor(ch);
    const off = g * CELL_H;
    const rows = [];
    for (let r = 0; r < CELL_H; r++) rows.push(glyphData[off + r]);
    if (cp >= 0x2500 && cp <= 0x257f) {
      const hasStem = (rows[13] & 0x18) !== 0; // columns 3 and 4
      for (let r = 14; r < CELL_H; r++) {
        rows[r] = hasStem ? rows[r] & 0x18 : 0;
      }
    }
    return rows;
  };

  return { bitmap };
}

/* --------------------------------------------------------------- drawing -- */

/** A screen is 25 rows of 80 cells, plus optional oversized text layers. */
class Screen {
  constructor() {
    this.rows = [];
    this.big = [];
    this.rects = [];
  }

  /**
   * Block-character art, drawn in pixel units. The half blocks (▀ ▄) are
   * resolved to the top and bottom halves of their cell, so the artwork
   * lands the way it looks in a terminal.
   *
   * `y` may be a function of the art's height, which lets the caller solve
   * for an exact position once the padded height is known.
   */
  ascii(lines, { cell = 4, x = 0, y = 0, solid = P.hot, shade = P.body }) {
    const rows = lines.slice();
    while (rows.length && rows[rows.length - 1].trim() === '') rows.pop();
    while (rows.length && rows[0].trim() === '') rows.shift();
    const width = Math.max(...rows.map((l) => l.length));
    let first = width;
    let last = -1;
    for (let c = 0; c < width; c++) {
      if (rows.some((l) => l[c] && l[c] !== ' ')) {
        first = Math.min(first, c);
        last = Math.max(last, c);
      }
    }
    if (last < first) return { left: 0, width: 0, height: 0 };

    const cols = last - first + 1;
    const artWidth = cols * cell;
    const left = x === 'center' ? Math.round((COLS * CELL_W - artWidth) / 2) : x;
    const half = Math.max(1, Math.floor(cell / 2));

    /**
     * The box in the art is often padded unevenly: more air above the
     * lettering than below it. The top gap wins, so blank side-bar rows are
     * inserted under the artwork until the bottom gap matches.
     */
    const sideL = rows[1] ? rows[1][first] : '█';
    const sideR = rows[1] ? rows[1][last] : '█';
    const isBlankRow = (r) => {
      const line = rows[r];
      for (let c = first; c <= last; c++) {
        const ch = line[c];
        if (!ch || ch === ' ') continue;
        if (c === first || c === last) continue; // the side bars
        return false;
      }
      return true;
    };
    const interior = rows.length - 2;
    const content = [];
    for (let r = 1; r <= interior; r++) if (!isBlankRow(r)) content.push(r);
    let draw = rows;
    if (content.length) {
      const topGap = content[0] - 1;
      const bottomGap = interior - content[content.length - 1];
      const pad = Math.max(0, topGap - bottomGap);
      if (pad > 0) {
        draw = rows.slice(0, rows.length - 1);
        for (let i = 0; i < pad; i++) {
          const blank = new Array(width).fill(' ');
          blank[first] = sideL;
          blank[last] = sideR;
          draw.push(blank);
        }
        draw.push(rows[rows.length - 1]);
      }
    }

    const origin = typeof y === 'function' ? y(draw.length * cell) : y;

    for (let r = 0; r < draw.length; r++) {
      for (let c = first; c <= last; c++) {
        const ch = draw[r][c];
        if (!ch || ch === ' ') continue;
        const px = left + (c - first) * cell;
        const top = origin + r * cell;
        if (ch === '█' || ch === '#') {
          this.rects.push({ color: solid, x: px, y: top, w: cell, h: cell });
        } else if (ch === '▀') {
          this.rects.push({ color: solid, x: px, y: top, w: cell, h: half });
        } else if (ch === '▄') {
          this.rects.push({ color: solid, x: px, y: top + half, w: cell, h: cell - half });
        } else if (ch === '░' || ch === '▒') {
          // 50% dither, the way a DOS shade character reads on a phosphor
          this.rects.push({ color: shade, x: px, y: top, w: half, h: half });
          this.rects.push({
            color: shade,
            x: px + half,
            y: top + half,
            w: cell - half,
            h: cell - half,
          });
        }
      }
    }
    return { left, width: artWidth, height: draw.length * cell };  }

  /** framed interior row */
  row(text, color = P.body) {
    if (text.length > INNER) {
      console.warn(`  ! row too long (${text.length} > ${INNER}): ${text}`);
    }
    const line = ` ${text}`.slice(0, INNER);
    const cells = [];
    for (const ch of `│${line.padEnd(INNER)}│`) cells.push({ ch, color });
    this.rows.push(cells);
  }

  blank() {
    this.row('');
  }

  border(l, m, r) {
    const cells = [];
    for (const ch of l + m.repeat(INNER) + r) cells.push({ ch, color: P.dim });
    this.rows.push(cells);
  }

  /** free-standing row outside the frame (the prompt line) */
  bare(text, color = P.body) {
    const cells = [];
    for (const ch of text) cells.push({ ch, color });
    while (cells.length < COLS) cells.push({ ch: ' ', color });
    this.rows.push(cells);
  }

  /** oversized text, drawn in pixel units rather than character cells */
  bigText(text, x, y, scale = 2, color = P.hot) {
    this.big.push({ text, x, y, scale, color });
  }
}

/* ---------------------------------------------------------------- layout -- */

const dirLine = ({ name, desc, stack }) =>
  `  ${name.padEnd(16)} ${'DIR'.padEnd(4)} ${desc.padEnd(38)} ${stack}`;

/** Layout 1: a DOS DIR session over the project and client directories. */
function layoutListing() {
  const s = new Screen();

  const left = ` ${profile.name}  ·  ${profile.role}`;
  const right = `${profile.location}  ·  ${profile.handle}`;

  s.border('┌', '─', '┐');
  s.row(left + ' '.repeat(INNER - left.length - right.length) + right, P.hot);
  s.border('├', '─', '┤');
  s.blank();
  s.row('C:\\> DIR C:\\PROJECTS', P.hot);
  s.blank();
  s.row(`  ${'NAME'.padEnd(16)} ${'TYPE'.padEnd(4)} ${'DESCRIPTION'.padEnd(38)} STACK`);
  for (const p of profile.projects) s.row(dirLine(p));
  s.row('C:\\> DIR C:\\CLIENTS', P.hot);
  s.row('  CLIENT WORK IS DISCLOSED PRIVATELY, NOT LISTED HERE');
  s.blank();
  s.row(` EMAIL ${profile.email}   LINKEDIN ${profile.linkedin}`);
  s.row(
    ` STUDIO ${profile.studio}   PORTFOLIO ${profile.portfolio}   ${profile.github}`.slice(
      0,
      INNER,
    ),
  );
  s.border('└', '─', '┘');
  s.bare(' C:\\> ', P.hot);

  return s;
}

/**
 * Layout 2: an identity card. Nothing here ages quickly: no project list, no
 * repo names, nothing that has to be edited when the work changes. The name
 * is the block-character ASCII art in assets/ascii.txt, scaled down to fit.
 */
function layoutCard() {
  const s = new Screen();

  s.border('┌', '─', '┐');
  s.blank();
  s.blank(); // reserved for the ASCII art
  s.blank();
  s.blank();
  s.blank();
  const roleRow = s.rows.length; // the header text lands on this row
  s.row(
    `  ${profile.role}   ·   ${profile.name}   ·   ${profile.location}`,
    P.hot,
  );
  s.border('├', '─', '┤');
  s.blank();
  s.row(`  ${profile.tagline}`);
  s.blank();
  s.row(`  STACK     ${profile.stack[0]}`.slice(0, INNER));
  for (const line of profile.stack.slice(1)) s.row(`            ${line}`.slice(0, INNER));
  s.blank();
  s.row(`  MAIL      ${profile.email}`);
  s.row(`  STUDIO    ${profile.studio}`);
  s.row(`  PORTFOLIO ${profile.portfolio}`);
  s.row(`  CODE      ${profile.github}`);
  s.row(`  LINKEDIN  ${profile.linkedin}`);
  s.border('└', '─', '┘');
  s.bare(' C:\\> ', P.hot);

  // the name, drawn from the art file, sized down to fit the screen
  const art = fs
    .readFileSync(path.join(ROOT, 'assets', profile.art || 'ascii.txt'), 'utf8')
    .replace(/\n$/, '')
    .split('\n');

  /**
   * The art is centred in the band so the gap above it (frame rule to the
   * top of the art) is the same size as the gap below it (bottom of the art
   * to the header text). The frame's top rule sits on row 5 of its cell and
   * the art's top edge is a lower-half block, hence the half-cell offset.
   */
  const FRAME_RULE_Y = 5;
  const ART_HALF = 2; // floor(cell / 2) for a 5px cell
  s.ascii(art, {
    cell: 5,
    x: 'center',
    y: (height) =>
      Math.round((roleRow * CELL_H - height + FRAME_RULE_Y - ART_HALF) / 2),
    solid: P.body,
    shade: P.dim,
  });
  return s;
}

/* ------------------------------------------------------------------- svg -- */

function buildSvg(font, screen) {
  const rects = new Map(); // colour -> [{x,y,w,h}]
  const W = COLS * CELL_W;
  const H = screen.rows.length * CELL_H; // the screen is exactly as tall as it needs to be

  const push = (color, x, y, w, h) => {
    if (!rects.has(color)) rects.set(color, []);
    rects.get(color).push({ x, y, w, h });
  };

  for (let y = 0; y < screen.rows.length; y++) {
    for (let x = 0; x < COLS; x++) {
      const cell = screen.rows[y][x];
      const bmp = font.bitmap(cell.ch);
      for (let r = 0; r < CELL_H; r++) {
        const byte = bmp[r];
        if (!byte) continue;
        let c = 0;
        while (c < CELL_W) {
          if (!(byte & (1 << (7 - c)))) {
            c++;
            continue;
          }
          let run = 1;
          while (c + run < CELL_W && byte & (1 << (7 - c - run))) run++;
          push(cell.color, x * CELL_W + c, y * CELL_H + r, run, 1);
          c += run;
        }
      }
    }
  }

  for (const layer of screen.big) {
    let cx = layer.x;
    for (const ch of layer.text) {
      const bmp = font.bitmap(ch);
      for (let r = 0; r < CELL_H; r++) {
        const byte = bmp[r];
        if (!byte) continue;
        let c = 0;
        while (c < CELL_W) {
          if (!(byte & (1 << (7 - c)))) {
            c++;
            continue;
          }
          let run = 1;
          while (c + run < CELL_W && byte & (1 << (7 - c - run))) run++;
          push(layer.color, cx + c * layer.scale, layer.y + r * layer.scale, run * layer.scale, layer.scale);
          c += run;
        }
      }
      cx += CELL_W * layer.scale;
    }
  }

  for (const r of screen.rects) push(r.color, r.x, r.y, r.w, r.h);

  /**
   * Merge vertical runs of identical spans so the path data stays small.
   * The raster stays flat: the CRT feel comes from the scanlines and the
   * phosphor bloom, not from warping the geometry.
   */
  const pathFor = (list) => {
    const groups = new Map();
    for (const r of list) {
      const key = `${r.x}:${r.w}:${r.h}`;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(r.y);
    }
    let d = '';
    for (const [key, ys] of groups) {
      const [x, w, h] = key.split(':').map(Number);
      ys.sort((a, b) => a - b);
      let start = ys[0];
      let prev = ys[0];
      const flush = () => {
        // the span runs from `start` to `prev + h`
        d += `M${x} ${start}h${w}v${prev - start + h}h-${w}z`;
      };
      for (let i = 1; i < ys.length; i++) {
        if (ys[i] === prev + h) {
          prev = ys[i];
          continue;
        }
        flush();
        start = ys[i];
        prev = ys[i];
      }
      flush();
    }
    return d;
  };

  const layers = [...rects.entries()]
    .map(([color, list]) => `    <path fill="${color}" d="${pathFor(list)}"/>`)
    .join('\n');

  // blinking block cursor, sitting clear of the last character printed
  const last = screen.rows[screen.rows.length - 1];
  let cursorCol = -1;
  for (let i = last.length - 1; i >= 0; i--) {
    if (last[i].ch !== ' ') {
      cursorCol = i;
      break;
    }
  }
  const CARET_GAP = 1; // blank columns between the prompt and the caret
  const cursor = {
    x: (cursorCol + 1 + CARET_GAP) * CELL_W,
    y: (screen.rows.length - 1) * CELL_H,
  };

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="Aeryn Grindle, Full Stack Software Engineer">
  <defs>
    <linearGradient id="tube" x1="0" y1="0" x2="0.35" y2="1">
      <stop offset="0" stop-color="${P.tube[0]}"/>
      <stop offset="0.5" stop-color="${P.tube[1]}"/>
      <stop offset="1" stop-color="${P.tube[2]}"/>
    </linearGradient>
    <radialGradient id="vignette" cx="0.5" cy="0.44" r="0.85">
      <stop offset="0.55" stop-color="#000" stop-opacity="0"/>
      <stop offset="0.88" stop-color="#000" stop-opacity="0.26"/>
      <stop offset="1" stop-color="#000" stop-opacity="0.6"/>
    </radialGradient>
    <linearGradient id="glass" x1="0" y1="0" x2="0.55" y2="1">
      <stop offset="0" stop-color="#fff" stop-opacity="0.06"/>
      <stop offset="0.3" stop-color="#fff" stop-opacity="0.015"/>
      <stop offset="0.5" stop-color="#fff" stop-opacity="0"/>
    </linearGradient>
    <pattern id="scanlines" width="1" height="2" patternUnits="userSpaceOnUse">
      <rect width="1" height="1" fill="#000" fill-opacity="0.3"/>
    </pattern>
    <filter id="bloom" x="-10%" y="-10%" width="120%" height="120%">
      <feGaussianBlur stdDeviation="3.4" result="wide"/>
      <feComponentTransfer in="wide" result="wideDim">
        <feFuncA type="linear" slope="0.55"/>
      </feComponentTransfer>
      <feGaussianBlur in="SourceGraphic" stdDeviation="0.55" result="tight"/>
      <feComponentTransfer in="tight" result="tightDim">
        <feFuncA type="linear" slope="0.85"/>
      </feComponentTransfer>
      <feMerge>
        <feMergeNode in="wideDim"/>
        <feMergeNode in="tightDim"/>
        <feMergeNode in="SourceGraphic"/>
      </feMerge>
    </filter>
    <style>
      @keyframes crt-blink { 0%, 49% { opacity: 1 } 50%, 100% { opacity: 0.05 } }
      .cursor { animation: crt-blink 1.05s steps(1, end) infinite; }
    </style>
  </defs>

  <rect width="${W}" height="${H}" fill="url(#tube)"/>

  <g filter="url(#bloom)">
${layers}
    <rect class="cursor" x="${cursor.x}" y="${cursor.y}" width="${CELL_W}" height="12" fill="${P.hot}"/>
  </g>

  <rect width="${W}" height="${H}" fill="url(#scanlines)" style="mix-blend-mode:multiply"/>
  <rect width="${W}" height="${H}" fill="url(#glass)"/>
  <rect width="${W}" height="${H}" fill="url(#vignette)"/>
</svg>
`;
}

/* ------------------------------------------------------------------ main -- */

const args = process.argv.slice(2);

if (args.includes('--check')) {
  // drift guard: everything in profile.json must still be present in README.md
  const norm = (s) =>
    s
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, '');
  const readme = norm(fs.readFileSync(path.join(ROOT, 'README.md'), 'utf8'));
  const missing = [];
  const need = (needle, label) => {
    if (!readme.includes(norm(needle))) missing.push(`${label}: ${needle}`);
  };
  need(profile.name, 'name');
  need(profile.role.split(' ')[0], 'role');
  need(profile.studio, 'studio');
  need(profile.email, 'email');
  need(profile.github.replace('GITHUB.COM/', ''), 'github');
  need(profile.codewars, 'codewars');
  need(profile.kofi, 'kofi');
  for (const p of profile.projects) need(p.readme || p.name, 'project');
  if (missing.length) {
    console.error(
      'profile.json and README.md have drifted:\n' + missing.map((m) => `  - ${m}`).join('\n'),
    );
    process.exit(1);
  }
  console.log('profile.json and README.md agree.');
  process.exit(0);
}

const paletteName = args.includes('--palette') ? args[args.indexOf('--palette') + 1] : 'green';
if (!PALETTES[paletteName]) throw new Error(`unknown palette: ${paletteName}`);
P = PALETTES[paletteName];

const layout = args.includes('--layout') ? args[args.indexOf('--layout') + 1] : 'card';
const font = loadFont(FONT);

let screen;
let out;
if (layout === 'listing') {
  screen = layoutListing();
  out = path.join(ROOT, 'assets', 'banner-listing.svg');
} else {
  screen = layoutCard();
  out = path.join(ROOT, 'assets', 'banner.svg');
}

const svg = buildSvg(font, screen);
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, svg);
console.log(`wrote ${path.relative(ROOT, out)} (${(svg.length / 1024).toFixed(1)} KB)`);
