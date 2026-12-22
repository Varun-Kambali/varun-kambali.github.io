// Dot plates: the hero numbers and the field of recipes. The page works without this file:
// each plate is an SVG image, and every number is written next to it as text. This script
// swaps the image for a canvas, so the dots can move from one figure to the next.
//
// What moves, and why:
//   - a plate changes figure from left to right, so you watch the number surface
//   - at rest the hero plate breathes, and a slow ripple crosses its figure
//   - dots near a mouse swell and lean away from it
//   - until someone presses a number, the hero shows each of the four once and then rests
// "Pause motion" stops all of it, and with reduced motion none of it starts.
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
const DURATION = 700;
const SWEEP = 420;
const LENS = 96; // how far from the pointer dots react, in plate units
const RIPPLE = 6200; // one ripple across the figure, in ms
const FRAME = 1000 / 30; // breathing needs no more than 30 frames a second
const TURN = 6500; // how long the hero shows each number

const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const shade = (colours, tone) => rgb(colours[Math.min(colours.length - 1, Math.floor((tone / 100) * colours.length))]);
const ease = (t) => 1 - (1 - t) ** 4;

class Plate {
  constructor(image, { width, height }, { breathes = false } = {}) {
    this.width = width;
    this.height = height;
    this.breathes = breathes;
    this.paused = false;
    this.onScreen = false;
    this.dots = [];
    this.pointer = null;
    this.lens = 0;
    this.until = 0;
    this.last = 0;
    this.clock = 0;
    this.frame = 0;

    this.canvas = document.createElement("canvas");
    this.canvas.setAttribute("aria-hidden", "true");
    this.canvas.className = image.className;
    this.canvas.style.aspectRatio = `${width} / ${height}`;
    this.context = this.canvas.getContext("2d");
    image.after(this.canvas);
    image.classList.add("is-replaced");

    new ResizeObserver(() => this.resize()).observe(this.canvas);
    new IntersectionObserver(([entry]) => {
      this.onScreen = entry.isIntersecting;
      this.wake();
    }).observe(this.canvas);
    document.addEventListener("visibilitychange", () => this.wake());
    reducedMotion.addEventListener("change", () => this.wake());

    this.canvas.addEventListener("pointermove", (event) => {
      if (event.pointerType !== "mouse" || reducedMotion.matches) return;
      const box = this.canvas.getBoundingClientRect();
      this.pointer = [((event.clientX - box.left) / box.width) * width, ((event.clientY - box.top) / box.height) * height];
      this.over = true;
      this.wake();
    });
    this.canvas.addEventListener("pointerleave", () => {
      this.over = false;
      this.wake();
    });
  }

  get alive() {
    return this.breathes && !this.paused && !reducedMotion.matches;
  }

  resize() {
    const scale = Math.min(2, window.devicePixelRatio || 1);
    const w = Math.round(this.canvas.clientWidth * scale);
    if (!w || w === this.canvas.width) return;
    this.canvas.width = w;
    this.canvas.height = Math.round((w * this.height) / this.width);
    this.draw(performance.now());
  }

  // Each target is [x, y, radius, [r, g, b], inFigure]. The change sweeps across from the left.
  show(targets, { instant = false } = {}) {
    const now = performance.now();
    const still = instant || reducedMotion.matches || !this.dots.length;
    this.dots = targets.map((to, i) => {
      const from = this.dots[i] ? this.dots[i].at : to;
      return { from, to, at: still ? to : from, start: now + (to[0] / this.width) * SWEEP };
    });
    this.until = still ? 0 : now + SWEEP + DURATION;
    if (still) this.draw(now);
    this.wake();
  }

  wake() {
    if (!this.frame) this.frame = requestAnimationFrame((now) => this.step(now));
  }

  step(now) {
    this.frame = 0;
    const goal = this.over && !reducedMotion.matches ? 1 : 0;
    const busy = now < this.until + 60 || this.lens !== goal || goal;
    if (busy || now - this.last >= FRAME) {
      if (this.alive) this.clock += Math.min(80, now - this.last);
      this.last = now;
      this.lens += (goal - this.lens) * 0.18;
      if (Math.abs(goal - this.lens) < 0.01) this.lens = goal;
      this.draw(now);
    }
    if (busy || (this.alive && this.onScreen && !document.hidden)) this.wake();
  }

  draw(now) {
    const { context: c, canvas, clock } = this;
    if (!canvas.width) return;
    const scale = canvas.width / this.width;
    c.setTransform(scale, 0, 0, scale, 0, 0);
    c.clearRect(0, 0, this.width, this.height);
    const moving = now < this.until + 60;
    const front = ((clock % RIPPLE) / RIPPLE) * (this.width + 500) - 250;
    for (const dot of this.dots) {
      const { from, to } = dot;
      if (moving) {
        const t = ease(Math.max(0, Math.min(1, (now - dot.start) / DURATION)));
        const mix = (a, b) => a + (b - a) * t;
        dot.at = [mix(from[0], to[0]), mix(from[1], to[1]), mix(from[2], to[2]), from[3].map((v, i) => mix(v, to[3][i])), to[4]];
      } else dot.at = to;
      let [x, y, r] = dot.at;
      const colour = dot.at[3];
      if (r <= 0) continue;
      if (this.breathes) {
        r *= 1 + 0.045 * Math.sin(clock / 900 + x * 0.013 + y * 0.009);
        if (dot.at[4]) r *= 1 + 0.13 * Math.exp(-(((x + y * 0.35 - front) / 70) ** 2));
      }
      if (this.lens && this.pointer) {
        const dx = x - this.pointer[0];
        const dy = y - this.pointer[1];
        const far = Math.hypot(dx, dy) || 1;
        const near = 1 - far / LENS;
        if (near > 0) {
          r *= 1 + 0.28 * near * this.lens;
          x += (dx / far) * 7 * near * this.lens;
          y += (dy / far) * 7 * near * this.lens;
        }
      }
      c.fillStyle = `rgb(${colour.map(Math.round).join(" ")})`;
      c.beginPath();
      c.arc(x, y, r, 0, Math.PI * 2);
      c.fill();
    }
  }
}

async function load(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${url}: HTTP ${response.status}`);
  return response.json();
}

function press(buttons, active) {
  for (const button of buttons) button.setAttribute("aria-pressed", String(button === active));
}

// Runs once, when the element is properly in view.
function onceSeen(element, run, threshold = 0.45) {
  const observer = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) return;
    observer.disconnect();
    run();
  }, { threshold });
  observer.observe(element);
}

async function hero(root) {
  const area = root.closest(".hero");
  const image = root.querySelector("img");
  const list = document.querySelector("[data-finds]");
  const caption = document.querySelector("[data-plate-caption]");
  const motion = document.querySelector("[data-motion-toggle]");
  const data = await load(root.dataset.src);
  const targets = (id, hidden) =>
    data.plates[id].map(([x, y, r, on, tone]) => [x, y, r, shade(on && !hidden ? data.figure : data.ground, tone), on && !hidden]);
  const plate = new Plate(image, data, { breathes: true });

  const buttons = [];
  let current = 0;
  function pick(index) {
    current = index;
    const item = list.children[index];
    press(buttons, buttons[index]);
    plate.show(targets(item.dataset.plate));
    caption.replaceChildren(...[...item.querySelector(".find__note").childNodes].map((n) => n.cloneNode(true)));
  }

  // The tour: each number once, back to the first, then rest. A press, or a pause, ends it.
  let tour = 0;
  let turnsLeft = list.children.length;
  const stopTour = () => { clearInterval(tour); turnsLeft = 0; };
  const held = () => plate.paused || document.hidden || !plate.onScreen || area.matches(":focus-within") || area.querySelector(".finds:hover, .hero__plate:hover");

  for (const [index, item] of [...list.children].entries()) {
    const row = item.querySelector(".find");
    const button = document.createElement("button");
    button.type = "button";
    button.className = "find";
    button.append(...row.childNodes);
    row.replaceWith(button);
    buttons.push(button);
    button.addEventListener("click", () => {
      stopTour();
      caption.setAttribute("aria-live", "polite"); // only a press is announced, never the tour
      pick(index);
    });
  }
  press(buttons, buttons[0]);

  const first = list.children[0].dataset.plate;
  if (reducedMotion.matches) {
    plate.show(targets(first), { instant: true });
    return;
  }

  // First look: the same green all over, then the figure surfaces.
  plate.show(targets(first, true), { instant: true });
  setTimeout(() => { if (current === 0) plate.show(targets(first)); }, 450);
  tour = setInterval(() => {
    if (held()) return;
    turnsLeft -= 1;
    pick((current + 1) % buttons.length);
    if (turnsLeft <= 0) stopTour();
  }, TURN);

  motion.hidden = false;
  motion.addEventListener("click", () => {
    plate.paused = !plate.paused;
    motion.textContent = plate.paused ? "Play motion" : "Pause motion";
    if (plate.paused) stopTour();
    plate.wake();
  });
}

async function recipes(root) {
  const data = await load(root.dataset.src);
  const text = root.querySelector("[data-recipes-text]");
  const group = root.querySelector("[data-recipes-switch]");
  const buttons = [...group.querySelectorAll("button")];
  const targets = (count) =>
    data.dots.map(([x, y, r, rank, tone]) => [x, y, r, rank < count ? shade(data.figure, tone) : rgb(data.ground[1]), rank < count]);
  const plate = new Plate(root.querySelector("img"), data);
  let touched = false;
  for (const button of buttons) {
    button.addEventListener("click", () => {
      touched = true;
      text.setAttribute("aria-live", "polite");
      press(buttons, button);
      const count = Number(button.dataset.count);
      plate.show(targets(count));
      text.textContent = `${count} of ${data.dots.length} recipes pass every check.`;
    });
  }
  group.hidden = false;

  // The story in one move: what a single call manages, then what the agents add.
  plate.show(targets(reducedMotion.matches ? 479 : 46), { instant: true });
  if (!reducedMotion.matches) onceSeen(root, () => setTimeout(() => { if (!touched) plate.show(targets(479)); }, 350));
}

for (const root of document.querySelectorAll("[data-hero-plate]")) {
  hero(root).catch(() => document.documentElement.classList.remove("js-plates"));
}
for (const root of document.querySelectorAll("[data-recipes]")) recipes(root).catch(() => {});

// The answer slip prints, the system sketches run and the last plate waves, each once, when reached.
for (const element of document.querySelectorAll("[data-seen]")) onceSeen(element, () => element.classList.add("is-seen"), 0.35);
