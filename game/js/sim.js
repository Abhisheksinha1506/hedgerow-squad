/*
   Grid battlefield tactics: move orders, line-of-sight firefights,
   cover, suppression, pinning, medic healing, flag capture.
   No DOM — Node-testable. */
(function (root) {
  "use strict";

  const D = root.GF_DATA, R = D.rules;
  const W = D.cols, H = D.rows;

  const tileAt = (x, y) => {
    const tx = Math.floor(x), ty = Math.floor(y);
    if (tx < 0 || ty < 0 || tx >= W || ty >= H) return "#";
    return D.map[ty][tx];
  };
  const blockedMove = (x, y) => { const c = tileAt(x, y); return c === "#" || c === "h"; };
  const blockedLos   = (x, y) => { const c = tileAt(x, y); return c === "#" || c === "h"; };
  const dist = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);

  function inCover(x, y) {
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      if (!dx && !dy) continue;
      const c = tileAt(x + dx, y + dy);
      if (c === "#" || c === "h") return true;
    }
    return false;
  }

  function hasLos(x0, y0, x1, y1) {
    const d = dist(x0, y0, x1, y1);
    const steps = Math.max(1, Math.ceil(d / R.losStep));
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      if (blockedLos(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t)) return false;
    }
    return true;
  }

  let nextId = 1;
  function mkUnit(side, type, x, y) {
    const def = D.unitDefs[type];
    return {
      id: nextId++, side, type, def,
      x: x + 0.5, y: y + 0.5, angle: side === "player" ? 0 : Math.PI,
      hp: def.hp, maxHp: def.hp, alive: true,
      order: null, cooldown: 0.3 + Math.random() * 0.5,
      supp: 0, pinned: false, healCd: def.healInterval || 0
    };
  }

  function createGame() {
    nextId = 1;
    const units = [];
    for (const side of ["player", "enemy"]) {
      const spawns = side === "player" ? D.playerSpawn : D.enemySpawn;
      let si = 0;
      for (const grp of D.squad) {
        for (let i = 0; i < grp.count; i++) {
          const sp = spawns[si++ % spawns.length];
          units.push(mkUnit(side, grp.type, sp.x, sp.y));
        }
      }
    }
    const flags = D.flags.map(f => ({
      x: f.x + 0.5, y: f.y + 0.5, cap: { player: 0, enemy: 0 },
      owner: null, sole: null, soleT: 0
    }));
    return { status: "playing", time: 0, units, flags, result: null };
  }

  function aliveUnits(s, side) { return s.units.filter(u => u.alive && (!side || u.side === side)); }

  function issueOrder(s, ids, x, y) {
    for (const u of s.units) {
      if (u.alive && ids.includes(u.id)) u.order = { x: x + 0.5, y: y + 0.5 };
    }
  }

  function unitNear(s, x, y, side, radius) {
    let best = null, bd = radius;
    for (const u of s.units) {
      if (!u.alive || (side && u.side !== side)) continue;
      const d = dist(u.x, u.y, x, y);
      if (d < bd) { bd = d; best = u; }
    }
    return best;
  }

  /* ---- per-tick systems ---- */

  function moveUnit(u, dt) {
    if (!u.order || u.pinned) return;
    const dx = u.order.x - u.x, dy = u.order.y - u.y;
    const d = Math.hypot(dx, dy);
    if (d < 0.12) { u.order = null; return; }
    const sp = u.def.speed * dt;
    // try full move, then axis-separated for wall sliding
    const tryMove = (nx, ny) => !blockedMove(nx, ny);
    let mx = u.x + (dx / d) * sp, my = u.y + (dy / d) * sp;
    if (tryMove(mx, my)) { u.x = mx; u.y = my; }
    else if (tryMove(mx, u.y)) { u.x = mx; }
    else if (tryMove(u.x, my)) { u.y = my; }
    else { u.order = null; return; } // fully blocked
    u.angle = Math.atan2(dy, dx);
  }

  function acquireTarget(u, s) {
    let best = null, bd = u.def.range;
    for (const e of s.units) {
      if (!e.alive || e.side === u.side) continue;
      const d = dist(u.x, u.y, e.x, e.y);
      if (d < bd && d <= u.def.range && hasLos(u.x, u.y, e.x, e.y)) { bd = d; best = e; }
    }
    return best;
  }

  function fire(u, t, s) {
    const d = dist(u.x, u.y, t.x, t.y);
    const falloff = Math.max(0.55, 1 - d / (u.def.range * 1.6));
    let acc = u.def.acc * falloff;
    if (u.supp > 50) acc *= 0.6;
    if (inCover(t.x, t.y)) acc += R.coverDefBonus;
    const hit = Math.random() < Math.min(0.95, acc);
    const suppMul = inCover(t.x, t.y) ? R.coverSuppReduction : 1;
    if (hit) {
      t.hp -= u.def.dmg;
      t.supp = Math.min(100, t.supp + u.def.supp * suppMul);
    } else {
      t.supp = Math.min(100, t.supp + u.def.supp * 0.5 * suppMul);
    }
    if (t.hp <= 0 && t.alive) { t.alive = false; t.hp = 0; }
    u.angle = Math.atan2(t.y - u.y, t.x - u.x);
  }

  function medicsAct(u, s, dt) {
    if (!u.def.healRadius) return;
    u.healCd -= dt;
    if (u.healCd > 0) return;
    u.healCd = u.def.healInterval;
    let worst = null;
    for (const a of s.units) {
      if (!a.alive || a.side !== u.side || a.hp >= a.maxHp) continue;
      if (dist(u.x, u.y, a.x, a.y) <= u.def.healRadius &&
          (!worst || a.hp / a.maxHp < worst.hp / worst.maxHp)) worst = a;
    }
    if (worst) worst.hp = Math.min(worst.maxHp, worst.hp + u.def.healAmount);
  }

  function updateFlags(s, dt) {
    for (const f of s.flags) {
      let p = 0, e = 0;
      for (const u of s.units) {
        if (!u.alive) continue;
        if (dist(u.x, u.y, f.x, f.y) <= R.captureRadius) {
          if (u.side === "player") p++; else e++;
        }
      }
      const sole = (p > 0 && e === 0) ? "player" : (e > 0 && p === 0) ? "enemy" : null;
      if (sole && sole === f.sole) f.soleT += dt;
      else { f.sole = sole; f.soleT = 0; }
      if (sole && f.soleT > R.contestGrace) {
        const rate = dt / R.captureTime;
        f.cap[sole] = Math.min(1, f.cap[sole] + rate);
        const other = sole === "player" ? "enemy" : "player";
        f.cap[other] = Math.max(0, f.cap[other] - rate * 0.5);
        if (f.cap[sole] >= 1 && f.owner !== sole) {
          f.owner = sole; f.cap[sole] = 1; f.cap[other] = 0;
        }
      } else if (!sole) {
        // contested or empty: slight decay on both
        f.cap.player = Math.max(0, f.cap.player - dt / (R.captureTime * 2));
        f.cap.enemy  = Math.max(0, f.cap.enemy  - dt / (R.captureTime * 2));
      }
    }
  }

  function checkEnd(s) {
    if (s.status !== "playing") return;
    const pAlive = aliveUnits(s, "player").length;
    const eAlive = aliveUnits(s, "enemy").length;
    if (R.winByElimination) {
      if (pAlive === 0) { s.status = "lost"; s.result = "squad wiped"; return; }
      if (eAlive === 0) { s.status = "won"; s.result = "enemy eliminated"; return; }
    }
    const owners = s.flags.map(f => f.owner);
    if (owners.every(o => o === "player")) { s.status = "won"; s.result = "objectives captured"; }
    else if (owners.every(o => o === "enemy")) { s.status = "lost"; s.result = "objectives lost"; }
  }

  function step(s, dt) {
    if (s.status !== "playing") return;
    s.time += dt;
    for (const u of s.units) {
      if (!u.alive) continue;
      u.cooldown -= dt;
      // suppression decay; unpin hysteresis
      u.supp = Math.max(0, u.supp - (u.pinned ? R.pinDecay : R.moveSuppDecay) * dt);
      if (u.pinned && u.supp < R.pinnedUntil) u.pinned = false;
      if (!u.pinned && u.supp >= R.pinnedAt) u.pinned = true;

      if (!u.pinned) {
        // combat: acquire + fire (independent of movement)
        const t = acquireTarget(u, s);
        if (t) {
          if (u.cooldown <= 0) { fire(u, t, s); u.cooldown = u.def.interval * (0.85 + Math.random() * 0.3); }
        }
        moveUnit(u, dt);
        medicsAct(u, s, dt);
      }
    }
    updateFlags(s, dt);
    checkEnd(s);
  }

  const API = { createGame, step, issueOrder, unitNear, aliveUnits, hasLos, inCover, tileAt };
  root.GF_SIM = API;
  if (typeof module !== "undefined" && module.exports) module.exports = API;
})(typeof window !== "undefined" ? window : globalThis);
