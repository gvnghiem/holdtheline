/* HOLD THE LINE - Christmas Nightmare scenery and weather. Defines window.Xmas.
   geom = {W, H, PX(x,z), PY(z), S(z)} */
(function () {
'use strict';
var TAU = Math.PI * 2, INK = '#0c0e18';
var BULBS = ['#ff4046', '#4dff8a', '#ffd23a', '#52b6ff'];

function canvas(w, h) { var c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h)); return c; }
function rng(seed) { var s = seed || 1; return function () { s = (s * 16807) % 2147483647; return s / 2147483647; }; }
function frac(v) { return v - Math.floor(v); }
function poly(c, pts, fill, stroke, lw) {
  c.beginPath(); c.moveTo(pts[0], pts[1]);
  for (var i = 2; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]);
  c.closePath(); c.fillStyle = fill; c.fill();
  if (stroke) { c.strokeStyle = stroke; c.lineWidth = lw || 1; c.stroke(); }
}
function line(c, pts, col, w) {
  c.beginPath(); c.moveTo(pts[0], pts[1]);
  for (var i = 2; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]);
  c.strokeStyle = col; c.lineWidth = w; c.stroke();
}
function ell(c, x, y, rx, ry, fill, rot) { c.beginPath(); c.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), rot || 0, 0, TAU); c.fillStyle = fill; c.fill(); }
function glow(c, x, y, r, rgb, a) {
  var g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, 'rgba(' + rgb + ',' + a + ')'); g.addColorStop(1, 'rgba(' + rgb + ',0)');
  c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2);
}

/* ------------------------------------------------------------------ static backdrop */
function moon(c, x, y) {
  glow(c, x, y, 80, '190,60,60', 0.45); glow(c, x, y, 38, '210,220,120', 0.3);
  var g = c.createRadialGradient(x - 6, y - 6, 2, x, y, 22);
  g.addColorStop(0, '#f2b08a'); g.addColorStop(0.55, '#c4473c'); g.addColorStop(1, '#6e1c2a');
  ell(c, x, y, 21, 21, g);
  [[-7, -4, 5], [6, 5, 6], [4, -9, 3], [-4, 10, 3.5], [11, -3, 2.5]].forEach(function (k) { ell(c, x + k[0], y + k[1], k[2], k[2] * 0.85, 'rgba(70,10,24,0.45)'); });
  c.lineCap = 'round';
  line(c, [x - 40, y + 7, x - 12, y + 5, x + 6, y + 8], 'rgba(20,18,40,0.75)', 4);
  line(c, [x - 6, y + 12, x + 34, y + 11], 'rgba(20,18,40,0.6)', 3);
}
function rooftops(c, W, top) {
  var R = rng(4242), x = -12;
  while (x < W + 10) {
    var w = 26 + R() * 30, wall = 6 + R() * 12, peak = 10 + R() * 14, y = top - wall;
    poly(c, [x, top + 1, x, y, x + w / 2, y - peak, x + w, y, x + w, top + 1], '#151a30');
    if (R() < 0.6) { // chimney
      var cx = x + w * (0.62 + R() * 0.15);
      c.fillStyle = '#151a30'; c.fillRect(cx, y - peak * 0.85, 5, peak * 0.7);
      c.fillStyle = '#c3d3ea'; c.fillRect(cx - 1, y - peak * 0.85 - 2, 7, 3);
    }
    // snow on the pitch with drips
    poly(c, [x - 2, y + 1, x + w / 2, y - peak - 2, x + w + 2, y + 1, x + w - 3, y + 3, x + w * 0.74, y - peak * 0.38, x + w * 0.64, y - peak * 0.3,
      x + w / 2, y - peak + 5, x + w * 0.34, y - peak * 0.34, x + w * 0.24, y - peak * 0.4, x + 3, y + 3], '#b4c6e2');
    if (R() < 0.45) { var wx = x + w * 0.3 + R() * w * 0.3, red = R() < 0.3; glow(c, wx + 2, y + wall * 0.45 + 2, 9, red ? '255,60,50' : '255,190,90', 0.55); c.fillStyle = red ? '#ff5a48' : '#ffd07a'; c.fillRect(wx, y + wall * 0.4, 4, 4); }
    x += w - 3;
  }
  // a crooked steeple
  var sx = W * 0.22;
  poly(c, [sx - 9, top, sx - 8, top - 40, sx + 2, top - 72, sx + 9, top - 39, sx + 9, top], '#10142a');
  poly(c, [sx - 9, top - 39, sx + 2, top - 74, sx + 1, top - 61, sx - 3, top - 47], '#b4c6e2');
  line(c, [sx + 2, top - 72, sx + 4, top - 84], '#10142a', 2); line(c, [sx - 1, top - 81, sx + 8, top - 79], '#10142a', 2);
}
/* a ragged strip of snow from road coordinate xa (inner) to xb (outer) */
function bank(c, geom, side, R) {
  var inner = [], outer = [], z;
  for (z = 1.25; z > -0.19; z -= 0.045) {
    var s = geom.S(z), xi = side * (0.99 - R() * 0.07), y = geom.PY(z);
    inner.push(geom.PX(xi, z), y - (2 + R() * 9) * s);
    outer.unshift(geom.PX(side * 1.125, z), y);
  }
  poly(c, inner.concat(outer), '#a9bcd8');
  for (z = 1.22; z > -0.12; z -= 0.05) {
    var k = geom.S(z), cx = geom.PX(side * (1.04 + R() * 0.05), z), cy = geom.PY(z), r = (10 + R() * 12) * k;
    ell(c, cx, cy - r * 0.22, r, r * 0.5, '#c8d8ee'); ell(c, cx - r * 0.2, cy - r * 0.36, r * 0.55, r * 0.24, '#eef6ff');
  }
}
function roadSnow(c, geom, R) {
  var i, j;
  for (i = 0; i < 70; i++) {
    var z = -0.12 + R() * 1.32, side = R() < 0.5 ? -1 : 1, x = side * (0.35 + R() * 0.6);
    if (i % 7 === 0) x = (R() - 0.5) * 0.7; // a few faint ones down the middle
    var s = geom.S(z), edge = Math.min(1, Math.abs(x) * 1.2), a = 0.07 + edge * 0.17;
    for (j = 0; j < 4; j++) ell(c, geom.PX(x, z) + (R() - 0.5) * 46 * s, geom.PY(z) + (R() - 0.5) * 9 * s, (9 + R() * 20) * s, (2.5 + R() * 5) * s, 'rgba(205,222,248,' + a * (0.55 + R() * 0.45) + ')');
  }
  // footprints wandering down the bridge
  [[-0.55, 0], [0.42, 1.9]].forEach(function (tr) {
    var n = 0;
    for (var z = 1.18; z > -0.1; z -= 0.035 + z * 0.012, n++) {
      var x = tr[0] + Math.sin(z * 6 + tr[1]) * 0.12 + (n % 2 ? 0.035 : -0.035), s = geom.S(z);
      ell(c, geom.PX(x, z), geom.PY(z) + 1.2 * s, 6 * s, 3.4 * s, 'rgba(215,230,255,0.22)');
      ell(c, geom.PX(x, z), geom.PY(z), 5 * s, 3 * s, 'rgba(6,10,20,0.5)');
    }
  });
}
function floe(c, x, y, w) {
  ell(c, x, y + w * 0.08, w, w * 0.26, '#516d92'); ell(c, x, y, w * 0.94, w * 0.21, '#c4d6ee');
}
function deadTree(c, x, y, s, seed) {
  var R = rng(seed), h = 120 * s, lean = (R() - 0.5) * 14 * s, i;
  c.lineCap = 'round';
  line(c, [x, y, x + lean, y - h], INK, 7 * s); line(c, [x, y, x + lean, y - h], '#3a2a24', 4 * s);
  for (i = 0; i < 7; i++) {
    var t = 0.16 + i * 0.115, by = y - h * t, bx = x + lean * t, len = (44 - i * 5) * s;
    [-1, 1].forEach(function (d) {
      var l = len * (0.6 + R() * 0.55), mx = bx + d * l * 0.55, my = by + 4 * s, ex = bx + d * l, ey = by + (12 + R() * 8) * s;
      line(c, [bx, by - 5 * s, mx, my, ex, ey], INK, 4.6 * s); line(c, [bx, by - 5 * s, mx, my, ex, ey], '#24382e', 2.6 * s);
      line(c, [mx, my, mx + d * 3 * s, my + 8 * s], '#24382e', 1.4 * s);
      line(c, [bx + d * 3 * s, by - 6 * s, mx, my - 2 * s], 'rgba(225,238,255,0.85)', 2 * s);
    });
    if (i === 2 || i === 4) { var ox = bx + (i === 2 ? -1 : 1) * len * 0.7, oy = by + 17 * s; line(c, [ox, oy - 8 * s, ox, oy], '#8d97a8', s); ell(c, ox, oy + 3 * s, 4.5 * s, 4.5 * s, i === 2 ? '#b8242e' : '#c99a2a'); ell(c, ox - 1.5 * s, oy + 1.5 * s, 1.4 * s, 1.2 * s, '#fff'); }
  }
  // fallen star hanging off the tip
  var tx = x + lean + 6 * s, ty = y - h + 4 * s, pts = [];
  for (i = 0; i < 10; i++) { var a = i * TAU / 10 + 0.5, r = (i % 2 ? 3.2 : 8) * s; pts.push(tx + Math.cos(a) * r, ty + Math.sin(a) * r); }
  poly(c, pts, '#d8ab34', INK, s);
}
function snowman(c, x, y, s, flip) {
  function ball(cx, cy, r) {
    var g = c.createRadialGradient(cx - r * 0.35, cy - r * 0.4, r * 0.1, cx, cy, r);
    g.addColorStop(0, '#f2f7ff'); g.addColorStop(1, '#8ea4c6');
    ell(c, cx, cy, r, r, g); c.strokeStyle = INK; c.lineWidth = 1.8 * s; c.stroke();
  }
  c.lineCap = 'round';
  line(c, [x - 16 * s, y - 42 * s, x - 36 * s, y - 58 * s, x - 40 * s, y - 70 * s], '#2a1c16', 3 * s); line(c, [x - 34 * s, y - 56 * s, x - 46 * s, y - 56 * s], '#2a1c16', 2 * s);
  line(c, [x + 16 * s, y - 42 * s, x + 34 * s, y - 34 * s, x + 44 * s, y - 40 * s], '#2a1c16', 3 * s);
  ball(x, y - 18 * s, 23 * s); ball(x + flip * 2 * s, y - 46 * s, 17 * s); ball(x + flip * 6 * s, y - 70 * s, 13 * s);
  var hx = x + flip * 6 * s, hy = y - 70 * s;
  // hollow eyes, jagged grin, crooked carrot
  ell(c, hx - 5 * s, hy - 3 * s, 3.4 * s, 4 * s, '#090a10'); ell(c, hx + 5 * s, hy - 3 * s, 3 * s, 3 * s, '#090a10');
  glow(c, hx - 5 * s, hy - 3 * s, 5 * s, '255,60,40', 0.95); glow(c, hx + 5 * s, hy - 3 * s, 4 * s, '255,60,40', 0.9);
  poly(c, [hx - 8 * s, hy + 4 * s, hx - 5 * s, hy + 7 * s, hx - 2 * s, hy + 5 * s, hx + 1 * s, hy + 8 * s, hx + 4 * s, hy + 5 * s, hx + 8 * s, hy + 3 * s, hx + 4 * s, hy + 11 * s, hx - 4 * s, hy + 11 * s], '#0d0a10');
  poly(c, [hx, hy - 1 * s, hx + flip * 17 * s, hy + 4 * s, hx, hy + 3 * s], '#e8761e', INK, s);
  // battered top hat and red scarf
  c.save(); c.translate(hx, hy - 11 * s); c.rotate(flip * 0.22);
  c.fillStyle = '#10111a'; c.fillRect(-14 * s, -2 * s, 28 * s, 4 * s); c.fillRect(-9 * s, -18 * s, 18 * s, 17 * s); c.fillStyle = '#8e1c24'; c.fillRect(-9 * s, -7 * s, 18 * s, 4 * s);
  c.restore();
  poly(c, [x - 11 * s, y - 60 * s, x + 16 * s, y - 60 * s, x + 14 * s, y - 54 * s, x - 10 * s, y - 54 * s], '#9c222c', INK, s);
  poly(c, [x - flip * 6 * s, y - 56 * s, x - flip * 17 * s, y - 34 * s, x - flip * 9 * s, y - 33 * s, x - flip * 1 * s, y - 54 * s], '#9c222c', INK, s);
  ell(c, x + flip * 2 * s, y - 45 * s, 2.4 * s, 2.4 * s, '#111'); ell(c, x + flip * 2 * s, y - 36 * s, 2.4 * s, 2.4 * s, '#111');
}
function railIcicles(c, geom, side, R) {
  for (var z = 1.18; z > -0.14; z -= 0.022) {
    var s = geom.S(z), x = geom.PX(side * 1.14, z) + (R() - 0.5) * 4, y = geom.PY(z) - 44 * s, len = (5 + R() * R() * 20) * s;
    poly(c, [x - 2.2 * s, y, x + 2.2 * s, y, x + (R() - 0.5) * s, y + len], 'rgba(200,228,255,0.85)');
    if (R() < 0.7) ell(c, x, y - 1.5 * s, 7 * s, 2.6 * s, '#e6f0ff');
  }
}

function backdrop(ctx, geom) {
  var W = geom.W, H = geom.H, top = geom.PY(1.25), R = rng(1225);
  ctx.save(); ctx.lineJoin = 'round';
  var g = ctx.createLinearGradient(0, 0, 0, top);
  g.addColorStop(0, 'rgba(60,8,30,0.35)'); g.addColorStop(1, 'rgba(120,40,60,0.18)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, top);
  moon(ctx, W * 0.8, top * 0.35);
  rooftops(ctx, W, top);
  // drifting ice on the river
  for (var i = 0; i < 26; i++) {
    var y = top + 14 + R() * (H - top - 40), k = (y - geom.PY(1.25)) / (H - top);
    var x = R() < 0.5 ? R() * W * 0.28 : W - R() * W * 0.28;
    var half = geom.PX(1.2, 0) - W / 2, s = Math.max(0.1, (y - geom.PY(9)) / Math.max(1, geom.PY(0) - geom.PY(9)));
    if (Math.abs(x - W / 2) < half * s + 12) continue;
    ell(ctx, x, y, 5 + k * 22 + R() * 8, 1.5 + k * 5, 'rgba(170,205,240,0.28)');
  }
  roadSnow(ctx, geom, R);
  bank(ctx, geom, -1, R); bank(ctx, geom, 1, R);
  railIcicles(ctx, geom, -1, R); railIcicles(ctx, geom, 1, R);
  // far to near so nearer scenery overlaps
  [[1.02, 'tree', 1], [0.78, 'man', -1], [0.55, 'tree', -1], [0.36, 'man', 1], [0.2, 'tree', 1]].forEach(function (p, i) {
    var z = p[0], side = p[2], s = geom.S(z);
    var reach = p[1] === 'man' ? 30 : 28, x = geom.PX(side * 1.36, z);
    x = Math.max(reach * s, Math.min(W - reach * s, x)); // never cut off by the screen edge
    var y = geom.PY(z) + 8 * s;
    floe(ctx, x, y, 36 * s);
    if (p[1] === 'tree') deadTree(ctx, x, y, s * 1.05, 77 + i); else snowman(ctx, x, y, s * 0.95, -side);
  });
  ctx.restore();
}

/* ------------------------------------------------------------------ ambient */
var bulbs = null, sleigh = null;
function bulbSprites() {
  if (!bulbs) bulbs = BULBS.map(function (col) {
    var c = canvas(32, 32), g = c.getContext('2d'), n = parseInt(col.slice(1), 16), rgb = (n >> 16) + ',' + ((n >> 8) & 255) + ',' + (n & 255);
    glow(g, 16, 16, 16, rgb, 0.85); ell(g, 16, 16, 4.6, 5.6, col); ell(g, 14.6, 14, 1.6, 1.8, '#fff');
    return c;
  });
  return bulbs;
}
function sleighSprite() { // skeletal team, flying right
  if (sleigh) return sleigh;
  sleigh = canvas(400, 110);
  var c = sleigh.getContext('2d'); c.scale(2, 2); c.lineCap = 'round'; c.lineJoin = 'round';
  var dark = '#07080f', bone = '#8f9ab8';
  line(c, [40, 33, 90, 27, 122, 30, 158, 24, 176, 20], '#2c2f45', 1);
  [[92, 29], [128, 27], [164, 21]].forEach(function (d, i) {
    var x = d[0], y = d[1], k = i % 2 ? 1 : -1;
    ell(c, x, y, 11, 5, dark, -0.15);
    for (var j = -1; j <= 1; j++) line(c, [x + j * 4, y - 3, x + j * 4 - 2, y + 3], bone, 0.8);
    line(c, [x + 8, y - 2, x + 14, y - 10], dark, 3.5); ell(c, x + 16, y - 11, 4.6, 3, dark, 0.35);
    line(c, [x + 14, y - 13, x + 11, y - 21, x + 7, y - 22], dark, 1.4); line(c, [x + 12, y - 18, x + 16, y - 22], dark, 1.2); line(c, [x + 15, y - 13, x + 18, y - 20], dark, 1.2);
    line(c, [x + 7, y + 3, x + 14, y + 8 + k * 3, x + 20, y + 7 + k * 5], dark, 1.8); line(c, [x - 8, y + 2, x - 14, y + 9 - k * 3, x - 21, y + 8 - k * 4], dark, 1.8);
    ell(c, x + 17, y - 12, 0.9, 0.9, '#ff5a3a');
  });
  glow(c, 185, 11, 7, '255,50,40', 0.9);
  // the sleigh and its driver
  poly(c, [8, 30, 14, 20, 20, 29, 36, 28, 46, 20, 49, 33, 40, 42, 16, 42], dark);
  line(c, [8, 49, 44, 49, 52, 43, 49, 39], dark, 2.2); line(c, [18, 42, 16, 49], dark, 1.6); line(c, [38, 42, 40, 49], dark, 1.6);
  ell(c, 15, 22, 9, 10, dark); ell(c, 31, 20, 6, 8, dark); ell(c, 33, 11, 4.4, 4.4, dark);
  poly(c, [29, 9, 37, 8, 25, 1, 21, 6], dark); ell(c, 21, 6, 2, 2, '#8f9ab8'); ell(c, 35, 11, 0.9, 0.9, '#ff5a3a');
  line(c, [8, 30, 14, 20, 20, 29, 36, 28, 46, 20], 'rgba(190,200,240,0.5)', 1);
  return sleigh;
}
function ambient(ctx, geom, time) {
  var W = geom.W, top = geom.PY(1.25), t = time || 0, i, side;
  ctx.save();
  // the sleigh: one crossing every 23 seconds, alternating direction
  var period = 23, n = Math.floor((t + 19) / period), q = ((t + 19) % period) / 9;
  if (q < 1) {
    var dir = n % 2 ? -1 : 1, x = dir > 0 ? -130 + q * (W + 260) : W + 130 - q * (W + 260), y = top * 0.42 + Math.sin(q * 7) * 7 - q * 14;
    ctx.save(); ctx.translate(x, y); ctx.scale(dir * 0.62, 0.62); ctx.drawImage(sleighSprite(), -100, -28, 200, 55); ctx.restore();
  }
  // glowing eyes surfacing in the dark water
  var y0 = top, span = geom.PY(0.12) - top;
  var perS = (geom.PY(0) - geom.PY(1)) / (geom.S(0) - geom.S(1)), y00 = geom.PY(0) - perS * geom.S(0), half0 = geom.PX(1.2, 0) - W / 2;
  for (i = 0; i < 6; i++) {
    var cyc = t / (6.5 + i * 0.9) + i * 0.37, c = Math.floor(cyc), f = cyc - c;
    if (f > 0.55) continue;
    var R = rng(c * 131 + i * 977 + 5); R(); R();
    var ey = y0 + 16 + R() * span, room = W / 2 - half0 * (ey - y00) / perS - 8;
    if (room < 12) continue;
    var ex = 6 + R() * (room - 6);
    if (i % 2) ex = W - ex;
    var a = Math.min(1, Math.sin(f / 0.55 * Math.PI) * 1.8);
    if (frac(t * 0.6 + i * 0.3) > 0.94) continue; // blink
    var col = i % 3 === 0 ? '#ff4a3a' : '#c8ff5a', sz = 1.3 + (ey - top) / span * 1.3;
    ctx.globalAlpha = a * 0.28; ell(ctx, ex, ey, sz * 6, sz * 2.6, col);
    ctx.globalAlpha = a; ell(ctx, ex - sz * 2, ey, sz, sz * 0.75, col); ell(ctx, ex + sz * 2, ey, sz, sz * 0.75, col);
  }
  ctx.globalAlpha = 1;
  // light strings looping along both rails
  var spr = bulbSprites(), step = Math.floor(t * 2.2);
  for (side = -1; side <= 1; side += 2) {
    var pts = [], z;
    for (z = 1.2; z > -0.15; z -= 0.1) pts.push([geom.PX(side * 1.14, z), geom.PY(z) - 42 * geom.S(z), geom.S(z)]);
    ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
    for (i = 1; i < pts.length; i++) ctx.quadraticCurveTo((pts[i - 1][0] + pts[i][0]) / 2, (pts[i - 1][1] + pts[i][1]) / 2 + 22 * pts[i][2], pts[i][0], pts[i][1]);
    ctx.strokeStyle = '#0d1512'; ctx.lineWidth = 1.4; ctx.stroke();
    for (i = 1; i < pts.length; i++) for (var k = 1; k <= 3; k++) {
      var u = k / 4, a0 = pts[i - 1], a1 = pts[i], s = a1[2];
      var bx = a0[0] + (a1[0] - a0[0]) * u, by = a0[1] + (a1[1] - a0[1]) * u + 2 * u * (1 - u) * 22 * s;
      var idx = i * 3 + k, lit = (idx + step) % 5 !== 0;
      var r = (7 + Math.sin(t * 3 + idx) * 1) * s;
      ctx.globalAlpha = lit ? 1 : 0.28;
      ctx.drawImage(spr[idx % 4], bx - r, by - r + 3 * s, r * 2, r * 2);
    }
    ctx.globalAlpha = 1;
  }
  ctx.restore();
}

/* ------------------------------------------------------------------ weather */
var flakes = null, frost = {}, reduce = null, EDGE_X = 0.16, EDGE_Y = 0.1;
function flakeSprites() {
  if (!flakes) flakes = [5, 8, 14].map(function (d, i) {
    var c = canvas(d * 2, d * 2), g = c.getContext('2d'), gr = g.createRadialGradient(d, d, 0, d, d, d);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(i === 2 ? 0.3 : 0.55, 'rgba(230,242,255,0.85)'); gr.addColorStop(1, 'rgba(220,235,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, d * 2, d * 2);
    return c;
  });
  return flakes;
}
var LAYERS = [ // count, size, fall speed, wind share, alpha
  [70, 3.2, 32, 0.45, 0.6], [42, 5, 58, 0.8, 0.75], [14, 9.5, 105, 1.35, 0.5]
];
var seeds = (function () { var R = rng(31337), a = []; for (var i = 0; i < 126 * 4; i++) a.push(R()); return a; })();
function frostSprite(W, H) {
  var key = Math.round(W) + 'x' + Math.round(H);
  if (frost.key === key) return frost.c;
  var c = canvas(W, H), g = c.getContext('2d'), R = rng(88), i;
  // edge glaze only, so the middle of the screen never needs blending
  var ex = W * EDGE_X, ey = H * EDGE_Y;
  [[0, 0, ex, 0, 0, 0, ex, H], [W, 0, W - ex, 0, W - ex, 0, ex, H], [0, 0, 0, ey, 0, 0, W, ey], [0, H, 0, H - ey, 0, H - ey, W, ey]].forEach(function (e) {
    var gr = g.createLinearGradient(e[0], e[1], e[2], e[3]);
    gr.addColorStop(0, 'rgba(215,235,255,0.34)'); gr.addColorStop(0.4, 'rgba(175,208,250,0.11)'); gr.addColorStop(1, 'rgba(170,205,250,0)');
    g.fillStyle = gr; g.fillRect(e[4], e[5], e[6], e[7]);
  });
  g.lineCap = 'round';
  function fern(x, y, a, len, depth) {
    var ex = x + Math.cos(a) * len, ey = y + Math.sin(a) * len;
    g.strokeStyle = 'rgba(228,244,255,' + (0.1 + depth * 0.09) + ')'; g.lineWidth = 0.5 + depth * 0.45;
    g.beginPath(); g.moveTo(x, y); g.lineTo(ex, ey); g.stroke();
    if (depth <= 0) return;
    for (var k = 1; k <= 3; k++) {
      var t = k / 4, bx = x + (ex - x) * t, by = y + (ey - y) * t;
      fern(bx, by, a - 0.9, len * 0.36 * (1 - t * 0.4), depth - 1); fern(bx, by, a + 0.9, len * 0.36 * (1 - t * 0.4), depth - 1);
    }
  }
  [[0, 0, 1], [W, 0, -1], [0, H, 1], [W, H, -1]].forEach(function (p) {
    var down = p[1] === 0 ? 1 : -1;
    for (i = 0; i < 5; i++) fern(p[0] + p[2] * R() * 8, p[1] + down * R() * 8, Math.atan2(down * (0.15 + i * 0.22 + R() * 0.15), p[2] * (1 - i * 0.2)), 20 + R() * 28, 2);
  });
  frost = { key: key, c: c };
  return c;
}
function weather(ctx, geom, time) {
  var W = geom.W, H = geom.H, t = time || 0, spr = flakeSprites(), l, i, n = 0;
  ctx.save();
  // wind is a closed-form drift, so gusts need no stored particle state
  var wind = 16 * t + 34 * Math.sin(t * 0.37) + 20 * Math.sin(t * 0.83 + 1) + 9 * Math.sin(t * 1.9);
  var span = W + 40, tall = H + 40;
  for (l = 0; l < 3; l++) {
    var L = LAYERS[l], sp = spr[l], d = L[1];
    ctx.globalAlpha = L[4];
    for (i = 0; i < L[0]; i++, n++) {
      var j = n * 4;
      var x = seeds[j] * span + wind * L[3] + Math.sin(t * (0.6 + seeds[j + 2]) + seeds[j + 3] * TAU) * (6 + l * 6);
      var y = seeds[j + 1] * tall + t * L[2] * (0.8 + seeds[j + 2] * 0.4);
      x = ((x % span) + span) % span - 20; y = (y % tall) - 20;
      var s = d * (0.7 + seeds[j + 3] * 0.6);
      ctx.drawImage(sp, x - s / 2, y - s / 2, s, s);
    }
  }
  ctx.globalAlpha = 1;
  var fr = frostSprite(W, H), fw = fr.width, fh = fr.height, sx = Math.floor(fw * EDGE_X) + 1, sy = Math.floor(fh * EDGE_Y) + 1;
  // blit just the four border strips
  [[0, 0, fw, sy], [0, fh - sy, fw, sy], [0, sy, sx, fh - 2 * sy], [fw - sx, sy, sx, fh - 2 * sy]].forEach(function (r) {
    ctx.drawImage(fr, r[0], r[1], r[2], r[3], r[0] * W / fw, r[1] * H / fh, r[2] * W / fw, r[3] * H / fh);
  });
  // distant lightning: one soft swell and fade every 20s or so, never a strobe
  if (reduce === null) reduce = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  if (!reduce) {
    var period = 21, c = Math.floor(t / period), R = rng(c * 7919 + 17); R(); R();
    var dt = t - c * period - (6 + R() * 11);
    if (dt > 0 && dt < 1.3) {
      var e = dt < 0.16 ? dt / 0.16 : Math.exp(-(dt - 0.16) * 3.6);
      ctx.fillStyle = 'rgba(190,212,255,' + (0.15 * e).toFixed(3) + ')'; ctx.fillRect(0, 0, W, H);
      var top = geom.PY(1.25), bx = W * (0.1 + R() * 0.55), by = 0, pts = [bx, by];
      while (by < top - 22) { by += 10 + R() * 13; bx += (R() - 0.5) * 24; pts.push(bx, by); }
      ctx.globalAlpha = e * 0.8; ctx.lineJoin = 'round';
      line(ctx, pts, 'rgba(150,180,255,0.4)', 5); line(ctx, pts, '#eef4ff', 1.3);
    }
  }
  ctx.restore();
}

window.Xmas = { backdrop: backdrop, ambient: ambient, weather: weather };
})();
