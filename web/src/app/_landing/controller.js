import { visuals, clip, step } from "./journey.js";
import { soundscape } from "./audio.js";
export function mountLanding(root) {
  const controller = new AbortController();
  const { signal } = controller;
  const $ = (q) => root.querySelector(q),
    all = (q) => [...root.querySelectorAll(q)];
  const listen = (target, type, fn, opts = {}) => target.addEventListener(type, fn, { ...opts, signal });
  const parts = all("section"),
    links = all("nav a"),
    spin = $(".court-turn"),
    language = $(".language"),
    menu = $(".menu");
  const range = $(".sequence input"),
    replay = $(".replay"),
    sound = $(".sound");
  const drills = all(".poster"),
    answers = all(".asks button"),
    groups = all(".roles button"),
    stages = all(".chapters button");
  const texts = all("[data-cn]").map((el) => [el, el.textContent]);
  const reduced = matchMedia("(prefers-reduced-motion:reduce)"),
    portrait = matchMedia("(max-aspect-ratio: 11/10)");
  const audio = soundscape();
  const stage = visuals(root, wake, signal);
  const choose = (s, chs) => (cn ? chs : s);
  const tracks = [
    [
      "Side form shot",
      "Film from the side with your feet and shooting hand in view.",
      "侧面近距离定型投篮",
      "从侧面拍摄，确保双脚和投篮手都在画面内。",
    ],
    [
      "Front narrow crossover",
      "Face the camera and keep each change of hand in frame.",
      "正面小幅度变向运球",
      "正对镜头，确保每次换手都在画面里。",
    ],
    [
      "Bodyweight squat",
      "Record a side view from standing through the full squat.",
      "徒手深蹲",
      "从侧面拍下站立、下蹲到起身的全过程。",
    ],
  ];
  const tips = [
    [
      "Load",
      "Knee bend",
      "Start low and let your knees and hips bend together.",
      "蓄力",
      "屈膝",
      "降低重心，让膝盖和髋部同时弯曲。",
    ],
    [
      "Set",
      "Elbow alignment",
      "Bring the elbow under the ball. Look for a nearly vertical forearm.",
      "举球",
      "手肘位置",
      "让手肘位于球的正下方，检查前臂是否接近垂直。",
    ],
    [
      "Release",
      "Follow-through",
      "Extend your shooting arm and let the wrist finish softly.",
      "出手",
      "随球动作",
      "伸展投篮手臂，让手腕自然下压。",
    ],
  ];
  const ai = [
    [
      "Shoot from close range. Keep your wrist relaxed and hold the finish until the ball reaches the rim.",
      "从篮下近距离开始。每次出手后放松手腕，保持随球动作，直到球碰筐。",
    ],
    [
      "Your set point is steadier. Compare the first and last clips to see how long you hold the follow-through.",
      "最近两次训练举球更稳了。对比第一段和最后一段录像，看看出手后的随球动作。",
    ],
  ];
  const academy = [
    [
      "Assign a drill to a class. See who has sent a clip, then leave a note on each player’s report.",
      "给班级布置训练，查看谁已提交视频，再为每一位球员留下报告评语。",
    ],
    [
      "Open your next task, send in a clip and take your coach’s feedback back to practice.",
      "打开训练任务，提交录像，带着教练的反馈回到球场。",
    ],
    [
      "Organise players into classes, assign coaches and follow training submissions across your academy.",
      "为球员分班、分配教练，在学院内追踪各班的训练提交情况。",
    ],
  ];
  const pos = [0.055, 0.435, 0.904];
  let cn = false,
    selected = 0,
    answer = 0,
    role = 0,
    phase = 0.435,
    slide = 0.435,
    rot = 0,
    lastTag = -1;
  let loop = 0,
    prev = 0,
    runShot = -1,
    audioOn = false,
    scanLock = false,
    menuOpen = false;
  let current = -1,
    offsets = [],
    lastQ = -1,
    rawQ = 0,
    width,
    height,
    mouseX = 0,
    mouseY = 0;
  let state = {
    q: 0,
    time: 0,
    phone: portrait.matches,
    phase,
    role: 0,
    rotation: 0,
    deck: 0,
    enter: 0,
    x: 0,
    y: 0,
    reduced: reduced.matches,
  };
  const prefer = (items, n) => items.forEach((item, i) => item.setAttribute("aria-pressed", n === i));
  function note(value) {
    const n = value < 0.275 ? 0 : value < 0.64 ? 1 : 2;
    if (n === lastTag) return;
    lastTag = n;
    prefer(stages, n);
    const data = tips[n],
      p = cn ? 3 : 0;
    $(".focus-note b").textContent = "0" + (n + 1);
    $(".focus-note span").textContent = data[p];
    $(".focus-note strong").textContent = data[p + 1];
    $(".focus-note p").textContent = data[p + 2];
  }
  function copy() {
    const j = cn ? 2 : 0;
    $("#exercise").textContent = tracks[selected][j];
    $("#instruction").textContent = tracks[selected][j + 1];
    $(".feedback-float p").textContent = ai[answer][+cn];
    $(".role-detail").textContent = academy[role][+cn];
    prefer(drills, selected);
    prefer(groups, role);
    prefer(answers, answer);
    lastTag = -1;
    note(phase);
    sound.lastElementChild.textContent = audioOn
      ? choose("Sound on", "音效开启")
      : choose("Sound off", "音效关闭");
    sound.setAttribute("aria-label", choose("Sound", "音效"));
    sound.setAttribute("aria-pressed", audioOn);
  }
  function setIndex(n) {
    current = n;
    parts.forEach((part, j) => {
      part.querySelector(".screen").inert = j !== n;
    });
    links.forEach((a, j) => {
      if (n === j + 1) a.setAttribute("aria-current", "location");
      else a.removeAttribute("aria-current");
    });
  }
  function measure() {
    width = document.documentElement.clientWidth;
    height = innerHeight;
    const q = rawQ,
      change = portrait.matches !== state.phone;
    state.phone = portrait.matches;
    state.reduced = reduced.matches;
    offsets = parts.map((el) => el.offsetTop);
    offsets[5] = document.documentElement.scrollHeight - height;
    stage.resize(width, height);
    if (change && prev) go(q);
    read();
    state.q = rawQ;
    wake();
  }
  function read() {
    const y = scrollY;
    let i = 0;
    while (i < 4 && y > offsets[i + 1]) i++;
    rawQ = i + clip((y - offsets[i]) / (offsets[i + 1] - offsets[i]));
    if (rawQ < 1.87 || rawQ > 2.38) {
      scanLock = false;
      runShot = -1;
    }
  }
  function go(q) {
    const n = Math.min(4, Math.floor(q));
    scrollTo({ top: offsets[n] + (q - n) * (offsets[n + 1] - offsets[n]), behavior: "instant" });
    read();
  }
  function toggleMenu(open) {
    menuOpen = open;
    root.classList.toggle("open", open);
    menu.setAttribute("aria-expanded", open);
  }
  function visit(n) {
    toggleMenu(false);
    scanLock = false;
    scrollTo({ top: offsets[n], behavior: state.reduced ? "instant" : "smooth" });
  }
  for (const l of all('a[href^="#"]'))
    l.onclick = (e) => {
      e.preventDefault();
      visit(parts.findIndex((el) => "#" + el.id === l.hash));
    };
  menu.onclick = () => toggleMenu(!menuOpen);
  listen(document, "click", (e) => {
    if (menuOpen && !e.target.closest("header")) toggleMenu(false);
  });
  listen(language, "click", () => toggleMenu(false));
  function update(locale) {
    cn = locale === "zh-CN";
    texts.forEach(([el, en]) => {
      const next = cn ? el.dataset.cn : en;
      if (el.textContent !== next) el.textContent = next;
    });
    copy();
    wake();
  }
  function select(n) {
    selected = (n + 3) % 3;
    copy();
    wake();
  }
  drills.forEach((el, i) => (el.onclick = () => select(i)));
  $(".prev").onclick = () => select(selected - 1);
  $(".next").onclick = () => select(selected + 1);
  answers.forEach(
    (el, i) =>
      (el.onclick = () => {
        answer = i;
        copy();
        if (!state.reduced)
          $(".feedback-float p").animate(
            [
              { opacity: 0.12, transform: "translateY(9px)" },
              { opacity: 1, transform: "none" },
            ],
            { duration: 340 },
          );
      }),
  );
  groups.forEach(
    (el, i) =>
      (el.onclick = () => {
        role = i;
        copy();
        wake();
      }),
  );
  const zone = $(".orbit-zone");
  let grip = null;
  zone.onpointerdown = (e) => {
    if (e.button !== 0) return;
    grip = { id: e.pointerId, start: e.clientX, base: rot };
    zone.setPointerCapture(e.pointerId);
  };
  zone.onlostpointercapture = () => (grip = null);
  zone.onpointermove = (e) => {
    if (!grip || e.pointerId !== grip.id) return;
    rot = grip.base + ((e.clientX - grip.start) / Math.min(width, height)) * 5.2;
    wake();
  };
  function turn(n) {
    rot += (n * Math.PI) / 3;
    wake();
  }
  spin.querySelector(".left").onclick = () => turn(-1);
  spin.querySelector(".right").onclick = () => turn(1);
  range.oninput = () => {
    runShot = -1;
    slide = phase = range.value / 1000;
    scanLock = true;
    note(phase);
    wake();
  };
  stages.forEach(
    (el, i) =>
      (el.onclick = () => {
        runShot = -1;
        scanLock = true;
        slide = pos[i];
        wake();
      }),
  );
  replay.onclick = () => {
    scanLock = true;
    if (runShot === -1) {
      runShot = performance.now();
      phase = slide = 0;
    } else {
      runShot = -1;
      slide = phase;
    }
    wake();
  };
  sound.onclick = () => {
    audioOn = !audioOn;
    try {
      audio.set(audioOn);
    } catch {
      audioOn = false;
      sound.hidden = true;
    }
    copy();
  };
  listen(window, "pointermove", (e) => {
    if (e.pointerType === "mouse") {
      mouseX = e.clientX / width - 0.5;
      mouseY = e.clientY / height - 0.5;
    }
  });
  listen(window, "keydown", (e) => {
    if (e.key === "Escape") {
      toggleMenu(false);
      return;
    }
    if (e.target === range || e.ctrlKey || e.altKey || e.metaKey) return;
    if (e.key === "PageDown" || e.key === "PageUp") {
      e.preventDefault();
      visit(Math.min(5, Math.max(0, current + (e.key === "PageDown" ? 1 : -1))));
    }
    if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
      const d = e.key === "ArrowRight" ? 1 : -1;
      if (current === 1) select(selected + d);
      if (current === 4) turn(d);
    }
  });
  function wake() {
    if (!signal.aborted && !loop && !document.hidden) loop = requestAnimationFrame(frame);
  }
  function draw() {
    let { q } = state;
    const n = Math.round(q);
    if (n !== current) setIndex(n);
    const light = (q > 0.71 && q < 1.29) || (q > 2.748 && q < 3.285);
    root.classList.toggle("day", light);
    root.classList.toggle("orange-on", q > 0.71 && q < 1.29);
    root.classList.toggle("paperfoot", (q > 0.335 && q < 1.272) || (q > 2.384 && q < 3.499));
    if (audioOn && q !== lastQ) audio.sweep(Math.sin(q * Math.PI) ** 2);
    range.value = Math.round(state.phase * 1000);
    replay.classList.toggle("playing", runShot >= 0);
    replay.setAttribute(
      "aria-label",
      runShot >= 0 ? choose("Pause shot", "暂停投篮") : choose("Replay shot", "回放投篮"),
    );
    note(state.phase);
    stage.render(state);
    lastQ = q;
  }
  function frame(now) {
    loop = 0;
    if (document.hidden) return;
    const dt = Math.min(0.065, (now - (prev || now - 16)) * 0.001);
    prev = now;
    const instant = state.reduced;
    const approach = (v, target, k) =>
      instant || Math.abs(target - v) < 0.0001 ? target : v + (target - v) * (1 - Math.exp(-dt * k));
    state.q = approach(state.q, rawQ, 18);
    const q = state.q;
    state.time = instant ? 0 : state.time + dt;
    state.x = approach(state.x, instant ? 0 : mouseX, 5.2);
    state.y = approach(state.y, instant ? 0 : mouseY, 5.2);
    state.enter = instant ? 0 : 1 - step(0, 0.92, state.time);
    const dest = selected + 3 * Math.round((state.deck - selected) / 3);
    state.deck = approach(state.deck, dest, 8.8);
    state.rotation = approach(state.rotation, rot, 5.8);
    state.role = approach(state.role, role, 6);
    if (runShot >= 0) {
      const f = clip((now - runShot) / 3150);
      slide = phase = f;
      if (f === 1) runShot = -1;
    } else if (!scanLock) {
      slide = instant ? 0.435 : 0.435 * step(1.65, 2, q) + 0.565 * step(2.02, 2.326, q);
    }
    phase = approach(phase, slide, 12);
    state.phase = phase;
    draw();
    if (!instant || runShot >= 0) wake();
  }
  listen(
    window,
    "scroll",
    () => {
      read();
      wake();
    },
    { passive: true },
  );
  listen(window, "resize", measure);
  listen(window, "pageshow", measure);
  listen(reduced, "change", measure);
  listen(document, "visibilitychange", () => {
    if (document.hidden) {
      cancelAnimationFrame(loop);
      loop = 0;
      if (audioOn) audio.set(false);
    } else {
      if (audioOn) audio.set(true);
      wake();
    }
  });

  measure();
  copy();
  setIndex(Math.round(rawQ));
  stage.initialise();
  root.classList.add("ready");
  draw();
  wake();
  function dispose() {
    controller.abort();
    cancelAnimationFrame(loop);
    stage.dispose();
    audio.dispose();
    root.classList.remove("ready", "open", "paperfoot", "day", "orange-on");
    for (const [el, en] of texts) if (el.textContent !== en) el.textContent = en;
  }
  return { update, dispose };
}
