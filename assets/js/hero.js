// The first screen's bed of dots. The name is real SVG text and needs none of this.
//
// The dots are packed around the letterforms and the words, so they crowd the letters' edges
// without ever making a letter. One lamp lights them; the letters are solid, so they throw
// shadows across the bed, and the result it stands over lights up with it.
// The lamp crosses once on arrival and rests. After that it moves only
// when you move it: the mouse, a thumb, the page scrolling on a phone, or a result you point at.
// The dots are decoration and stand for nothing. With reduced motion the lamp stays at rest.
const stage = document.querySelector("[data-stage]");
const canvas = stage?.querySelector("[data-field]");
// the same condition as in hero.css
const upright = window.matchMedia("(max-width: 52rem), (orientation: portrait) and (max-width: 75rem)");
const still = window.matchMedia("(prefers-reduced-motion: reduce)");

const CELL = 2; // css px per cell of the distance map
const LEVELS = 24;
// from in shadow to right under the lamp
const RAMP = ["#172F25", "#21483A", "#316650", "#45866D", "#7DA37F", "#C4B765", "#E9C852", "#FBD24E"];

function colours() {
  const rgb = RAMP.map((h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)));
  return Array.from({ length: LEVELS }, (_, i) => {
    const t = (i / (LEVELS - 1)) * (rgb.length - 1);
    const a = Math.floor(t);
    const b = Math.min(rgb.length - 1, a + 1);
    return `rgb(${rgb[a].map((v, k) => Math.round(v + (rgb[b][k] - v) * (t - a))).join(" ")})`;
  });
}

// Distance to the nearest solid cell, two sweeps (3-4 chamfer), in css px.
function distances(solid, w, h) {
  const d = new Float32Array(w * h);
  for (let i = 0; i < d.length; i++) d[i] = solid[i] ? 0 : 1e6;
  const relax = (i, j, cost) => { if (d[j] + cost < d[i]) d[i] = d[j] + cost; };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x;
    if (x) relax(i, i - 1, CELL);
    if (y) { relax(i, i - w, CELL); if (x) relax(i, i - w - 1, CELL * 1.414); if (x < w - 1) relax(i, i - w + 1, CELL * 1.414); }
  }
  for (let y = h - 1; y >= 0; y--) for (let x = w - 1; x >= 0; x--) {
    const i = y * w + x;
    if (x < w - 1) relax(i, i + 1, CELL);
    if (y < h - 1) { relax(i, i + w, CELL); if (x < w - 1) relax(i, i + w + 1, CELL * 1.414); if (x) relax(i, i + w - 1, CELL * 1.414); }
  }
  return d;
}

// The same words, in the same box, as each SVG line of the name.
function drawName(context, origin) {
  for (const line of stage.querySelectorAll(".name__line")) {
    const text = line.querySelector("text");
    const box = line.getBoundingClientRect();
    const view = line.viewBox.baseVal;
    context.save();
    context.translate(box.left - origin.left, box.bottom - origin.top);
    context.scale(box.width / view.width, box.height / view.height);
    context.translate(-view.x, 0);
    context.font = 'expanded 800 100px "Anek Latin", sans-serif';
    context.scale(Number(text.getAttribute("textLength")) / context.measureText(text.textContent).width, 1);
    context.fillText(text.textContent, 0, 0);
    context.restore();
  }
}

// A repeatable random, so the bed is the same on every visit.
function random(seed) {
  return () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

function field() {
  const context = canvas.getContext("2d");
  const palette = colours();
  const root = document.querySelector(".hero");
  let width = 0;
  let height = 0;
  let cols = 0;
  let rows = 0;
  let letters = null; // distance to the letters: they block light
  let dots = [];
  let narrow = false;
  const lamp = { x: 0, y: 0 };
  let goal = null; // where the visitor has put it; null means at rest
  let intro = 0; // start time of the arrival crossing
  let frame = 0;
  let scrolled = 0;
  const results = [...root.querySelectorAll(".ground a")];
  let pointed = -1; // the result you point at, if any

  // Which result the lamp stands over: by column, and on a phone by how far you have scrolled.
  function pick() {
    const lit = pointed >= 0 ? pointed : narrow
      ? (lamp.x > width / 2 ? 1 : 0) + (scrolled > 0.3 ? 2 : 0)
      : Math.max(0, results.findLastIndex((a) => a.offsetLeft <= lamp.x));
    results.forEach((a, i) => a.classList.toggle("is-lit", i === lit));
  }

  // the middle of the open column between the name and the cream block
  const gap = () => results[2].offsetLeft + results[2].offsetWidth / 2;

  const rest = () => (narrow
    ? { x: width * (0.8 - scrolled * 0.7), y: height * 0.09 + scrolled * height * 0.3 }
    : { x: gap(), y: height * 0.085 });

  function measure() {
    const origin = stage.getBoundingClientRect();
    width = Math.round(stage.clientWidth);
    height = Math.round(stage.clientHeight);
    if (!width || !height) return;
    narrow = upright.matches;
    // on a narrow screen the way down shares the links' row
    const links = root.querySelector(".hero__links").getBoundingClientRect();
    root.style.setProperty("--down-top", `${Math.round(links.top - root.querySelector(".hero__inner").getBoundingClientRect().top)}px`);

    const scale = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    context.setTransform(scale, 0, 0, scale, 0, 0);
    shown = null;

    cols = Math.ceil(width / CELL);
    rows = Math.ceil(height / CELL);
    const off = document.createElement("canvas");
    off.width = cols;
    off.height = rows;
    const o = off.getContext("2d", { willReadFrequently: true });
    const read = () => {
      const data = o.getImageData(0, 0, cols, rows).data;
      return Uint8Array.from({ length: cols * rows }, (_, i) => (data[i * 4 + 3] > 100 ? 1 : 0));
    };
    o.setTransform(1 / CELL, 0, 0, 1 / CELL, 0, 0);
    drawName(o, origin);
    const block = root.querySelector(".hero__id");
    if (!narrow) {
      const box = block.getBoundingClientRect();
      o.fillRect(box.left - origin.left, box.top - origin.top, box.width, box.height);
    }
    letters = distances(read(), cols, rows);
    pack(distances(read(), cols, rows));
  }

  function pack(blocked) {
    const next = random(7);
    const size = 26;
    const grid = new Map();
    const at = (x, y) => blocked[Math.min(rows - 1, Math.floor(y / CELL)) * cols + Math.min(cols - 1, Math.floor(x / CELL))];
    dots = [];
    const room = (x, y, max) => {
      let r = max;
      const gx = Math.floor(x / size);
      const gy = Math.floor(y / size);
      for (let i = gx - 1; i <= gx + 1; i++) for (let j = gy - 1; j <= gy + 1; j++) {
        for (const d of grid.get(i * 4096 + j) || []) {
          r = Math.min(r, Math.hypot(x - d.x, y - d.y) - d.r - 1.6);
          if (r < 1.4) return 0;
        }
      }
      return r;
    };
    const add = (x, y, r) => {
      const dot = { x, y, r, tone: next() };
      dots.push(dot);
      const key = Math.floor(x / size) * 4096 + Math.floor(y / size);
      if (!grid.has(key)) grid.set(key, []);
      grid.get(key).push(dot);
    };
    const big = narrow ? 7.5 : 10.5;
    const moat = narrow ? 3 : 5;
    const area = width * height;
    // first a fine seam along every edge, then large to small in what is left
    for (let i = 0; i < area / 3; i++) {
      const x = next() * width;
      const y = next() * height;
      const gap = at(x, y) - moat;
      if (gap > 1.8 && gap < 3.4) { const r = room(x, y, gap); if (r >= 1.8) add(x, y, r); }
    }
    for (const [min, tries] of [[big * 0.75, 90], [big * 0.5, 45], [3, 22], [1.7, 14]]) {
      for (let i = 0; i < area / tries; i++) {
        const x = next() * width;
        const y = next() * height;
        const gap = Math.min(at(x, y) - moat, height - y - 2);
        if (gap < min) continue;
        const r = room(x, y, Math.min(gap, min + next() * big * 0.3));
        if (r >= min) add(x, y, r);
      }
    }
  }

  // How much of the lamp a dot can see: march towards it, narrowing as letters pass close.
  function sight(x, y) {
    const dx = lamp.x - x;
    const dy = lamp.y - y;
    const far = Math.hypot(dx, dy);
    let seen = 1;
    for (let t = 3; t < far;) {
      const px = x + (dx * t) / far;
      const py = y + (dy * t) / far;
      if (px < 0 || py < 0 || px >= width || py >= height) break;
      const h = letters[Math.floor(py / CELL) * cols + Math.floor(px / CELL)];
      if (h < 1) return 0;
      seen = Math.min(seen, (14 * h) / t);
      t += Math.max(3, h);
    }
    return seen;
  }

  // Only the dots whose light has changed are painted again: a bed can hold thousands.
  let shown = null; // where the lamp was last painted

  function draw() {
    if (!letters) return;
    const size = narrow ? 8 : 11;
    const paths = Array.from({ length: LEVELS }, () => new Path2D());
    const wipe = new Path2D();
    const circle = (path, x, y, r) => { path.moveTo(x + r, y); path.arc(x, y, r, 0, Math.PI * 2); };
    const reach = Math.max(width * (narrow ? 0.42 : 0.2), 150);
    for (const dot of dots) {
      const seen = Math.round(sight(dot.x, dot.y) * 8) / 8;
      const near = 1 / (1 + ((dot.x - lamp.x) ** 2 + (dot.y - lamp.y) ** 2) / (reach * reach));
      const light = 0.11 + dot.tone * 0.13 + seen * (0.14 + near * near * 0.34 + near * 0.46);
      const level = Math.max(0, Math.min(LEVELS - 1, Math.round(light * (LEVELS - 1))));
      const state = level * 16 + seen * 8;
      const uncovered = shown && Math.hypot(dot.x - shown.x, dot.y - shown.y) < dot.r + size + 2;
      if (dot.state === state && !uncovered) continue;
      if (dot.state !== undefined) circle(wipe, dot.x, dot.y, dot.r + 0.7);
      dot.state = state;
      circle(paths[level], dot.x, dot.y, dot.r * (0.82 + 0.18 * seen));
    }
    if (shown) circle(wipe, shown.x, shown.y, size + 1);
    context.globalCompositeOperation = "destination-out";
    context.fill(wipe);
    context.globalCompositeOperation = "source-over";
    paths.forEach((path, i) => { context.fillStyle = palette[i]; context.fill(path); });
    context.fillStyle = "#FFF6D6";
    context.beginPath();
    context.arc(lamp.x, lamp.y, size, 0, Math.PI * 2);
    context.fill();
    shown = { x: lamp.x, y: lamp.y };
    pick();
  }

  function step(now) {
    frame = 0;
    let to = goal || rest();
    let moving;
    if (intro && !goal) {
      const t = Math.min(1, (now - intro) / 2400);
      const e = 1 - (1 - t) ** 3;
      lamp.x = width * 0.03 + (to.x - width * 0.03) * e;
      lamp.y = to.y + Math.sin(Math.PI * e) * height * 0.02;
      if (t === 1) intro = 0;
      moving = t < 1;
    } else {
      intro = 0;
      const k = still.matches ? 1 : 0.14;
      lamp.x += (to.x - lamp.x) * k;
      lamp.y += (to.y - lamp.y) * k;
      moving = Math.hypot(to.x - lamp.x, to.y - lamp.y) > 0.5;
    }
    draw();
    if (moving) wake();
  }
  const wake = () => { if (!frame) frame = requestAnimationFrame(step); };

  const move = (event) => {
    if (still.matches && event.type === "pointermove") return;
    const box = stage.getBoundingClientRect();
    goal = { x: event.clientX - box.left, y: Math.min(height - 6, Math.max(8, event.clientY - box.top)) };
    wake();
  };
  const release = () => { goal = null; pointed = -1; wake(); };
  stage.addEventListener("pointermove", move);
  stage.addEventListener("pointerdown", move);
  stage.addEventListener("pointerleave", (event) => { if (event.pointerType === "mouse") release(); });

  // a result you point at brings the lamp down between the two lines, over that result
  for (const [index, link] of results.entries()) {
    const light = () => {
      pointed = index;
      const box = link.getBoundingClientRect();
      const own = stage.getBoundingClientRect();
      const last = stage.querySelector(".name__line--last").getBoundingClientRect();
      const first = stage.querySelector(".name__line--first").getBoundingClientRect();
      // in two columns a result has no place along the name of its own, so the column gives the side
      goal = { x: box.left - own.left + Math.min(box.width / 2, 90), y: (first.bottom + last.top) / 2 - own.top };
      wake();
    };
    link.addEventListener("pointerenter", (event) => { if (event.pointerType === "mouse") light(); });
    link.addEventListener("focus", light);
    link.addEventListener("pointerleave", release);
    link.addEventListener("blur", release);
  }

  window.addEventListener("scroll", () => {
    if (!narrow || still.matches) return;
    const next = Math.min(1, Math.max(0, window.scrollY / (height || 1)));
    if (next === scrolled) return;
    scrolled = next;
    goal = null;
    intro = 0;
    wake();
  }, { passive: true });

  let first = true;
  new ResizeObserver(() => {
    if (first ? false : width === stage.clientWidth && height === stage.clientHeight) return;
    measure();
    if (first) {
      first = false;
      if (!still.matches) intro = performance.now();
      Object.assign(lamp, still.matches ? rest() : { x: width * 0.03, y: rest().y });
    } else Object.assign(lamp, goal || rest());
    draw();
    wake();
  }).observe(stage);
}

if (canvas) {
  // the letters' shapes must be in before the dots are packed around them
  document.fonts.load('expanded 800 100px "Anek Latin"').catch(() => {}).then(field);
}
