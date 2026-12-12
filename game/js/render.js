/* render.js — pseudo-3D Canvas renderer for the WWII tactics sim.
   Top-down board with extruded cover blocks, unit discs, HP/suppression
   bars, flags with capture progress, selection rings, order markers. */
(function (root) {
  "use strict";

  function render(ctx, s, view, t) {
    const D = root.GF_DATA, C = D.colors;
    const W = D.cols, H = D.rows;
    const ts = Math.min(view.w / W, view.h / H) * 0.94;
    const ox = (view.w - W * ts) / 2, oy = (view.h - H * ts) / 2 - ts * 0.4;
    const px = (x) => ox + x * ts, py = (y) => oy + y * ts;

    ctx.fillStyle = "#0b0e08";
    ctx.fillRect(0, 0, view.w, view.h);

    // ground + cover tiles
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const c = D.map[y][x];
      const X = px(x), Y = py(y);
      if (c === "#" || c === "h") {
        // extruded block: side faces then top
        const hgt = c === "#" ? ts * 0.9 : ts * 0.55;
        ctx.fillStyle = c === "#" ? "#23262e" : "#16281a";
        ctx.fillRect(X, Y + hgt * 0.35, ts, ts);
        ctx.fillStyle = c === "#" ? C.rubble : C.hedge;
        ctx.fillRect(X, Y, ts, ts - hgt * 0.35);
        ctx.fillStyle = "rgba(255,255,255,.05)";
        ctx.fillRect(X, Y, ts, ts * 0.12);
      } else {
        ctx.fillStyle = ((x + y) % 2) ? C.ground : "#28301f";
        ctx.fillRect(X, Y, ts, ts);
      }
    }

    // flags
    for (const f of s.flags) {
      const fx = px(f.x), fy = py(f.y);
      const col = f.owner === "player" ? C.flagP : f.owner === "enemy" ? C.flagE : C.flag;
      ctx.strokeStyle = "#8a8f98"; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(fx, fy + ts * 0.1); ctx.lineTo(fx, fy - ts * 0.55); ctx.stroke();
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.moveTo(fx, fy - ts * 0.55); ctx.lineTo(fx + ts * 0.5, fy - ts * 0.42); ctx.lineTo(fx, fy - ts * 0.29);
      ctx.closePath(); ctx.fill();
      // capture progress ring
      const prog = Math.max(f.cap.player, f.cap.enemy);
      if (prog > 0 && !f.owner) {
        ctx.strokeStyle = f.cap.player >= f.cap.enemy ? C.flagP : C.flagE;
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(fx, fy + ts * 0.1, ts * 0.42, -Math.PI / 2, -Math.PI / 2 + prog * Math.PI * 2); ctx.stroke();
      }
      if (f.owner) {
        ctx.fillStyle = col; ctx.font = `bold ${Math.round(ts * 0.5)}px monospace`;
        ctx.textAlign = "center"; ctx.fillText(f.owner === "player" ? "P" : "E", fx, fy + ts * 0.75);
      }
    }

    // units sorted by y for slight depth feel
    const units = s.units.filter(u => u.alive).sort((a, b) => a.y - b.y);
    for (const u of units) {
      const ux = px(u.x), uy = py(u.y);
      const r = u.def.radius * ts * 1.15;
      const col = u.side === "player" ? C.player : C.enemy;
      // shadow
      ctx.fillStyle = "rgba(0,0,0,.35)";
      ctx.beginPath(); ctx.ellipse(ux + r * 0.25, uy + r * 0.4, r, r * 0.55, 0, 0, Math.PI * 2); ctx.fill();
      // body
      ctx.fillStyle = u.pinned ? "#6b6f78" : col;
      ctx.beginPath(); ctx.arc(ux, uy, r, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "rgba(0,0,0,.5)"; ctx.lineWidth = 1.5; ctx.stroke();
      // facing tick
      ctx.strokeStyle = "#fff"; ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(ux, uy);
      ctx.lineTo(ux + Math.cos(u.angle) * r * 1.25, uy + Math.sin(u.angle) * r * 1.25);
      ctx.stroke();
      // type glyph
      ctx.fillStyle = "#fff"; ctx.font = `bold ${Math.round(r * 0.95)}px monospace`;
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText(u.type === "mg" ? "M" : u.type === "medic" ? "+" : "•", ux, uy + 0.5);
      ctx.textBaseline = "alphabetic";
      // hp bar
      const bw = r * 2.2, bx = ux - bw / 2, by = uy - r - ts * 0.22;
      ctx.fillStyle = "#000"; ctx.fillRect(bx - 1, by - 1, bw + 2, 4);
      ctx.fillStyle = u.hp / u.maxHp > 0.4 ? "#7ee08a" : "#ff7a5a";
      ctx.fillRect(bx, by, bw * (u.hp / u.maxHp), 2);
      // suppression bar (yellow)
      if (u.supp > 5) {
        ctx.fillStyle = "#e8c96a"; ctx.fillRect(bx, by + 3, bw * (u.supp / 100), 1.5);
      }
      // selection ring
      if (u.selected) {
        ctx.strokeStyle = "#fff"; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(ux, uy, r + 3, 0, Math.PI * 2); ctx.stroke();
      }
      // order marker
      if (u._fx) {
        const age = t - u._fx.t;
        if (age < 1.2) {
          const a = 1 - age / 1.2;
          ctx.strokeStyle = `rgba(255,220,90,${a})`; ctx.lineWidth = 2;
          const mx = px(u._fx.x), my = py(u._fx.y);
          ctx.beginPath(); ctx.moveTo(mx - 5, my - 5); ctx.lineTo(mx + 5, my + 5);
          ctx.moveTo(mx + 5, my - 5); ctx.lineTo(mx - 5, my + 5); ctx.stroke();
        } else u._fx = null;
      }
    }
  }

  root.GF_RENDER = { render };
  if (typeof module !== "undefined" && module.exports) module.exports = root.GF_RENDER;
})(typeof window !== "undefined" ? window : globalThis);
