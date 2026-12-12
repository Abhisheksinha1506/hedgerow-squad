/* game.js — input, selection, orders, screens, HUD, audio for
 */
(function (root) {
  "use strict";

  const D = root.GF_DATA;
  const SIM = root.GF_SIM;
  const REN = root.GF_RENDER;
  const $ = (id) => (typeof document !== "undefined" ? document.getElementById(id) : null);
  const hasDOM = () => typeof document !== "undefined" && !!$("hud");

  let s = null, screen = "title", muted = false;
  const selected = new Set();
  let drag = null;

  let AC = null;
  function ac() { if (muted || typeof root.AudioContext === "undefined") return null; if (!AC) AC = new root.AudioContext(); return AC; }
  function tone(f, dur, type, vol, when) {
    const c = ac(); if (!c) return;
    const o = c.createOscillator(), g = c.createGain();
    o.type = type || "square"; o.frequency.value = f;
    g.gain.setValueAtTime(vol || 0.05, c.currentTime + (when || 0));
    g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + (when || 0) + dur);
    o.connect(g); g.connect(c.destination);
    o.start(c.currentTime + (when || 0)); o.stop(c.currentTime + (when || 0) + dur + 0.02);
  }
  const sfx = {
    shot()   { tone(180 + Math.random() * 60, 0.07, "sawtooth", 0.028); },
    hit()    { tone(90, 0.12, "square", 0.05); },
    order()  { tone(700, 0.06, "square", 0.04); tone(950, 0.06, "square", 0.03, 0.06); },
    capture(){ tone(520, 0.15, "triangle", 0.06); tone(780, 0.2, "triangle", 0.06, 0.12); },
    win()    { [392, 523, 659, 784].forEach((f, i) => tone(f, 0.22, "triangle", 0.06, i * 0.14)); },
    lose()   { [330, 262, 196, 147].forEach((f, i) => tone(f, 0.3, "sawtooth", 0.05, i * 0.18)); },
    click()  { tone(600, 0.05, "square", 0.03); }
  };
  let lastHpTotal = -1, lastFlagOwner = "";

  function setScreen(name) {
    screen = name;
    if (!hasDOM()) return;
    ["title", "briefing", "play", "end"].forEach(n => {
      const el = $("screen-" + n); if (el) el.style.display = n === name ? "block" : "none";
    });
    if (name === "end") {
      const won = s && s.status === "won";
      $("endTitle").textContent = won ? "VICTORY" : "DEFEAT";
      $("endText").textContent = won
        ? `The field is ours — ${s.result}. The line holds.`
        : `The squad is spent — ${s ? s.result : ""}. Refit and try again.`;
      const alive = s ? s.units.filter(u => u.side === "player" && u.alive).length : 0;
      $("endStats").textContent = `Survivors: ${alive}/5 · Time: ${s ? s.time.toFixed(0) : 0}s`;
      if (won) sfx.win(); else sfx.lose();
    }
  }

  function newGame() { s = SIM.createGame(); selected.clear(); lastHpTotal = -1; lastFlagOwner = ""; setScreen("briefing"); sfx.click(); }
  function launch() { setScreen("play"); sfx.click(); }
  function toTitle() { setScreen("title"); sfx.click(); }

  function selectAll() {
    selected.clear();
    for (const u of s.units) if (u.alive && u.side === "player") { u.selected = true; selected.add(u.id); }
    sfx.click();
  }

  function toWorld(e) {
    const cv = $("scene");
    const r = cv.getBoundingClientRect();
    const W = D.cols, H = D.rows;
    // must mirror render.js transform — recompute from view size
    const view = { w: r.width, h: r.height };
    const ts = Math.min(view.w / W, view.h / H) * 0.94;
    const ox = (view.w - W * ts) / 2, oy = (view.h - H * ts) / 2 - ts * 0.4;
    return { x: (e.clientX - r.left - ox) / ts, y: (e.clientY - r.top - oy) / ts, ts, ox, oy };
  }

  function init() {
    if (!hasDOM()) return;
    const cv = $("scene");
    cv.addEventListener("contextmenu", e => e.preventDefault());
    cv.addEventListener("mousedown", e => {
      if (screen !== "play" || !s) return;
      const w = toWorld(e);
      if (e.button === 2) { // right click: move order
        const ids = [...selected];
        if (!ids.length) return;
        SIM.issueOrder(s, ids, w.x, w.y);
        const now = performance.now() / 1000;
        for (const u of s.units) if (ids.includes(u.id) && u.alive) u._fx = { x: w.x, y: w.y, t: now };
        sfx.order();
        return;
      }
      if (e.button === 0) { drag = { x0: e.clientX, y0: e.clientY, x1: e.clientX, y1: e.clientY }; }
    });
    cv.addEventListener("mousemove", e => {
      if (drag) { drag.x1 = e.clientX; drag.y1 = e.clientY; }
    });
    cv.addEventListener("mouseup", e => {
      if (!drag || e.button !== 0) { drag = null; return; }
      const w0 = toWorld({ clientX: drag.x0, clientY: drag.y0, target: cv });
      const w1 = toWorld({ clientX: drag.x1, clientY: drag.y1, target: cv });
      drag = null;
      if (!s) return;
      const minx = Math.min(w0.x, w1.x), maxx = Math.max(w0.x, w1.x);
      const miny = Math.min(w0.y, w1.y), maxy = Math.max(w0.y, w1.y);
      const boxArea = (maxx - minx) * (maxy - miny);
      selected.clear();
      for (const u of s.units) {
        u.selected = false;
        if (u.alive && u.side === "player" && u.x >= minx && u.x <= maxx && u.y >= miny && u.y <= maxy) {
          u.selected = true; selected.add(u.id);
        }
      }
      if (boxArea < 0.4) { // click: select nearest player unit
        const near = SIM.unitNear(s, w0.x, w0.y, "player", 1.2);
        for (const u of s.units) u.selected = false;
        selected.clear();
        if (near) { near.selected = true; selected.add(near.id); }
      }
      if (selected.size) sfx.click();
    });
    window.addEventListener("keydown", e => {
      if (e.key === "a" || e.key === "A") selectAll();
      if (e.key === "Escape") toTitle();
      if (e.key === "m" || e.key === "M") { muted = !muted; $("muteBtn").textContent = muted ? "MUTED" : "SOUND"; }
    });
    $("btnNew").onclick = newGame;
    $("btnBegin").onclick = launch;
    $("btnAll").onclick = selectAll;
    $("btnPause").onclick = () => { if (screen === "play") { s && (s.paused = true); setScreen("pause"); } };
    $("btnResume").onclick = () => { if (s) s.paused = false; setScreen("play"); };
    $("btnQuitTitle").onclick = toTitle;
    $("btnAgain").onclick = newGame;
    $("btnTitle2").onclick = toTitle;
    $("muteBtn").onclick = () => { muted = !muted; $("muteBtn").textContent = muted ? "MUTED" : "SOUND"; };
    setScreen("title");
    requestAnimationFrame(frame);
  }

  let last = 0;
  function frame(now) {
    if (!last) last = now;
    const dt = Math.min(0.1, (now - last) / 1000); last = now;
    if (screen === "play" && s && !s.paused) {
      const sub = 1 / 60, steps = Math.max(1, Math.round(dt / sub));
      for (let i = 0; i < steps; i++) SIM.step(s, dt / steps);
      if (s.status === "won" || s.status === "lost") setScreen("end");
      sfxWatch();
      renderHUD();
      drawDragBox();
    }
    if (hasDOM() && $("scene")) drawScene();
    requestAnimationFrame(frame);
  }

  function sfxWatch() {
    if (!s) return;
    const hp = s.units.reduce((a, u) => a + (u.alive ? u.hp : 0), 0);
    if (lastHpTotal >= 0 && hp < lastHpTotal) { if (Math.random() < 0.3) sfx.hit(); else sfx.shot(); }
    lastHpTotal = hp;
    const fo = s.flags.map(f => f.owner).join(",");
    if (lastFlagOwner && fo !== lastFlagOwner) sfx.capture();
    lastFlagOwner = fo;
  }

  function renderHUD() {
    const pa = s.units.filter(u => u.side === "player" && u.alive).length;
    const ea = s.units.filter(u => u.side === "enemy" && u.alive).length;
    $("squadText").textContent = `SQUAD ${pa}/5 · HOSTILES ${ea}/5`;
    $("flagText").textContent = s.flags.map((f, i) => `FLAG ${i + 1}: ${f.owner ? f.owner.toUpperCase() : Math.round(Math.max(f.cap.player, f.cap.enemy) * 100) + "%"}`).join("  ");
    $("timeText").textContent = `${s.time.toFixed(0)}s`;
  }

  function drawDragBox() {
    if (!drag || !hasDOM()) return;
    const cv = $("scene"), ctx = cv.getContext("2d");
    const dpr = window.devicePixelRatio || 1;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.strokeStyle = "rgba(255,255,255,.6)"; ctx.setLineDash([4, 4]);
    ctx.strokeRect(Math.min(drag.x0, drag.x1) - cv.getBoundingClientRect().left,
                   Math.min(drag.y0, drag.y1) - cv.getBoundingClientRect().top,
                   Math.abs(drag.x1 - drag.x0), Math.abs(drag.y1 - drag.y0));
    ctx.setLineDash([]);
  }

  function drawScene() {
    const cv = $("scene"); if (!cv || !s) return;
    const ctx = cv.getContext("2d");
    const dpr = window.devicePixelRatio || 1;
    const view = { w: cv.clientWidth || 960, h: cv.clientHeight || 540 };
    if (cv.width !== Math.round(view.w * dpr)) { cv.width = Math.round(view.w * dpr); cv.height = Math.round(view.h * dpr); }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    REN.render(ctx, s, view, performance.now() / 1000);
  }

  const GF = { newGame, launch, toTitle, setScreen, selectAll };
  root.GF = GF;
  if (typeof module !== "undefined" && module.exports) module.exports = GF;
  if (typeof document !== "undefined") {
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
    else init();
  }
})(typeof window !== "undefined" ? window : globalThis);
