import * as T from "three";
import { createAthlete } from "./athlete.js";
import { createCourt } from "./model.js";

const { PI, cos, sin, max } = Math;
const ease = (a, b, t) => T.MathUtils.smoothstep(t, a, b);
const mix = T.MathUtils.lerp;
const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
function dial() {
  const g = new T.Group();
  const dot = (r, a) => V(cos(a) * r, 0, sin(a) * r);
  function lines(pts, c, opacity) {
    g.add(
      new T.LineSegments(
        new T.BufferGeometry().setFromPoints(pts),
        new T.LineBasicMaterial({ color: c, opacity, transparent: true, depthWrite: false }),
      ),
    );
  }
  const dots = [],
    circle = [],
    scale = [],
    active = [];
  for (let i = 0; i < 240; i++) {
    const a = (PI * i) / 120,
      b = (PI * (i + 1)) / 120;
    if (i % 2 === 0) dots.push(dot(0.72, a), dot(0.72, b));
    circle.push(dot(0.49, a), dot(0.49, b));
    if (i % 2 === 0) scale.push(dot(0.565, a), dot(i % 20 === 0 ? 0.68 : 0.595, a));
    if (i >= 130 && i < 188) active.push(dot(0.72, a), dot(0.72, b));
  }
  lines(dots, 0xffffff, 0.43);
  lines(circle, 0xffffff, 0.2);
  lines(scale, 0xffffff, 0.4);
  lines(active, 0xff5919, 0.95);
  g.position.y = -0.008;
  return g;
}

export function createScene(canvas) {
  const renderer = new T.WebGLRenderer({
    canvas,
    alpha: true,
    antialias: true,
    powerPreference: "high-performance",
  });
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(29, 1, 0.015, 75);
  const sun = new T.DirectionalLight(0xfff8ea, 1.95),
    rim = new T.DirectionalLight(0xffb172, 1.25);
  sun.position.set(-3, 6, 4);
  rim.position.set(3, 3, -3);
  scene.add(new T.HemisphereLight(0xfffaff, 0xb5a293, 1.25), sun, rim);
  const figure = createAthlete(T),
    court = createCourt(T),
    ticks = dial();
  scene.add(figure.root, court.root, ticks);
  const at = V(),
    pin = V(),
    eye = V();
  let w, h;
  function resize(width, height) {
    w = width;
    h = height;
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.75, 2400 / max(w, h)));
    renderer.setSize(w, h, false);
  }
  function frame({ q, phone, x, y, time, phase, role, rotation }) {
    const isShot = q < 3;
    figure.root.visible = ticks.visible = isShot;
    court.root.visible = !isShot;
    const aspect = w / h;
    let axis, level;
    if (isShot) {
      const from = 1 - ease(1.46, 1.99, q),
        go = ease(2.255, 2.725, q);
      const a = 0.53 - from * 1.62 + go * 1.89 + x * 0.46 + 0.04 * sin(time * 0.57);
      figure.pose(phase, time);
      ticks.rotation.y = -a + 0.14 * sin(time);
      const joint = phase < 0.275 ? "knee" : phase < 0.64 ? "elbow" : "wrist";
      pin.copy(figure.anchors[joint]);
      camera.fov = 29 + from * 8;
      const range = phone ? 12.75 : 8.1;
      const dist = mix(range, 0.82, from) * (1 + 0.75 * go);
      axis = mix(phone ? 0.495 : 0.54, 0.5, from) - go * (phone ? 0 : 0.23);
      level = (phone ? 0.415 : 0.452) - 0.14 * go + 0.055 * from;
      at.set(0.055, 1.088 + 0.16 * ease(0.44, 1, phase), -0.02).lerp(pin, from * 0.92);
      eye.set(sin(a) * dist, (0.115 + y * 0.1 + go * 0.34) * dist, cos(a) * dist).add(at);
    } else {
      const from = 1 - ease(3.34, 3.926, q),
        go = ease(4.1, 4.59, q);
      // Orbit over the painted key, drop below the horizontal plane of
      // the rim and match its position to the last photograph.
      const heading = 0.48 - from * 1.43 + rotation + x * 0.28 + 0.042 * sin(time * 0.69);
      const theta = heading + Math.atan2(sin(0.96 - heading), cos(0.96 - heading)) * go;
      const tilt = mix(0.65 + from * 0.56 - y * 0.2, -0.35, go);
      camera.fov = 29 - 5 * go;
      court.update(ease(3.43, 4.015, q), time, role);
      axis = mix(mix(phone ? 0.5 : 0.72, 0.5, from * 0.54), phone ? 0.5 : 0.343, go);
      level = mix((phone ? 0.304 : 0.463) + from * 0.45, phone ? 0.286 : 0.37, go);
      const width = phone ? 0.91 : 0.495;
      const range = max(phone ? 12.9 : 6.95, 3.08 / (2 * Math.tan((camera.fov * PI) / 360) * width * aspect));
      const dist = range * Math.pow((phone ? 0.347 : 0.154) / range, go * go) * (1 - 0.4 * from);
      at.set(-1.155 * (1 - (1 - go) ** 2), 0.305 - 0.27 * (1 - go) ** 2 + from * 0.16, 0);
      eye.set(sin(theta) * cos(tilt) * dist, sin(tilt) * dist, cos(theta) * cos(tilt) * dist).add(at);
    }
    camera.position.copy(eye);
    camera.up.set(0, 1, 0);
    camera.lookAt(at);
    camera.setViewOffset(w, h, (0.5 - axis) * w, (0.5 - level) * h, w, h);
    camera.updateMatrixWorld(true);
    renderer.render(scene, camera);
    if (isShot) {
      pin.project(camera);
      return [(1 + pin.x) * 0.5 * w, (1 - pin.y) * 0.5 * h];
    }
  }
  function dispose() {
    const disposed = new Set();
    scene.traverse((o) => {
      for (const asset of [o.geometry, o.material?.map, o.material]) {
        if (!asset || disposed.has(asset)) continue;
        disposed.add(asset);
        asset.dispose();
      }
    });
    renderer.dispose();
  }
  return { frame, resize, dispose };
}
