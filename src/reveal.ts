import { clamp, lerp, splitWords } from "./util";

const ease = (t: number) => 1 - Math.pow(1 - t, 3);
const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Count a figure up from zero once it scrolls into view */
function countUp(el: HTMLElement, to: number, ms = 1100): void {
  const start = performance.now();
  const tick = (now: number) => {
    const t = Math.min((now - start) / ms, 1);
    el.textContent = String(Math.round(to * ease(t)));
    if (t < 1) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

/** Split the footer wordmark into letters that rise in one after another */
function splitLetters(el: HTMLElement): void {
  el.innerHTML = [...(el.textContent ?? "")]
    .map((c, i) => (c === " " ? `<span class="ch sp" style="--i:${i}"></span>` : `<span class="ch" style="--i:${i}">${c}</span>`))
    .join("");
}

/** Sections fade and rise in as they enter, headings rise word by word */
function initEntrances(): void {
  const targets = [...document.querySelectorAll<HTMLElement>("section.block, footer")];

  for (const s of targets) {
    splitWords(s.querySelectorAll<HTMLElement>("h2"));
    const items = s.querySelectorAll<HTMLElement>(
      ".label, .block-head p, .about-copy p, .facts > div, .contact p, .actions, .focus li, .ach-col, .ach-list li, .stat, .table thead tr, .table tbody tr, .handles li, .foot-row",
    );
    items.forEach((el, i) => {
      el.classList.add("rv");
      el.style.setProperty("--d", String(Math.min(i, 12)));
    });
  }
  const mark = document.querySelector<HTMLElement>(".wordmark");
  if (mark) splitLetters(mark);

  const io = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        if (!e.isIntersecting) continue;
        const s = e.target as HTMLElement;
        s.classList.add("in");
        io.unobserve(s);
        s.querySelectorAll<HTMLElement>("[data-count]").forEach((el) => {
          const to = Number(el.dataset.count);
          if (reduce) el.textContent = String(to);
          else countUp(el, to);
        });
      }
    },
    { threshold: 0.15 },
  );
  targets.forEach((s) => io.observe(s));
}

/** The ID badge swings a little with scroll and tilts toward the pointer */
function initBadge(): (() => void) | null {
  const badge = document.querySelector<HTMLElement>("#badge");
  const section = document.querySelector<HTMLElement>("#about");
  const photo = document.querySelector<HTMLElement>(".badge-photo");
  if (!badge || !section || !photo) return null;

  const setPhotoH = () => photo.style.setProperty("--photo-h", `${photo.offsetHeight}px`);
  setPhotoH();
  addEventListener("resize", setPhotoH);
  if (reduce) return null;

  section.addEventListener("pointermove", (e) => {
    const r = badge.getBoundingClientRect();
    const x = clamp((e.clientX - (r.left + r.width / 2)) / (r.width * 0.8), -1, 1);
    const y = clamp((e.clientY - (r.top + r.height / 2)) / (r.height * 0.8), -1, 1);
    badge.style.setProperty("--ry", `${(x * 8).toFixed(2)}deg`);
    badge.style.setProperty("--rx", `${(-y * 6).toFixed(2)}deg`);
  });
  section.addEventListener("pointerleave", () => {
    badge.style.setProperty("--ry", "0deg");
    badge.style.setProperty("--rx", "0deg");
  });

  return () => {
    const r = section.getBoundingClientRect();
    const t = clamp((innerHeight - r.top) / (innerHeight + r.height));
    badge.style.setProperty("--rz", `${lerp(-4, 3, t).toFixed(2)}deg`);
    badge.style.setProperty("--ty", `${lerp(48, -48, t).toFixed(1)}px`);
  };
}

/** The focus row closest to the middle of the screen lights up */
function initFocusRows(): (() => void) | null {
  const rows = [...document.querySelectorAll<HTMLElement>("#focus-list li")];
  if (!rows.length) return null;
  return () => {
    const mid = innerHeight * 0.5;
    let best: HTMLElement | null = null;
    let dist = Infinity;
    for (const row of rows) {
      const r = row.getBoundingClientRect();
      const d = Math.abs(r.top + r.height / 2 - mid);
      if (d < dist) {
        dist = d;
        best = row;
      }
    }
    for (const row of rows) row.classList.toggle("active", row === best && dist < innerHeight * 0.3);
  };
}

/** The main contact button leans toward the pointer */
function initMagnet(): void {
  const btn = document.querySelector<HTMLElement>("#primary-contact");
  if (!btn || reduce) return;
  btn.addEventListener("pointermove", (e) => {
    const r = btn.getBoundingClientRect();
    const x = (e.clientX - (r.left + r.width / 2)) * 0.18;
    const y = (e.clientY - (r.top + r.height / 2)) * 0.3;
    btn.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
  });
  btn.addEventListener("pointerleave", () => (btn.style.transform = ""));
}

/** Everything that animates outside the 3D sequence */
export function initReveals(): void {
  initEntrances();
  initMagnet();
  const onScroll = [initBadge(), initFocusRows()].filter((f): f is () => void => f !== null);

  let queued = false;
  const update = () => {
    queued = false;
    for (const f of onScroll) f();
  };
  addEventListener(
    "scroll",
    () => {
      if (!queued) {
        queued = true;
        requestAnimationFrame(update);
      }
    },
    { passive: true },
  );
  addEventListener("resize", update);
  update();
}
