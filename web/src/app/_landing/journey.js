const min = Math.min,
  max = Math.max,
  mix = (a, b, t) => a + t * (b - a);
export const clip = (n) => min(1, max(0, n));
export function step(lo, hi, t) {
  const f = clip((t - lo) / (hi - lo));
  return f * f * (3 - 2 * f);
}
function place(el, transform, opacity = 1) {
  el.style.transform = transform;
  el.style.opacity = clip(opacity);
}
const rise = (v, z = 1, a = 0) => "translate3d(0," + v + "vh,0) rotate(" + a + "deg) scale(" + z + ")";
function headline(nodes, from, to, center = true) {
  place(
    nodes[0],
    (center ? "translateY(-50%) " : "") + rise(40 * from - 52 * to, mix(1 - 0.14 * from, 1.08, to)),
    1 - from - to,
  );
  for (let i = 1; i < nodes.length; i++) {
    const weight = (i - 1) / nodes.length;
    place(nodes[i], rise(20 * weight * (from + to)), 1 - clip((from + to) * (1 + weight * 0.65)));
  }
}
export function visuals(root, wake, signal) {
  const $ = (q) => root.querySelector(q),
    all = (q) => [...root.querySelectorAll(q)];
  function getText(name) {
    const el = $(name);
    return [el, ...el.querySelectorAll(".kicker,.big>*,p,.roles,.primary,.asks")];
  }

  const hero = $(".start"),
    arena = $(".arena"),
    jump = $(".jump"),
    guide = $(".traces"),
    intro = getText(".intro");
  const library = $(".library"),
    orange = $(".orange"),
    print = $(".print"),
    legend = $(".drill-legend"),
    cards = all(".poster");
  const lab = $(".lab"),
    title = getText(".lab-title"),
    grid = $(".lab-grid"),
    reticle = $(".reticle"),
    line = $(".scanline"),
    note = $(".focus-note"),
    transport = $(".transport");
  const review = $(".review"),
    reviewTitle = getText(".review-title"),
    pages = $(".pages"),
    [folder, under, sheet] = all(".report"),
    coach = $(".feedback-float"),
    graph = $(".evo"),
    paper = $(".paper");
  const team = $(".team"),
    teamTitle = getText(".team-title"),
    turn = $(".court-turn");
  const finish = $(".finish"),
    finishTitle = getText(".finish-title"),
    basket = $(".basket"),
    by = $(".by");
  const visual = $(".visual"),
    canvas = $("#world"),
    poster = $(".standin"),
    leader = $(".leader"),
    path = leader.querySelector("path"),
    spot = leader.querySelector("circle");
  const screens = [hero, library, lab, review, team, finish];
  const finder = $(".finder"),
    clock = $(".timecode"),
    tag = $(".capture em");
  const stills = ["load", "set", "release", "court"].map((name) => "/in-focus/" + name + ".webp");
  let world = null,
    width = 0,
    height = 0,
    lost = false;
  let seed = 4321;
  const random = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  const dust = Array.from({ length: 198 }, () => [random(), random(), random(), random()]);
  const specks = $(".motes"),
    ctx = specks.getContext("2d");
  function resize(w, h) {
    width = w;
    height = h;
    world?.resize(w, h);
    specks.width = w;
    specks.height = h;
  }
  async function initialise() {
    if (lost || world) return;
    try {
      if (!canvas.getContext("webgl2", { alpha: true, antialias: true, powerPreference: "high-performance" }))
        return;
      const { createScene } = await import("./scene.js");
      if (signal.aborted || lost || world) return;
      world = createScene(canvas);
      world.resize(width, height);
      root.classList.add("live");
      wake();
    } catch (error) {
      console.warn("Using static illustrations", error);
      world = null;
    }
  }
  canvas.addEventListener(
    "webglcontextlost",
    (e) => {
      e.preventDefault();
      lost = true;
      root.classList.remove("live");
      world?.dispose();
      world = null;
      wake();
    },
    { signal },
  );
  canvas.addEventListener(
    "webglcontextrestored",
    () => {
      lost = false;
      initialise();
      wake();
    },
    { signal },
  );
  function particles(time, t) {
    ctx.clearRect(0, 0, width, height);
    for (let i = 0; i < dust.length; i++) {
      const [x, y, z, u] = dust[i],
        scale = 1 + t * z * 2.6;
      ctx.globalAlpha = (0.25 + 0.65 * u) * (0.6 + 0.38 * Math.cos(time * 0.8 + i));
      ctx.fillStyle = i % 3 === 0 ? "#ff7835" : "#fff4d9";
      ctx.beginPath();
      ctx.arc(
        width * (0.68 + (x - 0.56) * scale * 0.74) + 12 * Math.sin(u * time),
        height * (0.43 + (((1 + y - ((time * (0.005 + 0.012 * z)) % 1)) % 1) - 0.5) * scale - t * 0.44),
        (0.24 + z * z * 1.25) * scale,
        0,
        Math.PI * 2,
      );
      ctx.fill();
    }
  }
  function render(s) {
    const { time, x, y, phone, phase, rotation, deck, enter, reduced } = s;
    const idx = Math.round(s.q),
      actual = s.q;
    let q = reduced ? idx : actual;
    const f = (a, b) => step(a, b, q);
    for (let j = 0; j < 6; j++) {
      const scene = screens[j];
      const show = Math.abs(actual - j) < 0.999999;
      scene.style.visibility = show ? "visible" : "hidden";
      scene.style.transform = reduced ? "translateY(" + (s.q - j) * -100 + "vh)" : "";
    }
    if (reduced) q = 0;
    if (actual < 1) {
      const dive = f(0, 0.83),
        out = f(0.11, 0.59);
      hero.style.opacity = 1 - f(0.54, 0.82);
      place(
        arena,
        "translate(" +
          -x * 1.7 +
          "%," +
          (-y * 1.42 - dive * 13) +
          "%) scale(" +
          (1.024 + 0.62 * dive + 0.035 * enter) +
          ")",
      );
      place(
        jump,
        "translate3d(" +
          (-50 + x * 3.6 - dive * 11) +
          "%," +
          (y * 1.7 + 0.36 * Math.sin(time * 1.18) - dive * 91 + enter * 8) +
          "%,0) rotate(" +
          (-dive * 12 - enter * 5) +
          "deg) scale(" +
          (1 + dive * 1.24 - enter * 0.14) +
          ")",
        1 - enter,
      );
      guide.style.opacity = 0.28 + 0.18 * Math.sin(time * 0.94) + dive * 0.5;
      headline(intro, enter, out, !phone);
      particles(time, dive);
    }
    if (reduced) q = 1;
    if (actual > 0 && actual < 2) {
      const down = 1 - f(0.484, 0.878),
        away = f(1.163, 1.593),
        zoom = f(1.178, 1.586),
        ex = f(1.435, 1.69);
      const lift = 1 - f(0.17, 0.81);
      place(
        orange,
        "translateY(" + lift * 121 + "%) skewY(" + lift * -8 + "deg) scaleY(1.01)",
        1 - f(1.12, 1.45),
      );
      const appear = 1 - f(0.405, 0.812);
      place(print, rise(32 * appear - 45 * away, 1 - 0.39 * appear + 0.52 * away), 1 - appear - away * 1.6);
      place(legend, "translateY(-50%) " + rise(34 * down + away * 26), 1 - 3.2 * down - away * 2.6);
      const offset = phone ? 40 : min(34, (43 * height) / width);
      cards.forEach((card, i) => {
        let slot = i - deck;
        slot -= 3 * Math.round(slot / 3);
        const d = Math.abs(slot),
          front = 1 - step(0, 0.94, d);
        const wall = 1 - step(1.02, 1.48, d);
        const entry = 1 - f(0.22 + ((i + 2) % 3) * 0.055, 0.839);
        const side = Math.sign(slot);
        const tx = slot * offset * (1 + away * 0.73 + entry * 0.37);
        const ty = entry * (69 + side * 6) - away * (1 - front) * 49 + (1 - front) * 1.5 - zoom * 1.3;
        const tilt = (1 - zoom) * (1 - entry) * slot * 7.8;
        const z = -1.25 * d - entry * 62 - 18 * (1 - front);
        const scale = (1 + Math.pow(zoom, 2) * front * (phone ? 3.5 : 6.65)) * (1 - 0.09 * d);
        const trans =
          "translate(-50%,-50%) translate3d(" +
          tx +
          "vw," +
          ty +
          "vh," +
          z +
          "vh) rotateY(" +
          (-tilt * 1.9 + x * 5 - 55 * entry * side) +
          "deg) rotateX(" +
          (entry * 73 - y * 3 + 14 * zoom * (1 - zoom)) +
          "deg) rotateZ(" +
          (tilt + 6 * entry * side) +
          "deg) scale(" +
          scale +
          ")";
        place(card, trans, wall * (1 - ex) * (1 - entry ** 4) * (1 - (1 - front) * away));
        card.style.zIndex = 10 - Math.round(5 * d);
        card.style.setProperty("--art", 1 - clip(away * 3.7));
      });
    }
    const lens = 1 - step(1.48, 1.768, actual);
    place(
      finder,
      "translateY(" + -16 * (1 - lens) + "%) scale(" + (1 - 0.32 * lens) + ")",
      reduced ? 0 : step(1.271, 1.444, actual) * lens,
    );
    if (actual > 1.26 && actual < 1.78) {
      const frames = Math.round(81 * (actual - 1.26));
      clock.textContent = "00 : 0" + Math.floor(frames / 24) + " : " + String(frames % 24).padStart(2, "0");
      tag.textContent = "/ 0" + (1 + (((Math.round(deck) % 3) + 3) % 3));
    }
    if (reduced) q = 2;
    if (actual > 1 && actual < 3) {
      const from = 1 - f(1.564, 1.899),
        to = f(2.256, 2.656);
      lab.style.opacity = f(1.47, 1.683) * (1 - f(2.53, 2.83));
      place(
        grid,
        "scale(" + (1 + from * 3 - to * 0.29) + ") rotate(" + (-from * 8 + to * 20) + "deg)",
        1 - to,
      );
      place(reticle, "scale(" + (1 + from * 2.82 - to * 0.32) + ")", 1 - to * 2);
      place(line, rise(100 * f(1.48, 2.07)), f(1.47, 1.6) - f(1.91, 2.029));
      headline(title, from, to, !phone);
      place(transport, "translateX(-50%) " + rise(from * 17 - to * 17), 1 - from - to * 2);
      place(note, rise(16 * from - 24 * to), 1 - from * 2 - to * 2);
    }
    if (reduced) q = 3;
    if (actual > 2 && actual < 4) {
      const from = 1 - f(2.32, 2.94),
        to = f(3.13, 3.728);
      place(paper, "translateY(" + ((1 - f(2.328, 2.806)) * 101 - f(3.16, 3.73) * 101) + "%)");
      place(
        pages,
        "translate(-50%,-50%) translateY(" +
          (from * 55 - to * 67) +
          "vh) rotateX(" +
          (from * 65 + to * 55 + 4 - y * 5) +
          "deg) rotateY(" +
          (-37 * from + to * 66 + 9 + x * 7) +
          "deg) rotateZ(" +
          (-6 - 17 * from + to * 19) +
          "deg) scale(" +
          (1 + 0.48 * from + 0.35 * to) +
          ")",
        f(2.389, 2.558) - f(3.427, 3.619),
      );
      const sep = from + to;
      place(
        folder,
        "translate3d(" +
          (-11 - 22 * sep) +
          "%," +
          (-8 - 45 * sep) +
          "%," +
          (-3 - 5 * sep) +
          "vh) rotate(-7deg)",
      );
      place(under, "translate3d(" + (10 + 36 * sep) + "%," + (-4 - 16 * sep) + "%,-2vh) rotate(11deg)");
      place(sheet, "translateZ(" + (1 + 10 * sep) + "vh)");
      place(
        coach,
        "translate3d(0," + (from * 45 + to * 80) + "%," + (6 + 8 * sep) + "vh) rotate(9deg)",
        f(2.69, 2.953) - f(3.09, 3.36),
      );
      headline(reviewTitle, 1 - f(2.5, 2.909), f(3.135, 3.609), !phone);
      graph.style.strokeDashoffset = 100 * (1 - f(2.631, 3.01));
    }
    if (reduced) q = 4;
    if (actual > 3 && actual < 5) {
      const from = 1 - f(3.61, 3.928),
        to = f(4.07, 4.406);
      team.style.opacity = 1 - f(4.44, 4.76);
      team.firstElementChild.style.transform = "translateY(" + (1 - f(3.16, 3.73)) * 100 + "%)";
      headline(teamTitle, from, to, !phone);
      place(turn, "translateX(-50%) " + rise(from * 26 - to * 25), 1 - 2 * (from + to));
    }
    if (reduced) q = 5;
    if (actual > 4) {
      const from = 1 - f(4.505, 5);
      const t = 1 - f(4.574, 4.98);
      place(
        basket,
        "translate3d(" +
          ((phone ? 0 : 5) * from + x * 0.9) +
          "%," +
          ((phone ? 7 : 5) * from + y * 0.7) +
          "%,0) rotate(" +
          from * 5 +
          "deg) scale(" +
          (1.022 + from * 0.22) +
          ")",
        f(4.484, 4.636),
      );
      headline(finishTitle, t, 0, !phone);
      by.style.opacity = 1 - 3 * t;
    }
    if (reduced) q = actual > 1 && actual < 3 ? 2 : actual > 3 && actual < 5 ? 4 : idx;
    const shot = q >= 1.46 && q < 2.715,
      board = q >= 3.375 && q < 4.692;
    const v = shot
      ? f(1.483, 1.68) * (1 - f(2.456, 2.697))
      : board
        ? f(3.371, 3.569) * (1 - f(4.502, 4.633))
        : 0;
    visual.style.visibility = v > 0 ? "visible" : "hidden";
    visual.style.opacity = v;
    visual.style.transform = reduced ? "translateY(" + -(actual - q) * 100 + "vh)" : "";
    if (v > 0) {
      const pin = world?.frame({ ...s, q });
      poster.hidden = !!world;
      canvas.hidden = !world;
      if (!world) {
        const id = shot ? (phase < 0.275 ? 0 : phase < 0.64 ? 1 : 2) : 3;
        if (poster.dataset.key !== String(id)) {
          poster.src = stills[id];
          poster.dataset.key = id;
        }
        poster.className = "standin " + (shot ? "man" : "model");
        poster.style.transform =
          "translate(-50%,-50%) rotate(" + (shot ? 0 : Math.sin(rotation) * 8) + "deg)";
      }
      leader.style.opacity = pin && !phone ? clip(f(1.855, 1.982) - f(2.28, 2.421)) : 0;
      if (pin && !phone) {
        const [u, v] = pin;
        path.setAttribute(
          "d",
          "M" + u + " " + v + " L" + width * 0.708 + " " + height * 0.484 + " H" + width * 0.747,
        );
        spot.setAttribute("cx", u);
        spot.setAttribute("cy", v);
      }
    }
  }
  return {
    initialise,
    render,
    resize,
    dispose: () => {
      world?.dispose();
      world = null;
      root.classList.remove("live");
    },
  };
}
