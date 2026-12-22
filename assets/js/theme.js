// Theme toggle: auto (follow the OS) → light → dark. The choice is remembered
// when storage is available. The inline script in <head> applies it before paint.
(() => {
  "use strict";

  const button = document.querySelector("[data-theme-toggle]");
  if (!button) return;
  const root = document.documentElement;
  const order = ["auto", "light", "dark"];
  const systemDark = window.matchMedia("(prefers-color-scheme: dark)");
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

  function current() {
    return root.getAttribute("data-theme") || "auto";
  }

  const isDark = (theme) => (theme === "auto" ? systemDark.matches : theme === "dark");

  function render() {
    const theme = current();
    button.textContent = `Theme: ${theme}`;
    button.setAttribute("aria-label", `Theme: ${theme}. Switch theme`);
  }

  function apply(next) {
    if (next === "auto") root.removeAttribute("data-theme");
    else root.setAttribute("data-theme", next);
    render();
  }

  // The new theme opens as a circle from the button. Only when the colours really change, and
  // only where the browser can do it; everywhere else the theme just switches.
  function reveal(next) {
    if (isDark(next) === isDark(current()) || reducedMotion.matches || !document.startViewTransition) {
      apply(next);
      return;
    }
    const box = button.getBoundingClientRect();
    const x = box.left + box.width / 2;
    const y = box.top + box.height / 2;
    const radius = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
    document.startViewTransition(() => apply(next)).ready.then(() => {
      root.animate(
        { clipPath: [`circle(0 at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`] },
        { duration: 480, easing: "cubic-bezier(0.45, 0, 0.2, 1)", pseudoElement: "::view-transition-new(root)" },
      );
    }).catch(() => {});
  }

  button.addEventListener("click", () => {
    const next = order[(order.indexOf(current()) + 1) % order.length];
    reveal(next);
    try {
      if (next === "auto") localStorage.removeItem("theme");
      else localStorage.setItem("theme", next);
    } catch (e) {
      // Private windows can block storage; the theme still applies for this visit.
    }
  });

  button.hidden = false;
  render();
})();
