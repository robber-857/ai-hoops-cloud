// Dimensions use a decametre as the scene unit. +Y is up, +Z is the near sideline.
export function createCourt(T) {
  const root = new T.Group();
  const pi = Math.PI,
    tau = pi * 2,
    { sin, cos } = Math;
  const ease = (lo, hi, x) => T.MathUtils.smoothstep(x, lo, hi);
  const vec = (x, y, z) => new T.Vector3(x, y, z);
  const group = (parent = root) => {
    const g = new T.Group();
    parent.add(g);
    return g;
  };
  function mesh(parent, geo, mat) {
    const m = new T.Mesh(geo, mat);
    parent.add(m);
    return m;
  }
  const flat = (w, h) => new T.PlaneGeometry(w, h).rotateX(-pi / 2);
  const graphite = 0x191a1b,
    silver = 0xd6d8d9,
    ember = 0xff480b,
    bone = 0xfff3dd;
  const enamel = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.44, metalness: 0.16 });
  // Batch small metalwork, rim, cables and plinth details by moving part.
  function batch() {
    const p = [],
      n = [],
      c = [];
    function put(g, col, x = 0, y = 0, z = 0) {
      const rgb = new T.Color(col),
        a = g.attributes,
        ids = g.index;
      for (let i = 0, count = ids ? ids.count : a.position.count; i < count; i++) {
        const j = ids ? ids.getX(i) : i;
        p.push(a.position.getX(j) + x, a.position.getY(j) + y, a.position.getZ(j) + z);
        n.push(a.normal.getX(j), a.normal.getY(j), a.normal.getZ(j));
        c.push(rgb.r, rgb.g, rgb.b);
      }
    }
    function box(w, h, d, x, y, z, col) {
      put(new T.BoxGeometry(w, h, d), col, x, y, z);
    }
    function rod(a, b, r, col, sides = 7) {
      const v = b.clone().sub(a),
        mid = a.clone().lerp(b, 0.5);
      const g = new T.CylinderGeometry(r, r, v.length(), sides, 1, true);
      g.applyQuaternion(new T.Quaternion().setFromUnitVectors(vec(0, 1, 0), v.normalize()));
      put(g, col, mid.x, mid.y, mid.z);
    }
    function build() {
      const g = new T.BufferGeometry();
      for (const [name, arr] of [
        ["position", p],
        ["normal", n],
        ["color", c],
      ])
        g.setAttribute(name, new T.Float32BufferAttribute(arr, 3));
      return g;
    }
    return { put, box, rod, build };
  }
  function texture(w, h, paint) {
    const surface = document.createElement("canvas");
    surface.width = w;
    surface.height = h;
    paint(surface.getContext("2d"), w, h);
    const map = new T.CanvasTexture(surface);
    map.colorSpace = T.SRGBColorSpace;
    map.anisotropy = 4;
    return map;
  }
  function drawFloor(ctx, w, h) {
    let seed = 3572;
    const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
    // Use a seeded parquet pattern so every visit (and poster) shows the same boards.
    ctx.fillStyle = "#7e2f15";
    ctx.fillRect(0, 0, w, h);
    const bh = h / 55;
    for (let row = 0; row < 55; row++) {
      const y = row * bh;
      for (let x = -rand() * 280; x < w;) {
        const width = 136 + rand() * 215;
        ctx.fillStyle = "hsl(" + (15 + rand() * 5) + " 86% " + (47 + rand() * 10) + "%)";
        ctx.fillRect(x, y, width - 0.6, bh - 0.45);
        ctx.fillStyle = "rgba(255,230,166,.42)";
        ctx.fillRect(x, y, width, 0.7);
        const bend = rand() * 3 - 1.5;
        for (let j = 0; j < 12; j++) {
          const sy = y + rand() * bh,
            sx = x + width * rand() * 0.45,
            span = width * (0.1 + rand() * 0.42);
          ctx.strokeStyle = rand() < 0.58 ? "rgba(104,26,4,.17)" : "rgba(255,232,181,.2)";
          ctx.lineWidth = 0.4 + rand();
          ctx.beginPath();
          ctx.moveTo(sx, sy);
          ctx.quadraticCurveTo(sx + span * 0.6, sy + bend, sx + span, sy);
          ctx.stroke();
        }
        x += width;
      }
    }
    ctx.translate(w / 2, h / 2);
    ctx.scale(w / 2.8, h / 1.5);
    const rect = (x, z, a, b, color) => {
      ctx.fillStyle = color;
      ctx.fillRect(x, z, a, b);
    };
    function arc(x, z, r, a = 0, b = tau, fill) {
      ctx.beginPath();
      ctx.arc(x, z, r, a, b);
      if (fill) {
        ctx.fillStyle = fill;
        ctx.fill();
      }
      ctx.stroke();
    }
    const line = (x, z, u, v) => {
      ctx.beginPath();
      ctx.moveTo(x, z);
      ctx.lineTo(u, v);
      ctx.stroke();
    };
    const ink = "#fff0d3";
    rect(-1.4, -0.75, 2.8, 0.055, "#ae2a0c");
    rect(-1.4, 0.695, 2.8, 0.055, "#ae2a0c");
    rect(-1.4, -0.7, 0.09, 1.4, "#a6250b");
    rect(1.31, -0.7, 0.09, 1.4, "#a6250b");
    ctx.lineWidth = 0.009;
    ctx.strokeStyle = ink;
    ctx.strokeRect(-1.31, -0.695, 2.62, 1.39);
    line(0, -0.695, 0, 0.695);
    arc(0, 0, 0.176, 0, tau, "#a92d0c");
    ctx.save();
    ctx.transform(1, 0, -0.18, 1, 0, 0);
    ctx.fillStyle = ink;
    ctx.font = "900 100px Arial, sans-serif";
    ctx.textAlign = "center";
    ctx.scale(0.00086, 0.00112);
    ctx.fillText("APEX", 0, 34);
    ctx.restore();
    for (const side of [-1, 1]) {
      ctx.save();
      ctx.scale(side, 1);
      rect(0.765, -0.23, 0.54, 0.46, "rgba(150,27,6,.54)");
      ctx.lineWidth = 0.009;
      ctx.strokeRect(0.765, -0.23, 0.545, 0.46);
      arc(0.765, 0, 0.17, pi / 2, pi * 1.5);
      ctx.setLineDash([0.031, 0.024]);
      ctx.lineWidth = 0.006;
      arc(0.765, 0, 0.17, -pi / 2, pi / 2);
      ctx.setLineDash([]);
      ctx.lineWidth = 0.009;
      const d = 0.199,
        a = Math.acos(d / 0.632),
        b = Math.sqrt(0.632 ** 2 - d ** 2);
      arc(1.155, 0, 0.632, pi - a, pi + a);
      line(1.31, -b, 1.155 - d, -b);
      line(1.31, b, 1.155 - d, b);
      arc(1.155, 0, 0.119, pi / 2, pi * 1.5);
      for (const s of [-1, 1]) {
        line(1.155, 0.119 * s, 1.206, 0.119 * s);
        for (const x of [0.82, 0.94, 1.06, 1.135]) line(x, s * 0.231, x, s * 0.257);
        line(0.487, s * 0.695, 0.487, s * 0.653);
      }
      ctx.restore();
    }
    // Five-player set. Shorter chalk runs keep labels clear when switching roles.
    for (const [x, z, mx, mz, u, v] of [
      [-0.89, -0.27, -0.705, -0.51, -0.38, -0.47],
      [-0.475, 0.3, -0.235, 0.48, 0.08, 0.28],
      [0.13, -0.274, 0.35, -0.46, 0.72, -0.495],
      [0.67, 0.25, 0.94, 0.17, 0.99, -0.1],
    ]) {
      ctx.strokeStyle = ctx.fillStyle = "rgba(255,246,220,.88)";
      ctx.lineWidth = 0.009;
      ctx.setLineDash([0.023, 0.023]);
      ctx.beginPath();
      ctx.moveTo(x, z);
      ctx.quadraticCurveTo(mx, mz, u, v);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.save();
      ctx.translate(u, v);
      ctx.rotate(Math.atan2(v - mz, u - mx));
      ctx.beginPath();
      ctx.moveTo(0.021, 0);
      ctx.lineTo(-0.037, -0.024);
      ctx.lineTo(-0.037, 0.024);
      ctx.fill();
      ctx.restore();
    }
    const varnish = ctx.createLinearGradient(-1.1, -0.6, 0.77, 0.76);
    for (const [k, col] of [
      [0, "#6315003b"],
      [0.12, "#fffbeb2b"],
      [0.24, "#ffeeae07"],
      [0.58, "#ffbd8400"],
      [0.89, "#fff7de38"],
      [1, "#71220011"],
    ])
      varnish.addColorStop(k, col);
    rect(-1.4, -0.75, 2.8, 1.5, varnish);
  }
  const base = group(),
    core = group(),
    deck = group();
  const plinth = batch(),
    mid = batch(),
    trim = batch();
  plinth.box(2.73, 0.039, 1.43, 0, -0.076, 0, 0x0f1011);
  plinth.box(2.787, 0.012, 1.487, 0, -0.061, 0, 0x36383c);
  mid.box(2.752, 0.022, 1.452, 0, -0.045, 0, graphite);
  mid.box(2.781, 0.007, 1.481, 0, -0.039, 0, ember);
  trim.box(2.8, 0.03, 1.5, 0, -0.016, 0, 0x242425);
  for (const side of [-1, 1]) {
    for (const x of [-1.344, -0.032, 0.032, 1.344])
      trim.box(0.012, 0.013, 0.002, x, -0.017, side * 0.75, silver);
    trim.box(2.8, 0.005, 0.002, 0, -0.003, side * 0.75, 0xbe3b09);
    trim.box(0.002, 0.005, 1.5, side * 1.4, -0.003, 0, 0xbe3b09);
    for (let j = 0; j < 12; j++)
      plinth.box(0.008, 0.009, 0.002, side * (1.143 + j * 0.015), -0.062, 0.744, 0x101010);
  }
  mesh(base, plinth.build(), enamel);
  mesh(core, mid.build(), enamel);
  mesh(deck, trim.build(), enamel);
  const maple = texture(2048, 1098, drawFloor);
  mesh(
    deck,
    flat(2.8, 1.5),
    new T.MeshStandardMaterial({
      map: maple,
      roughness: 0.47,
      metalness: 0.03,
      emissiveMap: maple,
      emissive: 0x434343,
    }),
  );

  const arch = batch(),
    { box, rod, put } = arch;
  box(0.071, 0.026, 0.14, 1.354, 0.014, 0, graphite);
  box(0.057, 0.147, 0.096, 1.36, 0.094, 0, 0x2c2c2f);
  box(0.051, 0.007, 0.09, 1.36, 0.171, 0, ember);
  for (const side of [-1, 1]) {
    const z = side * 0.03;
    rod(vec(1.36, 0.145, z), vec(1.31, 0.319, z), 0.008, graphite);
    rod(vec(1.36, 0.065, z), vec(1.256, 0.31, z), 0.004, silver);
    rod(vec(1.31, 0.319, z), vec(1.208, 0.319, z), 0.008, graphite);
    rod(vec(1.274, 0.317, z), vec(1.207, 0.368, z * 2.4), 0.003, graphite);
    box(0.007, 0.125, 0.004, 1.205, 0.332, side * 0.093, silver);
    box(0.002, 0.05, 0.003, 1.201, 0.332, side * 0.032, bone);
    box(0.012, 0.104, 0.012, 1.332, 0.075, side * 0.042, ember);
    for (const x of [1.332, 1.375])
      put(new T.CylinderGeometry(0.005, 0.005, 0.004, 8), silver, x, 0.029, side * 0.058);
  }
  box(0.009, 0.008, 0.188, 1.205, 0.395, 0, silver);
  box(0.012, 0.011, 0.19, 1.205, 0.271, 0, graphite);
  for (const y of [0.307, 0.356]) box(0.002, 0.003, 0.066, 1.201, y, 0, bone);
  box(0.02, 0.012, 0.029, 1.195, 0.303, 0, ember);
  put(new T.TorusGeometry(0.031, 0.0035, 7, 36).rotateX(pi / 2), ember, 1.155, 0.305, 0);
  // Two interlaced sets of tapered cords share knots at each ring.
  const radii = [0.031, 0.026, 0.019, 0.015, 0.017];
  const knot = (j, k) =>
    vec(1.155 + cos((j * tau) / 12) * radii[k], 0.303 - 0.014 * k, sin((j * tau) / 12) * radii[k]);
  for (let j = 0; j < 12; j++)
    for (const s of [-0.5, 0.5])
      for (let k = 0; k < 4; k++) {
        rod(knot(j + k * s, k), knot(j + (k + 1) * s, k + 1), 0.0011, bone, 4);
      }
  const archGeo = arch.build(),
    pane = new T.BoxGeometry(0.003, 0.12, 0.186);
  const glass = new T.MeshPhongMaterial({
    color: 0xd5f2ff,
    transparent: true,
    opacity: 0.31,
    shininess: 100,
    depthWrite: false,
  });
  const baskets = [-1, 1].map((side) => {
    const fixture = group(deck);
    mesh(fixture, archGeo, enamel);
    mesh(fixture, pane, glass).position.set(1.205, 0.332, 0);
    if (side < 0) fixture.rotation.y = pi;
    return fixture;
  });
  const shadow = texture(128, 128, (c) => {
    const g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
    for (const [k, v] of [
      [0, 1],
      [0.25, 0.92],
      [0.48, 0.51],
      [0.7, 0.19],
      [1, 0],
    ])
      g.addColorStop(k, "rgba(0,0,0," + v + ")");
    c.fillStyle = g;
    c.fillRect(0, 0, 128, 128);
  });
  const shade = (x, z, w, h, alpha) => {
    const s = mesh(
      deck,
      flat(w, h),
      new T.MeshBasicMaterial({ transparent: true, map: shadow, opacity: alpha, depthWrite: false }),
    );
    s.position.set(x, 0.001, z);
    return s;
  };
  const contacts = [-1, 1].map((s) => shade(1.273 * s, 0.045, 0.25, 0.32, 0.52));
  const foot = shade(0, 0.06, 4.05, 2.6, 0.93);
  foot.position.y = -0.117;
  const disc = batch();
  function tier(y, height, r1, r2, col) {
    disc.put(new T.CylinderGeometry(r2, r1, height, 44), col, 0, y + height / 2, 0);
  }
  tier(0, 0.009, 0.081, 0.084, graphite);
  tier(0.009, 0.011, 0.084, 0.084, 0xa29b90);
  tier(0.02, 0.008, 0.084, 0.083, graphite);
  tier(0.028, 0.031, 0.083, 0.083, bone);
  tier(0.059, 0.009, 0.083, 0.074, bone);
  const pieceGeo = disc.build(),
    cap = new T.CircleGeometry(0.074, 44).rotateX(-pi / 2);
  const pieces = [
    [-0.919, -0.26],
    [-0.487, 0.3],
    [0.12, -0.28],
    [0.62, 0.286],
    [0.85, -0.29],
  ].map(([x, z], j) => {
    const marker = group(deck);
    const print = texture(192, 192, (c) => {
      c.fillStyle = "#fff3dd";
      c.fillRect(0, 0, 192, 192);
      c.strokeStyle = "#4b3e32";
      c.lineWidth = 2;
      c.beginPath();
      c.arc(96, 96, 87, 0, tau);
      c.stroke();
      c.font = "900 135px Arial, sans-serif";
      c.fillStyle = "#171718";
      c.textAlign = "center";
      c.fillText(String(j + 1), 96, 144);
    });
    mesh(marker, pieceGeo, enamel);
    mesh(
      marker,
      cap,
      new T.MeshStandardMaterial({ map: print, roughness: 0.41, metalness: 0.085 }),
    ).position.y = 0.0685;
    return { x, z, marker, spot: shade(x, z, 0.37, 0.32, 0.82) };
  });
  function update(t, time, role = 0) {
    const gap = 1 - ease(0, 0.82, t);
    base.position.y = -0.39 * gap;
    core.position.y = -0.14 * gap;
    deck.position.y = 0.1 * gap;
    base.rotation.y = 0.17 * gap;
    core.rotation.y = 0.063 * gap;
    foot.position.y = -0.117 - 0.5 * gap;
    baskets.forEach((g, i) => {
      const progress = ease(0.14 + i * 0.07, 0.8 + i * 0.07, t);
      g.position.y = 0.54 * (1 - progress);
      contacts[i].material.opacity = progress * 0.61;
    });
    pieces.forEach(({ x, z, spot, marker }, j) => {
      const drop = 1 - ease(0.34 + j * 0.039, 0.84 + j * 0.04, t);
      const phase = j * 2.15,
        emphasis = Math.max(0, 1 - Math.abs(role - 1));
      const dx = 0.078 * (sin(role * 2.27 + phase) - sin(phase)),
        dz = 0.085 * (cos(phase + role * 1.95) - cos(phase));
      const lift = j === 2 ? emphasis * (0.044 + 0.007 * sin(time * 2)) : 0;
      marker.position.set(
        x + dx + 0.18 * drop * cos(phase),
        (0.76 + 0.14 * j) * drop + lift,
        z + dz + 0.14 * drop * sin(phase),
      );
      marker.rotation.set(0.45 * drop * sin(phase), 0.44 + drop * 1.4, -0.61 * drop * cos(phase));
      spot.position.set(x + dx + 0.024, 0.0016, z + dz + 0.025);
      spot.material.opacity = 0.86 * Math.max(0, 1 - drop * 3 - lift * 7);
    });
  }
  update(1, 0);
  return { root, update };
}
