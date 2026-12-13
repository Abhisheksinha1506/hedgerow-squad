/* render.js — Canvas renderer for the WWII tactics sim.
   Pseudo-3D battlefield: textured farmland, hedgerows, rubble,
   helmeted soldiers with rifles/medic packs/MG teams, flag capture
   rings, tracers on fire, dust on death. */
(function (root) {
  "use strict";

  const FX = (typeof window !== "undefined" ? window.FX : require("./fx.js"));

  // renderer-side flourish state (not sim)
  let parts = [];
  let lastHp = new Map();
  let lastFrame = 0;

  function puff(x, y, color, n) {
    for (let i = 0; i < (n || 6); i++) {
      const a = Math.random() * Math.PI * 2, sp = 20 + Math.random() * 60;
      parts.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 20, life: 0.5 + Math.random() * 0.4, max: 0.9, color, r: 2 + Math.random() * 3 });
    }
  }

  function render(ctx, s, view, t) {
    const D = root.GF_DATA, C = D.colors;
    const W = D.cols, H = D.rows;
    const dt = Math.min(0.05, Math.max(0.001, t - lastFrame || 0.016));
    lastFrame = t;

    // step renderer particles
    for (const pt of parts) { pt.x += pt.vx * dt; pt.y += pt.vy * dt; pt.vy += 60 * dt; pt.life -= dt; }
    parts = parts.filter(p => p.life > 0);
    if (parts.length > 400) parts.splice(0, parts.length - 400);

    const ts = Math.min(view.w / W, view.h / H) * 0.94;
    const ox = (view.w - W * ts) / 2, oy = (view.h - H * ts) / 2 - ts * 0.4;
    const px = (x) => ox + x * ts, py = (y) => oy + y * ts;

    // ---- backdrop: evening farmland ----
    const sky = ctx.createLinearGradient(0, 0, 0, view.h);
    sky.addColorStop(0, "#1a2030");
    sky.addColorStop(0.5, "#2c3226");
    sky.addColorStop(1, "#171a12");
    ctx.fillStyle = sky; ctx.fillRect(0, 0, view.w, view.h);

    // board shadow
    ctx.fillStyle = "rgba(0,0,0,0.45)";
    ctx.fillRect(ox - 6, oy - 2, W * ts + 12, H * ts + 14);

    // ---- tiles ----
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const c = D.map[y][x];
      const X = px(x), Y = py(y);
      if (c === "#" || c === "h") {
        const hgt = c === "#" ? ts * 0.9 : ts * 0.55;
        // side face (dirt/rubble base)
        ctx.fillStyle = c === "#" ? "#3a342c" : "#1c3018";
        ctx.fillRect(X, Y + hgt * 0.35, ts, ts - hgt * 0.35 + 2);
        // top face
        if (c === "#") {
          // ruined building / rubble block
          const g = ctx.createLinearGradient(X, Y, X, Y + ts - hgt * 0.35);
          g.addColorStop(0, "#4a4f5c"); g.addColorStop(1, "#2c303c");
          ctx.fillStyle = g;
          ctx.fillRect(X + 1, Y, ts - 2, ts - hgt * 0.35 - 1);
          // broken roofline + windows
          ctx.fillStyle = "#1c1f28";
          ctx.fillRect(X + ts * 0.2, Y + ts * 0.18, ts * 0.6, ts * 0.3);
          ctx.fillStyle = "rgba(255,210,120,0.25)";
          for (let wy = 0; wy < 2; wy++) for (let wx = 0; wx < 3; wx++) {
            if ((x * 7 + y * 13 + wx * 5 + wy) % 4 === 0) continue;
            ctx.fillRect(X + ts * (0.28 + wx * 0.18), Y + ts * (0.24 + wy * 0.14), ts * 0.1, ts * 0.09);
          }
          ctx.fillStyle = "rgba(255,255,255,0.08)";
          ctx.fillRect(X + 1, Y, ts - 2, ts * 0.1);
        } else {
          // hedgerow: leafy mound
          const g = ctx.createRadialGradient(X + ts / 2, Y + ts * 0.3, 2, X + ts / 2, Y + ts * 0.45, ts * 0.6);
          g.addColorStop(0, "#3f7a3a"); g.addColorStop(1, "#1d4a2a");
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.ellipse(X + ts / 2, Y + ts * 0.42, ts * 0.48, ts * (0.34 - hgt * 0.1), 0, 0, Math.PI * 2);
          ctx.fill();
          // leaf speckles
          ctx.fillStyle = "rgba(120,200,90,0.5)";
          for (let i = 0; i < 6; i++) {
            const lx = X + ts * (0.2 + ((x * 31 + y * 17 + i * 13) % 60) / 100);
            const ly = Y + ts * (0.25 + ((x * 11 + y * 29 + i * 7) % 40) / 100);
            ctx.fillRect(lx, ly, 2, 2);
          }
        }
      } else {
        // farmland: plowed rows with variation
        ctx.fillStyle = ((x + y) % 2) ? C.ground : "#28301f";
        ctx.fillRect(X, Y, ts, ts);
        ctx.strokeStyle = "rgba(0,0,0,0.12)"; ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(X, Y + ts / 2); ctx.lineTo(X + ts, Y + ts / 2);
        ctx.moveTo(X + ts / 2, Y); ctx.lineTo(X + ts / 2, Y + ts);
        ctx.stroke();
        // flag tile marker
        if (D.map[y][x] === "F" || s.flags.some(f => Math.floor(f.x) === x && Math.floor(f.y) === y)) {
          ctx.fillStyle = "rgba(232,201,106,0.12)";
          ctx.fillRect(X, Y, ts, ts);
        }
      }
    }

    // board edge frame
    ctx.strokeStyle = "#4a4436"; ctx.lineWidth = 6;
    ctx.strokeRect(ox - 4, oy - 4, W * ts + 8, H * ts + 8);

    // ---- flags ----
    for (const f of s.flags) {
      const fx = px(f.x), fy = py(f.y);
      const col = f.owner === "player" ? C.flagP : f.owner === "enemy" ? C.flagE : C.flag;
      // pole shadow + pole
      ctx.strokeStyle = "#6b6250"; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(fx + 2, fy + ts * 0.15); ctx.lineTo(fx + 2, fy - ts * 0.6); ctx.stroke();
      // waving pennant
      const wave = Math.sin(t * 5 + f.x) * ts * 0.06;
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.moveTo(fx, fy - ts * 0.58);
      ctx.quadraticCurveTo(fx + ts * 0.28, fy - ts * 0.5 + wave, fx + ts * 0.52, fy - ts * 0.38 + wave);
      ctx.lineTo(fx, fy - ts * 0.28);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = "rgba(0,0,0,0.4)"; ctx.lineWidth = 1; ctx.stroke();
      // base ring
      ctx.strokeStyle = "rgba(232,201,106,0.5)"; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.ellipse(fx, fy + ts * 0.12, ts * 0.3, ts * 0.12, 0, 0, Math.PI * 2); ctx.stroke();
      // capture progress arc
      const prog = Math.max(f.cap.player, f.cap.enemy);
      const side = f.cap.player >= f.cap.enemy ? "player" : "enemy";
      if (prog > 0.02) {
        ctx.strokeStyle = side === "player" ? C.flagP : C.flagE;
        ctx.lineWidth = 4;
        ctx.beginPath(); ctx.arc(fx, fy + ts * 0.12, ts * 0.42, -Math.PI / 2, -Math.PI / 2 + prog * Math.PI * 2); ctx.stroke();
      }
      if (f.owner) {
        FX.text(ctx, f.owner === "player" ? "P" : "E", fx, fy + ts * 0.72, Math.round(ts * 0.42), col, { bold: true, align: "center" });
      }
    }

    // death-puff detection over ALL units (dead ones vanish from draw list)
    for (const u of s.units) {
      const prev = lastHp.get(u.id);
      if (prev !== undefined && prev > 0 && u.hp <= 0) {
        puff(px(u.x), py(u.y), u.side === "player" ? C.player : C.enemy, 8);
      }
      lastHp.set(u.id, u.hp);
    }

    // ---- units ----
    const units = s.units.filter(u => u.alive && u.hp > 0).sort((a, b) => a.y - b.y);
    for (const u of units) {
      const ux = px(u.x), uy = py(u.y);
      const r = u.def.radius * ts * 1.5;
      const col = u.side === "player" ? C.player : C.enemy;
      const pinned = u.pinned;

      // shadow
      ctx.fillStyle = "rgba(0,0,0,0.4)";
      ctx.beginPath(); ctx.ellipse(ux + r * 0.2, uy + r * 0.45, r, r * 0.5, 0, 0, Math.PI * 2); ctx.fill();

      // order marker under unit
      if (u.order) {
        const mx = px(u.order.x), my = py(u.order.y);
        const pulse = 0.5 + 0.5 * Math.sin(t * 6);
        ctx.strokeStyle = `rgba(255,220,90,${0.4 + pulse * 0.4})`; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.arc(mx, my, ts * 0.18 + pulse * 2, 0, Math.PI * 2); ctx.stroke();
        ctx.fillStyle = `rgba(255,220,90,${0.5 + pulse * 0.3})`;
        ctx.beginPath(); ctx.arc(mx, my, 2.5, 0, Math.PI * 2); ctx.fill();
      }

      ctx.save();
      ctx.translate(ux, uy); ctx.rotate(u.angle);
      const body = pinned ? "#6b6f78" : col;

      if (u.type === "mg") {
        // MG team: wider silhouette, tripod gun + ammo box
        FX.glow(ctx, 0, 0, r * 1.3, body, 0.15);
        ctx.fillStyle = FX.shade(body, -0.3);
        // tripod legs
        ctx.strokeStyle = "#2a2d33"; ctx.lineWidth = 3; ctx.lineCap = "round";
        ctx.beginPath(); ctx.moveTo(-r * 0.5, -r * 0.2); ctx.lineTo(-r * 0.9, -r * 0.7); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(-r * 0.5, r * 0.2); ctx.lineTo(-r * 0.9, r * 0.7); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(-r * 0.5, 0); ctx.lineTo(-r * 1.1, 0); ctx.stroke();
        // gun body
        ctx.fillStyle = body;
        ctx.beginPath(); ctx.ellipse(0, 0, r * 0.9, r * 0.55, 0, 0, Math.PI * 2); ctx.fill();
        // ammo can
        ctx.fillStyle = "#4a4436";
        ctx.fillRect(-r * 0.3, r * 0.55, r * 0.5, r * 0.35);
        // barrel
        ctx.fillStyle = "#1c1e24";
        ctx.fillRect(r * 0.6, -r * 0.12, r * 0.9, r * 0.24);
        // crew helmet
        ctx.fillStyle = "#3d4433";
        ctx.beginPath(); ctx.arc(r * 0.25, 0, r * 0.32, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = "#22251c"; ctx.lineWidth = 1.5; ctx.stroke();
      } else {
        // rifleman / medic: torso + head + rifle
        // legs hint
        ctx.fillStyle = FX.shade(body, -0.35);
        ctx.beginPath(); ctx.ellipse(-r * 0.35, 0, r * 0.4, r * 0.75, 0, 0, Math.PI * 2); ctx.fill();
        // torso
        ctx.fillStyle = body;
        ctx.beginPath(); ctx.ellipse(0, 0, r * 0.95, r * 0.62, 0, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = "rgba(0,0,0,0.45)"; ctx.lineWidth = 1.5; ctx.stroke();
        // backpack
        ctx.fillStyle = FX.shade(body, -0.2);
        ctx.beginPath(); ctx.ellipse(-r * 0.35, 0, r * 0.35, r * 0.42, 0, 0, Math.PI * 2); ctx.fill();
        // medic armband / rifle
        if (u.type === "medic") {
          ctx.fillStyle = "#f2f2f2";
          ctx.fillRect(r * 0.1, -r * 0.5, r * 0.5, r * 0.22);
          ctx.fillStyle = "#c0392b";
          ctx.fillRect(r * 0.28, -r * 0.42, r * 0.14, r * 0.06);
          ctx.fillRect(r * 0.33, -r * 0.47, r * 0.04, r * 0.16);
          // medic bag
          ctx.fillStyle = "#e8e4d8";
          ctx.fillRect(-r * 0.5, r * 0.4, r * 0.35, r * 0.3);
          ctx.fillStyle = "#c0392b";
          ctx.fillRect(-r * 0.42, r * 0.48, r * 0.19, r * 0.06);
        } else {
          // rifle held forward
          ctx.fillStyle = "#3a2f22";
          ctx.fillRect(r * 0.5, -r * 0.1, r * 1.1, r * 0.16);
          ctx.fillStyle = "#22201c";
          ctx.fillRect(r * 1.35, -r * 0.13, r * 0.3, r * 0.22);
        }
        // helmet
        ctx.fillStyle = pinned ? "#555a63" : (u.side === "player" ? "#4a5a3a" : "#5a4a42");
        ctx.beginPath(); ctx.arc(r * 0.35, 0, r * 0.38, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = "rgba(0,0,0,0.5)"; ctx.lineWidth = 1.5; ctx.stroke();
        // helmet brim
        ctx.fillStyle = "rgba(0,0,0,0.25)";
        ctx.beginPath(); ctx.ellipse(r * 0.35, 0, r * 0.42, r * 0.16, 0, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();

      // pinned indicator
      if (pinned) {
        FX.text(ctx, "!", ux, uy - r - ts * 0.3, Math.round(ts * 0.5), "#ffd54f", { bold: true, align: "center" });
      }

      // hp + suppression bars
      const bw = r * 2.4, bx = ux - bw / 2, by = uy - r - ts * 0.28;
      ctx.fillStyle = "rgba(0,0,0,0.6)"; ctx.fillRect(bx - 1, by - 1, bw + 2, 9);
      ctx.fillStyle = u.hp / u.maxHp > 0.4 ? "#7ee08a" : "#ff7a5a";
      ctx.fillRect(bx, by, bw * Math.max(0, u.hp / u.maxHp), 3.5);
      if (u.supp > 5) {
        ctx.fillStyle = "#e8c96a";
        ctx.fillRect(bx, by + 4.5, bw * Math.min(1, u.supp / 100), 2);
      }
      // selection ring
      if (u.selected) {
        ctx.strokeStyle = "rgba(255,255,255,0.9)"; ctx.lineWidth = 2;
        ctx.setLineDash([5, 4]); ctx.lineDashOffset = -t * 20;
        ctx.beginPath(); ctx.arc(ux, uy, r + 4, 0, Math.PI * 2); ctx.stroke();
        ctx.setLineDash([]);
      }
    }

    // ---- renderer particles ----
    for (const pt of parts) {
      ctx.globalAlpha = Math.max(0, pt.life / pt.max);
      ctx.fillStyle = pt.color;
      ctx.beginPath(); ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 1;
    }

    // cleanup stale hp map entries
    const live = new Set(units.map(u => u.id));
    for (const k of lastHp.keys()) if (!live.has(k)) lastHp.delete(k);

    FX.vignette(ctx, view.w, view.h, 0.35);
  }

  root.GF_RENDER = { render };
  if (typeof module !== "undefined" && module.exports) module.exports = root.GF_RENDER;
})(typeof window !== "undefined" ? window : globalThis);
