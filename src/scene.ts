import * as THREE from "three";
import { clamp, lerp, smooth } from "./util";

/*
 * The attack surface as a sphere of tiles.
 * Assemble on load → scan ring maps the surface → probes and one traced request
 * hit it → one patch of tiles lifts out and shows the bug inside → shell settles
 * with the patch still marked.
 */

const R = 1.6; // shell radius
const T = 0.09; // tile thickness
const INSET = 0.84; // tile size inside its triangle, leaves the gaps
const HIT_DIR = new THREE.Vector3(0.62, 0.38, 0.69).normalize();
const HIT_COS = 0.968;
// The sphere is turned by this angle while requests fly in, so their origins are given in view space and turned back
const FACE_Y = -Math.atan2(HIT_DIR.x, HIT_DIR.z);
const fromView = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z).applyAxisAngle(new THREE.Vector3(0, 1, 0), -FACE_Y);
const MIN_H = 640;

const COLOR = {
  tile: 0x66718f,
  core: 0x10141d,
  line: 0xf1f3f7,
  amber: 0xf0a43a,
};

type Uniforms = Record<string, THREE.IUniform>;

const VERT_HEAD = /* glsl */ `
  attribute vec3 aCenter;
  attribute float aRand;
  attribute float aHit;
  uniform float uScan;
  uniform float uScanOn;
  uniform float uExplode;
  uniform float uLift;
  uniform float uAssemble;
  varying float vScan;
  varying float vHit;
`;

const VERT_BODY = /* glsl */ `
  float sc = (1.0 - smoothstep(0.0, 0.22, abs(aCenter.y - uScan))) * uScanOn;
  float as = clamp(uAssemble * 1.8 - aRand * 0.8, 0.0, 1.0);
  as = 1.0 - pow(1.0 - as, 3.0);
  float off = sc * 0.12
    + uExplode * (0.06 + aRand * 0.42) * (1.0 - aHit)
    + aHit * uLift
    + (1.0 - as) * (1.4 + aRand * 2.6);
  transformed += aCenter * off;
  vScan = sc;
  vHit = aHit;
`;

function injectVertex(shader: THREE.WebGLProgramParametersWithUniforms, uniforms: Uniforms) {
  Object.assign(shader.uniforms, uniforms);
  shader.vertexShader = shader.vertexShader
    .replace("#include <common>", `#include <common>\n${VERT_HEAD}`)
    .replace("#include <begin_vertex>", `#include <begin_vertex>\n${VERT_BODY}`);
}

/** Inset triangular tiles, one per face of a subdivided icosahedron */
function buildShell() {
  const ico = new THREE.IcosahedronGeometry(1, 3);
  const src = ico.getAttribute("position");
  const faces = src.count / 3;

  const pos: number[] = [];
  const center: number[] = [];
  const rand: number[] = [];
  const hit: number[] = [];
  const lPos: number[] = [];
  const lCenter: number[] = [];
  const lRand: number[] = [];
  const lHit: number[] = [];

  let seed = 11;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  const m = new THREE.Vector3();
  let hitCount = 0;

  for (let f = 0; f < faces; f++) {
    a.fromBufferAttribute(src, f * 3);
    b.fromBufferAttribute(src, f * 3 + 1);
    c.fromBufferAttribute(src, f * 3 + 2);
    m.copy(a).add(b).add(c).divideScalar(3).normalize();
    const r = rnd();
    const h = m.dot(HIT_DIR) > HIT_COS ? 1 : 0;
    hitCount += h;

    const corner = (v: THREE.Vector3) => v.clone().sub(m).multiplyScalar(INSET).add(m).normalize();
    const ca = corner(a);
    const cb = corner(b);
    const cc = corner(c);
    const out = [ca, cb, cc].map((v) => v.clone().multiplyScalar(R));
    const inn = [ca, cb, cc].map((v) => v.clone().multiplyScalar(R - T));

    const tris: THREE.Vector3[][] = [
      [out[0], out[1], out[2]],
      [inn[0], inn[2], inn[1]],
    ];
    for (let k = 0; k < 3; k++) {
      const k2 = (k + 1) % 3;
      tris.push([out[k], inn[k], out[k2]], [out[k2], inn[k], inn[k2]]);
    }
    for (const tri of tris) {
      for (const v of tri) {
        pos.push(v.x, v.y, v.z);
        center.push(m.x, m.y, m.z);
        rand.push(r);
        hit.push(h);
      }
    }
    for (let k = 0; k < 3; k++) {
      for (const v of [out[k], out[(k + 1) % 3]]) {
        const p = v.clone().multiplyScalar(1.002);
        lPos.push(p.x, p.y, p.z);
        lCenter.push(m.x, m.y, m.z);
        lRand.push(r);
        lHit.push(h);
      }
    }
  }

  const tiles = new THREE.BufferGeometry();
  tiles.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  tiles.setAttribute("aCenter", new THREE.Float32BufferAttribute(center, 3));
  tiles.setAttribute("aRand", new THREE.Float32BufferAttribute(rand, 1));
  tiles.setAttribute("aHit", new THREE.Float32BufferAttribute(hit, 1));
  tiles.computeVertexNormals();

  const lines = new THREE.BufferGeometry();
  lines.setAttribute("position", new THREE.Float32BufferAttribute(lPos, 3));
  lines.setAttribute("aCenter", new THREE.Float32BufferAttribute(lCenter, 3));
  lines.setAttribute("aRand", new THREE.Float32BufferAttribute(lRand, 1));
  lines.setAttribute("aHit", new THREE.Float32BufferAttribute(lHit, 1));

  return { tiles, lines, hitCount };
}

/** Four corner brackets in the XY plane, used to lock onto the patch */
function bracketGeometry(s: number, arm: number) {
  const p: number[] = [];
  for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
    const cx = x * s;
    const cy = y * s;
    p.push(cx, cy, 0, cx - x * arm, cy, 0, cx, cy, 0, cx, cy - y * arm, 0);
  }
  return new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(p, 3));
}

/** A curve that comes in from outside the sphere and lands on a point of the surface */
function approach(dir: THREE.Vector3, from: THREE.Vector3, land = 1.02) {
  const end = dir.clone().multiplyScalar(R * land);
  const near = dir.clone().multiplyScalar(R * 1.9).add(new THREE.Vector3(0, 0.35, 0));
  const mid = from.clone().lerp(near, 0.55).add(new THREE.Vector3(0, 0.6, 0));
  return new THREE.CatmullRomCurve3([from, mid, near, end]);
}

/** Builds the scene and returns a render function that takes scroll progress 0..1 */
export function createScene(canvas: HTMLCanvasElement, labelsEl: HTMLElement): ((p: number, now: number) => void) | null {
  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  } catch {
    return null;
  }
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
  camera.position.set(0, 2.6, 11);
  camera.lookAt(0, 0, 0);

  scene.add(new THREE.HemisphereLight(0xd6def5, 0x1a1f2b, 1.2));
  const key = new THREE.DirectionalLight(0xfff0dc, 2.8);
  key.position.set(-5, 6, 6);
  const rim = new THREE.DirectionalLight(0x9fb4ea, 2.4);
  rim.position.set(6, 2, -6);
  const fill = new THREE.DirectionalLight(0xe4e8f2, 0.6);
  fill.position.set(2, -3, 8);
  scene.add(key, rim, fill);

  const rig = new THREE.Group();
  const sphere = new THREE.Group();
  rig.add(sphere);
  scene.add(rig);

  const amber = new THREE.Color(COLOR.amber);
  const uniforms: Uniforms = {
    uScan: { value: 2 },
    uScanOn: { value: 0 },
    uExplode: { value: 0 },
    uLift: { value: 0 },
    uAssemble: { value: 0 },
    uMark: { value: 0 },
    uDim: { value: 0 },
    uAmber: { value: amber },
  };

  const { tiles, lines } = buildShell();

  // Tiles
  const tileMat = new THREE.MeshStandardMaterial({ color: COLOR.tile, roughness: 0.42, metalness: 0.3, flatShading: true });
  tileMat.onBeforeCompile = (shader) => {
    injectVertex(shader, uniforms);
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform float uMark;\nuniform float uDim;\nuniform vec3 uAmber;\nvarying float vScan;\nvarying float vHit;")
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
        diffuseColor.rgb *= 1.0 - 0.45 * uDim * (1.0 - vHit);
        diffuseColor.rgb = mix(diffuseColor.rgb, uAmber, vHit * uMark);
        diffuseColor.rgb += vec3(0.32, 0.35, 0.42) * vScan;`,
      )
      .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\ntotalEmissiveRadiance += uAmber * vHit * uMark * 0.22;");
  };
  sphere.add(new THREE.Mesh(tiles, tileMat));

  // Tile outlines, brighter where the scan passes
  const lineMat = new THREE.LineBasicMaterial({ color: COLOR.line, transparent: true, opacity: 1, depthWrite: false });
  lineMat.onBeforeCompile = (shader) => {
    injectVertex(shader, uniforms);
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform float uMark;\nuniform float uDim;\nuniform vec3 uAmber;\nvarying float vScan;\nvarying float vHit;")
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
        diffuseColor.rgb = mix(diffuseColor.rgb, uAmber, vHit * uMark);
        diffuseColor.a = (0.10 + 0.6 * vScan + vHit * uMark * 0.7) * (1.0 - 0.5 * uDim * (1.0 - vHit));`,
      );
  };
  sphere.add(new THREE.LineSegments(lines, lineMat));

  // Core, seen through the gaps when the shell opens
  const coreGeo = new THREE.IcosahedronGeometry(R * 0.74, 1);
  const coreMat = new THREE.MeshStandardMaterial({ color: COLOR.core, roughness: 0.8, metalness: 0.1, flatShading: true });
  const core = new THREE.Mesh(coreGeo, coreMat);
  const coreLines = new THREE.LineSegments(
    new THREE.EdgesGeometry(coreGeo),
    new THREE.LineBasicMaterial({ color: COLOR.line, transparent: true, opacity: 0.12 }),
  );
  sphere.add(core, coreLines);

  // The bug inside, revealed under the lifted patch
  const bugMat = new THREE.MeshStandardMaterial({ color: amber, emissive: amber, emissiveIntensity: 0.35, roughness: 0.35, metalness: 0.1, transparent: true });
  const bug = new THREE.Mesh(new THREE.OctahedronGeometry(0.16, 0), bugMat);
  bug.position.copy(HIT_DIR).multiplyScalar(R * 0.82);
  sphere.add(bug);

  // Scan ring that maps the surface
  const ringPts = Array.from({ length: 129 }, (_, i) => {
    const t = (i / 128) * Math.PI * 2;
    return new THREE.Vector3(Math.cos(t), 0, Math.sin(t));
  });
  const scanMat = new THREE.LineBasicMaterial({ color: COLOR.line, transparent: true, opacity: 0 });
  const scanRing = new THREE.Line(new THREE.BufferGeometry().setFromPoints(ringPts), scanMat);
  sphere.add(scanRing);

  // Probes, many requests that bounce off, and the one that lands
  let seed = 3;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const probes = Array.from({ length: 7 }, (_, i) => {
    const dir = new THREE.Vector3(rnd() - 0.3, rnd() * 0.9 - 0.2, rnd() * 0.8 + 0.2).normalize();
    const from = fromView(-0.6 + rnd() * 4, 2.4 + rnd() * 1.8, rnd() * 2.5);
    const curve = approach(dir, from, 1.04);
    const geo = new THREE.TubeGeometry(curve, 80, 0.006, 4, false);
    const mat = new THREE.MeshBasicMaterial({ color: COLOR.line, transparent: true, opacity: 0, depthWrite: false });
    const mesh = new THREE.Mesh(geo, mat);
    sphere.add(mesh);
    return { mesh, mat, count: geo.index!.count, delay: i * 0.012 };
  });

  const mainCurve = approach(HIT_DIR, fromView(0.6, 4.2, 2.4));
  const tracerGeo = new THREE.TubeGeometry(mainCurve, 200, 0.016, 6, false);
  const tracerMat = new THREE.MeshBasicMaterial({ color: amber, transparent: true });
  const tracer = new THREE.Mesh(tracerGeo, tracerMat);
  const tracerCount = tracerGeo.index!.count;
  const packet = new THREE.Mesh(new THREE.OctahedronGeometry(0.06, 0), tracerMat);
  sphere.add(tracer, packet);

  // Impact ripple and lock brackets, laid flat on the surface at the patch
  const facing = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), HIT_DIR);
  const rippleMat = new THREE.MeshBasicMaterial({ color: amber, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false });
  const ripple = new THREE.Mesh(new THREE.RingGeometry(0.2, 0.22, 64), rippleMat);
  ripple.quaternion.copy(facing);
  const lockMat = new THREE.LineBasicMaterial({ color: amber, transparent: true, opacity: 0 });
  const lock = new THREE.LineSegments(bracketGeometry(0.42, 0.12), lockMat);
  lock.quaternion.copy(facing);
  sphere.add(ripple, lock);

  // One label that follows the patch
  const label = document.createElement("div");
  label.className = "plate-label hit";
  label.innerHTML = "<b>idor</b>/billing/invoices/{id}/export";
  labelsEl.appendChild(label);

  let wide = true;
  const resize = () => {
    const w = innerWidth;
    const h = Math.max(innerHeight, MIN_H);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    wide = w > 960;
    camera.fov = wide ? 30 : 42;
    camera.updateProjectionMatrix();
  };
  addEventListener("resize", resize);
  resize();

  const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
  addEventListener(
    "pointermove",
    (e) => {
      pointer.tx = (e.clientX / innerWidth) * 2 - 1;
      pointer.ty = (e.clientY / innerHeight) * 2 - 1;
    },
    { passive: true },
  );

  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const start = performance.now();
  const tmp = new THREE.Vector3();
  const wrapPi = (a: number) => a - Math.PI * 2 * Math.round(a / (Math.PI * 2));
  let idle = 0.9;
  let lastNow = start;

  return (p, now) => {
    const dt = Math.min(now - lastNow, 64);
    lastNow = now;
    const assemble = reduce ? 1 : clamp((now - start) / 1800);

    // Sequence curves
    const scanT = smooth(0.15, 0.34, p);
    const scanOn = Math.sin(Math.PI * scanT);
    const probe = smooth(0.37, 0.47, p);
    const trace = smooth(0.42, 0.56, p);
    const impact = smooth(0.54, 0.62, p);
    const find = smooth(0.58, 0.7, p);
    const report = smooth(0.78, 0.92, p);
    const focus = smooth(0.34, 0.48, p);

    uniforms.uAssemble.value = assemble;
    uniforms.uScan.value = lerp(1.25, -1.25, scanT);
    uniforms.uScanOn.value = scanOn;
    uniforms.uExplode.value = 0.05 * smooth(0.15, 0.3, p) + find * 0.55 * (1 - report);
    uniforms.uLift.value = find * 0.75 * (1 - 0.6 * report);
    uniforms.uMark.value = smooth(0.56, 0.66, p);
    uniforms.uDim.value = find * (1 - 0.7 * report);

    // Scan ring follows the latitude being mapped
    const sy = uniforms.uScan.value as number;
    const sr = Math.sqrt(Math.max(0, 1 - sy * sy)) * (R + 0.14) + 0.02;
    scanRing.visible = scanOn > 0.001 && Math.abs(sy) < 1;
    scanRing.position.y = sy * R;
    scanRing.scale.setScalar(Math.max(sr, 0.001));
    scanMat.opacity = 0.8 * scanOn;

    // Probes fan in, then fade as the real request lands
    const probesOut = 1 - smooth(0.52, 0.6, p);
    for (const pr of probes) {
      const t = smooth(pr.delay, pr.delay + 0.75, probe);
      pr.mesh.geometry.setDrawRange(0, Math.floor(pr.count * t / 6) * 6);
      pr.mat.opacity = 0.28 * probesOut * (t > 0 ? 1 : 0);
      pr.mesh.visible = t > 0 && probesOut > 0;
    }

    const traceOut = 1 - smooth(0.74, 0.82, p);
    tracer.visible = packet.visible = trace > 0.001 && traceOut > 0.001;
    tracer.geometry.setDrawRange(0, Math.floor(tracerCount * trace / 6) * 6);
    tracerMat.opacity = traceOut * (1 - 0.5 * find);
    packet.position.copy(mainCurve.getPointAt(Math.min(trace, 0.999)));
    packet.rotation.set(trace * 8, trace * 12, 0);
    packet.visible = packet.visible && trace < 0.999;

    // Impact ripple at the patch
    ripple.visible = impact > 0 && impact < 1;
    ripple.position.copy(HIT_DIR).multiplyScalar(R + 0.02);
    ripple.scale.setScalar(1 + impact * 3);
    rippleMat.opacity = (1 - impact) * 0.9;

    // Lock on and reveal the bug
    const lockT = smooth(0.6, 0.7, p);
    const lift = uniforms.uLift.value as number;
    lock.visible = lockT > 0.001;
    lock.position.copy(HIT_DIR).multiplyScalar(R + lift + 0.06);
    lock.scale.setScalar(lerp(2.6, 1, lockT));
    lock.rotation.setFromQuaternion(facing);
    lock.rotateZ((1 - lockT) * 0.9);
    lockMat.opacity = lockT * (1 - 0.4 * report);
    bug.scale.setScalar(Math.max(find, 0.001) * (1 - 0.5 * report));
    bug.rotation.y = now * 0.0006;
    core.rotation.y = coreLines.rotation.y = now * 0.00008;

    // Rotation: slow drift until the request phase, then the patch turns to face the camera
    if (!reduce) idle += dt * 0.00012 * (1 - focus);
    const rel = wrapPi(idle - FACE_Y);
    rig.rotation.y = FACE_Y + rel * (1 - focus) + report * 0.35;
    if (!reduce) {
      pointer.x = lerp(pointer.x, pointer.tx, 0.05);
      pointer.y = lerp(pointer.y, pointer.ty, 0.05);
    }
    sphere.rotation.y = pointer.x * 0.12;
    sphere.rotation.x = 0.12 + pointer.y * 0.06 - focus * 0.1;

    if (wide) {
      rig.position.set(2.15, 0, 0);
      rig.scale.setScalar(lerp(0.92, 1.05, focus) * (1 - 0.08 * report));
    } else {
      rig.position.set(0, 1.55, 0);
      rig.scale.setScalar(0.72);
    }

    renderer.render(scene, camera);

    // Label next to the patch while it is open
    const show = lockT * (1 - smooth(0.76, 0.82, p));
    label.style.opacity = wide ? show.toFixed(3) : "0";
    if (wide && show > 0) {
      tmp.copy(HIT_DIR).multiplyScalar(R + lift + 0.1);
      sphere.localToWorld(tmp).project(camera);
      const w = innerWidth;
      const h = Math.max(innerHeight, MIN_H);
      const x = Math.min(((tmp.x + 1) / 2) * w + 120, w - label.offsetWidth - 24);
      const y = ((1 - tmp.y) / 2) * h - 96;
      label.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
    }
  };
}
