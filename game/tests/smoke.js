#!/usr/bin/env node
/*
   Drives the real sim: orders, movement, LOS combat, cover, suppression,
   pinning, medic healing, flag capture, win and lose paths. */
"use strict";

require("../js/data.js");
const SIM = require("../js/sim.js");
const D = require("../js/data.js");

let failures = 0;
function check(c, l) { if (c) console.log("  ok  " + l); else { failures++; console.log("  FAIL " + l); } }
const DT = 1 / 60;

function run(seconds, s) {
  const steps = Math.round(seconds / DT);
  for (let i = 0; i < steps; i++) {
    if (s.status === "won" || s.status === "lost") break;
    SIM.step(s, DT);
  }
  return s;
}

console.log("== boot + squad composition");
let s = SIM.createGame();
check(s.status === "playing", "game starts playing");
check(s.units.length === 10, "10 units fielded (5v5)");
check(SIM.aliveUnits(s, "player").length === 5, "5 player units");
check(s.flags.length === 2 && s.flags.every(f => f.owner === null), "2 neutral flags");

console.log("\n== map connectivity: spawns reach flags");
// BFS over walkable tiles (not '#' or 'h')
const walk = (x, y) => {
  const c = D.map[y] && D.map[y][x];
  return c !== undefined && c !== "#" && c !== "h";
};
const seen = new Set(["2,5"]); const q = [[2, 5]];
while (q.length) {
  const [x, y] = q.pop();
  for (const [dx, dy] of [[1,0],[-1,0],[0,1],[0,-1]]) {
    const nx = x + dx, ny = y + dy, k = nx + "," + ny;
    if (walk(nx, ny) && !seen.has(k)) { seen.add(k); q.push([nx, ny]); }
  }
}
check(seen.has("7,6") && seen.has("8,6"), "both flag tiles reachable from player spawn");
check(seen.has("13,5") && seen.has("13,9"), "enemy spawn reachable");

console.log("\n== move orders");
s = SIM.createGame();
const p0 = s.units.filter(u => u.side === "player");
SIM.issueOrder(s, p0.map(u => u.id), 7, 6); // flag 1
const sx = p0.map(u => u.x), sy = p0.map(u => u.y);
run(4, s);
const avgMove = p0.reduce((a, u, i) => a + Math.hypot(u.x - sx[i], u.y - sy[i]), 0) / p0.length;
check(avgMove > 1.0, `units moved toward order (avg ${avgMove.toFixed(1)} tiles)`);
check(p0.some(u => u.x > 3.5), "units advanced right across the field");

console.log("\n== combat: enemies in range exchange fire");
s = SIM.createGame();
// park a player rifle and enemy rifle facing each other in the open at row 1
const pu = s.units.find(u => u.side === "player" && u.type === "rifle");
const eu = s.units.find(u => u.side === "enemy" && u.type === "rifle");
// clear everyone else far away & passive? keep them — they may interfere; move them to corners
for (const u of s.units) {
  if (u === pu) { u.x = 4.5; u.y = 1.5; }
  else if (u === eu) { u.x = 8.5; u.y = 1.5; }
  else if (u.side === "player") { u.x = 1.5; u.y = 11.5; }
  else { u.x = 14.5; u.y = 11.5; }
}
const hp0 = pu.hp + eu.hp;
run(12, s);
check(pu.hp + eu.hp < hp0, "firefight damaged units (hp " + hp0 + " -> " + (pu.hp + eu.hp) + ")");
check(pu.supp > 0 || eu.supp > 0 || pu.hp < pu.maxHp || eu.hp < eu.maxHp, "suppression or damage applied");

console.log("\n== cover: adjacent rubble/hedge grants cover");
check(SIM.inCover(5.5, 4.5) === true, "tile (5,4) counts as cover (adjacent rubble)");
check(SIM.inCover(5.5, 6.5) === false, "open tile (5,6) is not cover");
// column 5 is a fully-open lane: (5,4) is cover (next to '#' at (4,4)),
// (5,6) is open. MG at (5,2) has LOS down the lane to both targets.
function suppTest(tx, ty) {
  const s2 = SIM.createGame();
  const m = s2.units.find(u => u.side === "player" && u.type === "mg");
  const t2 = s2.units.find(u => u.side === "enemy" && u.type === "rifle");
  for (const u of s2.units) if (u !== m && u !== t2) u.alive = false;
  m.x = 5.5; m.y = 2.5; m.cooldown = 0;
  t2.x = tx; t2.y = ty; t2.supp = 0; t2.hp = t2.maxHp;
  run(6, s2);
  return t2.supp;
}
const suppCov = suppTest(5.5, 4.5);   // target in cover
const suppOpen = suppTest(5.5, 6.5);  // target in open
check(suppCov < suppOpen, `cover reduces suppression (cover=${suppCov.toFixed(0)} open=${suppOpen.toFixed(0)})`);

console.log("\n== pinning: high suppression stops actions");
s = SIM.createGame();
const pin = s.units.find(u => u.side === "player" && u.type === "rifle");
const pinFoe = s.units.find(u => u.side === "enemy");
for (const u of s.units) if (u !== pin && u !== pinFoe) u.alive = false;
pinFoe.x = 14.5; pinFoe.y = 1.5; // far corner, out of range
pin.x = 5.5; pin.y = 5.5; pin.supp = 85; pin.order = { x: 10.5, y: 5.5 };
run(1.5, s);
check(pin.pinned === true, "unit pins at supp>=80");
const px = pin.x;
run(3, s);
check(Math.abs(pin.x - px) < 0.05, "pinned unit does not move");

console.log("\n== medic healing");
s = SIM.createGame();
const med = s.units.find(u => u.side === "player" && u.type === "medic");
const wounded = s.units.find(u => u.side === "player" && u.type === "rifle");
const medFoe = s.units.find(u => u.side === "enemy");
for (const u of s.units) if (u.side === "enemy" && u !== medFoe) u.alive = false;
medFoe.x = 14.5; medFoe.y = 1.5; // keep one enemy alive so the sim doesn't end on elimination
wounded.hp = 10; med.x = 2.5; med.y = 5.5; wounded.x = 3.5; wounded.y = 5.5;
run(5, s);
check(wounded.hp > 10, `medic healed ally (${wounded.hp.toFixed(0)} hp)`);

console.log("\n== flag capture -> win");
s = SIM.createGame();
// one player unit on each flag, one enemy far away and harmless
const flags = s.flags;
const cap1 = s.units.find(u => u.side === "player");
const cap2 = s.units.find(u => u.side === "player" && u !== cap1);
const farEnemy = s.units.find(u => u.side === "enemy");
for (const u of s.units) {
  if (u.side === "enemy" && u !== farEnemy) u.alive = false;
  u.order = null;
}
cap1.x = flags[0].x; cap1.y = flags[0].y;
cap2.x = flags[1].x; cap2.y = flags[1].y;
farEnemy.x = 1.5; farEnemy.y = 11.5;
// keep player units from wandering: no orders, enemies dead-ish far
run(10, s);
check(s.flags.every(f => f.owner === "player"), "both flags captured by player");
check(s.status === "won", "all objectives -> VICTORY (won)");

console.log("\n== elimination -> win / lose");
s = SIM.createGame();
for (const u of s.units) if (u.side === "enemy") u.alive = false;
SIM.step(s, DT);
check(s.status === "won", "enemy squad wiped -> won");
s = SIM.createGame();
for (const u of s.units) if (u.side === "player") u.alive = false;
SIM.step(s, DT);
check(s.status === "lost", "player squad wiped -> lost");

console.log("\n== long-run stability (90s both sides advance on flags)");
s = SIM.createGame();
const pIds = s.units.filter(u => u.side === "player").map(u => u.id);
const eIds = s.units.filter(u => u.side === "enemy").map(u => u.id);
SIM.issueOrder(s, pIds, 7, 6);
SIM.issueOrder(s, eIds, 8, 6);
run(90, s);
check(["playing", "won", "lost"].includes(s.status), "sim stable after 90s: " + s.status);
check(s.units.every(u => isFinite(u.x) && isFinite(u.y) && isFinite(u.hp)), "unit state finite");

console.log(failures === 0 ? "\nSMOKE PASS" : `\nSMOKE FAIL (${failures})`);
process.exit(failures ? 1 : 0);
