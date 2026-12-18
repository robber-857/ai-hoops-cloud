// Right-handed set shot. All positions are in metres, in the rig's own space.
export function createAthlete(T) {
  const root = new T.Group();
  root.name = "Movement study";
  const { sin, cos, PI, max, min, sqrt } = Math,
    tau = 2 * PI;
  const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
  const anchors = { wrist: V(), elbow: V(), knee: V(), ball: V() };
  const xyz = [],
    tex = [],
    data = [],
    faces = [],
    seams = [],
    palette = [],
    lengths = [];
  const skin = 0,
    fabric = 1,
    trim = 2,
    shoe = 3,
    dark = 4;
  function joint(length) {
    lengths.push(length);
    return palette.push(new T.Matrix4()) - 1;
  }
  // Build connected contour strips once. A vertex's bone index addresses the
  // transform palette, so even the fingertips share one animated draw call.
  function mesh(id, material, profile, cols = 24, grid = 14, fold = 0) {
    const len = lengths[id];
    const points = profile.map(([u, a, b = a, c = 0]) => [u * len, a, b, c]);
    const spline = (a, b, c, d, t) =>
      b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)));
    const rows = profile.length - 1,
      steps = cols <= 12 ? 1 : 3;
    for (let i = 0; i <= rows * steps; i++) {
      const k = min(rows - 1, Math.floor(i / steps)),
        t = i / steps - k;
      const [y, rx, rz, off] = points[k].map((v, n) =>
        spline(points[max(k - 1, 0)][n], v, points[k + 1][n], points[min(rows, k + 2)][n], t),
      );
      const start = xyz.length / 3;
      seams.push([start, start + cols]);
      for (let j = 0; j <= cols; j++) {
        const a = (tau * j) / cols;
        const d =
          fold * (0.52 * cos(12 * a + 7 * y) + 0.73 * sin(7 * a - 5 * y) + 0.27 * sin(19 * a + 2 * y));
        xyz.push(off + cos(a) * (rx + d), y, sin(a) * (rz + d));
        tex.push((j / cols) * grid, y * 32);
        data.push(id, material);
        if (!i || !j) continue;
        const q = start + j,
          l = q - cols - 1;
        faces.push(l - 1, q - 1, q, q, l, l - 1);
      }
    }
  }
  // The rib cage, loose jersey, collar and smooth unmarked head form.
  const spine = joint(0.56),
    neck = joint(0.163),
    head = joint(0.254);
  mesh(
    spine,
    fabric,
    [
      [-0.09, 0.134, 0.145],
      [0.03, 0.149, 0.169],
      [0.16, 0.126, 0.162],
      [0.195, 0.128, 0.155],
      [0.225, 0.14, 0.166],
      [0.28, 0.125, 0.159, -0.008],
      [0.305, 0.124, 0.156],
      [0.34, 0.131, 0.157],
      [0.51, 0.126, 0.168],
      [0.72, 0.144, 0.2],
      [0.82, 0.14, 0.214],
      [0.92, 0.126, 0.215],
      [0.983, 0.111, 0.186],
      [1.038, 0.09, 0.147],
      [1.06, 0.075, 0.083],
    ],
    48,
    32,
    0.0047,
  );
  mesh(
    spine,
    dark,
    [
      [0.092, 0.146, 0.172],
      [0.11, 0.147, 0.173],
      [0.176, 0.139, 0.167],
      [0.196, 0.137, 0.168],
    ],
    36,
    30,
    0.0038,
  );
  mesh(
    spine,
    fabric,
    [
      [-0.232, 0.051, 0.059, -0.018],
      [-0.183, 0.093, 0.121, -0.014],
      [-0.078, 0.134, 0.161, -0.013],
      [0.025, 0.143, 0.164, -0.007],
      [0.125, 0.138, 0.168],
    ],
    36,
    30,
    0.002,
  );
  mesh(
    spine,
    trim,
    [
      [0.18, 0.137, 0.171],
      [0.19, 0.137, 0.172],
    ],
    36,
  );
  mesh(
    neck,
    skin,
    [
      [-0.28, 0.093, 0.11],
      [0.1, 0.078, 0.081],
      [0.41, 0.064, 0.061],
      [0.73, 0.055, 0.06],
      [1, 0.064],
    ],
    24,
    14,
  );
  mesh(
    head,
    skin,
    [
      [0, 0.012, 0.02, 0.048],
      [0.045, 0.054, 0.054, 0.031],
      [0.128, 0.078, 0.068, 0.015],
      [0.32, 0.098, 0.083, 0.002],
      [0.56, 0.108, 0.088, -0.008],
      [0.718, 0.104, 0.082, -0.013],
      [0.86, 0.086, 0.066, -0.018],
      [0.96, 0.048, 0.041, -0.019],
      [1, 0, 0, -0.019],
    ],
    36,
    24,
  );

  function limbs() {
    const upper = joint(0.319),
      fore = joint(0.279),
      thigh = joint(0.47),
      shin = joint(0.455),
      foot = joint(0.128);
    mesh(upper, skin, [
      [-0.225, 0.003],
      [-0.193, 0.045],
      [-0.072, 0.076],
      [0.075, 0.082, 0.078],
      [0.198, 0.076, 0.073],
      [0.31, 0.063, 0.061],
      [0.515, 0.066, 0.058, 0.009],
      [0.67, 0.058, 0.055, 0.007],
      [0.845, 0.044, 0.047, -0.003],
      [1, 0.043, 0.044, -0.005],
      [1.1, 0.031],
      [1.14, 0],
    ]);
    mesh(fore, skin, [
      [-0.152, 0],
      [-0.095, 0.033],
      [0, 0.046],
      [0.2, 0.053, 0.047, -0.001],
      [0.35, 0.05, 0.046],
      [0.636, 0.036, 0.038],
      [0.95, 0.027, 0.031],
      [1.065, 0.022],
      [1.12, 0],
    ]);
    mesh(fore, dark, [
      [0.76, 0.035, 0.037],
      [0.795, 0.036, 0.038],
      [0.918, 0.032, 0.035],
      [0.929, 0.029, 0.034],
    ]);
    mesh(fore, trim, [
      [0.892, 0.033, 0.036],
      [0.909, 0.033, 0.036],
    ]);
    mesh(thigh, skin, [
      [-0.142, 0],
      [-0.106, 0.041],
      [-0.05, 0.061],
      [0.055, 0.066],
      [0.14, 0.065],
      [0.22, 0.076],
      [0.46, 0.092, 0.081],
      [0.75, 0.096, 0.091],
      [1, 0.097],
    ]);
    mesh(
      thigh,
      fabric,
      [
        [0.238, 0.09, 0.083],
        [0.242, 0.118, 0.107, -0.008],
        [0.257, 0.119, 0.108, -0.008],
        [0.49, 0.119, 0.106, -0.011],
        [0.65, 0.124, 0.107, -0.012],
        [0.86, 0.129, 0.101, -0.008],
        [1.03, 0.14, 0.093, -0.007],
        [1.14, 0.118, 0.082],
        [1.24, 0.063, 0.06],
        [1.26, 0],
      ],
      36,
      24,
      0.0067,
    );
    mesh(
      thigh,
      trim,
      [
        [0.27, 0.121, 0.109, -0.008],
        [0.281, 0.121, 0.109, -0.008],
      ],
      36,
      24,
      0.0067,
    );
    mesh(shin, skin, [
      [-0.06, 0.025],
      [0.076, 0.037],
      [0.23, 0.032, 0.033],
      [0.43, 0.044, 0.041, -0.01],
      [0.655, 0.062, 0.053, -0.018],
      [0.745, 0.064, 0.056, -0.015],
      [0.86, 0.055, 0.053, -0.009],
      [0.96, 0.053, 0.054],
      [1.04, 0.04],
      [1.12, 0],
    ]);
    mesh(
      shin,
      shoe,
      [
        [0.024, 0.039],
        [0.15, 0.039],
        [0.27, 0.041, 0.042, -0.006],
        [0.313, 0.043, 0.044, -0.007],
        [0.333, 0.042, 0.043, -0.007],
      ],
      24,
      20,
      0.001,
    );
    mesh(shin, dark, [
      [0.278, 0.043, 0.044, -0.006],
      [0.299, 0.044, 0.045, -0.006],
    ]);
    mesh(
      foot,
      dark,
      [
        [0, 0.115, 0.048, 0.071],
        [0.02, 0.144, 0.057, 0.081],
        [0.1, 0.155, 0.064, 0.084],
        [0.159, 0.156, 0.066, 0.084],
      ],
      32,
      20,
    );
    mesh(
      foot,
      shoe,
      [
        [0.14, 0.156, 0.065, 0.084],
        [0.264, 0.154, 0.066, 0.084],
        [0.388, 0.149, 0.064, 0.08],
        [0.489, 0.134, 0.062, 0.066],
        [0.55, 0.103, 0.059, 0.037],
        [0.74, 0.08, 0.054, 0.012],
        [0.915, 0.066, 0.053],
        [1, 0.056, 0.047, -0.009],
      ],
      32,
      22,
    );
    mesh(
      foot,
      trim,
      [
        [0.264, 0.156, 0.067, 0.084],
        [0.296, 0.155, 0.067, 0.084],
      ],
      32,
    );
    const palm = joint(0.09);
    mesh(
      palm,
      skin,
      [
        [-0.13, 0.024, 0.029],
        [0.08, 0.024, 0.033],
        [0.45, 0.021, 0.043],
        [0.92, 0.016, 0.044],
        [1.08, 0.01, 0.039],
      ],
      16,
      9,
    );
    const fingers = Array.from({ length: 5 }, () =>
      [0.051, 0.046].map((len, n) => {
        const bone = joint(len);
        mesh(
          bone,
          skin,
          [
            [-0.12, 0.008],
            [0, 0.0095],
            [0.68, 0.008],
            [1, 0.0075],
            [1.116, n ? 0 : 0.006],
          ],
          9,
          0,
        );
        return bone;
      }),
    );
    return { upper, fore, thigh, shin, foot, palm, fingers };
  }
  const right = limbs(),
    left = limbs();
  const geometry = new T.BufferGeometry();
  geometry.setAttribute("position", new T.Float32BufferAttribute(xyz, 3));
  geometry.setAttribute("uv", new T.Float32BufferAttribute(tex, 2));
  geometry.setAttribute("segment", new T.Float32BufferAttribute(data, 2));
  geometry.setIndex(faces);
  geometry.computeVertexNormals();
  const normals = geometry.attributes.normal;
  for (const [a, b] of seams) {
    const n = V().fromBufferAttribute(normals, a).add(V().fromBufferAttribute(normals, b)).normalize();
    for (const i of [a, b]) normals.setXYZ(i, n.x, n.y, n.z);
  }
  const uniform = { bones: { value: palette }, sweep: { value: 0 } };
  const suit = new T.ShaderMaterial({
    uniforms: uniform,
    side: T.DoubleSide,
    vertexShader: `
      attribute vec2 segment;
      uniform mat4 bones[${palette.length}];
      varying vec3 normalV,positionV;
      varying vec2 grid;
      varying float ink,height;
      void main(){
        mat4 m=bones[int(segment.x+.5)];
        vec4 p=m*vec4(position,1.);
        height=p.y;
        vec4 mv=modelViewMatrix*p;
        normalV=normalMatrix*mat3(m)*normal;
        positionV=-mv.xyz;
        gl_Position=projectionMatrix*mv;
        grid=uv; ink=segment.y;
      }`,
    fragmentShader: `
      varying vec3 normalV,positionV;
      varying vec2 grid;
      varying float ink,height;
      uniform float sweep;
      void main(){
        vec3 n=normalize(normalV),view=normalize(positionV);
        float facing=abs(dot(n,view));
        float edge=pow(1.-facing,2.8);
        vec3 light=normalize(vec3(-.68,.9,.48));
        float key=dot(light,n);
        float shine=pow(max(0.,dot(n,normalize(view+light))),18.);
        float kicker=pow(max(0.,dot(n,normalize(vec3(1.,.28,.02)))),5.);
        vec2 w=max(fwidth(grid),vec2(.002)),d=abs(fract(grid-.5)-.5);
        vec2 lines=(1.-smoothstep(.012+w*.08,.024+w*.74,d))*(1.-smoothstep(.48,1.25,w));
        float wire=grid.x>0.?max(lines.x,lines.y):0.;
        vec3 ice=vec3(.855,.925,1.);
        vec3 ember=vec3(1.,.094,.009);
        float base=.02+.23*pow(max(0.,key),1.8)+shine*.56;
        if(ink>.5)base*=.24;
        if(ink>2.5)base=ink<3.5?base*2.1+.14:.015;
        vec3 rgb=ice*(base+edge*.88+wire*(.18+key*.08));
        rgb+=kicker*(ember*.39+vec3(.044));
        if(ink>1.5&&ink<2.5)rgb=ember;
        float scan=exp(-abs(height-sweep)*25.);
        rgb+=ice*scan*(.18+.4*wire);
        gl_FragColor=vec4(rgb,1.);
        #include <colorspace_fragment>
      }`,
  });
  const body = new T.Mesh(geometry, suit);
  body.frustumCulled = false;
  root.add(body);
  // Analytic wraparound rubber channels, filtered in screen space.
  const ball = new T.Mesh(
    new T.SphereGeometry(0.12, 40, 32),
    new T.ShaderMaterial({
      vertexShader: `
      varying vec3 p,n;
      void main(){
        p=normal;
        n=normalMatrix*normal;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
      fragmentShader: `
      varying vec3 p,n;
      void main(){
        vec3 d=normalize(p),N=normalize(n);
        float arc=abs(d.y)-.42-.64*d.x*d.x;
        float line=min(min(abs(d.y),abs(d.z)),abs(arc));
        float width=max(.002,.72*fwidth(line));
        float c=smoothstep(.027-width,.027+width,line);
        float diffuse=dot(N,normalize(vec3(-.55,.81,.6)));
        vec3 rgb=mix(vec3(.23,.021,.001),vec3(1.19,.24,.019),smoothstep(-.145,1.,diffuse));
        float grip=fract(sin(dot(floor(d*110.),vec3(1.7,12.65,42.61)))*519.26);
        rgb*=.91+.14*grip;
        rgb=mix(vec3(.012),rgb,c)+.29*pow(max(0.,dot(N,normalize(vec3(-.32,.41,.95)))),25.);
        rgb+=vec3(.6,.135,.029)*pow(1.-abs(N.z),3.);
        gl_FragColor=vec4(rgb,1.);
        #include <colorspace_fragment>
      }`,
    }),
  );
  root.add(ball);
  const layer = (size, color, opacity, sticks = false) => {
    const m = new T.MeshBasicMaterial({
      color,
      transparent: true,
      opacity,
      depthTest: false,
      depthWrite: false,
    });
    const g = sticks ? new T.CylinderGeometry(size, size, 1, 6) : new T.SphereGeometry(size, 14, 10);
    const batch = new T.InstancedMesh(g, m, sticks ? 5 : 6);
    batch.frustumCulled = false;
    batch.renderOrder = sticks ? 10 : 11 + (size < 0.01 ? 2 : size < 0.03 ? 1 : 0);
    root.add(batch);
    return batch;
  };
  const links = layer(0.0025, 0xff6529, 0.96, true),
    spots = [layer(0.039, 0xff4b0a, 0.21), layer(0.02, 0xff5614, 1), layer(0.008, 0xfffdfa, 1)];
  const X = V(),
    Y = V(),
    Z = V(),
    up = V(0, 1, 0),
    side = V(0, 0, 1);
  function align(id, a, b, ref = side) {
    Y.subVectors(b, a);
    X.crossVectors(Y, ref).normalize();
    Z.crossVectors(X, Y).normalize();
    palette[id].makeBasis(X, Y.divideScalar(lengths[id]), Z).setPosition(a);
  }
  // Triangle solution for a two-link limb. 'toward' picks the bend plane.
  function solve(a, b, l1, l2, toward) {
    const dir = b.clone().sub(a),
      len = min(dir.length(), l1 + l2 - 0.0001);
    dir.normalize();
    const s = (l1 * l1 + len * len - l2 * l2) / (2 * len);
    const h = sqrt(max(0, l1 * l1 - s * s));
    toward.addScaledVector(dir, -toward.dot(dir)).normalize();
    return a.clone().addScaledVector(dir, s).addScaledVector(toward, h);
  }
  const matrix = new T.Matrix4(),
    rotation = new T.Quaternion(),
    one = V(1, 1, 1);
  function mark(joints) {
    joints.forEach((point, i) => {
      matrix.makeTranslation(point.x, point.y, point.z);
      for (const set of spots) set.setMatrixAt(i, matrix);
      if (i === 0) return;
      const prev = joints[i - 1];
      Y.subVectors(point, prev);
      one.y = Y.length();
      rotation.setFromUnitVectors(up, Y.normalize());
      links.setMatrixAt(i - 1, matrix.compose(X.lerpVectors(point, prev, 0.5), rotation, one));
    });
    for (const set of [...spots, links]) set.instanceMatrix.needsUpdate = true;
  }
  const ramp = (a, b, t) => T.MathUtils.smoothstep(t, a, b);
  const launch = V();
  function pose(t, time = 0) {
    const lift = ramp(0.03, 0.79, t),
      gather = ramp(0, 0.43, t),
      shoot = ramp(0.39, 0.803, t);
    const reach = ramp(0.49, 0.825, t),
      flick = ramp(0.742, 0.95, t);
    const heel = 0.42 * reach,
      lean = 0.39 * (1 - lift) - 0.007 * lift;
    const hip = V(-0.128 * (1 - lift), 0.759 + 0.217 * lift + 0.096 * reach);
    const chest = hip.clone().add(V(0.56 * sin(lean), 0.56 * cos(lean), 0));
    align(spine, hip, chest);
    const throat = chest.clone().add(V(0.042 + 0.041 * (1 - lift), 0.148, 0));
    align(neck, chest, throat);
    const chin = throat.clone().add(V(0.027, -0.066, 0));
    align(head, chin, chin.clone().add(V(-0.013 - 0.04 * lift, 0.251, 0)));
    const arm = right;
    const shoulder = chest.clone().add(V(0, 0, 0.201));
    const angle = -0.995 + gather * 1.025 + shoot * 0.958;
    const angle2 = 0.984 + gather * 0.769 - shoot * 0.562;
    const elbow = anchors.elbow.copy(shoulder).add(V(0.314 * cos(angle), 0.314 * sin(angle), -0.05));
    const wrist = anchors.wrist.copy(elbow).add(V(0.269 * cos(angle2), 0.269 * sin(angle2), -0.074));
    align(arm.upper, shoulder, elbow);
    align(arm.fore, elbow, wrist);
    const curl = 0.348 + 0.512 * reach + 2.44 * flick;
    const reachLength = 0.154 + 0.004 * ramp(0.66, 0.752, t);
    const sphere = wrist.clone().add(V(sin(curl) * reachLength, cos(curl) * reachLength, -0.012));
    const release = t - 0.72;
    const centre = anchors.ball.copy(sphere);
    if (release > 0) {
      centre.copy(launch);
      centre.x += 1.34 * release;
      centre.y += 1.2 * release - 2.02 * release * release;
    }
    ball.position.copy(centre);
    ball.rotation.set(0.47, -0.9, 0.47 + 0.25 * t + max(0, release) * 6.2);
    const support = chest.clone().add(V(0, 0, -0.201));
    const guide = centre
      .clone()
      .add(V(-0.083, -0.061, -0.137))
      .lerp(wrist.clone().add(V(-0.036, -0.178, -0.299)), ramp(0.616, 0.85, t));
    const delta = guide.clone().sub(support).clampLength(0.166, 0.594);
    guide.copy(support).add(delta);
    const guideElbow = solve(support, guide, 0.319, 0.279, V(-0.036, -1, -0.72));
    align(left.upper, support, guideElbow);
    align(left.fore, guideElbow, guide);
    // Each finger wraps around the leather. After separation the shooting
    // hand continues to flex, independently of the ball's free flight.
    for (const main of [true, false]) {
      const part = main ? right : left;
      const origin = main ? wrist : guide;
      const ref = main ? side : V(1, 0, -0.3);
      const at = (u, d) => {
        if (!main)
          return guide.clone().add(V(0.049 * u + 0.027 * d, 0.078 * u, 0.009 - 0.012 * d + 0.009 * u * u));
        const a = curl + 0.64 * u;
        return wrist
          .clone()
          .add(V(0.154 * sin(curl) - 0.133 * sin(a), 0.154 * cos(curl) - 0.133 * cos(a), 0.045 * d));
      };
      align(part.palm, origin, at(1, 0), ref);
      part.fingers.forEach(([a, b], i) => {
        const radius = [0.67, 1, 1.078, 0.97, 0.757][i],
          spread = (i - 2) / 2;
        const p = at(i === 0 ? 0.42 : 0.9, spread * 0.78);
        const q = at((i === 0 ? 0.55 : 0.93) + radius * 0.53, spread);
        const r = at((i === 0 ? 0.63 : 0.93) + radius, spread * 1.24);
        align(a, p, q, ref);
        align(b, q, r, ref);
      });
      const sign = main ? 1 : -1;
      const seat = hip.clone().add(V(0, 0, sign * 0.093));
      const slope = heel * (main ? 0.97 : 1.12);
      const sole = V(0.076 * sign + 0.189 * (1 - cos(slope)), 0.189 * sin(slope), sign * 0.17);
      const axis = V(sin(slope), cos(slope), 0);
      const ankle = sole.clone().addScaledVector(axis, 0.092);
      align(part.foot, sole, sole.clone().addScaledVector(axis, 0.128));
      const knee = solve(ankle, seat, 0.455, 0.47, V(1, 0, 0.064 * sign));
      align(part.thigh, knee, seat);
      align(part.shin, ankle, knee);
      if (main) {
        anchors.knee.copy(knee);
        mark([ankle, knee, seat, shoulder, elbow, wrist]);
      }
    }
    uniform.sweep.value = 2.55 - ((time * 0.45) % 3);
  }
  // Cache the actual release point, allowing deterministic reverse scrubbing.
  pose(0.72);
  launch.copy(anchors.ball);
  pose(0.43);
  return { root, pose, anchors };
}
