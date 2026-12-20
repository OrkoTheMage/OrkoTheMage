#!/usr/bin/env node
/**
 * build-badges.mjs — generates the link badges under the banner.
 *
 * Each badge is a white chip with black text and a coloured icon: the brand
 * marks for Gmail, LinkedIn and GitHub, and the real site favicons for
 * Robust Computer and Grue.
 *
 * Text is measured with a baked-in advance table so the generator needs
 * nothing but node. The SVG pins each run with textLength, so the layout
 * holds whatever font the viewer ends up with.
 *
 * Usage:  node tools/build-badges.mjs
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..');
const OUT = path.join(ROOT, 'assets', 'badges');

const H = 20; // badge height
const ICON = 14; // icon size
const PAD = 5; // left/right padding
const GAP = 5; // gap around the icon
const FONT = 'Verdana,Geneva,DejaVu Sans,sans-serif';
const FSIZE = 11;

/* character advances for the font stack above, measured at 11px */
const ADVANCE = {
  32: 3.5, 33: 4.41, 34: 5.06, 35: 9.22, 36: 7, 37: 10.45, 38: 8.58, 39: 3.02,
  40: 4.29, 41: 4.29, 42: 5.5, 43: 9.22, 44: 3.5, 45: 3.97, 46: 3.5, 47: 3.71,
  48: 7, 49: 7, 50: 7, 51: 7, 52: 7, 53: 7, 54: 7, 55: 7, 56: 7, 57: 7,
  58: 3.71, 59: 3.71, 60: 9.22, 61: 9.22, 62: 9.22, 63: 5.84, 64: 11,
  65: 7.52, 66: 7.55, 67: 7.68, 68: 8.47, 69: 6.95, 70: 6.33, 71: 8.52,
  72: 8.27, 73: 3.24, 74: 3.24, 75: 7.21, 76: 6.13, 77: 9.49, 78: 8.23,
  79: 8.66, 80: 6.63, 81: 8.66, 82: 7.64, 83: 6.98, 84: 6.72, 85: 8.05,
  86: 7.52, 87: 10.88, 88: 7.54, 89: 6.72, 90: 7.54, 91: 4.29, 92: 3.71,
  93: 4.29, 94: 9.22, 95: 5.5, 96: 5.5, 97: 6.74, 98: 6.98, 99: 6.05,
  100: 6.98, 101: 6.77, 102: 3.87, 103: 6.98, 104: 6.97, 105: 3.06,
  106: 3.06, 107: 6.37, 108: 3.06, 109: 10.72, 110: 6.97, 111: 6.73,
  112: 6.98, 113: 6.98, 114: 4.52, 115: 5.73, 116: 4.31, 117: 6.97,
  118: 6.51, 119: 9, 120: 6.51, 121: 6.51, 122: 5.77, 123: 7, 124: 3.71,
  125: 7, 126: 9.22,
};

const measure = (text) => {
  let w = 0;
  for (const ch of text) w += ADVANCE[ch.codePointAt(0)] ?? 7;
  return w;
};

/* Simple Icons (24x24). LinkedIn was pulled from the current set, so it
   comes from simple-icons v8, the last release that carried the mark.
     gmail    https://cdn.simpleicons.org/gmail
     linkedin https://cdn.jsdelivr.net/npm/simple-icons@8.0.0/icons/linkedin.svg
     kofi     https://cdn.simpleicons.org/kofi
   A truncated path renders as a blob, so each one is checked for a closed
   path before it is used. */
const ICONS = {
  gmail: {
    color: '#EA4335',
    path: 'M24 5.457v13.909c0 .904-.732 1.636-1.636 1.636h-3.819V11.73L12 16.64l-6.545-4.91v9.273H1.636A1.636 1.636 0 0 1 0 19.366V5.457c0-2.023 2.309-3.178 3.927-1.964L5.455 4.64 12 9.548l6.545-4.91 1.528-1.145C21.69 2.28 24 3.434 24 5.457z',
  },
  linkedin: {
    color: '#0A66C2',
    path: 'M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433a2.062 2.062 0 0 1-2.063-2.065 2.064 2.064 0 1 1 2.063 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z',
  },
  kofi: {
    color: '#FF6433',
    path: 'M11.351 2.715c-2.7 0-4.986.025-6.83.26C2.078 3.285 0 5.154 0 8.61c0 3.506.182 6.13 1.585 8.493 1.584 2.701 4.233 4.182 7.662 4.182h.83c4.209 0 6.494-2.234 7.637-4a9.5 9.5 0 0 0 1.091-2.338C21.792 14.688 24 12.22 24 9.208v-.415c0-3.247-2.13-5.507-5.792-5.87-1.558-.156-2.65-.208-6.857-.208m0 1.947c4.208 0 5.09.052 6.571.182 2.624.311 4.13 1.584 4.13 4v.39c0 2.156-1.792 3.844-3.87 3.844h-.935l-.156.649c-.208 1.013-.597 1.818-1.039 2.546-.909 1.428-2.545 3.064-5.922 3.064h-.805c-2.571 0-4.831-.883-6.078-3.195-1.09-2-1.298-4.155-1.298-7.506 0-2.181.857-3.402 3.012-3.714 1.533-.233 3.559-.26 6.39-.26m6.547 2.287c-.416 0-.65.234-.65.546v2.935c0 .311.234.545.65.545 1.324 0 2.051-.754 2.051-2s-.727-2.026-2.052-2.026m-10.39.182c-1.818 0-3.013 1.48-3.013 3.142 0 1.533.858 2.857 1.949 3.897.727.701 1.87 1.429 2.649 1.896a1.47 1.47 0 0 0 1.507 0c.78-.467 1.922-1.195 2.623-1.896 1.117-1.039 1.974-2.364 1.974-3.897 0-1.662-1.247-3.142-3.039-3.142-1.065 0-1.792.545-2.338 1.298-.493-.753-1.246-1.298-2.312-1.298',
  },
};

for (const [name, icon] of Object.entries(ICONS)) {
  const ok =
    icon.path.startsWith('M') &&
    icon.path.length >= 180 &&
    /^[MmLlHhVvCcSsQqTtAaZz0-9eE .,+-]+$/.test(icon.path);
  if (!ok) {
    throw new Error(`icon path for ${name} looks truncated or malformed`);
  }
}

const BADGES = [
  { name: 'email', label: 'email', message: 'aeryngrindle@gmail.com', icon: ICONS.gmail },
  { name: 'linkedin', label: 'LinkedIn', message: 'aeryn-grindle', icon: ICONS.linkedin },
  { name: 'studio', label: 'studio', message: 'robust.computer', icon: { file: 'studio-icon.png' } },
  { name: 'portfolio', label: 'portfolio', message: 'grue.vercel.app', icon: { file: 'portfolio-icon.png' } },
  { name: 'kofi', label: 'ko-fi', message: 'orkothemage', icon: ICONS.kofi },
];

const dataUri = (file) =>
  `data:image/png;base64,${fs.readFileSync(path.join(OUT, file)).toString('base64')}`;

function build(badge) {
  const labelW = measure(badge.label);
  const messageW = measure(badge.message);
  const textX = PAD + ICON + GAP;
  const segW = Math.ceil(textX + labelW + 6); // the dark label segment
  const msgX = segW + 6;
  const width = Math.ceil(msgX + messageW + PAD);

  // the mark sits on the dark segment, so a vector brand mark is knocked
  // back to white; the favicons keep their own colours
  const icon = badge.icon.path
    ? `<g transform="translate(${PAD} ${(H - ICON) / 2}) scale(${ICON / 24})" fill="#ffffff"><path d="${badge.icon.path}"/></g>`
    : `<image x="${PAD}" y="${(H - ICON) / 2}" width="${ICON}" height="${ICON}" href="${dataUri(badge.icon.file)}"/>`;

  const text = (x, str, w, fill) =>
    `<text x="${x}" y="${H / 2 + 4}" font-family="${FONT}" font-size="${FSIZE}" fill="${fill}" textLength="${Math.round(w * 10) / 10}" lengthAdjust="spacingAndGlyphs">${str}</text>`;

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${H}" viewBox="0 0 ${width} ${H}" role="img" aria-label="${badge.label}: ${badge.message}">
  <title>${badge.label}: ${badge.message}</title>
  <rect width="${segW}" height="${H}" fill="#0d1117"/>
  <rect x="${segW}" width="${width - segW}" height="${H}" fill="#ffffff"/>
  ${icon}
  ${text(textX, badge.label, labelW, '#ffffff')}
  ${text(msgX, badge.message, messageW, '#000000')}
</svg>
`;
}

fs.mkdirSync(OUT, { recursive: true });
for (const badge of BADGES) {
  const svg = build(badge);
  fs.writeFileSync(path.join(OUT, `${badge.name}.svg`), svg);
  console.log(`wrote assets/badges/${badge.name}.svg`);
}
