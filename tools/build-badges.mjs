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
     github   https://cdn.simpleicons.org/github
     gmail    https://cdn.simpleicons.org/gmail
     linkedin https://cdn.jsdelivr.net/npm/simple-icons@8.0.0/icons/linkedin.svg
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
  github: {
    color: '#181717',
    path: 'M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12',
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
  { name: 'github', label: 'GitHub', message: 'OrkoTheMage', icon: ICONS.github },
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
