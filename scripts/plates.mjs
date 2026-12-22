#!/usr/bin/env node
// Draws the dot plates: circles packed so that a figure shows only through colour and tone.
// The lettering is a set of plain strokes defined below, so no font is needed. Everything is
// seeded, so the same command always writes the same files.
//
//   node scripts/plates.mjs                         writes assets/plates/ for the site
//   node scripts/plates.mjs --readme ../profile     also writes the profile banner
import { mkdir, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");

// A small seeded generator (mulberry32): the plates must not change between runs.
export function random(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Strokes. Each glyph is one unit tall; an arc is centre, radii, start and end in degrees.
const arc = (cx, cy, rx, ry, from, to, steps = 28) =>
  Array.from({ length: steps + 1 }, (_, i) => {
    const t = ((from + ((to - from) * i) / steps) * Math.PI) / 180;
    return [cx + rx * Math.cos(t), cy + ry * Math.sin(t)];
  });

export const GLYPHS = {
  0: { w: 0.6, lines: [arc(0.3, 0.5, 0.3, 0.5, 0, 360, 48)] },
  1: { w: 0.3, lines: [[[0, 0.2], [0.26, 0], [0.26, 1]]] },
  2: { w: 0.6, lines: [[...arc(0.3, 0.29, 0.29, 0.29, 190, 385), [0, 1], [0.62, 1]]] },
  4: { w: 0.66, lines: [[[0.46, 1], [0.46, 0], [0, 0.7], [0.66, 0.7]]] },
  5: { w: 0.6, lines: [[[0.54, 0], [0.1, 0], [0.05, 0.46], ...arc(0.28, 0.68, 0.31, 0.32, 225, 500)]] },
  7: { w: 0.58, lines: [[[0, 0], [0.58, 0], [0.18, 1]]] },
  9: { w: 0.6, lines: [arc(0.3, 0.3, 0.3, 0.3, 0, 360, 40), [[0.6, 0.3], [0.58, 0.52], [0.48, 0.78], [0.3, 1]]] },
  H: { w: 0.62, lines: [[[0, 0], [0, 1]], [[0.62, 0], [0.62, 1]], [[0, 0.5], [0.62, 0.5]]] },
  I: { w: 0, lines: [[[0, 0], [0, 1]]] },
  M: { w: 0.8, lines: [[[0, 1], [0, 0], [0.4, 0.62], [0.8, 0], [0.8, 1]]] },
  " ": { w: 0.36, lines: [] },
};

// Lays text out in a box and returns its line segments with half the stroke width.
export function lettering(text, { cx, cy, height, weight = 0.2, gap = 0.3 }) {
  const glyphs = [...text].map((c) => {
    if (!GLYPHS[c]) throw new Error(`no strokes for "${c}"`);
    return GLYPHS[c];
  });
  const width = glyphs.reduce((sum, g, i) => sum + g.w + (i ? gap : 0), 0) * height;
  let x = cx - width / 2;
  const top = cy - height / 2;
  const segments = [];
  for (const g of glyphs) {
    for (const line of g.lines) {
      for (let i = 1; i < line.length; i++) {
        const [a, b] = [line[i - 1], line[i]];
        segments.push([x + a[0] * height, top + a[1] * height, x + b[0] * height, top + b[1] * height]);
      }
    }
    x += (g.w + gap) * height;
  }
  return { segments, half: (weight * height) / 2, width };
}

// Signed distance to the lettering: negative inside a stroke.
export function distance({ segments, half }, px, py) {
  let best = Infinity;
  for (const [x1, y1, x2, y2] of segments) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const len = dx * dx + dy * dy;
    const t = len ? Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / len)) : 0;
    const d = Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
    if (d < best) best = d;
  }
  return best - half;
}

// Packs circles, largest first, into `inside` (signed distance to the plate's own edge).
// No circle crosses the figure's outline, which is what keeps the figure readable.
export function pack({ width, height, inside, figure, radii, count = Infinity, tries = 9000, gap = 1.6, seed = 1 }) {
  const rand = random(seed);
  const cell = radii[0] * 2 + gap;
  const grid = new Map();
  const key = (x, y) => `${Math.floor(x / cell)},${Math.floor(y / cell)}`;
  const dots = [];
  const fits = (x, y, r) => {
    const gx = Math.floor(x / cell);
    const gy = Math.floor(y / cell);
    for (let i = gx - 1; i <= gx + 1; i++) {
      for (let j = gy - 1; j <= gy + 1; j++) {
        for (const d of grid.get(`${i},${j}`) || []) {
          if (Math.hypot(d.x - x, d.y - y) < d.r + r + gap) return false;
        }
      }
    }
    return true;
  };
  for (const r of radii) {
    for (let n = 0; n < tries && dots.length < count; n++) {
      const x = rand() * width;
      const y = rand() * height;
      if (inside(x, y) > -r) continue;
      const d = figure ? distance(figure, x, y) : Infinity;
      if (Math.abs(d) < r * 0.82) continue;
      if (!fits(x, y, r)) continue;
      const dot = { x, y, r: r * (0.93 + rand() * 0.07), on: d < 0, tone: rand() };
      dots.push(dot);
      const k = key(x, y);
      if (!grid.has(k)) grid.set(k, []);
      grid.get(k).push(dot);
    }
  }
  return dots;
}

export const circle = (cx, cy, radius) => (x, y) => Math.hypot(x - cx, y - cy) - radius;
export const box = (w, h) => (x, y) => -Math.min(x, y, w - x, h - y);

// Packs exactly `count` circles: grows them until too few fit, then keeps the last size that
// did. The plates that stand for data use this, so one dot is always one recipe or one food.
export function packExactly(count, options) {
  const base = [1.25, 1.1, 1, 0.9, 0.8, 0.7];
  let best = null;
  for (let size = options.min ?? 4; size < 80; size *= 1.03) {
    const dots = pack({ ...options, radii: base.map((b) => b * size), count });
    if (dots.length < count) break;
    best = dots;
  }
  if (!best) throw new Error(`could not fit ${count} dots`);
  return best;
}

export const FIELD = "#12291F";
export const PALETTE = {
  ground: ["#1F4D3F", "#2C6350", "#3D7861", "#5A9077", "#24574A"],
  figure: ["#FDE68A", "#FBD24E", "#F6B93B", "#FFF1B8"],
};
// Roti, rajma, dal and palak, for the plate of foods.
const FOOD = { roti: ["#EBCB94", "#F2DDB2", "#DDB679"], rajma: ["#C65A3E", "#A94733", "#D9775A"], dal: ["#FBD24E", "#F6B93B", "#FDE68A"], palak: ["#A5CF8D", "#86B66F", "#C3E0AF"] };

const pick = (colours, tone) => colours[Math.min(colours.length - 1, Math.floor(tone * colours.length))];
const n1 = (v) => Math.round(v * 10) / 10;
const fillOf = (d) => d.fill || pick(d.on ? PALETTE.figure : PALETTE.ground, d.tone);

function circles(dots, fill = fillOf) {
  const groups = new Map();
  for (const d of dots) {
    const colour = fill(d);
    if (!groups.has(colour)) groups.set(colour, []);
    groups.get(colour).push(`<circle cx="${n1(d.x)}" cy="${n1(d.y)}" r="${n1(d.r)}"/>`);
  }
  return [...groups].map(([colour, list]) => `<g fill="${colour}">${list.join("")}</g>`).join("\n");
}

function page(width, height, title, body) {
  const label = title ? ` role="img" aria-label="${title}"` : "";
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}"${label}>\n${body}\n</svg>\n`;
}

// Hero plates -----------------------------------------------------------------------------

const SIZE = 640;
const MID = SIZE / 2;
export const PLATES = [
  { id: "92", text: "92", title: "92", height: 270, weight: 0.25, gap: 0.34 },
  { id: "10m", text: "10M", title: "10 million", height: 190, weight: 0.27, gap: 0.42 },
  { id: "5", text: "5", title: "5", height: 330, weight: 0.24, gap: 0.3 },
  { id: "2m", text: "2M", title: "2 million", height: 226, weight: 0.26, gap: 0.42 },
];

export function plate({ text, height, weight, gap }, seed) {
  const figure = lettering(text, { cx: MID, cy: MID, height, weight, gap });
  return pack({
    width: SIZE, height: SIZE, inside: circle(MID, MID, 312), figure, seed,
    radii: [15, 13, 11, 9.5, 8, 6.8, 5.6, 4.6, 3.8], tries: 7000,
  });
}

const plateSvg = (dots, title, under = "") =>
  page(SIZE, SIZE, title, `<circle cx="${MID}" cy="${MID}" r="${MID}" fill="${FIELD}"/>\n${under}${circles(dots)}`);

// Orders each plate so that dot i sits near dot i of the plate before it. When the page turns
// one plate into the next, every dot then travels a short way instead of flying across.
export function align(previous, dots) {
  const free = new Set(dots);
  const out = [];
  for (const p of previous) {
    let best = null;
    let bestD = Infinity;
    for (const d of free) {
      const dist = (d.x - p.x) ** 2 + (d.y - p.y) ** 2;
      if (dist < bestD) [best, bestD] = [d, dist];
    }
    if (best) {
      free.delete(best);
      out.push(best);
    } else out.push({ ...p, r: 0 });
  }
  return [...out, ...free];
}

const rows = (dots) => dots.map((d) => [n1(d.x), n1(d.y), n1(d.r), d.on ? 1 : 0, Math.floor(d.tone * 100)]);

// Project plates --------------------------------------------------------------------------

export const RECIPES = { total: 553, single: 46, agents: 479 };
export const FOODS = { dishes: 41, ingredients: 66 };

export function recipeDots(width = 960, height = 400) {
  const dots = packExactly(RECIPES.total, { width, height, inside: box(width, height), seed: 21, tries: 2600 });
  const rand = random(77);
  const order = dots.map((_, i) => i);
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  order.forEach((dot, rank) => { dots[dot].rank = rank; });
  return dots;
}

const passFill = (count) => (d) => (d.rank < count ? pick(PALETTE.figure, d.tone) : PALETTE.ground[1]);

// A thali seen from above: 41 dishes in a roti and three katoris, 66 ingredients around them.
const BOWLS = [
  { at: [224, 400, 128], count: 17, colours: FOOD.roti, seed: 3 },
  { at: [204, 180, 82], count: 8, colours: FOOD.dal, seed: 4 },
  { at: [394, 156, 82], count: 8, colours: FOOD.palak, seed: 5 },
  { at: [464, 342, 88], count: 8, colours: FOOD.rajma, seed: 6 },
];
export function thaliDots() {
  const dishes = BOWLS.flatMap(({ at, count, colours, seed }) =>
    packExactly(count, { width: SIZE, height: SIZE, inside: circle(...at), seed, tries: 5000, min: 9, gap: 2.5 })
      .map((d) => ({ ...d, on: true, fill: pick(colours, d.tone) })));
  const outer = circle(MID, MID, 304);
  const around = (x, y) => Math.max(outer(x, y), ...BOWLS.map(({ at }) => at[2] + 10 - Math.hypot(x - at[0], y - at[1])));
  const ingredients = packExactly(FOODS.ingredients, { width: SIZE, height: SIZE, inside: around, seed: 9, tries: 5000, min: 6, gap: 3 });
  return [...dishes, ...ingredients];
}

// The torn edge between the green field and the page: solid at the top, thinning downwards.
export function edgeDots(width = 1600, height = 96, seed = 31) {
  const rand = random(seed);
  const dots = [];
  // An overlapping row along the top, so the field ends in a scalloped line and not a ruled one
  for (let x = 0; x < width; x += 20) dots.push({ x: x + rand() * 6, y: 2 + rand() * 7, r: 13 + rand() * 6, fill: FIELD });
  for (const r of [17, 14, 11.5, 9.5, 7.5, 6, 4.6, 3.6]) {
    for (let n = 0; n < 5200; n++) {
      const x = rand() * width;
      const y = -8 + rand() * (height + 8 - r);
      if (rand() > (1 - Math.max(0, y) / height) ** 1.7) continue;
      const clash = dots.some((d) => {
        const dx = Math.min(Math.abs(d.x - x), width - Math.abs(d.x - x));
        return Math.hypot(dx, d.y - y) < d.r + r + 0.6;
      });
      if (!clash) dots.push({ x, y, r, fill: FIELD });
    }
  }
  // Repeat the dots that cross a side, so the strip tiles with no seam.
  const wrapped = dots.flatMap((d) => (d.x < d.r ? [d, { ...d, x: d.x + width }] : d.x > width - d.r ? [d, { ...d, x: d.x - width }] : [d]));
  return wrapped;
}

// Name banner -----------------------------------------------------------------------------

// The README's header: the name set in type on a plain card, in a light and a dark version. On
// the right, a small picture of the evidence map with no words in it: four skills on one side,
// the work that proves them on the other. The lines draw themselves four times, then stay.
const HEADER = {
  light: { card: "#FBFBFA", edge: "#E4E4E7", ink: "#18181B", line: "#8B8B94", skill: "#3D7861", work: "#FBD24E" },
  dark: { card: "#111113", edge: "#2E2E33", ink: "#F4F4F5", line: "#75757F", skill: "#5E9A80", work: "#FBD24E" },
};
function headerSvg({ card, edge, ink, line, skill, work }) {
  const skills = [51, 97, 143, 189];
  const proof = [66, 120, 174];
  const links = [[0, 0], [1, 1], [1, 2], [2, 1], [2, 2], [3, 0]];
  const paths = links.map(([from, to], i) =>
    `<path pathLength="1" style="animation-delay:${(0.4 + i * 0.25).toFixed(2)}s" d="M924 ${skills[from]}C1000 ${skills[from]} 1000 ${proof[to]} 1076 ${proof[to]}"/>`).join("");
  const style = `<style>text{font-family:-apple-system,"Segoe UI","Helvetica Neue",Helvetica,Arial,sans-serif;fill:${ink}}path{fill:none;stroke:${line};stroke-width:1.6;stroke-linecap:round;stroke-dasharray:1}@media (prefers-reduced-motion:no-preference){path{animation:l 11s ease-in-out 4}@keyframes l{0%,100%{stroke-dashoffset:0}4%{stroke-dashoffset:1}16%{stroke-dashoffset:0}}}</style>`;
  return page(1200, 240, "Varun Kambali, AI Engineer in Bengaluru", `${style}
<rect x="1" y="1" width="1198" height="238" rx="10" fill="${card}" stroke="${edge}"/>
<text x="56" y="124" font-size="72" font-weight="600" letter-spacing="-1">Varun Kambali</text>
<text x="60" y="174" font-size="28" font-weight="500">AI Engineer in Bengaluru</text>
${paths}
<g fill="${skill}">${skills.map((y) => `<circle cx="912" cy="${y}" r="10"/>`).join("")}</g>
<g fill="${work}">${proof.map((y) => `<circle cx="1094" cy="${y}" r="16"/>`).join("")}</g>`);
}

// The picture a shared link shows: the same name and role in the site's own type, beside a plate.
function socialSvg(dots) {
  return page(1200, 630, "Varun Kambali, AI Engineer in Bengaluru", `<rect width="1200" height="630" fill="${FIELD}"/>
<g fill="#F4F6F1"><g font-family="Anek Latin" font-weight="700" font-size="104" style="font-stretch:125%"><text x="72" y="282">Varun</text><text x="72" y="384">Kambali</text></g>
<text x="76" y="452" font-family="IBM Plex Sans" font-weight="500" font-size="36">AI Engineer in Bengaluru</text></g>
<g transform="translate(664 79) scale(0.7375)">${circles(dots)}</g>`);
}

// A figure that sinks into the green and surfaces again, left to right, a few times over, then rests. For the
// README, where an image can only move by itself. It starts out visible, so it can be read at
// once, and with reduced motion it stays that way. `moves` picks the dots that take part and
// `hold` is how much of the cycle they stay under, in percent.
const BANDS = 16;
function surfacing(dots, width, { cycle = 11, times = 4, wait = 0.4, step = 0.09, hold = 3, moves = (d) => d.on, fill = fillOf, from = PALETTE.ground[1] } = {}) {
  const delays = Array.from({ length: BANDS }, (_, i) => `.d${i}{animation-delay:${(wait + i * step).toFixed(2)}s}`).join("");
  const style = `<style>@media (prefers-reduced-motion:no-preference){.s{animation:s ${cycle}s ease-in-out ${times}}@keyframes s{0%,${hold + 11}%,100%{fill:var(--c)}4%,${hold + 4}%{fill:${from}}}${delays}}</style>`;
  const still = [];
  const groups = new Map();
  for (const d of dots) {
    if (!moves(d)) {
      still.push(d);
      continue;
    }
    const key = `${Math.min(BANDS - 1, Math.floor((d.x / width) * BANDS))}|${fill(d)}`;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(`<circle cx="${n1(d.x)}" cy="${n1(d.y)}" r="${n1(d.r)}"/>`);
  }
  const moving = [...groups].map(([key, list]) => {
    const [band, colour] = key.split("|");
    return `<g class="s d${band}" fill="${colour}" style="--c:${colour}">${list.join("")}</g>`;
  });
  return { style, body: [circles(still, fill), ...moving].join("\n") };
}

// The four numbers take turns: each surfaces a quarter of a cycle after the one before.
function movingPlate(dots, title, turn) {
  const { style, body } = surfacing(dots, SIZE, { cycle: 14, wait: 1 + turn * 3.4, step: 0.05 });
  return page(SIZE, SIZE, title, `${style}\n<circle cx="${MID}" cy="${MID}" r="${MID}" fill="${FIELD}"/>\n${body}`);
}

// Two fields side by side for the README, which can't hold a control to switch between them.
function recipesReadme() {
  const w = 600;
  const h = 300;
  const dots = recipeDots(w, h);
  const font = `font-family="-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif"`;
  // On the agents' side the dots a single call missed light up, left to right.
  const added = surfacing(dots, w, { cycle: 13, wait: 1.5, step: 0.08, hold: 16, fill: passFill(RECIPES.agents), moves: (d) => d.rank >= RECIPES.single && d.rank < RECIPES.agents });
  const side = (x, count, label) =>
    `<g transform="translate(${x} 30)">${count === RECIPES.agents ? added.body : circles(dots, passFill(count))}\n<text x="4" y="${h + 40}" ${font} font-size="26" font-weight="600" fill="#F2F5EC">${count} of ${RECIPES.total} pass</text>\n<text x="4" y="${h + 72}" ${font} font-size="22" fill="#B4C4B9">${label}</text></g>`;
  return page(1280, 430, `Recipes passing every check: ${RECIPES.single} of ${RECIPES.total} from one model call, ${RECIPES.agents} of ${RECIPES.total} from the agents`,
    `${added.style}\n<rect width="1280" height="430" fill="${FIELD}"/>\n${side(28, RECIPES.single, "One model call writes the whole week")}\n${side(652, RECIPES.agents, "The agents write, check and repair")}`);
}

// The thali beside the answer it stands for. The slip prints out of its slot once a cycle.
// The figures are the server's own output for this question (compute_meal).
function thaliReadme(dots, bowls) {
  const sans = `font-family="-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif"`;
  const mono = `font-family="ui-monospace,SFMono-Regular,Menlo,Consolas,monospace"`;
  const [x, y, w, h] = [640, 40, 580, 400];
  const line = (cy, cells, extra = "") => {
    const [label, kcal, protein] = cells;
    return `<g ${mono} font-size="24" ${extra}><text x="${x + 34}" y="${cy}">${label}</text><text x="${x + 420}" y="${cy}" text-anchor="end">${kcal}</text><text x="${x + w - 34}" y="${cy}" text-anchor="end">${protein}</text></g>`;
  };
  const teeth = Array.from({ length: 19 }, (_, i) => `<circle cx="${x + 20 + i * 30}" cy="${y + h}" r="8" fill="${FIELD}"/>`).join("");
  const style = `<style>@media (prefers-reduced-motion:no-preference){.p{animation:p 15s 1.5s 4}@keyframes p{0%,100%{transform:none}3%{transform:translateY(-${h + 10}px);animation-timing-function:steps(6)}9%{transform:translateY(-${h * 0.52}px)}11%{transform:translateY(-${h * 0.52}px);animation-timing-function:steps(7)}17%{transform:none}}}</style>`;
  return page(1280, 480, "How much protein is in 2 rotis and a katori of rajma? 14.3 g, from 6.9 g and 7.3 g", `${style}
<rect width="1280" height="480" fill="${FIELD}"/>
<g transform="translate(80 24) scale(0.675)">${bowls}${circles(dots)}</g>
<clipPath id="c"><rect x="${x - 10}" y="${y}" width="${w + 20}" height="${h + 20}"/></clipPath>
<g clip-path="url(#c)"><g class="p"><rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#FDFEFB"/>${teeth}
<g fill="#14211B"><g ${sans} font-size="29" font-weight="600"><text x="${x + 34}" y="${y + 58}">How much protein is in 2 rotis</text><text x="${x + 34}" y="${y + 96}">and a katori of rajma?</text></g>
${line(y + 154, ["Portion", "kcal", "Protein"], 'opacity=".72"')}
${line(y + 198, ["2 rotis, 80 g", "178.5", "6.9 g"])}
${line(y + 242, ["1 katori, 150 g", "158.0", "7.3 g"])}
<path d="M${x + 34} ${y + 264}H${x + w - 34}" stroke="#76847B" stroke-width="2" stroke-dasharray="7 6"/>
<rect x="${x + w - 130}" y="${y + 291}" width="100" height="15" fill="#FDE68A"/>
${line(y + 304, ["Total", "336.5", "14.3 g"], 'font-weight="700"')}
<text x="${x + 34}" y="${y + 352}" ${sans} font-size="20" opacity=".72">From USDA and CoFID ingredient data</text></g></g></g>
<rect x="${x - 14}" y="${y - 10}" width="${w + 28}" height="12" fill="#3D7861"/>`);
}

function faviconSvg() {
  const v = [[13, 14, 6.4], [19.5, 31, 6.4], [32, 50, 6.8], [44.5, 31, 6.4], [51, 14, 6.4]];
  return page(64, 64, "", `<rect width="64" height="64" rx="14" fill="${FIELD}"/>\n<g fill="#FBD24E">${v.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}"/>`).join("")}</g>`);
}

async function main(argv) {
  const out = resolve(ROOT, "assets/plates");
  await mkdir(out, { recursive: true });
  const save = (name, text, dir = out) => writeFile(resolve(dir, name), text);

  const hero = {};
  let previous = null;
  for (const [i, spec] of PLATES.entries()) {
    const packed = plate(spec, 11 + i);
    await save(`${spec.id}.svg`, plateSvg(packed, spec.title));
    previous = previous ? align(previous, packed) : packed;
    hero[spec.id] = previous;
  }
  const most = Math.max(...Object.values(hero).map((d) => d.length));
  for (const dots of Object.values(hero)) while (dots.length < most) dots.push({ x: MID, y: MID, r: 0, on: false, tone: 0 });
  await save("hero.json", JSON.stringify({ width: SIZE, height: SIZE, ...PALETTE, plates: Object.fromEntries(Object.entries(hero).map(([k, d]) => [k, rows(d)])) }));

  const recipes = recipeDots();
  await save("recipes.json", JSON.stringify({ width: 960, height: 400, ...PALETTE, dots: recipes.map((d) => [n1(d.x), n1(d.y), n1(d.r), d.rank, Math.floor(d.tone * 100)]) }));
  await save("recipes.svg", page(960, 400, "", circles(recipes, passFill(RECIPES.agents))));

  const thali = thaliDots();
  const bowls = `<circle cx="${MID}" cy="${MID}" r="314" fill="none" stroke="#3D7861" stroke-width="3"/>${BOWLS.map(({ at: [x, y, r] }) => `<circle cx="${x}" cy="${y}" r="${r + 3}" fill="#1B3A2D"/>`).join("")}\n`;
  if (thali.length !== FOODS.dishes + FOODS.ingredients) throw new Error(`thali has ${thali.length} dots`);
  await save("thali.svg", plateSvg(thali, "41 dishes and 66 ingredients, one dot each", bowls));

  const hi = lettering("HI", { cx: MID, cy: MID, height: 290, weight: 0.26, gap: 0.46 });
  await save("hi.svg", plateSvg(pack({ width: SIZE, height: SIZE, inside: circle(MID, MID, 312), figure: hi, seed: 8, radii: [15, 13, 11, 9.5, 8, 6.8, 5.6, 4.6, 3.8], tries: 7000 }), "Hi"));
  await save("edge.svg", page(1600, 96, "", circles(edgeDots())));
  await save("social.svg", socialSvg(plate(PLATES.find((p) => p.id === "92"), 11)));
  await writeFile(resolve(ROOT, "assets/favicon.svg"), faviconSvg());

  const at = argv.indexOf("--readme");
  if (at !== -1) {
    const dir = resolve(argv[at + 1], "assets");
    await mkdir(dir, { recursive: true });
    for (const [mode, colours] of Object.entries(HEADER)) await save(`header-${mode}.svg`, headerSvg(colours), dir);
    for (const [i, spec] of PLATES.entries()) await save(`${spec.id}.svg`, movingPlate(plate(spec, 11 + i), spec.title, i), dir);
    await save("recipes.svg", recipesReadme(), dir);
    await save("thali.svg", thaliReadme(thali, bowls), dir);
  }
  console.log(`hero ${most} dots a plate, recipes ${recipes.length}, foods ${thali.length}`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main(process.argv.slice(2));
