import { $, clamp, smooth, splitWords } from "./util";

/** Scroll progress where each phase starts. Index 0 is the intro */
const BOUNDS = [0, 0.15, 0.365, 0.565, 0.76, 1];

const phaseOf = (p: number): number => {
  for (let i = BOUNDS.length - 2; i > 0; i--) if (p >= BOUNDS[i]) return i;
  return 0;
};

/** Give each revealed element its place in the entrance order */
function orderReveals(root: HTMLElement): void {
  const words = root.querySelectorAll(".w").length;
  const offset = Math.ceil(words * 0.45);
  root.querySelectorAll<HTMLElement>(".r").forEach((el, i) => el.style.setProperty("--d", String(i + (i > 0 ? offset : 0))));
  root.querySelectorAll<HTMLElement>(".ln, .report dl > *, .report li").forEach((el, i) => el.style.setProperty("--l", String(i)));
}

export function createSteps() {
  const steps = [...document.querySelectorAll<HTMLElement>(".step")];
  steps.forEach((s) => {
    splitWords(s.querySelectorAll<HTMLElement>(".display, h2"));
    orderReveals(s);
  });
  const rail = [...document.querySelectorAll<HTMLElement>(".rail span")];
  const hint = $("#hint");
  const counters = [...document.querySelectorAll<HTMLElement>(".step [data-count]")].map((el) => ({ el, to: Number(el.dataset.count) }));
  let active = -1;

  return (p: number): void => {
    const phase = phaseOf(p);
    if (phase !== active) {
      steps.forEach((s, i) => s.classList.toggle("on", i === phase));
      active = phase;
    }
    rail.forEach((s) => {
      const i = Number(s.dataset.i);
      const fill = clamp((p - BOUNDS[i]) / (BOUNDS[i + 1] - BOUNDS[i]));
      s.style.setProperty("--fill", fill.toFixed(3));
      s.classList.toggle("on", i === phase);
    });
    hint.style.opacity = p < 0.05 ? "1" : "0";
    // Counters run with the scan ring
    const scan = smooth(0.16, 0.34, p);
    for (const c of counters) c.el.textContent = String(Math.round(c.to * scan));
  };
}
