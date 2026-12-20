import "./style.css";
import { createScene } from "./scene";
import { createSteps } from "./steps";
import { initReveals } from "./reveal";
import { $, clamp, lerp } from "./util";

initReveals();

// Always start from the top on reload, so the 3D sequence plays from the beginning
if ("scrollRestoration" in history) history.scrollRestoration = "manual";
if (location.hash) history.replaceState(null, "", location.pathname + location.search);
scrollTo(0, 0);
addEventListener("pageshow", () => scrollTo(0, 0));

const section = $("#sequence");
const updateSteps = createSteps();
const render = createScene($<HTMLCanvasElement>("#scene"), $("#labels"));
if (!render) document.documentElement.classList.add("no-gl");

const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
let visible = true;
new IntersectionObserver(([e]) => (visible = e.isIntersecting)).observe(section);

let prog = 0;
const frame = (now: number) => {
  requestAnimationFrame(frame);
  const r = section.getBoundingClientRect();
  const target = clamp(-r.top / (r.height - innerHeight));
  updateSteps(target);
  if (!render || !visible) return;
  prog = reduce ? target : lerp(prog, target, 0.09);
  render(prog, now);
};
requestAnimationFrame(frame);
