// Kumoro's orb and arrow, drawn as the app draws them (Sources/Kumoro/Agent/UI/KumoroOrb.swift and KumoroOverlay.swift),
// and the page's stops: every [data-stop] is a place the arrow flies to when it scrolls into view.
(() => {
  const $ = (s, el = document) => el.querySelector(s), $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const still = matchMedia("(prefers-reduced-motion: reduce)");
  const pinned = matchMedia("(min-width: 62rem) and (min-height: 38rem) and (prefers-reduced-motion: no-preference)");
  // A finger scrolls the page before any script runs. So there the orb and the arrow are part of the page and scroll with it.
  const touch = matchMedia("(hover: none)").matches, light = touch && innerWidth <= 640;
  document.documentElement.classList.toggle("touch", touch);
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), { sin, cos, PI } = Math;

  // ── Canvas helpers
  const canvas = (id, size, zoom = 1) => {
    const ratio = Math.min(light ? 2 : 3, devicePixelRatio || 1) * (light ? Math.min(zoom, 2.2) : zoom);
    const c = $(id); c.width = c.height = size * ratio; c.style.width = c.style.height = size + "px";
    const g = c.getContext("2d");
    return { c, size, clear() { g.setTransform(ratio, 0, 0, ratio, 0, 0); g.clearRect(0, 0, size, size); g.translate(size / 2, size / 2); return g; } };
  };
  const SIZE = 58, cloud = canvas("#cloud", 100, 3), arrow = canvas("#arrow", 84, 3), flyer = canvas("#pointer", 72);
  const rgba = (c, a = 1) => `rgba(${c.map(Math.round)},${a})`;

  // ── The orb. c1, c2, c3, core, highlight, halo for each phase
  const LOOK = {
    ready: [[92, 245, 252], [15, 135, 255], [41, 82, 222], [8, 71, 227], [70, 226, 255], [56, 210, 255]],
    thinking: [[132, 178, 255], [52, 94, 242], [28, 42, 176], [22, 34, 152], [156, 198, 255], [84, 128, 255]],
    working: [[96, 220, 255], [0, 102, 255], [0, 48, 198], [4, 52, 206], [138, 230, 255], [34, 148, 255]],
    pointing: [[156, 245, 255], [48, 178, 245], [26, 118, 212], [16, 102, 202], [184, 248, 255], [88, 210, 255]],
    needs: [[255, 226, 140], [255, 170, 40], [232, 112, 20], [214, 96, 12], [255, 238, 180], [255, 186, 72]],
  };
  LOOK.listening = LOOK.ready;
  const VOICE = [[182, 252, 255], [28, 168, 255], [20, 56, 238], [4, 38, 212], [204, 248, 255], [96, 228, 255]];
  const RATE = { ready: 0.55, listening: 1, thinking: 1.85, working: 1.65, pointing: 0.95, needs: 0.95 };
  const NAMES = { ready: "Ready", listening: "Listening", thinking: "Thinking", working: "Working", pointing: "Showing", needs: "Needs you" };
  const mix = (a, b, t) => a.map((c, i) => c.map((x, k) => x + (b[i][k] - x) * t));
  let phase = "ready", look = LOOK.ready, phaseT = 0.65;

  const setPhase = (p) => { if (p !== phase) { phase = p; $("#status").textContent = NAMES[p]; } };

  function radial(g, x, y, r, stops) {
    const f = g.createRadialGradient(x, y, 0, x, y, r); stops.forEach(([at, c]) => f.addColorStop(at, c));
    g.fillStyle = f; g.beginPath(); g.arc(x, y, r, 0, 2 * PI); g.fill();
  }
  function drawCloud(now, dt, voice) {
    look = mix(look, LOOK[phase], 1 - Math.exp(-dt * 9)); phaseT += dt * RATE[phase];
    const [c1, c2, c3, core, hl, halo] = mix(look, VOICE, phase === "needs" ? 0 : voice), t = phaseT, s = SIZE, g = cloud.clear();
    const breathe = 1 + sin(t * 2) * 0.025 + voice * 0.19; g.scale(breathe, breathe);
    radial(g, 0, 0, s * (0.72 + voice * 0.1), [[0, rgba(halo, 0.36 + voice * 0.24)], [0.6, rgba(c2, 0.15)], [1, rgba(c2, 0)]]);
    for (let i = 0; i < 4; i++) {
      const gust = sin(now * 5.6 + i * 1.57) * voice, a = i * PI / 2 + t * 0.5 + sin(now * 3.4 + i * 1.4) * voice * 0.26;
      const w = s * (0.68 + gust * 0.055), h = s * (0.85 + sin(a + t) * 0.1 + Math.abs(gust) * 0.12);
      g.save(); g.translate(cos(a) * s * (0.15 + voice * 0.065), sin(a) * s * (0.13 + voice * 0.065)); g.rotate(a + 0.4 * sin(t));
      const f = g.createLinearGradient(-w / 2, -h / 2, w / 2, h / 2); f.addColorStop(0, rgba(c1)); f.addColorStop(0.5, rgba(c2)); f.addColorStop(1, rgba(c3));
      g.globalAlpha = 0.56 + voice * 0.1; g.fillStyle = f; g.beginPath(); g.roundRect(-w / 2, -h / 2, w, h, Math.min(w, h) / 2); g.fill(); g.restore();
    }
    radial(g, s * 0.11 * sin(t), s * 0.13, s * (0.46 + voice * 0.12), [[0, rgba(core, 0.96)], [0.55, rgba(c2, 0.62)], [1, rgba(c2, 0)]]);
    const soft = (x, y, rx, ry, turn, c, a) => { g.save(); g.translate(x, y); g.rotate(turn); g.scale(1, ry / rx); radial(g, 0, 0, rx, [[0, rgba(c, a)], [0.55, rgba(c, a * 0.7)], [1, rgba(c, 0)]]); g.restore(); };
    soft(s * 0.17 * cos(t), -s * 0.19, s * 0.36, s * 0.29, 0, hl, 0.88);
    soft(-s * 0.19, -s * 0.26, s * 0.24, s * 0.12, -0.56, [255, 255, 255], 0.8);
  }

  // ── The arrow. Local +x is its tip; `contrast` is how far it has left the cloud
  function drawArrow(g, s, contrast, shadow) {
    const p = new Path2D(), k = s * 0.16, tip = [s * 0.95, 0], up = [-s * 0.72, -s * 0.74], notch = [-s * 0.36, 0], low = [-s * 0.72, s * 0.74];
    p.moveTo((tip[0] + low[0]) / 2, (tip[1] + low[1]) / 2);
    p.arcTo(...tip, ...up, k * 0.8); p.arcTo(...up, ...notch, k); p.arcTo(...notch, ...low, k * 1.4); p.arcTo(...low, ...tip, k); p.closePath();
    if (shadow) { g.lineJoin = "round"; g.strokeStyle = `rgba(2,10,52,${shadow * 0.012})`; for (let i = 1; i < 16; i++) { g.lineWidth = s * 0.036 * i; g.stroke(p); } g.fillStyle = `rgba(2,10,52,${shadow * 0.24})`; g.fill(p); return; }
    const f = g.createLinearGradient(s * 0.9, 0, -s * 0.7, 0); f.addColorStop(0, "rgb(10,22,64)"); f.addColorStop(1, "rgb(26,52,138)");
    g.fillStyle = f; g.fill(p);
    g.strokeStyle = `rgba(255,255,255,${0.22 + 0.72 * contrast})`; g.lineWidth = Math.max(0.6, s * 0.045) + 1.25 * contrast; g.stroke(p);
  }
  function drawHome(now, voice) {
    const g = arrow.clear();
    let x = sin(now * 1.9) * 0.028, y = cos(now * 1.4) * 0.012, turn = sin(now * 1.2) * 0.055, k = 1;
    if (phase === "listening") { x = -0.042 - voice * 0.022; y = sin(now * 2.6) * 0.01; turn = -0.14 - voice * 0.06; k = 1 + voice * 0.085; }
    g.translate(0, SIZE * 0.045); g.rotate(135 * PI / 180); g.translate(x * SIZE, y * SIZE); g.rotate(turn); g.scale(k, k);
    drawArrow(g, SIZE * 0.265, 0, away ? Math.max(0.01, clamp(out * 2)) : 0);   // out working, it leaves its shadow behind
  }

  // ── The flight: leaves the cloud, turns, sweeps along an arc, slips a hair past the spot and settles
  let OUT = 19;
  let away = false, stop = null, from = null, began = 0, length = 0.6, out0 = 0, at = { x: 0, y: 0 }, out = 0, landed = false, ringAt = -9;
  const orb = $(".kumo__orb"), ring = $("#ring");
  // Large in the opening, it shrinks steadily all the way up into the bar, with a soft glide so a wheel's steps don't show
  const kumo = $(".kumo"), nest = $("#nest"), TOP = 36; let size = 1, risen = 0, seat = null, fit = 1;
  // The opening is made to fit under the words, whatever the height of the window
  function measure() {
    const stage = $("#stage"), rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
    fit = clamp((innerHeight - stage.getBoundingClientRect().top - scrollY - 8) / ((innerWidth > 640 ? 35 : 32) * rem), innerWidth > 640 ? 0.7 : 0.58, 1);
    stage.style.setProperty("--fit", fit.toFixed(3));
  }
  let wideWas = innerWidth; addEventListener("resize", () => { if (!touch || innerWidth !== wideWas) { wideWas = innerWidth; measure(); } }); measure();
  function place(dt = 0) {
    const top = nest.getBoundingClientRect().top, first = top + scrollY, wide = innerWidth > 640 ? 3.8 * fit : 2.2 * Math.sqrt(fit);
    risen = clamp((first - top) / (first - TOP));
    const goal = { y: Math.max(TOP, top), k: 0.74 + (wide - 0.74) * (1 - risen) ** 1.25 }, near = dt ? 1 - Math.exp(-dt * 16) : 1;
    seat = seat ? { y: seat.y + (goal.y - seat.y) * near, k: seat.k + (goal.k - seat.k) * near } : goal;
    size = seat.k;
    const loose = touch && top > TOP; if (touch) { seat.y = goal.y; kumo.style.position = loose ? "absolute" : "fixed"; }
    kumo.style.transform = `translate(${document.documentElement.clientWidth / 2}px,${seat.y + (loose ? scrollY : 0)}px) scale(${size})`;
    document.documentElement.classList.toggle("docked", risen > 0.985);
  }
  const homePoint = () => { const r = orb.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; };
  // While the portrait draws itself, the arrow is the pen: where new ink appears, ten times a second, in % of the picture.
  // Once it's drawn, the arrow goes to the button.
  const PEN = [[42,51],[42,51],[42,51],[56,38],[39,42],[39,42],[39,42],[39,42],[40,18],[46,19],[53,22],[48,25],[45,22],[43,20],[52,19],[44,32],[52,32],[52,32],[45,35],[45,35],[52,35],[52,34],[51,35],[47,38],[50,44],[50,44],[49,44],[50,38],[50,38],[49,47],[50,49],[50,51],[50,51],[50,53],[50,53],[41,53],[48,56],[48,56],[48,62],[40,61],[41,62],[56,59],[42,75],[45,75],[48,72],[55,71],[56,68],[28,81],[70,73],[70,91],[70,91],[48,85],[61,86],[61,87],[61,92],[61,92],[61,92],[61,95],[61,95],[20,79],[26,74],[19,92],[17,92],[17,92],[23,78],[23,78],[74,69],[81,63],[80,85],[78,88],[77,93],[74,72],[74,72]], tip = { x: 96, y: 12 }; let drawing = false;
  function draw(dt) {
    const c = $("#cover"), f = c.parentElement.getBoundingClientRect(), b = $("#play span").getBoundingClientRect(), i = c.currentTime * 10;
    drawing = !c.paused && i > 2 && i < PEN.length - 1;
    let to = [96, 12]; if (drawing) { const p = PEN[Math.floor(i)], q = PEN[Math.floor(i) + 1], t = i % 1; to = [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]; }
    else if (b.width) to = [(b.left + b.width * 0.95 - f.left) / f.width * 100, (b.top + b.height * 0.85 - f.top) / f.height * 100];
    const k = 1 - Math.exp(-dt * (drawing ? 14 : 6)); tip.x += (to[0] - tip.x) * k; tip.y += (to[1] - tip.y) * k;
  }
  function pointOf(el, resting) {
    if (!el) return homePoint();
    if (el.id === "play" && !resting) { const f = el.parentElement.getBoundingClientRect(); return { x: f.left + f.width * tip.x / 100, y: f.top + f.height * tip.y / 100 }; }
    const r = el.getBoundingClientRect();
    if (el.dataset.at) { const [x, y] = el.dataset.at.split(" ").map(Number), b = el.id === "play" ? el.firstElementChild.getBoundingClientRect() : r; return { x: Math.min(b.left + b.width * x, innerWidth - 32), y: b.top + b.height * y }; }
    return { x: Math.min(r.right + 8, innerWidth - 32), y: r.top + r.height * (el.closest(".things") ? 0.15 : 0.62) };     // just after the words of a request, clear of what's under it
  }
  function flyTo(el, now) {
    if (el === stop && (away || !el)) return;
    if (!away) { if (!el) return; at = homePoint(); out = 0; away = true; }
    stop = el; from = { ...at }; out0 = out; began = now; landed = false;
    const to = pointOf(el); length = 0.5 + Math.min(0.55, Math.hypot(to.x - at.x, to.y - at.y) / 1700);
  }
  function flight(now) {
    if (!away) return;
    OUT = 19 + 7 * (1 - risen) * (innerWidth > 640 ? 1 : 0.4);
    const to = pointOf(stop), u = clamp((now - began) / length), v = u ** 1.35 - 1;
    const t = stop ? 1 + 1.7 * v ** 3 + 0.7 * v * v : u * u * (3 - 2 * u), dx = to.x - from.x, dy = to.y - from.y;
    const bend = 4 * t * (1 - t) * Math.min(0.2, 120 / Math.max(1, Math.hypot(dx, dy)));
    at = { x: from.x + dx * t - dy * bend, y: from.y + dy * t + dx * bend }; out = stop ? out0 + (1 - out0) * u : out0 * (1 - u);
    if (u === 1 && !landed) { landed = true; if (!stop) { away = false; flyer.clear(); return; } if (phase !== "needs") ringAt = now; onLand(stop); }
    const w = clamp((out - 0.18) / 0.62), turned = w * w * (3 - 2 * w), home = SIZE * 0.265 * size, scale = home + (OUT - home) * turned, float = landed ? 1 : 0;
    const lean = stop ? clamp(dx / 420, -1, 1) * 20 * sin(PI * u) * turned : 0, deg = 135 + 100 * turned + lean, a = deg * PI / 180, r = scale * 0.92 * turned;
    const x = at.x + float * 2.2 * sin(now * 1.7) - cos(a) * r, y = at.y + float * 2.8 * sin(now * 2.3) - sin(a) * r;
    const g = flyer.clear(); g.rotate(a); drawArrow(g, scale, turned);
    const page = touch ? scrollY : 0;
    flyer.c.style.transform = `translate(${x - 36}px,${y - 36 + page}px)`;
    const p = (now - ringAt) / 0.5;
    ring.style.opacity = p < 1 ? 0.8 * (1 - p) : 0; if (p < 1) ring.style.transform = `translate(${at.x - 22}px,${at.y - 22 + page}px) scale(${0.25 + 0.95 * (1 - (1 - p) ** 3)})`;
  }

  // A drawn picture, driven like a video: play() runs it from the start, pause() holds it
  const player = (box) => $("video", box) || (() => {
    const el = $(".gfx", box).parentElement; let on = false;
    return { el, readyState: 4, duration: 0, ended: false, get paused() { return !on; }, preload: "", controls: false,
      set currentTime(v) { el.classList.remove("go"); void el.offsetWidth; el.classList.add("go"); },
      play() { on = true; el.classList.remove("hush"); if (!el.classList.contains("go")) el.classList.add("go"); return Promise.resolve(); },
      pause() { on = false; el.classList.add("hush"); } };
  })();

  // ── Things it can do
  const track = $(".things__track"), things = $$(".things li"); let shown = -1, paused = false;
  track.style.setProperty("--n", things.length);
  const videos = things.map((li) => player($("figure", li))), seen = new Set(), held = new Set(), of = new Map(videos.map((v) => [v.el || v, v]));
  const run = (v, on) => { if (on && !paused && !held.has(v) && !still.matches) v.play().catch(() => {}); else v.pause(); };
  function show(i) {
    if (i === shown) return; shown = i;
    things.forEach((li, k) => { li.classList.toggle("on", k === i); $("button", li).toggleAttribute("aria-current", k === i); });
    if (videos[i + 1]) videos[i + 1].preload = "auto";
    if (pinned.matches) videos.forEach((v, k) => { if (k === i) v.currentTime = 0; run(v, k === i && seen.has(v)); });
  }
  const room = () => track.offsetHeight - innerHeight;
  const wanted = () => clamp(Math.floor(-track.getBoundingClientRect().top / room() * things.length), 0, things.length - 1);
  things.forEach((li, i) => $("button", li).addEventListener("click", () => {
    // Straight there, without flying past the ones between. Choosing the one that's showing plays it again.
    if (pinned.matches) { scrollTo({ top: scrollY + track.getBoundingClientRect().top + room() * (i + 0.5) / things.length, behavior: "instant" }); show(i); }
    videos[i].currentTime = 0; run(videos[i], true);
  }));
  const watch = new IntersectionObserver((es) => es.forEach((e) => {
    const v = of.get(e.target); if (!e.isIntersecting) held.delete(v);
    seen[e.isIntersecting ? "add" : "delete"](v);
    if (e.isIntersecting && v.el && !pinned.matches) v.currentTime = 0;
    run(v, e.isIntersecting && (!pinned.matches || videos[shown] === v));
  }), { threshold: 0.35 });
  of.forEach((v, el) => watch.observe(el));
  const runAll = () => videos.forEach((o, n) => run(o, seen.has(o) && (!pinned.matches || n === shown)));
  // A click on a clip holds it, and another lets it go on. A finger holds only the clip it taps, until that scrolls away.
  videos.forEach((v) => v.addEventListener?.("click", () => { if (touch) { if (!held.delete(v) && !v.paused) held.add(v); } else paused = !paused; runAll(); }));
  const onLand = (el) => { const i = things.findIndex((li) => li.contains(el)); if (i >= 0) show(i); };
  pinned.addEventListener("change", () => { shown = -1; show(pinned.matches ? wanted() : 0); });
  show(0);

  // ── Which stop the page has reached: the last one that has come well into view
  const stops = $$("[data-stop]").map((el) => ({ el, to: el.dataset.stop === "home" ? null : el, state: el.dataset.state }));
  stops.push(...things.map((li) => ({ el: $("h3", li), to: $("button span", li), state: li.dataset.state, thing: true })));
  stops.sort((a, b) => a.el.compareDocumentPosition(b.el) & 4 ? -1 : 1);
  function reached() {
    let best = stops[0]; const line = innerHeight * 0.85, atEnd = scrollY + innerHeight > document.documentElement.scrollHeight - 40;
    if (atEnd) return stops.at(-1);
    for (const s of stops) if (!s.thing || !pinned.matches) { if ((s.to && !s.link && !s.tour ? pointOf(s.to, true).y : s.el.getBoundingClientRect().top) < (s.link ? innerHeight * 0.35 : line)) best = s; }
    if (pinned.matches) { const r = track.getBoundingClientRect(); if (r.top < innerHeight * 0.45 && r.bottom > innerHeight * 0.8) best = stops.filter((s) => s.thing)[wanted()]; }
    return best;
  }

  // ── The install steps, played one after another, twice, with the arrow doing each thing. When, and on what:
  const steps = $$(".steps li"), copy = $("#copy"), TOUR = [
    { long: 3.7, does: [[0, $("#space")], [1.9, $("#row")]] },
    { long: 3.6, does: [[0, copy], [1.05, $("#paste")], [2.05, $("#enter")]] },
    { long: 7.6, does: [[0.9, $("#yes")], [4.7, $("#app")]] },
  ];
  let step = -1, stepT = 0, plays = [0, 0, 0], target = copy;
  function teach(dt) {
    const box = steps[0].parentElement.getBoundingClientRect();
    if (box.bottom < 0 || box.top > innerHeight) {      // out of sight: ready to play again
      if (plays.some(Boolean)) { plays = [0, 0, 0]; step = -1; target = copy; steps.forEach((li) => li.classList.remove("go", "on")); }
      return;
    }
    const near = steps.map((li) => { const r = $(".how", li).getBoundingClientRect(), y = r.top + r.height / 2; return y > 90 && y < innerHeight - 20; });
    stepT += dt;
    if (step < 0 || stepT > TOUR[step].long || !near[step]) {
      const next = [1, 2, 3].map((n) => (step + n + 3) % 3).find((n) => near[n] && plays[n] < 2) ?? -1;
      steps.forEach((li, n) => li.classList.toggle("on", n === next));
      if (next >= 0) { const c = steps[next].classList; c.remove("go"); void steps[next].offsetWidth; c.add("go"); plays[next]++; stepT = 0; } else target = copy;
      step = next;
    }
    if (step < 0) return;
    target = TOUR[step].does.filter(([at]) => stepT >= at).at(-1)?.[1] || target;
    if (target.getBoundingClientRect().top > innerHeight - 10) target = TOUR[step].does.at(-1)[1];     // on a phone, Copy is far below
  }
  stops.push({ el: steps[0], get to() { return target; }, state: "working", tour: true });

  // Each part of the article: the arrow points at its name in the contents, or at its heading where there are none
  const toc = $(".toc"), links = $$(".toc a");
  const sections = $$("[data-section]").map((el) => {
    const link = links.find((a) => a.hash === "#" + el.id), head = $("h2 span", el);
    return { el: $("h2", el), get to() { return toc.offsetParent || toc.offsetWidth ? $("span", link) : head; }, state: el.dataset.state, link };
  });
  stops.push(...sections); stops.sort((a, b) => a.el.compareDocumentPosition(b.el) & 4 ? -1 : 1);
  const mark = () => {
    const now = sections.filter((s) => s.el.getBoundingClientRect().top < innerHeight * 0.35).at(-1);
    links.forEach((a) => a.toggleAttribute("aria-current", a === now?.link));
  };

  // ── The opening: the windows leave the orb and circle it. One after another, a request is typed, its window grows
  // where it is and does it from the start, and the arrow goes from one to the next.
  const stage = $("#stage"), hold = $("#still"), INTRO = 1.5, TURN = 2 * PI / 46;
  const ASKS = [["studio", 4.4], ["sheet", 3.6], ["sketch", 4], ["mail", 3.8], ["photo", 4.4]], GATHER = 1.5;   // then they all go back into the orb, and out again
  const cards = ASKS.map(([name]) => $(`[data-card=${name}]`)), shows = cards.map(player), total = ASKS.reduce((n, a) => n + a[1], 0);
  // Placed so that each one is on its way past the side of the orb when its turn comes
  const PLACE = [2.98, 5.49, 1.72, 4.24, 0.47], win = cards.map(() => ({ out: 0, big: 0 }));
  let clockAt = -INTRO, turned = 0, frozen = false, active = -1;
  // Left early, a drawing is shown finished
  const finish = (v) => { if (!v.el && v.readyState && !v.ended) v.currentTime = v.duration - 0.05; };
  let since = 0;
  function choose(i) {
    if (i === active) return;
    if (active >= 0) { shows[active].pause(); finish(shows[active]); }
    active = i; since = 0; if (i < 0) return;
    shows[i].currentTime = 0;
  }
  function opening(dt) {
    if (!frozen) { clockAt += dt; if (clockAt >= total + GATHER) { clockAt = -INTRO + 0.35; turned = 0; } }
    if (clockAt < 0) return { to: null, state: "ready" };
    if (clockAt >= total) { choose(-1); return { to: null, state: "listening" }; }
    let i = 0, t = clockAt; while (t >= ASKS[i][1]) t -= ASKS[i++][1];
    choose(i);
    cards.forEach((c, k) => c.classList.toggle("asked", k === i && t < 1.1 && !frozen));
    if (frozen) { if (!shows[i].paused) shows[i].pause(); } else if (shows[i].paused && !shows[i].ended) shows[i].play().catch(() => {});
    return { to: $$("b", cards[i])[t < (ASKS[i][0] === "photo" ? 2.1 : 1.5) ? 0 : 1], state: "working" };
  }
  // The rocket: a real solid, turned and shaded here. Its parts: 0 nose, 1 tank, 2 tail, fins and engine.
  const rocket = (() => {
    const c = $("#rocket"), g = c.getContext("2d"), part = light ? 0.5 : 1, leads = $$(".d-lead"), N = 22, faces = [];
    const W = c.width, H = c.height; if (light) { c.width = W * part; c.height = H * part; g.scale(part, part); }
    const S = 170, CX = W * 0.49, CY = H * 0.565, TILT = 0.34, NOD = 0.24;
    const turn = (rows, part, ink) => rows.slice(1).forEach((b, j) => { const a = rows[j]; for (let i = 0; i < N; i++) {
      const p = i / N * 2 * PI, q = (i + 1) / N * 2 * PI, at = ([r, y], t) => [r * cos(t), y, r * sin(t)];
      faces.push({ v: [at(a, p), at(a, q), at(b, q), at(b, p)], part, ink: typeof ink === "function" ? ink(j, i) : ink }); } });
    const RED = [238, 92, 60], WHITE = [238, 242, 250], BLUE = [62, 122, 236], GREY = [128, 138, 158], GLASS = [40, 66, 128];
    turn([[0, -1.52], [0.13, -1.4], [0.235, -1.2], [0.3, -0.98], [0.33, -0.74]], 0, RED);
    turn([[0.33, -0.74], [0.34, -0.56], [0.345, -0.3], [0.345, 0.12], [0.34, 0.3], [0.33, 0.5]], 1, (j, i) => (j === 3 ? BLUE : j === 1 && (i % 11) < 3 ? GLASS : WHITE));
    turn([[0.33, 0.5], [0.3, 0.7], [0.24, 0.84]], 2, WHITE); turn([[0.13, 0.84], [0.17, 0.97], [0.23, 1.12]], 2, GREY);
    for (let k = 0; k < 4; k++) { const t = k * PI / 2 + 0.4, at = (r, y) => [r * cos(t), y, r * sin(t)]; faces.push({ v: [at(0.32, 0.28), at(0.72, 0.86), at(0.72, 1.08), at(0.27, 0.8)], part: 2, ink: RED }); }
    let angle = 0.6, apart = 0;
    const shift = [-0.26, 0, 0.27], ct = cos(TILT), st = sin(TILT), cn = cos(NOD), sn = sin(NOD);
    const put = ([x, y, z], part, ca, sa) => { const x1 = x * ca - z * sa, z1 = x * sa + z * ca, y1 = y + shift[part] * apart, x2 = x1 * ct - y1 * st, y2 = x1 * st + y1 * ct, y3 = y2 * cn - z1 * sn, z3 = y2 * sn + z1 * cn, f = 1 / (1 + z3 * 0.16); return [CX + x2 * S * f, CY + y3 * S * f, z3]; };
    return (dt, open, near = 1) => {
      angle += dt * 1.05; apart += (open - apart) * (dt ? 1 - Math.exp(-dt * 4) : 1); const ca = cos(angle), sa = sin(angle);
      g.clearRect(0, 0, W, H);
      g.strokeStyle = "rgba(255,255,255,0.13)"; g.lineWidth = 2; g.beginPath();
      for (let i = -7; i <= 7; i++) { g.moveTo(CX + i * 46, H * 0.64); g.lineTo(CX + i * 190, H * 1.02); } for (let i = 0; i < 6; i++) { const y = H * (0.64 + 0.36 * (i / 5) ** 1.7); g.moveTo(90, y); g.lineTo(W - 20, y); } g.stroke();
      // the flame, while it is whole
      const tail = put([0, 1.1, 0], 2, 1, 0), tip = put([0, 1.62 + 0.09 * sin(angle * 23), 0], 2, 1, 0), hot = clamp(1 - apart * 2.4);
      if (hot > 0) { const f = g.createLinearGradient(tail[0], tail[1], tip[0], tip[1]); f.addColorStop(0, `rgba(255,232,150,${0.95 * hot})`); f.addColorStop(1, "rgba(255,110,40,0)"); g.fillStyle = f; const w = 38, nx = ct, ny = st; g.beginPath(); g.moveTo(tail[0] - nx * w, tail[1] - ny * w); g.quadraticCurveTo(tip[0] - nx * 26, tip[1] - 40, tip[0], tip[1]); g.quadraticCurveTo(tip[0] + nx * 26, tip[1] - 40, tail[0] + nx * w, tail[1] + ny * w); g.fill(); }
      faces.map((f) => { const p = f.v.map((v) => put(v, f.part, ca, sa)); return { p, ink: f.ink, z: (p[0][2] + p[1][2] + p[2][2] + p[3][2]) / 4 }; }).sort((a, b) => b.z - a.z).forEach(({ p, ink }) => {
        const [a, b, d] = [p[0], p[2], p[1]], e = p[3], ux = b[0] - a[0], uy = b[1] - a[1], uz = (b[2] - a[2]) * S, vx = e[0] - d[0], vy = e[1] - d[1], vz = (e[2] - d[2]) * S;
        let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz) || 1, s = nz > 0 ? -1 : 1; nx *= s / l; ny *= s / l; nz *= s / l;
        const lit = 0.36 + 0.72 * Math.max(0, nx * -0.52 + ny * -0.5 + nz * -0.69), shine = Math.max(0, nx * -0.4 + ny * -0.42 + nz * -0.81) ** 18 * 90;
        g.fillStyle = g.strokeStyle = `rgb(${ink.map((v) => Math.min(255, Math.round(v * lit + shine))).join()})`; g.lineWidth = 1.2;
        g.beginPath(); g.moveTo(p[0][0], p[0][1]); for (let i = 1; i < 4; i++) g.lineTo(p[i][0], p[i][1]); g.closePath(); g.fill(); g.stroke();
      });
      [[0.2, -1.1, 0], [0.33, 0, 1], [-0.6, 0.95, 2], [0.2, 1, 2]].forEach(([x, y, part], i) => { const q = put([x, y, 0], part, 1, 0), from = leads[i].getAttribute("d").split("L")[0]; leads[i].setAttribute("d", `${from}L${(q[0] / 3).toFixed(1)} ${(q[1] / 3).toFixed(1)}`); });
    };
  })();
  // Every frame: around the orb, out of it at the start, back into it as it rises into the bar
  // The circle lies tilted, like a plate: below the orb is near, above it is far, and what is far passes behind.
  const look3 = { x: 0, y: 0, tx: 0, ty: 0 };
  addEventListener("pointermove", (e) => { look3.tx = e.clientX / innerWidth - 0.5; look3.ty = e.clientY / innerHeight - 0.5; }, { passive: true });
  function orbit(dt) {
    if (risen < 0.6 && !frozen && (!light || ASKS[active]?.[0] === "studio")) rocket(dt, ASKS[active]?.[0] === "studio" && since > 1 ? 1 : 0);
    if (!frozen) { turned += dt * TURN; since += dt; }
    const rem = parseFloat(getComputedStyle(document.documentElement).fontSize), phone = innerWidth <= 640, tablet = innerWidth <= 1024, ease = 1 - Math.exp(-dt * 4);
    const rx = (phone ? 7.4 : tablet ? 17 : 25) * rem, ry = (phone ? 9.4 : 10.2) * rem * fit, whole = Math.sqrt(fit), small = phone ? 0.48 : 0.68;
    look3.x += (look3.tx - look3.x) * ease; look3.y += (look3.ty - look3.y) * ease;
    stage.classList.toggle("gone", risen > 0.5);
    cards.forEach((c, k) => {
      const w = win[k], a = PLACE[k] + turned, on = k === active, order = ((k * 3) % 5) * 0.06;
      const out = clockAt > -INTRO + 0.2 + k * 0.1 && clockAt < total + k * 0.07 && risen < 0.4 + order;
      w.out += ((out ? 1 : 0) - w.out) * (1 - Math.exp(-dt * (out ? 5.5 : 7)));
      w.big += ((on && w.out > 0.5 ? 1 : 0) - w.big) * (1 - Math.exp(-dt * 8));
      const near = (sin(a) + 1) / 2, b = w.big, deep = near + (1 - near) * b, flat = 1 - b;      // 0 far, 1 near
      let x = cos(a) * rx * (0.88 + 0.16 * near), y = sin(a) * ry;
      const bx = phone ? x * 0.3 : x * 0.96, by = phone ? 10.2 * rem * fit : Math.max(-6 * rem * fit, y * 1.08);
      x = (x + (bx - x) * b + look3.x * -46 * (0.3 + deep)) * w.out; y = (y + (by - y) * b + look3.y * -26 * (0.3 + deep)) * w.out;
      const k1 = (small * (0.8 + 0.2 * near) + (1 - small * (0.8 + 0.2 * near)) * b) * (0.05 + 0.95 * w.out) * whole;
      const ry3 = -26 * cos(a) * (0.32 + 0.68 * flat) + look3.x * 10, rx3 = 12 * sin(a) * flat - look3.y * 8;
      c.style.opacity = clamp(w.out * 3); c.style.zIndex = b > 0.3 ? 8 : near > 0.42 ? 6 : 4;
      if (!light) c.style.filter = deep > 0.97 ? "" : `brightness(${(0.7 + 0.3 * deep).toFixed(2)})`;
      c.classList.toggle("at-work", on && b > 0.5);
      c.style.transform = `translate(-50%, -50%) translate(${x.toFixed(1)}px,${y.toFixed(1)}px) perspective(780px) rotateY(${ry3.toFixed(2)}deg) rotateX(${rx3.toFixed(2)}deg) rotate(${(4 * cos(a) * sin(a) * 2 * flat).toFixed(2)}deg) scale(${k1.toFixed(3)})`;
      if (light) return;
      c.style.setProperty("--lx", `${(50 - cos(a) * 75).toFixed(0)}%`); c.style.setProperty("--ly", `${(50 - sin(a) * 85).toFixed(0)}%`); c.style.setProperty("--lit", (0.75 - 0.4 * b).toFixed(2));
    });
  }
  stage.classList.add("moving"); if (light) rocket(0, 0);
  hold.addEventListener("click", () => { frozen = !frozen; hold.textContent = frozen ? "Play" : "Pause"; });

  // ── The film
  // It lives on YouTube, and nothing of YouTube's is loaded until you press play. YouTube then says when it plays and pauses.
  const film = { paused: true, box: $("#player") }, play = $("#play");
  // Its cover is the portrait being drawn, and the person asking for it, until you press play
  const cover = $("#cover"), me = $("#me"); cover.defaultPlaybackRate = cover.playbackRate = 1.6;
  let filmSeen = false; const runCover = () => { const on = filmSeen && !play.hidden && !still.matches; [cover, me].forEach((v) => on ? v.play().catch(() => {}) : v.pause()); };
  new IntersectionObserver(([e]) => { filmSeen = e.isIntersecting; runCover(); }, { threshold: 0.3 }).observe($(".film__frame"));
  // Phones stop clips when you leave the page, and in Low Power Mode they wait for a touch
  const again = () => { if (!document.hidden) { runAll(); runCover(); } };
  document.addEventListener("visibilitychange", again); addEventListener("pageshow", again);
  addEventListener("touchend", (e) => { if (!videos.includes(e.target)) again(); }, { passive: true });
  const showing = (on) => { film.paused = !on; document.documentElement.classList.toggle("film-on", on); if (!on) start(); };
  play.addEventListener("click", () => {
    play.hidden = true; cover.pause(); me.pause();
    const f = document.createElement("iframe"); f.title = "The film, on YouTube"; f.allow = "autoplay; encrypted-media; picture-in-picture; fullscreen"; f.allowFullscreen = true; f.referrerPolicy = "strict-origin-when-cross-origin";
    f.src = `https://www.youtube-nocookie.com/embed/${film.box.dataset.film}?autoplay=1&rel=0&playsinline=1&enablejsapi=1&origin=${encodeURIComponent(location.origin)}`;
    f.addEventListener("load", () => f.contentWindow.postMessage('{"event":"listening","id":1,"channel":"widget"}', "https://www.youtube-nocookie.com"));
    addEventListener("message", (e) => {
      if (e.source !== f.contentWindow) return;
      let d; try { d = JSON.parse(e.data); } catch { return; }
      const state = d.event === "onStateChange" ? d.info : d.info?.playerState; if (state === 1) showing(true); else if (state === 0 || state === 2) showing(false);
    });
    film.box.append(f); f.focus();
  });

  $$("[data-copy]").forEach((button) => {
    let again; const text = $("#" + button.dataset.copy);
    button.addEventListener("click", async () => {
      try { await navigator.clipboard.writeText(text.textContent.trim()); button.textContent = "Copied"; window.goatcounter?.count?.({ path: "copied-install-line", title: "Copied the install line", event: true }); }
      catch { getSelection().selectAllChildren(text); button.textContent = "Press ⌘C"; }
      $("#said").textContent = button.textContent === "Copied" ? "Install command copied" : "Command selected. Press Command C to copy";
      clearTimeout(again); again = setTimeout(() => { button.textContent = "Copy"; $("#said").textContent = ""; }, 2000);
    });
  });

  // ── Every frame
  let last = 0, running = false, owed = 0;
  function frame(ms) {
    const now = ms / 1000, dt = Math.min(0.25, now - last || 0.016); last = now; owed += dt;
    place(dt); orbit(dt);
    const playing = risen < 0.62, s = playing ? opening(dt) : reached(); mark(); if (!playing) choose(-1);
    // It "hears" someone while it is home: a gentle, uneven voice level
    const voice = !away && phase === "listening" ? clamp(0.3 + 0.3 * sin(now * 7.3) * sin(now * 2.1) + 0.15 * sin(now * 13)) : 0;
    draw(dt); teach(dt); setPhase(drawing && s.to?.id === "play" ? "working" : s.state); flyTo(s.to, now);
    flight(now);
    // On a phone the orb is redrawn 30 times a second, and 15 once it's small in the bar. Its glow is too soft for that to show.
    if (!light || owed > (risen > 0.985 ? 0.06 : 0.03)) { drawCloud(now, owed, voice); drawHome(now, voice); owed = 0; }
    // Nothing to draw while the film plays: it has its own orb, and the battery is yours
    running = !still.matches && film.paused; if (running) requestAnimationFrame(frame);
  }
  const quiet = () => { place(); away = false; stop = null; cards.forEach((c) => ["transform", "opacity", "zIndex", "filter"].forEach((p) => c.style[p] = "")); rocket(0, 1); const s = reached(); mark(); setPhase(s.state); look = LOOK[phase]; drawCloud(0, 0, 0); drawHome(0, 0); };
  const start = () => { videos.forEach((v) => v.controls = still.matches); if (still.matches) { quiet(); addEventListener("scroll", quiet, { passive: true }); } else { removeEventListener("scroll", quiet); if (!running) { running = true; requestAnimationFrame(frame); } } };
  still.addEventListener("change", start); start();
})();
