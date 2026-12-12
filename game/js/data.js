/*
   Original WWII tactics-lite battlefield; mechanics inspired by the
   documented demo concept (WWII strategy/shooter, two demo versions). */
(function (root) {
  "use strict";

  // 16 x 13 battlefield. '#'=impassable rubble/building 'h'=hedgerow
  // (blocks move+LOS, gives adjacent cover) '.'=open ground 'F'=flag tile
  const MAP = [
    "################",
    "#..............#",
    "#.hh..####..hh.#",
    "#..............#",
    "#..##......##..#",
    "#......##......#",
    "#.hh...FF...hh.#",
    "#......##......#",
    "#..##......##..#",
    "#..............#",
    "#.hh..####..hh.#",
    "#..............#",
    "################"
  ];

  const DATA = {
    map: MAP,
    cols: 16, rows: 13,
    flags: [ { x: 7, y: 6 }, { x: 8, y: 6 } ],
    playerSpawn: [ {x:2,y:5},{x:2,y:7},{x:4,y:6},{x:1,y:6},{x:2,y:9} ],
    enemySpawn:  [ {x:13,y:5},{x:13,y:7},{x:11,y:6},{x:14,y:6},{x:13,y:9} ],
    // squad: 3 riflemen, 1 medic, 1 MG team — mirrored for both sides
    squad: [
      { type: "rifle", count: 3 },
      { type: "medic", count: 1 },
      { type: "mg",    count: 1 }
    ],
    unitDefs: {
      rifle: { hp: 40,  speed: 3.0, range: 6.0, dmg: 9,  acc: 0.50, interval: 1.4, supp: 12, radius: 0.32, label: "Rifleman" },
      medic: { hp: 30,  speed: 3.2, range: 4.0, dmg: 4,  acc: 0.40, interval: 1.8, supp: 8,  radius: 0.32, label: "Medic",   healRadius: 3.0, healAmount: 6, healInterval: 2.0 },
      mg:    { hp: 70,  speed: 2.2, range: 8.0, dmg: 5,  acc: 0.42, interval: 0.55, supp: 22, radius: 0.4,  label: "MG Team" }
    },
    rules: {
      captureRadius: 1.7,
      captureTime: 6.0,          // seconds of sole presence to capture
      contestGrace: 0.5,         // presence must be sole this long before progress moves
      coverDefBonus: 0.20,       // accuracy bonus when target near cover
  "coverSuppReduction": 0.5,  // suppression taken multiplier near cover
      pinnedAt: 80, pinnedUntil: 40, pinDecay: 6, suppDecay: 4,
      moveSuppDecay: 3,
      losStep: 0.2,              // raycast sample step in tiles
      winByElimination: true
    },
    colors: {
      player: "#5aa7ff", enemy: "#ff6a55", flagP: "#5aa7ff", flagE: "#ff6a55",
      hedge: "#1d4a2a", rubble: "#3a3f4a", ground: "#232a20", flag: "#e8c96a"
    }
  };

  root.GF_DATA = DATA;
  if (typeof module !== "undefined" && module.exports) module.exports = DATA;
})(typeof window !== "undefined" ? window : globalThis);
