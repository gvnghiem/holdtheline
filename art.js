/* HOLD THE LINE - original procedural art. Plain script, defines window.Art. */
(function () {
'use strict';

var TAU = Math.PI * 2;
var INK = '#10121a';
var Art = {};
var XM = false; // Christmas Nightmare theme

/* ------------------------------------------------------------------ helpers */
function canvas(w, h) {
  var c = document.createElement('canvas');
  c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h));
  return c;
}
function frac(v) { v = v % 1; return v < 0 ? v + 1 : v; }
function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
function lerp(a, b, t) { return a + (b - a) * t; }
function rgb(hex) { var n = parseInt(hex.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; }
function shade(hex, k) { // k<0 darker, k>0 lighter
  var c = rgb(hex), t = k < 0 ? 0 : 255, a = Math.abs(k);
  return '#' + ((1 << 24) + (Math.round(lerp(c[0], t, a)) << 16) + (Math.round(lerp(c[1], t, a)) << 8) + Math.round(lerp(c[2], t, a))).toString(16).slice(1);
}
function ink(g, fill, lw) {
  g.fillStyle = fill; g.fill();
  if (lw !== 0) { g.lineWidth = lw || 1.5; g.strokeStyle = INK; g.stroke(); }
}
function ell(g, x, y, rx, ry, fill, lw, rot) {
  g.beginPath(); g.ellipse(x, y, Math.max(0.01, rx), Math.max(0.01, ry), rot || 0, 0, TAU); ink(g, fill, lw);
}
function poly(g, pts, fill, lw) {
  g.beginPath(); g.moveTo(pts[0], pts[1]);
  for (var i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]);
  g.closePath(); ink(g, fill, lw);
}
/* smooth closed blob through points (midpoint quadratic) */
function blob(g, pts, fill, lw) {
  var n = pts.length / 2;
  g.beginPath();
  var mx = (pts[0] + pts[2 * n - 2]) / 2, my = (pts[1] + pts[2 * n - 1]) / 2;
  g.moveTo(mx, my);
  for (var i = 0; i < n; i++) {
    var j = (i + 1) % n;
    g.quadraticCurveTo(pts[2 * i], pts[2 * i + 1], (pts[2 * i] + pts[2 * j]) / 2, (pts[2 * i + 1] + pts[2 * j + 1]) / 2);
  }
  g.closePath(); ink(g, fill, lw);
}
function rrect(g, x, y, w, h, r, fill, lw) {
  r = Math.min(r, w / 2, h / 2);
  g.beginPath(); g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); ink(g, fill, lw);
}
function line(g, pts, color, w) {
  g.beginPath(); g.moveTo(pts[0], pts[1]);
  for (var i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]);
  g.strokeStyle = color; g.lineWidth = w; g.lineCap = 'round'; g.lineJoin = 'round'; g.stroke();
}
/* tapered capsule */
function seg(g, x1, y1, x2, y2, r1, r2, fill, lw, hi) {
  var dx = x2 - x1, dy = y2 - y1, d = Math.hypot(dx, dy) || 0.001;
  var a = Math.atan2(dy, dx), o = Math.acos(clamp((r1 - r2) / d, -1, 1));
  g.beginPath();
  g.arc(x1, y1, r1, a + o, a - o + TAU);
  g.arc(x2, y2, r2, a - o, a + o);
  g.closePath(); ink(g, fill, lw);
  if (hi !== false) { // soft highlight on the upper-left flank
    var nx = -dy / d, ny = dx / d; if (nx + ny > 0) { nx = -nx; ny = -ny; }
    g.save(); g.globalAlpha *= 0.28;
    line(g, [x1 + nx * r1 * 0.45, y1 + ny * r1 * 0.45, x2 + nx * r2 * 0.45, y2 + ny * r2 * 0.45], '#fff', Math.min(r1, r2) * 0.45);
    g.restore();
  }
}
function glow(g, x, y, r, color, a) {
  var c = rgb(color), gr = g.createRadialGradient(x, y, 0, x, y, r);
  gr.addColorStop(0, 'rgba(' + c + ',' + (a === undefined ? 0.8 : a) + ')');
  gr.addColorStop(1, 'rgba(' + c + ',0)');
  g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2);
}

var shadowSprite = null;
function shadow(g, x, y, rx, ry, a) {
  if (!shadowSprite) {
    shadowSprite = canvas(64, 64);
    var s = shadowSprite.getContext('2d'), gr = s.createRadialGradient(32, 32, 4, 32, 32, 32);
    gr.addColorStop(0, 'rgba(0,4,10,0.75)'); gr.addColorStop(0.6, 'rgba(0,4,10,0.45)'); gr.addColorStop(1, 'rgba(0,4,10,0)');
    s.fillStyle = gr; s.fillRect(0, 0, 64, 64);
  }
  var prev = g.globalAlpha;
  g.globalAlpha = prev * (a === undefined ? 1 : a);
  g.drawImage(shadowSprite, x - rx, y - ry, rx * 2, ry * 2);
  g.globalAlpha = prev;
}

/* ------------------------------------------------------------------ sprite post-processing
   draw(g) in design units -> canvas with thick outline, rim light and floor shading */
var scratch = {};
function scratchCanvas(name, w, h) {
  var key = name + w + 'x' + h, c = scratch[key];
  if (!c) c = scratch[key] = canvas(w, h);
  var g = c.getContext('2d');
  g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
  g.clearRect(0, 0, c.width, c.height);
  return c;
}
/* box = [left, top, right, bottom] in design units; k = canvas px per unit */
function sprite(box, k, draw, o) {
  o = o || {};
  var w = Math.ceil((box[2] - box[0]) * k), h = Math.ceil((box[3] - box[1]) * k);
  var body = scratchCanvas('body', w, h), bg = body.getContext('2d');
  bg.save(); bg.setTransform(k, 0, 0, k, -box[0] * k, -box[1] * k);
  bg.lineJoin = 'round'; bg.lineCap = 'round';
  draw(bg); bg.restore();

  var sil = scratchCanvas('sil', w, h), sg = sil.getContext('2d');
  sg.drawImage(body, 0, 0); sg.globalCompositeOperation = 'source-in'; sg.fillStyle = o.ink || INK; sg.fillRect(0, 0, sil.width, sil.height);

  var out = canvas(w, h), og = out.getContext('2d');
  var ow = (o.outline === undefined ? 1.5 : o.outline) * k;
  if (ow > 0) for (var i = 0; i < 8; i++) og.drawImage(sil, 0, 0, w, h, Math.cos(i * TAU / 8) * ow, Math.sin(i * TAU / 8) * ow, w, h);
  og.drawImage(body, 0, 0, w, h, 0, 0, w, h);

  // floor shading
  if (o.floor !== false) {
    og.globalCompositeOperation = 'source-atop';
    var gr = og.createLinearGradient(0, (box[1] * -1 - 70) * k, 0, -box[1] * k);
    gr.addColorStop(0, 'rgba(8,14,34,0)'); gr.addColorStop(1, 'rgba(8,14,34,0.42)');
    og.fillStyle = gr; og.fillRect(0, 0, w, h);
    og.globalCompositeOperation = 'source-over';
  }
  // rim lights: cold from upper left, warm from the other side
  var rims = o.rim || [['#7ff0e0', 1, 1, 0.75], ['#ffab54', -1, o.warmDy === undefined ? -0.6 : o.warmDy, 0.55]];
  var rw = (o.rimWidth || 1.7) * k;
  for (var r = 0; r < rims.length; r++) {
    var R = rims[r], rc = scratchCanvas('rim', w, h), rg = rc.getContext('2d');
    rg.drawImage(body, 0, 0);
    rg.globalCompositeOperation = 'destination-out'; rg.drawImage(body, R[1] * rw, R[2] * rw);
    rg.globalCompositeOperation = 'source-in'; rg.fillStyle = R[0]; rg.fillRect(0, 0, rc.width, rc.height);
    og.globalAlpha = R[3]; og.drawImage(rc, 0, 0, w, h, 0, 0, w, h); og.globalAlpha = 1;
  }
  // emissive details drawn after shading so they stay bright
  if (o.emit) {
    og.save(); og.setTransform(k, 0, 0, k, -box[0] * k, -box[1] * k); o.emit(og); og.restore();
  }
  return { c: out, ox: -box[0] * k, oy: -box[1] * k, k: k };
}
/* draw sprite with its origin at (x,y); u = logical px per design unit */
function blit(g, s, x, y, u) {
  var f = u / s.k;
  g.drawImage(s.c, x - s.ox * f, y - s.oy * f, s.c.width * f, s.c.height * f);
}
function whiten(s) {
  if (!s.white) {
    var c = canvas(s.c.width, s.c.height), g = c.getContext('2d');
    g.drawImage(s.c, 0, 0); g.globalCompositeOperation = 'source-atop';
    g.fillStyle = 'rgba(255,246,232,0.78)'; g.fillRect(0, 0, c.width, c.height);
    s.white = { c: c, ox: s.ox, oy: s.oy, k: s.k };
  }
  return s.white;
}

/* ================================================================== ZOMBIES
   Designed in a 100-unit-tall space, feet at (0,0), facing the camera. */
var ZOMBIES = {
  walker:     { h: 62,  r: 17 },
  runner:     { h: 58,  r: 16 },
  brute:      { h: 92,  r: 36 },
  spitter:    { h: 64,  r: 18 },
  bloater:    { h: 74,  r: 34 },
  armored:    { h: 68,  r: 22 },
  foreman:    { h: 150, r: 56 },
  tollkeeper: { h: 185, r: 66 },
  crawler:         { h: 34,  r: 16 },
  hound:           { h: 40,  r: 18 },
  screamer:        { h: 70,  r: 16 },
  juggernaut:      { h: 118, r: 38 },
  juggernaut_bare: { h: 112, r: 34 },
  ironclad:        { h: 135, r: 46 },
  ironclad_bare:   { h: 128, r: 40 }
};
var VARIANTS = { walker: 3, runner: 3, armored: 3, brute: 1, spitter: 1, bloater: 1, foreman: 1, tollkeeper: 1,
  crawler: 3, hound: 3, screamer: 1, juggernaut: 1, juggernaut_bare: 1, ironclad: 1, ironclad_bare: 1 };
var BOX = {
  walker: [-48, -112, 48, 14], runner: [-62, -110, 62, 16], brute: [-72, -116, 72, 16],
  spitter: [-50, -112, 50, 14], bloater: [-62, -108, 62, 14], armored: [-52, -114, 52, 14],
  foreman: [-82, -178, 86, 16], tollkeeper: [-84, -170, 90, 16],
  crawler: [-82, -118, 82, 30], hound: [-78, -122, 80, 24], screamer: [-62, -126, 62, 18],
  juggernaut: [-72, -126, 72, 24], juggernaut_bare: [-72, -126, 72, 24],
  ironclad: [-82, -130, 80, 24], ironclad_bare: [-76, -130, 76, 24]
};
var FRAMES = { walk: 10, attack: 8 };

/* pose shared by all types */
function pose(anim, p, T) {
  var s = Math.sin(p * TAU), c = Math.cos(p * TAU);
  var P = { s: s, c: c, p: p, atk: 0, wind: 0, hit: 0 };
  if (anim === 'walk') {
    P.liftL = Math.max(0, s) * T.step; P.liftR = Math.max(0, -s) * T.step;
    P.fwdL = c * T.stride; P.fwdR = -c * T.stride;
    P.sway = s * T.sway; P.bob = -Math.abs(c) * T.bob + T.bob * 0.5;
    P.tilt = s * 0.13; P.crouch = 0;
  } else {
    // wind up (0..0.45), slam (0.45..0.65), recover
    var w = p < 0.45 ? Math.sin(p / 0.45 * Math.PI / 2) : p < 0.62 ? 1 - (p - 0.45) / 0.17 : 0;
    var h = p < 0.45 ? 0 : p < 0.62 ? (p - 0.45) / 0.17 : 1 - (p - 0.62) / 0.38;
    P.wind = w; P.hit = h; P.atk = 1;
    P.liftL = P.liftR = 0; P.fwdL = 4; P.fwdR = -2;
    P.sway = 0; P.bob = -w * 4 + h * 5; P.tilt = -w * 0.08 + h * 0.05; P.crouch = h * 3;
  }
  return P;
}

/* generic leg */
function leg(g, side, hipX, hipY, footX, lift, fwd, o) {
  var fy = fwd * 0.7 - lift;
  var kx = (hipX + footX) / 2 + side * (o.knee + lift * 0.35), ky = (hipY + fy) / 2 - lift * 0.25;
  var big = 1 + fwd * 0.018;
  seg(g, hipX, hipY, kx, ky, o.w, o.w * 0.78, o.pant, 1.2);
  seg(g, kx, ky, footX, fy - 6, o.w * 0.78, o.w * 0.6, o.shin || o.pant, 1.2);
  if (o.torn && side > 0) { seg(g, lerp(kx, footX, 0.35), lerp(ky, fy - 6, 0.35), footX, fy - 6, o.w * 0.55, o.w * 0.45, o.skin, 1); }
  blob(g, [footX - o.foot * big, fy - 5, footX, fy - 9, footX + o.foot * big, fy - 5, footX + o.foot * big * 1.15, fy + 1, footX - o.foot * big * 1.15, fy + 1], o.shoe, 1.3);
  line(g, [footX - o.foot * big * 0.8, fy - 0.5, footX + o.foot * big * 0.8, fy - 0.5], 'rgba(255,255,255,0.18)', 1.4);
}
/* hand with claws, pointing along angle a */
function hand(g, x, y, r, a, skin, open) {
  var i, spread = open ? 0.55 : 0.34;
  for (i = -1.5; i <= 1.5; i += 1) {
    var an = a + i * spread;
    var tx = x + Math.cos(an) * r * 1.75, ty = y + Math.sin(an) * r * 1.75;
    seg(g, x + Math.cos(an) * r * 0.4, y + Math.sin(an) * r * 0.4, tx, ty, r * 0.36, r * 0.17, skin, 0.9, false);
    line(g, [tx, ty, tx + Math.cos(an + 0.35) * r * 0.45, ty + Math.sin(an + 0.35) * r * 0.45], '#2a2620', r * 0.2);
  }
  ell(g, x, y, r, r * 0.95, skin, 1.1);
}
function arm(g, sx, sy, ex, ey, hx, hy, o) {
  seg(g, sx, sy, ex, ey, o.w, o.w * 0.75, o.sleeve, 1.2);
  if (o.ragged) { // torn sleeve edge
    var a = Math.atan2(ey - sy, ex - sx), n = a + Math.PI / 2, r = o.w * 0.82;
    poly(g, [ex + Math.cos(n) * r, ey + Math.sin(n) * r, ex + Math.cos(a) * 5 + Math.cos(n) * 2, ey + Math.sin(a) * 5 + Math.sin(n) * 2,
      ex, ey, ex + Math.cos(a) * 4 - Math.cos(n) * 2, ey + Math.sin(a) * 4 - Math.sin(n) * 2, ex - Math.cos(n) * r, ey - Math.sin(n) * r], o.sleeve, 0.9);
  }
  seg(g, ex, ey, hx, hy, o.w * 0.66, o.w * 0.52, o.fore || o.skin, 1.2);
  hand(g, hx, hy, o.hand, Math.atan2(hy - ey, hx - ex) * 0.55 + Math.PI / 2 * 0.45, o.skin, o.open);
}

/* zombie head centred at 0,0 with radius r */
function zHead(g, r, o) {
  var sk = o.skin;
  if (o.ears !== false) { ell(g, -r * 0.94, 2, r * 0.22, r * 0.3, sk, 1); ell(g, r * 0.94, 2, r * 0.22, r * 0.3, shade(sk, -0.2), 1); }
  blob(g, [-r, -r * 0.45, -r * 0.55, -r, r * 0.5, -r * 1.05, r * 1.02, -r * 0.4, r * 0.88, r * 0.55, r * 0.42, r * 1.08, -r * 0.45, r * 1.05, -r * 0.92, r * 0.5], sk, 1.4);
  // shaded cheek and brow
  g.save(); g.globalAlpha = 0.35;
  ell(g, r * 0.48, r * 0.22, r * 0.34, r * 0.55, shade(sk, -0.45), 0);
  g.restore();
  // eye sockets
  ell(g, -r * 0.4, -r * 0.05, r * 0.3, r * 0.25, '#1b1d18', 0, 0.2);
  ell(g, r * 0.4, -r * 0.05, r * 0.27, r * 0.22, '#1b1d18', 0, -0.2);
  // brows
  line(g, [-r * 0.74, -r * 0.42, -r * 0.14, -r * 0.2], shade(sk, -0.55), r * 0.16);
  line(g, [r * 0.14, -r * 0.2, r * 0.72, -r * 0.4], shade(sk, -0.55), r * 0.16);
  // nose
  poly(g, [-r * 0.07, r * 0.12, r * 0.1, r * 0.3, -r * 0.12, r * 0.33], shade(sk, -0.4), 0);
  // gaping mouth
  var mo = o.mouth === undefined ? 0.26 : o.mouth;
  blob(g, [-r * 0.5, r * 0.5, 0, r * 0.43, r * 0.45, r * 0.52, r * 0.3, r * (0.6 + mo), -r * 0.32, r * (0.62 + mo)], '#2b0d10', 1);
  var i;
  for (i = -2; i <= 1; i++) if (i !== 0) poly(g, [i * r * 0.17, r * 0.48, (i + 0.8) * r * 0.17, r * 0.49, (i + 0.4) * r * 0.17, r * 0.65], '#d9d3ac', 0);
  poly(g, [-r * 0.16, r * (0.64 + mo * 0.8), r * 0.02, r * (0.49 + mo * 0.8), r * 0.13, r * (0.64 + mo * 0.8)], '#c8c29c', 0);
  if (o.scar) { line(g, [r * 0.2, -r * 0.8, r * 0.55, -r * 0.45], '#7a1f22', r * 0.12); line(g, [r * 0.28, -r * 0.58, r * 0.46, -r * 0.72], '#7a1f22', r * 0.07); }
}
function zEyes(g, r, color) {
  var col = color || '#ffd83a';
  glow(g, -r * 0.4, -r * 0.03, r * 0.42, col, 0.75); glow(g, r * 0.4, -r * 0.03, r * 0.36, col, 0.65);
  ell(g, -r * 0.4, -r * 0.03, r * 0.15, r * 0.14, col, 0); ell(g, r * 0.4, -r * 0.03, r * 0.12, r * 0.11, col, 0);
  ell(g, -r * 0.42, -r * 0.06, r * 0.05, r * 0.05, '#fffbe0', 0); ell(g, r * 0.38, -r * 0.06, r * 0.045, r * 0.045, '#fffbe0', 0);
}

/* Each builder returns parts, back to front: {id, x, y (pivot), d(g), e(g) emissive} */
function headPart(x, y, rot, r, o, extra, extraEmit) {
  return {
    id: 'head', x: x, y: y,
    rot: rot,
    d: function (g) { g.save(); g.translate(x, y); g.rotate(rot); zHead(g, r, o); if (extra) extra(g); g.restore(); },
    e: function (g) { g.save(); g.translate(x, y); g.rotate(rot); zEyes(g, r, o.eye); if (extraEmit) extraEmit(g); g.restore(); }
  };
}
function part(id, x, y, d, e) { return { id: id, x: x, y: y, d: d, e: e }; }

var BUILD = {};

BUILD.walker = function (v, P) {
  var V = [
    { skin: '#95b574', top: '#8d9bb4', pant: '#3e3b52', shoe: '#2a2226', hair: '#3a2b22' }, // office worker
    { skin: '#a6b79a', top: '#a5473f', pant: '#34506b', shoe: '#dcd6c4', hair: '#1f2024' }, // red hoodie
    { skin: '#b1ad6e', top: '#4c7a55', pant: '#6a5840', shoe: '#3a2a1e', hair: '#8a8578' }  // flannel
  ][v];
  var hipY = -34 + P.bob, sw = P.sway;
  var legO = { w: 7.2, knee: 1.5, pant: V.pant, shoe: V.shoe, skin: V.skin, foot: 8, torn: v !== 1 };
  var parts = [];
  parts.push(part('legL', -9, -18, function (g) { leg(g, -1, -7 + sw, hipY, -10, P.liftL, P.fwdL, legO); }));
  parts.push(part('legR', 9, -18, function (g) { leg(g, 1, 7 + sw, hipY, 10, P.liftR, P.fwdR, legO); }));
  var cy = P.crouch;
  var lsx = -15 + sw, lsy = -61 + P.bob + cy, rsx = 15 + sw, rsy = -57 + P.bob + cy; // uneven shoulders
  parts.push(part('torso', sw, -48, function (g) {
    blob(g, [lsx - 3, lsy + 1, -5 + sw, lsy - 8, 9 + sw, lsy - 6, rsx + 4, rsy, 12 + sw, -44 + P.bob, 12 + sw, hipY + 2, 4 + sw, hipY + 6, -13 + sw, hipY + 3, -13 + sw, -46 + P.bob], V.top, 1.5);
    // ragged hem
    poly(g, [-12 + sw, hipY - 1, -9 + sw, hipY + 9, -5 + sw, hipY + 2, -1 + sw, hipY + 7, 3 + sw, hipY, ], V.top, 0.9);
    if (v === 0) {
      poly(g, [-5 + sw, lsy - 5, sw + 1, lsy + 8, 8 + sw, lsy - 4], '#d8d8d0', 1);
      poly(g, [sw, lsy - 1, 4 + sw, lsy, 6 + sw, -40 + P.bob, 2 + sw, -36 + P.bob, -1 + sw, -41 + P.bob], '#9c2f35', 1);
    } else if (v === 1) {
      poly(g, [-9 + sw, lsy - 5, 1 + sw, lsy + 7, 11 + sw, lsy - 4, 1 + sw, lsy - 2], shade(V.top, -0.35), 1);
      line(g, [-2 + sw, lsy + 5, -4 + sw, lsy + 17], '#e8e2d0', 1.2); line(g, [4 + sw, lsy + 5, 5 + sw, lsy + 15], '#e8e2d0', 1.2);
      rrect(g, -9 + sw, -44 + P.bob, 17, 8, 3, shade(V.top, -0.2), 1);
    } else {
      var i; for (i = -9; i <= 9; i += 6) line(g, [i + sw, lsy - 1, i + sw, hipY], 'rgba(20,40,25,0.55)', 2);
      line(g, [-12 + sw, -50 + P.bob, 12 + sw, -50 + P.bob], 'rgba(220,210,140,0.35)', 1.5);
      line(g, [-12 + sw, -42 + P.bob, 12 + sw, -42 + P.bob], 'rgba(220,210,140,0.35)', 1.5);
    }
    // wound with ribs
    ell(g, 7 + sw, -46 + P.bob + cy, 5, 6.5, '#4a1418', 1);
    line(g, [4 + sw, -48 + P.bob + cy, 10 + sw, -49 + P.bob + cy], '#d9d0b0', 1.3);
    line(g, [4 + sw, -44.5 + P.bob + cy, 10 + sw, -45 + P.bob + cy], '#d9d0b0', 1.3);
  }));
  var hx = sw * 0.6 + 2, hy = -74 + P.bob + cy;
  parts.push(headPart(hx, hy, 0.16 + P.tilt, 15.5, { skin: V.skin, scar: v === 2, mouth: P.atk ? 0.2 + P.hit * 0.3 : 0.24 }, function (g) {
    if (v === 0) blob(g, [-16, -5, -12, -17, 2, -19, 15, -14, 15, -6, 8, -12, 2, -9, -4, -13, -11, -8], V.hair, 1.1);
    else if (v === 1) { blob(g, [-16, 3, -18, -9, -9, -18, 6, -19, 17, -10, 16, 3, 12, -9, 0, -13, -12, -9], V.hair, 1.1); poly(g, [-4, -17, 2, -25, 5, -17, 11, -22, 11, -14], V.hair, 1); }
    else { line(g, [-9, -13, -15, -17], V.hair, 2); line(g, [-3, -15, -4, -22], V.hair, 2); line(g, [4, -16, 9, -21], V.hair, 2); line(g, [-13, -8, -19, -7], V.hair, 2); line(g, [13, -10, 18, -12], V.hair, 2); }
  }));
  // left arm reaches at the camera, right arm dangles
  var armO = { w: 6.4, sleeve: V.top, skin: V.skin, hand: 5.4, ragged: true };
  var w = P.wind, h = P.hit;
  var lex, ley, lhx, lhy, rex, rey, rhx, rhy;
  if (!P.atk) {
    lex = lsx - 8 - P.s; ley = lsy + 13 + P.s * 3; lhx = -15 + sw * 0.5 - P.c * 2; lhy = -43 + P.bob + P.s * 6;
    rex = rsx + 7 + P.s; rey = rsy + 17; rhx = rsx + 6 - P.s * 7; rhy = -30 + P.bob + P.c * 4;
  } else {
    lex = lsx - 9 - w * 3 + h * 4; ley = lsy + 12 - w * 20 + h * 6; lhx = -16 - w * 8 + h * 10; lhy = -46 - w * 38 + h * 18 + P.bob;
    rex = rsx + 9 + w * 3 - h * 4; rey = rsy + 14 - w * 20 + h * 4; rhx = 17 + w * 8 - h * 10; rhy = -40 - w * 42 + h * 14 + P.bob;
  }
  parts.push(part('armR', rex, rey, function (g) { arm(g, rsx, rsy + 1, rex, rey, rhx, rhy, armO); }));
  var lo = { w: 6.4, sleeve: V.top, skin: V.skin, hand: P.atk ? 6 + h * 2 : 6.6, ragged: true, open: true };
  parts.push(part('armL', lex, ley, function (g) { arm(g, lsx, lsy + 1, lex, ley, lhx, lhy, lo); }));
  return parts;
};

BUILD.runner = function (v, P) {
  var V = [
    { skin: '#b9c2b0', top: '#c9642d', pant: '#2c2f40', shoe: '#e2e2da' }, // jogger
    { skin: '#8fb08a', top: '#d9d4c4', pant: '#7b3038', shoe: '#30303a' }, // vest
    { skin: '#a2a9b8', top: '#574a86', pant: '#353a33', shoe: '#c23b2e' }
  ][v];
  var cy = P.crouch, hipY = -36 + P.bob * 1.6 + cy, sw = P.sway;
  var legO = { w: 5.6, knee: 7, pant: V.pant, shin: v === 0 ? V.skin : V.pant, shoe: V.shoe, skin: V.skin, foot: 6.6 };
  var parts = [];
  parts.push(part('legL', -13, -18, function (g) { leg(g, -1, -6 + sw, hipY, -12, P.liftL * 1.25, P.fwdL, legO); }));
  parts.push(part('legR', 13, -18, function (g) { leg(g, 1, 6 + sw, hipY, 12, P.liftR * 1.25, P.fwdR, legO); }));
  var chY = -55 + P.bob + cy, lsx = -15 + sw, rsx = 15 + sw, sy = chY - 4;
  var w = P.wind, h = P.hit, armO = { w: 4.8, sleeve: v === 1 ? V.skin : V.top, skin: V.skin, hand: 5.6, open: true, ragged: v !== 1 };
  // arms swept out wide
  function sideArm(side) {
    var sx = side < 0 ? lsx : rsx, sw2 = side * P.s;
    var ex, ey, hx, hy;
    if (!P.atk) { ex = sx + side * 17; ey = sy + 2 - sw2 * 7; hx = sx + side * 27; hy = sy + 17 - sw2 * 15; }
    else { ex = sx + side * (16 - h * 8); ey = sy - w * 14 + h * 12; hx = sx + side * (24 + w * 4 - h * 26); hy = sy + 10 - w * 36 + h * 22; }
    return part(side < 0 ? 'armL' : 'armR', ex, ey, function (g) { arm(g, sx, sy + 2, ex, ey, hx, hy, armO); });
  }
  parts.push(sideArm(-1)); parts.push(sideArm(1));
  parts.push(part('torso', sw, chY, function (g) {
    // hunched back hump behind the head
    blob(g, [lsx - 2, sy + 2, -9 + sw, sy - 15, 9 + sw, sy - 15, rsx + 2, sy + 2, 8 + sw, chY + 8, 7 + sw, hipY + 3, -7 + sw, hipY + 3, -8 + sw, chY + 8], v === 1 ? V.skin : V.top, 1.5);
    if (v === 0) { line(g, [-10 + sw, sy - 6, -6 + sw, hipY], '#f4ead0', 2.2); line(g, [10 + sw, sy - 6, 6 + sw, hipY], '#f4ead0', 2.2); }
    if (v === 1) { poly(g, [-13 + sw, sy - 3, -5 + sw, sy - 8, 0, sy + 8, 6 + sw, sy - 8, 13 + sw, sy - 3, 8 + sw, hipY + 2, -8 + sw, hipY + 2], V.top, 1.2); }
    if (v === 2) { line(g, [-11 + sw, chY + 2, 11 + sw, chY + 2], '#e6c14a', 3); }
    // gaunt ribs
    var i; for (i = 0; i < 3; i++) { line(g, [-6 + sw, chY + 4 + i * 3.6, -1.5 + sw, chY + 6 + i * 3.6], '#2c1c22', 1.4); line(g, [6 + sw, chY + 4 + i * 3.6, 1.5 + sw, chY + 6 + i * 3.6], '#2c1c22', 1.4); }
    blob(g, [-8 + sw, hipY - 3, sw, hipY - 5, 8 + sw, hipY - 3, 7 + sw, hipY + 5, sw, hipY + 2, -7 + sw, hipY + 5], V.pant, 1.2);
  }));
  var hy = -63 + P.bob * 1.4 + cy + (P.atk ? h * 5 : 0);
  parts.push(headPart(sw * 0.5, hy, P.tilt * 1.6, 14, { skin: V.skin, mouth: 0.42 + h * 0.15, eye: '#ff5b3a' }, function (g) {
    if (v === 0) { poly(g, [-13, -7, -11, -16, -6, -13, -3, -23, 2, -14, 9, -20, 9, -12, 15, -10, 11, -7, 0, -11], '#3b231c', 1.1); line(g, [-13, -8, 13, -9], '#e8e2d0', 2.6); }
    else if (v === 1) { line(g, [-7, -12, -14, -20], '#22252b', 2.4); line(g, [0, -14, -2, -23], '#22252b', 2.4); line(g, [6, -13, 13, -21], '#22252b', 2.4); }
    else blob(g, [-15, 4, -15, -10, -5, -17, 9, -16, 16, -6, 18, 12, 11, -2, 7, -10, -4, -11, -11, -6], '#c9b27a', 1.1);
  }));
  return parts;
};

BUILD.brute = function (v, P) {
  var skin = '#8da77a', skin2 = '#7d9670', vest = '#d6cfba', pant = '#47516a';
  var cy = P.crouch, sw = P.sway * 1.2, hipY = -28 + P.bob + cy;
  var legO = { w: 10, knee: 5, pant: pant, shoe: '#2b2320', skin: skin, foot: 11 };
  var parts = [], w = P.wind, h = P.hit;
  parts.push(part('legL', -18, -14, function (g) { leg(g, -1, -12 + sw * 0.5, hipY, -19, P.liftL, P.fwdL, legO); }));
  parts.push(part('legR', 18, -14, function (g) { leg(g, 1, 12 + sw * 0.5, hipY, 19, P.liftR, P.fwdR, legO); }));
  var sy = -66 + P.bob + cy;
  parts.push(part('torso', sw, -54, function (g) {
    blob(g, [-38 + sw, sy + 2, -24 + sw, sy - 19, sw, sy - 14, 24 + sw, sy - 19, 38 + sw, sy + 2, 24 + sw, -46 + P.bob + cy, 17 + sw, hipY + 2, -17 + sw, hipY + 2, -24 + sw, -46 + P.bob + cy], skin, 1.7);
    // torn tank top
    blob(g, [-20 + sw, sy - 13, -10 + sw, sy + 3, sw, sy + 6, 10 + sw, sy + 3, 20 + sw, sy - 13, 25 + sw, sy + 6, 18 + sw, hipY, sw, hipY + 3, -18 + sw, hipY, -25 + sw, sy + 6], vest, 1.4);
    line(g, [-9 + sw, sy + 15, sw - 2, sy + 19, sw + 9, sy + 14], 'rgba(60,50,40,0.5)', 1.6);
    ell(g, -12 + sw, sy + 22, 5, 4, '#6e1e1e', 1, 0.5); line(g, [-12 + sw, sy + 24, -13 + sw, sy + 31], '#6e1e1e', 2);
    // belt and stitches
    rrect(g, -18 + sw, hipY - 5, 36, 7, 2, '#33261d', 1.2); rrect(g, -4 + sw, hipY - 6, 9, 9, 2, '#b69545', 1);
    line(g, [-32 + sw, sy - 4, -22 + sw, sy + 3], '#4a2a2c', 1.6);
    var i; for (i = 0; i < 3; i++) line(g, [-31 + sw + i * 3.4, sy - 6 + i * 2.4, -33 + sw + i * 3.4, sy - 1 + i * 2.4], '#2a1a1c', 1.2);
    // bone spur growing out of the right shoulder
    poly(g, [23 + sw, sy - 16, 29 + sw, sy - 31, 31 + sw, sy - 14], '#d8cfae', 1.4);
    poly(g, [31 + sw, sy - 11, 43 + sw, sy - 20, 37 + sw, sy - 4], '#d8cfae', 1.4);
  }));
  parts.push(headPart(sw * 0.5, sy - 9 + h * 4, P.tilt, 12.5, { skin: skin2, mouth: 0.3 + h * 0.25, eye: '#ff7a2a', scar: true }, function (g) {
    blob(g, [-9, 7, 0, 10, 9, 7, 8, 16, 0, 18, -8, 16], skin2, 1.2);
    poly(g, [-6, 11, -3, 4, -1, 11], '#e0d8b4', 0.8); poly(g, [2, 11, 4, 4, 7, 10], '#e0d8b4', 0.8);
  }));
  function bigArm(side) {
    var sx = side * 33 + sw, ssy = sy + 1;
    var sc = side * P.s;
    var ex, ey, hx, hy;
    if (!P.atk) { ex = side * 49 + sw; ey = sy + 22 - sc * 4; hx = side * 44 + sw * 0.4; hy = -17 + sc * 8; }
    else { ex = side * (51 - h * 8); ey = sy + 18 - w * 42 + h * 10; hx = side * (42 - h * 22 + w * 2); hy = -22 - w * 80 + h * 16; }
    return part(side < 0 ? 'armL' : 'armR', ex, ey, function (g) {
      seg(g, sx, ssy, ex, ey, 13.5, 9.5, skin, 1.5);
      seg(g, ex, ey, hx, hy, 9.5, 11.5, skin, 1.5);
      line(g, [lerp(ex, hx, 0.55) - 9, lerp(ey, hy, 0.55), lerp(ex, hx, 0.55) + 9, lerp(ey, hy, 0.55) + 2], '#5a4632', 4);
      // fist
      blob(g, [hx - 12, hy - 6, hx, hy - 11, hx + 12, hy - 6, hx + 12, hy + 8, hx, hy + 13, hx - 12, hy + 8], skin, 1.5);
      var i; for (i = -1; i <= 1; i++) line(g, [hx + i * 6, hy + 3, hx + i * 6.4, hy + 11], shade(skin, -0.5), 1.6);
      ell(g, hx - side * 10, hy + 1, 4, 6, shade(skin, -0.08), 1.2, side * 0.3);
    });
  }
  parts.push(bigArm(-1)); parts.push(bigArm(1));
  return parts;
};

BUILD.spitter = function (v, P) {
  var skin = '#a7b86c', top = '#5b4a6e', pant = '#39434a';
  var cy = P.crouch, sw = P.sway * 1.3, hipY = -32 + P.bob + cy;
  var w = P.wind, h = P.hit, pulse = P.atk ? w : 0.3 + 0.3 * P.s;
  var legO = { w: 4.8, knee: 6, pant: pant, shoe: '#2c2a26', skin: skin, foot: 6.5, torn: true };
  var parts = [];
  parts.push(part('legL', -10, -16, function (g) { leg(g, -1, -6 + sw, hipY, -12, P.liftL, P.fwdL, legO); }));
  parts.push(part('legR', 10, -16, function (g) { leg(g, 1, 6 + sw, hipY, 12, P.liftR, P.fwdR, legO); }));
  var sy = -55 + P.bob + cy;
  parts.push(part('torso', sw, -44, function (g) {
    // spinal sacs poking over shoulders
    ell(g, -14 + sw, sy - 9, 7, 8, '#86a83a', 1.4); ell(g, 15 + sw, sy - 7, 8, 9, '#86a83a', 1.4);
    blob(g, [-17 + sw, sy, -8 + sw, sy - 9, 8 + sw, sy - 9, 17 + sw, sy, 8 + sw, -38 + P.bob, 10 + sw, hipY + 3, -10 + sw, hipY + 3, -8 + sw, -38 + P.bob], top, 1.5);
    poly(g, [-10 + sw, hipY, -8 + sw, hipY + 11, -3 + sw, hipY + 3, 3 + sw, hipY + 9, 10 + sw, hipY], top, 1);
    // acid stain
    blob(g, [-5 + sw, sy + 6, 6 + sw, sy + 5, 4 + sw, sy + 17, 1 + sw, sy + 12, -1 + sw, sy + 23, -4 + sw, sy + 14], '#a8d22e', 0.8);
  }, function (g) { glow(g, -14 + sw, sy - 10, 8, '#d8ff3a', 0.5); glow(g, 15 + sw, sy - 8, 9, '#d8ff3a', 0.5); }));
  // head tipped back atop a swollen throat
  var hy = -84 + P.bob + cy - w * 5 + h * 9;
  var rad = 11.5 + pulse * 5;
  parts.push(part('throat', sw, -62, function (g) {
    blob(g, [sw - 5, hy + 6, sw + 5, hy + 6, sw + rad, -63 + P.bob, sw + rad * 0.75, -50 + P.bob, sw, -46 + P.bob, sw - rad * 0.75, -50 + P.bob, sw - rad, -63 + P.bob], '#b5cc4a', 1.6);
  }, function (g) {
    var ty = -59 + P.bob + cy;
    glow(g, sw, ty, rad * 1.35, '#c9ff2a', 0.28 + pulse * 0.28);
    ell(g, sw, ty, rad * 0.7, rad * 0.6, '#c4ee36', 0);
    ell(g, sw - rad * 0.22, ty - rad * 0.18, rad * 0.3, rad * 0.22, '#fbffc4', 0);
    line(g, [sw - rad * 0.8, ty - 3, sw - rad * 0.35, ty + 2, sw - rad * 0.3, ty + rad * 0.55], '#5c7a1c', 1.3);
    line(g, [sw + rad * 0.8, ty - 5, sw + rad * 0.45, ty, sw + rad * 0.15, ty + rad * 0.6], '#5c7a1c', 1.3);
  }));
  parts.push(headPart(sw * 0.7, hy, -0.1 + P.tilt, 14, { skin: skin, mouth: 0.45 + w * 0.2 + h * 0.3, eye: '#e6ff4a' }, function (g) {
    line(g, [-8, -10, -14, -15], '#2d3320', 1.8); line(g, [1, -12, 3, -20], '#2d3320', 1.8); line(g, [8, -10, 15, -13], '#2d3320', 1.8);
    ell(g, -10, -6, 3.5, 3, '#86a83a', 1);
  }, function (g) {
    // drool / spit
    line(g, [-3, 12, -4, 18 + P.s * 2], '#cfff3a', 2.2); ell(g, -4, 19 + P.s * 2, 1.8, 2.2, '#cfff3a', 0);
    if (P.atk && h > 0.15) { glow(g, 0, 12, 18 * h, '#dfff4a', 0.9); ell(g, 0, 12 + h * 5, 6 * h, 7 * h, '#e6ff66', 0); }
  }));
  var armO = { w: 4.4, sleeve: top, skin: skin, hand: 4.8, open: true, ragged: true };
  function thinArm(side) {
    var sx = side * 15 + sw, ex, ey, hx, hy2;
    if (!P.atk) { ex = side * 30 + sw; ey = sy + 9 + side * P.s * 2; hx = side * 20 + sw; hy2 = -50 + P.bob - side * P.s * 4; }
    else { ex = side * (31 + w * 5); ey = sy + 8 + w * 4 - h * 6; hx = side * (27 + w * 12 - h * 4); hy2 = -46 + w * 14 - h * 14; }
    return part(side < 0 ? 'armL' : 'armR', ex, ey, function (g) { arm(g, sx, sy, ex, ey, hx, hy2, armO); });
  }
  parts.push(thinArm(-1)); parts.push(thinArm(1));
  return parts;
};

BUILD.bloater = function (v, P) {
  var skin = '#a89a78', shirt = '#41708a', pant = '#4a4238';
  var cy = P.crouch, sw = P.sway * 2, hipY = -24 + P.bob + cy;
  var w = P.wind, h = P.hit;
  var legO = { w: 9, knee: 3, pant: pant, shoe: '#2b2420', skin: skin, foot: 10 };
  var parts = [], by = -47 + P.bob * 1.6 + cy, br = 1 + (P.atk ? h * 0.1 - w * 0.03 : P.c * P.c * 0.03);
  parts.push(part('legL', -17, -12, function (g) { leg(g, -1, -13 + sw * 0.4, hipY, -18, P.liftL, P.fwdL, legO); }));
  parts.push(part('legR', 17, -12, function (g) { leg(g, 1, 13 + sw * 0.4, hipY, 18, P.liftR, P.fwdR, legO); }));
  parts.push(part('torso', sw, -62, function (g) {
    blob(g, [-30 + sw, by - 6, -20 + sw, by - 30, sw, by - 27, 20 + sw, by - 30, 30 + sw, by - 6, 20 + sw, by + 8, -20 + sw, by + 8], shirt, 1.6);
  }));
  function stub(side) {
    var sx = side * 27 + sw, sy = by - 17;
    var ex = side * (43 - h * 3) + sw, ey = by - 7 - w * 16 + h * 4 - side * P.s * 3;
    var hx = side * (46 - h * 18) + sw, hy = by + 10 - w * 42 + h * 2 - side * P.s * 6;
    return part(side < 0 ? 'armL' : 'armR', ex, ey, function (g) { arm(g, sx, sy, ex, ey, hx, hy, { w: 8.5, sleeve: shirt, skin: skin, hand: 6, open: true, ragged: true }); });
  }
  parts.push(stub(-1)); parts.push(stub(1));
  var pus = [[-17, -6, 8.5], [13, -14, 6.5], [18, 8, 9], [-6, 14, 6], [2, -3, 4], [-25, 7, 4.5]];
  parts.push(part('belly', sw, by, function (g) {
    g.save(); g.translate(sw, by); g.scale(br, br);
    blob(g, [-36, -6, -28, -24, 0, -28, 28, -24, 37, -2, 31, 20, 14, 29, -15, 29, -32, 18], skin, 1.8);
    g.globalAlpha = 0.4; ell(g, 9, 9, 24, 17, '#7d5a62', 0); g.globalAlpha = 1;
    // split shirt remnants
    blob(g, [-35, -10, -26, -24, -3, -27, -14, -18, -17, -13, -27, -12, -31, 0], shirt, 1.3);
    blob(g, [34, -10, 26, -24, 3, -27, 13, -20, 17, -20, 24, -10, 31, -2], shirt, 1.3);
    // stretched veins and seam
    line(g, [-30, 9, -22, 3, -23, -8], '#6d4a63', 1.4); line(g, [30, -1, 20, -3, 17, -9], '#6d4a63', 1.4); line(g, [3, 25, 6, 16, 1, 10], '#6d4a63', 1.4);
    pus.forEach(function (q) { ell(g, q[0], q[1], q[2] * 1.25, q[2] * 1.2, '#8c4a4a', 1.3); });
    blob(g, [-28, 20, 0, 24, 29, 19, 26, 28, 0, 32, -25, 28], pant, 1.4);
    g.restore();
  }, function (g) {
    g.save(); g.translate(sw, by); g.scale(br, br);
    var k = 1 + (P.atk ? h * 0.25 : P.s * 0.08);
    pus.forEach(function (q) {
      glow(g, q[0], q[1], q[2] * 2.1, '#ff9d1e', 0.55);
      ell(g, q[0], q[1], q[2] * 0.85 * k, q[2] * 0.8 * k, '#ffb52e', 0);
      ell(g, q[0] - q[2] * 0.22, q[1] - q[2] * 0.22, q[2] * 0.38 * k, q[2] * 0.34 * k, '#fff0a0', 0);
    });
    g.restore();
  }));
  parts.push(headPart(sw * 0.8, by - 34 + h * 4, P.tilt * 1.8, 12, { skin: '#b0a584', mouth: 0.4, eye: '#ffb21e', ears: false }, function (g) {
    ell(g, -8, -8, 3.8, 3.4, '#8c4a4a', 1); line(g, [2, -11, 6, -17], '#4a3a28', 1.6); line(g, [-2, -12, -3, -16], '#4a3a28', 1.6);
  }, function (g) { ell(g, -8, -8, 2.2, 2, '#ffc23e', 0); }));
  return parts;
};

BUILD.armored = function (v, P) {
  var V = [
    { suit: '#33486e', plate: '#4a6290', helm: '#2c3f66', trim: '#e8edf5' }, // riot police
    { suit: '#2e3038', plate: '#474a56', helm: '#23252c', trim: '#e0a83a' }, // tactical
    { suit: '#5a6140', plate: '#737a50', helm: '#4c5436', trim: '#d8d2b0' }  // military
  ][v];
  var skin = '#97ab84', cy = P.crouch, sw = P.sway, hipY = -34 + P.bob + cy, w = P.wind, h = P.hit;
  var legO = { w: 8, knee: 2, pant: V.suit, shoe: '#191a1f', skin: skin, foot: 8.6 };
  var parts = [];
  function kneePad(g, x, lift, fwd) { rrect(g, x - 6, -22 + fwd * 0.35 - lift * 0.7, 12, 10, 4, V.plate, 1.3); }
  parts.push(part('legL', -10, -18, function (g) { leg(g, -1, -8 + sw, hipY, -11, P.liftL, P.fwdL, legO); kneePad(g, -11, P.liftL, P.fwdL); }));
  parts.push(part('legR', 10, -18, function (g) { leg(g, 1, 8 + sw, hipY, 11, P.liftR, P.fwdR, legO); kneePad(g, 11, P.liftR, P.fwdR); }));
  var sy = -61 + P.bob + cy;
  parts.push(part('torso', sw, -48, function (g) {
    blob(g, [-19 + sw, sy, -9 + sw, sy - 8, 9 + sw, sy - 8, 19 + sw, sy, 13 + sw, hipY + 3, -13 + sw, hipY + 3], V.suit, 1.5);
    rrect(g, -13 + sw, sy - 3, 26, 22, 5, V.plate, 1.4);
    rrect(g, -9 + sw, sy + 2, 18, 4.5, 1.5, V.trim, 1);
    var i; for (i = -1; i <= 1; i++) rrect(g, i * 8.4 - 3.6 + sw, sy + 11, 7.2, 8, 1.5, shade(V.plate, -0.25), 1);
    rrect(g, -13 + sw, hipY - 5, 26, 6, 2, '#1c1d22', 1.2);
  }));
  var hy = -77 + P.bob + cy + h * 4;
  parts.push(headPart(sw * 0.6, hy, P.tilt * 0.7, 13.5, { skin: skin, mouth: 0.3, ears: false }, function (g) {
    // cracked visor over face
    g.save(); g.globalAlpha = 0.3; rrect(g, -14, -7, 28, 19, 6, '#9fe8ff', 0); g.restore();
    g.beginPath(); g.rect(-14, -7, 28, 19); g.lineWidth = 1.2; g.strokeStyle = 'rgba(210,245,255,0.55)'; g.stroke();
    line(g, [-11, -5, -6, 3], 'rgba(255,255,255,0.75)', 1.4);
    line(g, [8, -6, 5, 0, 10, 3, 7, 10], '#eafcff', 0.9); line(g, [5, 0, 1, 1], '#eafcff', 0.8);
    blob(g, [-18, -4, -17, -15, -7, -21, 8, -21, 17, -15, 18, -4, 12, -7, 0, -9, -12, -7], V.helm, 1.5);
    line(g, [-15, -8, -6, -10, 6, -10, 15, -8], shade(V.helm, -0.4), 2.2);
    line(g, [-9, -18, -2, -19.5], 'rgba(255,255,255,0.55)', 2.4);
    rrect(g, -18.5, -7, 4.5, 11, 2, V.helm, 1.2); rrect(g, 14, -7, 4.5, 11, 2, V.helm, 1.2);
    if (v === 1) rrect(g, -4, -23, 8, 5, 1.5, '#e0a83a', 1);
  }));
  // right arm: baton swing
  var rsx = 18 + sw, rex = 28 + sw + (P.atk ? w * 3 - h * 6 : 0), rey = sy + 14 - (P.atk ? w * 24 - h * 4 : P.s * 2);
  var rhx = P.atk ? 26 + w * 2 - h * 20 : 25 + sw - P.s * 3, rhy = P.atk ? sy + 10 - w * 44 + h * 16 : -34 + P.bob - P.s * 3;
  parts.push(part('armR', rex, rey, function (g) {
    var ba = P.atk ? lerp(1.2, -1.9, w) + h * 0.9 : 1.15;
    seg(g, rhx, rhy, rhx + Math.cos(ba) * 24, rhy + Math.sin(ba) * 24, 2.6, 3, '#202128', 1.2);
    seg(g, rsx, sy + 1, rex, rey, 7, 5.5, V.suit, 1.3); seg(g, rex, rey, rhx, rhy, 5.4, 4.6, V.suit, 1.3);
    ell(g, rhx, rhy, 5.2, 5.2, '#1f2026', 1.2); ell(g, rsx + 1, sy, 9, 7.5, V.plate, 1.4, 0.3);
  }));
  // left arm carries a battered riot shield
  var shx = -23 + sw * 0.6 + (P.atk ? h * 12 - w * 4 : 0), shy = -37 + P.bob + (P.atk ? -w * 10 + h * 6 : P.c * 1.5);
  var sc = 1 + h * 0.16;
  parts.push(part('shield', shx, shy, function (g) {
    seg(g, -18 + sw, sy + 1, -27 + sw, sy + 14, 7, 5.5, V.suit, 1.3); ell(g, -19 + sw, sy, 9, 7.5, V.plate, 1.4, -0.3);
    g.save(); g.translate(shx, shy); g.rotate(-0.07 + P.tilt * 0.4); g.scale(sc, sc);
    blob(g, [-15, -23, 0, -26, 15, -23, 14, 14, 9, 24, -9, 24, -14, 14], V.plate, 1.8);
    blob(g, [-11.5, -19, 0, -21.5, 11.5, -19, 11, 12, 7, 20, -7, 20, -11, 12], shade(V.plate, -0.28), 1);
    rrect(g, -8, -16, 16, 6, 2, '#0e1620', 1); line(g, [-6, -13.5, 0, -14.5], '#8fd6e8', 1.6);
    rrect(g, -11.5, -5, 23, 8, 1, V.trim, 1);
    var i; for (i = -9; i < 9; i += 7) poly(g, [i, -5, i + 3.5, -5, i + 0.5, 3, i - 2.5, 3], '#20242e', 0);
    line(g, [3, 8, 8, 13], '#b9c4d4', 1.2); line(g, [6, 7, 9, 10], '#b9c4d4', 1); ell(g, -5, 13, 2.2, 2.2, '#10141c', 0.8);
    g.restore();
    hand(g, shx - 13 * sc, shy - 3, 4, -0.2, skin, false);
  }));
  return parts;
};

function girder(g, x1, y1, x2, y2) {
  var a = Math.atan2(y2 - y1, x2 - x1), L = Math.hypot(x2 - x1, y2 - y1);
  g.save(); g.translate(x1, y1); g.rotate(a);
  rrect(g, 0, -8, L, 16, 1, '#7a4a38', 1.6);
  rrect(g, 0, -8, L, 4.5, 1, '#a86a4a', 1.2); rrect(g, 0, 4, L, 4.5, 1, '#5e362c', 1.2);
  var i; for (i = 8; i < L - 6; i += 13) { ell(g, i, 0, 3, 2.4, '#3c221e', 0.8); ell(g, i, -5.8, 1.1, 1.1, '#e0b090', 0); }
  poly(g, [L, -8, L + 7, -4, L + 2, -1, L + 9, 5, L, 8], '#7a4a38', 1.4);
  line(g, [L - 4, 3, L + 14, 10], '#c9a27c', 1.4); line(g, [L - 8, -2, L + 12, -9], '#c9a27c', 1.4);
  blob(g, [L - 20, -13, L + 1, -12, L + 3, 2, L - 7, 14, L - 21, 11, L - 24, -3], '#8d9095', 1.6); // concrete clump
  ell(g, L - 14, -3, 3, 2.5, '#6c6f75', 0); ell(g, L - 6, 5, 2.4, 2, '#adb0b4', 0);
  g.restore();
}

BUILD.foreman = function (v, P) {
  var skin = XM ? '#86706e' : '#94a57e', pant = XM ? '#3a2a26' : '#4b4f5e', hi = XM ? '#4c302a' : '#e87a22', stripe = XM ? '#a89a86' : '#e8f27a';
  var cy = P.crouch, sw = P.sway * 1.3, hipY = -33 + P.bob + cy, w = P.wind, h = P.hit;
  var legO = { w: 9.5, knee: 4, pant: pant, shoe: '#6a4a2c', skin: skin, foot: 11, torn: true };
  var parts = [];
  parts.push(part('legL', -18, -16, function (g) { leg(g, -1, -11 + sw * 0.5, hipY, -19, P.liftL, P.fwdL, legO); }));
  parts.push(part('legR', 18, -16, function (g) { leg(g, 1, 11 + sw * 0.5, hipY, 19, P.liftR, P.fwdR, legO); }));
  var sy = -70 + P.bob + cy;
  // girder: resting on shoulder, raised overhead, slammed down
  var hx, hy, ex2, ey2;
  if (!P.atk) { hx = 33 + sw; hy = -47 + P.bob; ex2 = 56 + sw; ey2 = -117 + P.bob * 2; }
  else {
    hx = lerp(33, 8, Math.max(w, h)); hy = lerp(lerp(-47, -84, w), -34, h);
    var ang = lerp(lerp(-1.25, -1.9, w), 1.0, h);
    ex2 = hx + Math.cos(ang) * 70; ey2 = hy + Math.sin(ang) * (70 - h * 30);
  }
  var bx = hx - (ex2 - hx) * 0.2, byy = hy - (ey2 - hy) * 0.2;
  var girderPart = part('girder', (hx + ex2) / 2, (hy + ey2) / 2, function (g) { (XM ? bigCane : girder)(g, bx, byy, ex2, ey2); });
  if (!(P.atk && h > 0.3)) parts.push(girderPart);
  parts.push(part('torso', sw, -54, function (g) {
    blob(g, [-31 + sw, sy + 3, -18 + sw, sy - 13, sw, sy - 10, 18 + sw, sy - 13, 31 + sw, sy + 3, 21 + sw, -48 + P.bob + cy, 18 + sw, hipY + 3, -18 + sw, hipY + 3, -21 + sw, -48 + P.bob + cy], XM ? '#4a3634' : '#59636e', 1.7);
    // hi-vis rags
    var side; for (side = -1; side <= 1; side += 2) {
      blob(g, [side * 27 + sw, sy - 3, side * 13 + sw, sy - 11, side * 5 + sw, sy + 2, side * 8 + sw, sy + 20, side * 4 + sw, hipY, side * 12 + sw, hipY - 3, side * 16 + sw, hipY + 6, side * 19 + sw, hipY - 3, side * 22 + sw, sy + 18], hi, 1.4);
      line(g, [side * 17 + sw, sy - 8, side * 15 + sw, hipY - 8], stripe, 4.4);
      line(g, [side * 8 + sw, sy + 20, side * 23 + sw, sy + 18], stripe, 4.4);
    }
    ell(g, sw, sy + 18, 6, 9, '#4b181b', 1.2); var i; for (i = 0; i < 3; i++) line(g, [sw - 5, sy + 13 + i * 5, sw + 5, sy + 12 + i * 5], '#d9d0b0', 1.6);
    rrect(g, -19 + sw, hipY - 4, 38, 8, 2, '#4a3220', 1.3);
    rrect(g, -18 + sw, hipY - 1, 10, 13, 2, '#6b4a2c', 1.2); line(g, [-15 + sw, hipY - 7, -15 + sw, hipY + 2], '#c0c6cc', 2.4); line(g, [-11 + sw, hipY - 5, -11 + sw, hipY + 2], '#c0392b', 2.4);
    // rebar speared through the shoulder
    line(g, [-20 + sw, sy, -37 + sw, sy - 22], '#10121a', 4.6); line(g, [-20 + sw, sy, -37 + sw, sy - 22], '#b56a44', 2.6);
    if (XM) { // shaggy mantle, chain and sleigh bell
      blob(g, [-30 + sw, sy - 4, -16 + sw, sy - 16, sw, sy - 9, 16 + sw, sy - 16, 30 + sw, sy - 4, 24 + sw, sy + 9, 18 + sw, sy + 2, 11 + sw, sy + 11, 5 + sw, sy + 3, sw, sy + 10, -6 + sw, sy + 3, -12 + sw, sy + 11, -18 + sw, sy + 2, -25 + sw, sy + 9], '#2c1e1c', 1.6);
      var c; for (c = 0; c < 8; c++) ell(g, sw - 21 + c * 6, sy + 13 + Math.sin(c / 7 * Math.PI) * 14, 3.8, 2.6, c % 2 ? '#8d97a2' : '#c2cbd4', 1.1, c % 2 ? 0.9 : -0.3);
      ell(g, sw + 1, sy + 33, 5.5, 5.5, GOLDX, 1.3); line(g, [sw - 3, sy + 34, sw + 5, sy + 34], '#7a5208', 1.5);
    }
  }));
  parts.push(headPart(sw * 0.5, sy - 14 + h * 6, P.tilt, 13, { skin: skin, mouth: 0.34 + h * 0.3, eye: '#ff4a2a', ears: true }, function (g) {
    if (XM) { krampusHead(g); return; }
    blob(g, [-10, 7, -4, 14, 0, 11, 5, 15, 10, 7, 4, 10, -5, 10], '#55503f', 1);
    // hard hat
    blob(g, [-16, -6, -13, -18, 0, -23, 13, -18, 16, -6, 0, -10], '#f2b720', 1.6);
    poly(g, [-19, -6, 0, -11, 19, -6, 17, -3, 0, -7, -17, -3], '#d99a14', 1.3);
    rrect(g, -3, -23, 6, 13, 2.5, '#ffd04a', 1);
    line(g, [7, -18, 4, -14, 9, -12, 7, -8], INK, 1.2);
  }, XM ? null : function (g) { glow(g, 0, -22, 9, '#fff6c0', 0.8); ell(g, 0, -18, 3, 2.6, '#fffbe0', 0.8); }));
  if (P.atk && h > 0.3) parts.push(girderPart);
  // right arm grips the girder
  var rex = P.atk ? lerp(45, 30, h) : 46 + sw, rey = P.atk ? lerp(lerp(-55, -78, w), -46, h) : -49 + P.bob;
  parts.push(part('armR', rex, rey, function (g) {
    seg(g, 27 + sw, sy + 2, rex, rey, 11.5, 8.5, skin, 1.5); seg(g, rex, rey, hx, hy, 8.5, 8, skin, 1.5);
    ell(g, 28 + sw, sy, 12, 10, hi, 1.5, 0.4); line(g, [20 + sw, sy + 4, 36 + sw, sy - 2], stripe, 3.4);
    ell(g, hx, hy, 9.5, 9, '#b98b3c', 1.5); line(g, [hx - 6, hy - 2, hx + 6, hy - 4], '#6b4a1e', 1.6); line(g, [hx - 6, hy + 3, hx + 6, hy + 1], '#6b4a1e', 1.6);
  }));
  var lex = -45 + sw + (P.atk ? h * 14 : 0), ley = sy + 20 - (P.atk ? w * 28 - h * 6 : P.s * 3);
  var lhx = P.atk ? lerp(lerp(-44, -20, w), 0, h) : -43 + sw, lhy = P.atk ? lerp(lerp(-30, -80, w), -30, h) : -24 + P.s * 6;
  parts.push(part('armL', lex, ley, function (g) {
    seg(g, -27 + sw, sy + 2, lex, ley, 12, 9, skin, 1.5); seg(g, lex, ley, lhx, lhy, 9, 8.5, skin, 1.5);
    ell(g, -29 + sw, sy + 1, 12.5, 10, hi, 1.5, -0.4); line(g, [-37 + sw, sy - 1, -21 + sw, sy + 5], stripe, 3.4);
    hand(g, lhx, lhy, 9, 1.6, skin, true);
  }));
  return parts;
};

/* striped toll barrier beam from (0,0) along angle a */
function barrier(g, x, y, a, L) {
  g.save(); g.translate(x, y); g.rotate(a);
  rrect(g, -14, -8, 18, 16, 3, '#3d434f', 1.6);
  poly(g, [0, -6, L - 4, -6, L + 4, -2, L - 6, 0, L + 7, 3, L - 2, 6, 0, 6], '#e9e4d6', 1.6);
  var i; for (i = 7; i < L - 10; i += 18) poly(g, [i, -6, i + 9, -6, i + 4, 6, i - 5, 6], '#d22f2a', 0);
  line(g, [0, -6, L - 4, -6], INK, 1); line(g, [0, 6, L - 2, 6], INK, 1);
  line(g, [2, -3.5, L - 8, -3.5], 'rgba(255,255,255,0.6)', 1.6);
  line(g, [L * 0.55, -6, L * 0.6, 0, L * 0.53, 2], INK, 1.2);
  ell(g, 9, 0, 3, 3, '#f0b83a', 1);
  g.restore();
}

BUILD.tollkeeper = function (v, P) {
  var skin = '#8ba193', coat = XM ? '#9c222e' : '#2e3a55', coat2 = XM ? '#bb3138' : '#3d4b6c', brass = '#d8a93e';
  var cy = P.crouch, sw = P.sway * 1.2, hipY = -36 + P.bob + cy, w = P.wind, h = P.hit;
  var legO = { w: 8, knee: 3, pant: XM ? '#5c121c' : '#232838', shoe: '#16161c', skin: skin, foot: 10 };
  var parts = [], sy = -75 + P.bob + cy;
  parts.push(part('tail', sw, -38, function (g) { // coat back panel
    blob(g, [-24 + sw, sy + 8, 24 + sw, sy + 8, 34 + sw, -20, 38 + sw - P.s * 3, -5, 25 + sw, -13, 18 + sw, -3, 9 + sw, -14, sw, -6, -10 + sw, -15, -18 + sw, -2, -26 + sw, -13, -37 + sw - P.s * 3, -6, -32 + sw, -24], XM ? '#6a131e' : '#1b2236', 1.7);
    if (XM) { var f; for (f = 0; f < 9; f++) ell(g, -33 + f * 8.2 + sw, -9 - (f % 2) * 4, 5.5, 3.8, f % 3 ? '#e8e4d8' : '#b9b49c', 1.1); }
  }));
  parts.push(part('legL', -14, -18, function (g) { leg(g, -1, -9 + sw * 0.5, hipY, -15, P.liftL, P.fwdL, legO); }));
  parts.push(part('legR', 14, -18, function (g) { leg(g, 1, 9 + sw * 0.5, hipY, 15, P.liftR, P.fwdR, legO); }));
  parts.push(part('torso', sw, -58, function (g) {
    blob(g, [-35 + sw, sy + 1, -20 + sw, sy - 14, sw, sy - 9, 20 + sw, sy - 14, 35 + sw, sy + 1, 19 + sw, -52 + P.bob + cy, 20 + sw, hipY + 4, -20 + sw, hipY + 4, -19 + sw, -52 + P.bob + cy], coat, 1.8);
    // open ribcage with furnace of coins
    blob(g, [-10 + sw, sy + 1, sw, sy - 3, 10 + sw, sy + 1, 7 + sw, sy + 26, sw, sy + 31, -7 + sw, sy + 26], '#35121a', 1.4);
    // lapels and brass buttons
    poly(g, [-19 + sw, sy - 9, -5 + sw, sy - 3, -10 + sw, sy + 24, -14 + sw, sy + 9, -20 + sw, sy + 8], coat2, 1.3);
    poly(g, [19 + sw, sy - 9, 5 + sw, sy - 3, 10 + sw, sy + 24, 14 + sw, sy + 9, 20 + sw, sy + 8], coat2, 1.3);
    var i; for (i = 0; i < 3; i++) { ell(g, -13 + sw, sy + 16 + i * 8, 2.4, 2.4, brass, 1); ell(g, 13 + sw, sy + 16 + i * 8, 2.4, 2.4, brass, 1); }
    rrect(g, -20 + sw, hipY - 7, 40, 7, 2, '#17141a', 1.3); rrect(g, -6 + sw, hipY - 9, 12, 11, 2, brass, 1.2);
    // coin satchel chain
    line(g, [-18 + sw, sy + 2, -4 + sw, hipY - 12, 17 + sw, hipY - 3], '#10121a', 3.6); line(g, [-18 + sw, sy + 2, -4 + sw, hipY - 12, 17 + sw, hipY - 3], '#b8923a', 1.8);
    if (XM) { // matted fur trim and belt
      var f; for (f = -1; f <= 1; f += 2) { seg(g, f * 17 + sw, sy - 9, f * 8 + sw, sy + 24, 3.6, 2.6, '#e8e4d8', 1.2, false); }
      for (f = 0; f < 8; f++) ell(g, -20 + f * 5.8 + sw, hipY + 4, 4.4, 3.4, f % 3 ? '#e8e4d8' : '#b9b49c', 1.1);
    }
  }, function (g) {
    var k = 0.8 + 0.2 * P.s + h * 0.4;
    glow(g, sw, sy + 13, 17 * k, '#ff5a1e', 0.75);
    var i; for (i = 0; i < 4; i++) line(g, [sw - 8, sy + 5 + i * 6, sw - 1.5, sy + 8 + i * 6], '#e8dcb8', 2);
    for (i = 0; i < 4; i++) line(g, [sw + 8, sy + 5 + i * 6, sw + 1.5, sy + 8 + i * 6], '#e8dcb8', 2);
    ell(g, sw, sy + 14, 3.4, 5.5, '#ffd25a', 0);
  }));
  // toll-gate arm (screen right): a broken barrier grafted at the elbow
  var rex = 48 + sw, rey = sy + 17, ang = -1.22 + P.s * 0.05;
  if (P.atk) { rex = lerp(48, 40, h) + w * 3; rey = sy + 14 - w * 30 + h * 16; ang = lerp(lerp(-1.22, -1.8, w), 1.45, h); }
  var bl = P.atk ? 66 - h * 22 : 66;
  parts.push(part('gate', rex + 10, rey - 26, function (g) { barrier(g, rex, rey, ang, bl); }));
  parts.push(part('armR', 40 + sw, sy + 6, function (g) {
    seg(g, 29 + sw, sy + 1, rex, rey, 12, 8.5, coat, 1.6);
    ell(g, rex, rey, 9, 9, skin, 1.4); line(g, [rex - 8, rey - 3, rex + 8, rey + 4], '#585f6b', 3.4); line(g, [rex - 7, rey + 5, rex + 7, rey - 6], '#585f6b', 2.6);
    ell(g, 30 + sw, sy - 3, 13, 9, coat2, 1.6, 0.35); ell(g, 33 + sw, sy - 3, 8, 3.5, brass, 1, 0.35);
    var i; for (i = -1; i <= 1; i++) line(g, [33 + sw + i * 5, sy, 34 + sw + i * 6, sy + 7], brass, 1.8);
  }));
  // head with peaked booth cap
  parts.push(headPart(sw * 0.5, sy - 17 + h * 7, P.tilt * 0.8, 13.5, { skin: skin, mouth: 0.4 + h * 0.3, eye: '#ff3b2a', ears: false }, function (g) {
    if (XM) { // rotten Santa: long matted beard, horned stocking hat
      blob(g, [-13, 3, -16, 16, -10, 14, -11, 28, -4, 22, 0, 36, 5, 23, 12, 30, 10, 16, 17, 17, 13, 3, 6, 9, -6, 9], '#dcded2', 1.4);
      line(g, [-7, 13, -6, 23], '#a9b09a', 1.4); line(g, [4, 14, 3, 28], '#a9b09a', 1.4); ell(g, 7, 20, 2.2, 3, '#7a8a3a', 0);
      blob(g, [-9, 5, 0, 2, 9, 5, 5, 8, 0, 6, -5, 8], '#f0f0e8', 1.1);
      santaHat(g, 15, -10, 1, true);
      poly(g, [-13, -20, -27, -34, -19, -34, -8, -26], '#8b929e', 1.3); poly(g, [8, -27, 19, -39, 17, -24], '#8b929e', 1.3);
      return;
    }
    blob(g, [-12, 6, -8, 10, -6, 19, -2, 12, 1, 22, 4, 12, 9, 18, 9, 9, 13, 5, 6, 13, -6, 13], '#c9cfc6', 1.1);
    blob(g, [-20, -15, -12, -24, 0, -26, 14, -23, 20, -14, 0, -17], coat, 1.6);
    rrect(g, -15, -16, 30, 8, 2, '#1d2438', 1.4);
    poly(g, [-18, -8, 0, -12, 18, -8, 13, -3, 0, -7, -13, -3], '#121520', 1.3);
    line(g, [-14, -10, 0, -13, 14, -10], brass, 1.8);
    ell(g, 0, -13, 4.2, 4.6, brass, 1);
    // horns of broken booth steel
    poly(g, [-16, -17, -29, -30, -22, -30, -12, -22], '#8b929e', 1.3); poly(g, [16, -17, 27, -34, 23, -20], '#8b929e', 1.3);
  }));
  // lantern arm (screen left)
  var lex = -46 + sw, ley = sy + 15, lhx = -48 + sw, lhy = sy + 10 + P.s * 2;
  if (P.atk) { lex = -48 + h * 6; ley = sy + 12 - w * 20 + h * 8; lhx = -52 + h * 14 - w * 4; lhy = sy + 4 - w * 34 + h * 24; }
  var swing = P.atk ? (w - h) * 0.6 : P.s * 0.3;
  var lx = lhx + Math.sin(swing) * 22, ly = lhy + Math.cos(swing) * 22;
  parts.push(part('armL', lex, ley, function (g) {
    seg(g, -29 + sw, sy + 1, lex, ley, 12, 8.5, coat, 1.6); seg(g, lex, ley, lhx, lhy, 8, 5.5, skin, 1.5);
    ell(g, -31 + sw, sy - 3, 13, 9, coat2, 1.6, -0.35); ell(g, -34 + sw, sy - 3, 8, 3.5, brass, 1, -0.35);
    var i; for (i = -1; i <= 1; i++) line(g, [-34 + sw + i * 5, sy, -35 + sw + i * 6, sy + 7], brass, 1.8);
    hand(g, lhx, lhy, 6, 1.4, skin, false);
  }));
  parts.push(part('lantern', lx, ly, function (g) {
    line(g, [lhx, lhy, lx, ly - 9], '#10121a', 3.4); line(g, [lhx, lhy, lx, ly - 9], '#9aa0aa', 1.6);
    poly(g, [lx - 10, ly - 7, lx, ly - 15, lx + 10, ly - 7], '#4a4032', 1.4);
    rrect(g, lx - 8, ly - 7, 16, 18, 2, '#5a4a30', 1.5);
    rrect(g, lx - 10, ly + 10, 20, 5, 2, '#4a4032', 1.4);
  }, function (g) {
    glow(g, lx, ly + 2, 30, '#ffc23a', 0.6);
    rrect(g, lx - 5.5, ly - 4.5, 11, 13, 2, '#ffd95c', 0);
    ell(g, lx, ly + 3, 3, 5, '#fff7cc', 0);
    line(g, [lx, ly - 5, lx, ly + 9], '#5a4a30', 1.4);
  }));
  return parts;
};

/* ---------------- horde reinforcements */
BUILD.crawler = function (v, P) {
  var V = [
    { skin: '#9ab57c', top: '#7a4a52', hair: '#2a1d18' },
    { skin: '#b4b9a6', top: '#48668c', hair: '#c9c2ae' },
    { skin: '#aaa465', top: '#5d6a43', hair: '#1c1c20' }
  ][v];
  var s = P.s, w = P.wind, h = P.hit, sw = s * 5;
  var bob = P.atk ? -w * 14 + h * 8 : -Math.abs(P.c) * 4;
  var parts = [];
  parts.push(part('guts', sw, -40, function (g) { // dragged stumps and spine trailing away from us
    seg(g, -12 + sw, -52 + bob, -28 - sw * 1.5, -94, 14, 8, shade(V.top, -0.3), 2.4);
    seg(g, 12 + sw, -52 + bob, 30 - sw * 1.8, -84, 13, 7, shade(V.top, -0.35), 2.4);
    ell(g, -28 - sw * 1.5, -95, 8, 7, '#7a1f22', 2); ell(g, 30 - sw * 1.8, -85, 7, 6, '#7a1f22', 2);
    line(g, [0 + sw, -60, 6 - sw, -82, -4 + sw, -102], INK, 8); line(g, [0 + sw, -60, 6 - sw, -82, -4 + sw, -102], '#b4474c', 4.5);
  }));
  parts.push(part('torso', sw, -42 + bob, function (g) {
    var y = -42 + bob;
    blob(g, [-34 + sw, y + s * 5, -20 + sw, y - 22, sw, y - 27, 20 + sw, y - 22, 34 + sw, y - s * 5, 18 + sw, y + 14, sw, y + 18, -18 + sw, y + 14], V.top, 2.8);
    var i; for (i = 0; i < 4; i++) ell(g, sw + i * 0.6, y - 22 + i * 5.5, 4.2, 3, '#d8cfae', 1.6); // bare spine
    poly(g, [-28 + sw, y + 7, -22 + sw, y + 20, -15 + sw, y + 11, -8 + sw, y + 22, -2 + sw, y + 14], V.top, 1.6);
  }));
  function crawlArm(side) {
    var reach = side * s; // +1 = stretched toward camera
    var sx = side * 27 + sw, sy = -46 + bob + side * s * 4;
    var ex, ey, hx, hy;
    if (!P.atk) { ex = side * (54 - reach * 5); ey = -36 + reach * 9; hx = side * (42 + reach * 3); hy = -13 + reach * 14 - Math.max(0, -side * P.c) * 12; }
    else { ex = side * (52 - h * 10); ey = -46 - w * 28 + h * 18; hx = side * (46 - h * 24); hy = -14 - w * 66 + h * 12; }
    return part(side < 0 ? 'armL' : 'armR', ex, ey, function (g) {
      seg(g, sx, sy, ex, ey, 11, 8.5, V.skin, 2.6); seg(g, ex, ey, hx, hy, 8.5, 7, V.skin, 2.6);
      seg(g, sx, sy, lerp(sx, ex, 0.55), lerp(sy, ey, 0.55), 12, 9.5, V.top, 2.2);
      hand(g, hx, hy, 9, 1.57 - side * 0.35, V.skin, true);
    });
  }
  var lead = s >= 0 ? 1 : -1;
  parts.push(crawlArm(-lead));
  parts.push(headPart(sw * 1.3, -33 + bob * 1.2 + h * 8, P.tilt * 1.6, 21, { skin: V.skin, mouth: 0.34 + h * 0.3, eye: v === 1 ? '#ff5b3a' : '#ffd83a', scar: v === 2 }, function (g) {
    if (v === 0) blob(g, [-24, 6, -26, -14, -10, -27, 10, -27, 26, -12, 23, 8, 17, -12, 0, -18, -15, -12], V.hair, 2);
    else { line(g, [-14, -18, -28, -20], V.hair, 3.4); line(g, [-7, -22, -12, -34], V.hair, 3.4); line(g, [4, -23, 8, -34], V.hair, 3.4); line(g, [14, -18, 27, -22], V.hair, 3.4); line(g, [-19, -8, -30, 2], V.hair, 3); }
  }));
  parts.push(crawlArm(lead));
  return parts;
};

BUILD.hound = function (v, P) {
  var V = [
    { flesh: '#b4514c', dk: '#7c2e33', belly: '#d98a70', eye: '#ffd83a' },
    { flesh: '#8a8f86', dk: '#585f5c', belly: '#b06a62', eye: '#ff5b3a' },
    { flesh: '#6e4a63', dk: '#472c45', belly: '#a9606a', eye: '#b8ff4a' }
  ][v];
  var p = P.p * TAU, w = P.wind, h = P.hit;
  var bob = P.atk ? -w * 10 + h * 4 : -Math.max(0, Math.sin(p)) * 13 + 2;
  var pit = P.atk ? -w * 16 + h * 14 : Math.cos(p) * 7; // rocking of the gallop
  var lunge = P.atk ? h * 14 - w * 8 : 0;
  var parts = [];
  var fx = -10 - lunge * 0.4, fy = -48 + bob + pit * 0.6, rx = 30, ry = -68 + bob - pit * 0.7;
  function dogLeg(id, hipX, hipY, ph, far, hind) {
    var sn = Math.sin(p + ph), cs = Math.cos(p + ph);
    var footX, footY;
    if (!P.atk) { footX = hipX + (hind ? 6 : -4) - cs * (hind ? 17 : 21); footY = (far ? -12 : -1) - Math.max(0, sn) * (hind ? 22 : 28); }
    else if (hind) { footX = hipX + 9; footY = far ? -12 : -2; }
    else { footX = hipX - 8 - h * 20 + w * 4; footY = (far ? -14 : -2) - w * 36 + h * 4; }
    var jx = (hipX + footX) / 2 + (hind ? 13 : -3), jy = (hipY + footY) / 2 + (hind ? -2 : 4);
    var col = far ? V.dk : V.flesh;
    return part(id, hipX, hipY + 10, function (g) {
      seg(g, hipX, hipY, jx, jy, hind ? 11.5 : 10, 6, col, 2.4);
      seg(g, jx, jy, footX, footY - 5, 5.6, 4.2, col, 2.4);
      blob(g, [footX - 9, footY - 5, footX - 1, footY - 9, footX + 6, footY - 4, footX + 4, footY + 1, footX - 9, footY + 1], col, 2.2);
      line(g, [footX - 8, footY, footX - 12, footY + 3], '#e8e0c8', 2.4); line(g, [footX - 3, footY + 0.5, footX - 6, footY + 4.5], '#e8e0c8', 2.4);
      if (!far) line(g, [jx, jy, footX, footY - 6], '#e8d0b0', 1.8); // tendon
    });
  }
  parts.push(dogLeg('hindR', rx + 6, ry + 2, Math.PI + 0.7, true, true));
  parts.push(dogLeg('legR', fx + 16, fy, 0.7, true, false));
  parts.push(part('tail', rx + 16, ry - 8, function (g) {
    var t = Math.sin(p + 1) * 7;
    line(g, [rx + 10, ry - 6, rx + 28, ry - 18, rx + 34 + t, ry - 34], INK, 10);
    line(g, [rx + 10, ry - 6, rx + 28, ry - 18, rx + 34 + t, ry - 34], V.dk, 5.5);
  }));
  parts.push(part('torso', 10, -58 + bob, function (g) {
    // haunch, waist and deep chest
    blob(g, [fx - 22, fy - 8, fx - 2, fy - 27, 12, (fy + ry) / 2 - 17, rx, ry - 17, rx + 19, ry - 2, rx + 8, ry + 15, 12, (fy + ry) / 2 + 9, fx + 8, fy + 19, fx - 17, fy + 14], V.flesh, 2.8);
    var i; for (i = 0; i < 4; i++) { var ax = lerp(fx + 8, rx - 6, i / 4), ay = lerp(fy - 8, ry - 3, i / 4); line(g, [ax, ay - 7, ax + 6, ay + 1, ax + 3, ay + 10], V.dk, 3.2); line(g, [ax + 1.5, ay - 6, ax + 6.5, ay + 0.5], '#efe2c6', 1.6); }
    for (i = 0; i < 5; i++) { var bx = lerp(fx - 2, rx + 4, i / 4), by = lerp(fy - 25, ry - 16, i / 4) - (i === 2 ? 1 : 0); poly(g, [bx - 4, by + 1, bx + 4, by - 10, bx + 5, by + 1], '#e8dcb8', 1.8); }
    ell(g, rx + 4, ry, 8, 9, V.dk, 0);
  }));
  parts.push(dogLeg('hindL', rx - 4, ry + 9, Math.PI, false, true));
  parts.push(dogLeg('legL', fx - 9, fy + 7, 0, false, false));
  var hx = -20 - lunge, hy = -62 + bob * 1.2 + pit * 0.9 + lunge * 0.7;
  parts.push(part('head', hx, hy, function (g) {
    var open = P.atk ? 5 + w * 9 + (h > 0 && h < 0.5 ? 2 : 0) : 6 + Math.max(0, Math.sin(p)) * 4;
    seg(g, fx - 2, fy - 10, hx + 6, hy, 14, 15, V.flesh, 2.6);
    // ragged ears
    poly(g, [hx - 17, hy - 10, hx - 30, hy - 34, hx - 15, hy - 27, hx - 5, hy - 19], V.dk, 2.4);
    poly(g, [hx + 9, hy - 18, hx + 25, hy - 37, hx + 23, hy - 22, hx + 20, hy - 8], V.dk, 2.4);
    // lower jaw
    blob(g, [hx - 17, hy + 12, hx - 6, hy + 15 + open, hx + 3, hy + 17 + open, hx + 12, hy + 10, hx - 1, hy + 8], V.dk, 2.4);
    ell(g, hx - 4, hy + 13 + open * 0.4, 11, 3 + open * 0.55, '#2b0d10', 0);
    // skull and muzzle
    blob(g, [hx - 21, hy - 4, hx - 13, hy - 20, hx + 8, hy - 22, hx + 21, hy - 8, hx + 17, hy + 8, hx + 6, hy + 13, hx - 17, hy + 14, hx - 25, hy + 8], V.flesh, 2.8);
    blob(g, [hx - 18, hy - 1, hx - 8, hy - 4, hx, hy + 6, hx - 6, hy + 14, hx - 19, hy + 13, hx - 24, hy + 7], V.belly, 2);
    ell(g, hx - 17, hy + 3, 6, 4.4, '#1c1214', 1.2);
    var i; for (i = 0; i < 4; i++) poly(g, [hx - 21 + i * 6, hy + 11.5, hx - 16 + i * 6, hy + 11.5, hx - 18.5 + i * 6, hy + 19 - (i % 3 ? 3 : 0)], '#f0e8cc', 1);
    poly(g, [hx - 10, hy + 14 + open, hx - 7, hy + 7 + open, hx - 4, hy + 15 + open], '#f0e8cc', 1); poly(g, [hx + 1, hy + 16 + open, hx + 4, hy + 9 + open, hx + 6, hy + 15 + open], '#f0e8cc', 1);
    ell(g, hx - 10, hy - 8, 6, 4.8, '#1b1012', 0, 0.3); ell(g, hx + 9, hy - 9, 5.6, 4.4, '#1b1012', 0, -0.3);
    line(g, [hx - 18, hy - 16, hx - 4, hy - 11], V.dk, 4); line(g, [hx + 2, hy - 12, hx + 16, hy - 17], V.dk, 4);
  }, function (g) {
    glow(g, hx - 10, hy - 7, 10, V.eye, 0.85); glow(g, hx + 9, hy - 8, 9, V.eye, 0.75);
    ell(g, hx - 10, hy - 7, 3, 2.7, V.eye, 0); ell(g, hx + 9, hy - 8, 2.7, 2.4, V.eye, 0);
  }));
  return parts;
};

BUILD.screamer = function (v, P) {
  var skin = '#c2c6b4', rag = '#7d5c78', pant = '#3b3644', hair = '#26202a';
  var p = P.p, w = P.wind, h = P.hit;
  var shriek = P.atk ? 1 : 0, open = P.atk ? clamp(Math.sin(p * Math.PI) * 1.6, 0.25, 1) : 0.22 + 0.08 * P.s;
  var sw = P.atk ? Math.sin(p * TAU * 4) * 1.3 * open : P.sway, bob = P.atk ? -open * 2 : P.bob;
  var hipY = -38 + bob, sy = -64 + bob;
  var legO = { w: 4.4, knee: 3, pant: pant, shoe: skin, skin: skin, foot: 6.5, torn: true };
  var parts = [];
  parts.push(part('legL', -8, -20, function (g) { leg(g, -1, -5 + sw * 0.5, hipY, P.atk ? -13 : -8, P.atk ? 0 : P.liftL, P.atk ? 3 : P.fwdL, legO); }));
  parts.push(part('legR', 8, -20, function (g) { leg(g, 1, 5 + sw * 0.5, hipY, P.atk ? 13 : 8, P.atk ? 0 : P.liftR, P.atk ? -1 : P.fwdR, legO); }));
  var hy = -82 + bob - shriek * open * 2;
  parts.push(part('hair', sw, hy, function (g) { // long stringy hair streaming behind the head
    var f = P.atk ? open * 9 : P.s * 2;
    blob(g, [sw - 13, hy - 9, sw, hy - 18, sw + 13, hy - 9, sw + 20 + f, hy + 12 - f, sw + 15 + f, hy + 30 - f * 2, sw + 11, hy + 12, sw, hy + 6, sw - 11, hy + 12, sw - 15 - f, hy + 32 - f * 2, sw - 20 - f, hy + 12 - f], hair, 1.4);
  }));
  parts.push(part('torso', sw, -52, function (g) {
    var fl = P.s * 3 + shriek * Math.sin(p * TAU * 3) * 4;
    blob(g, [-13 + sw, sy, -5 + sw, sy - 6, 5 + sw, sy - 6, 13 + sw, sy, 7 + sw, -46 + bob, 11 + sw, hipY + 4, -11 + sw, hipY + 4, -7 + sw, -46 + bob], rag, 1.5);
    // tattered strips
    poly(g, [-11 + sw, hipY, -18 + sw - fl, hipY + 22, -9 + sw, hipY + 11, -7 + sw - fl, hipY + 27, -2 + sw, hipY + 9, 2 + sw + fl, hipY + 21, 5 + sw, hipY + 8, 14 + sw + fl, hipY + 25, 11 + sw, hipY], rag, 1.3);
    blob(g, [-6 + sw, sy - 4, 6 + sw, sy - 4, 3 + sw, sy + 11, sw, sy + 14, -3 + sw, sy + 11], skin, 1);
    var i; for (i = 0; i < 3; i++) line(g, [-4 + sw, sy + 2 + i * 3.4, sw, sy + 3.6 + i * 3.4, 4 + sw, sy + 2 + i * 3.4], '#5b4a50', 1.1);
  }));
  function sarm(side) {
    var sx = side * 11 + sw, ex, ey, hx, hy2;
    if (!P.atk) { ex = side * 18 + sw; ey = sy + 17 + side * P.s * 2; hx = side * 17 + sw - P.s * 3; hy2 = -25 + bob + side * P.c * 3; }
    else { ex = sx + side * 14 * open; ey = sy + 12 - open * 10; hx = sx + side * (10 + 24 * open); hy2 = sy + 24 - open * 27 + Math.sin(p * TAU * 5 + side) * 2; }
    return part(side < 0 ? 'armL' : 'armR', ex, ey, function (g) { arm(g, sx, sy + 1, ex, ey, hx, hy2, { w: 4.2, sleeve: rag, skin: skin, hand: 5.4, open: true, ragged: true }); });
  }
  parts.push(sarm(-1)); parts.push(sarm(1));
  var r = 13.5, mh = 7 + open * 15; // mouth height
  parts.push(part('head', sw, hy, function (g) {
    g.save(); g.translate(sw, hy); g.rotate(P.atk ? 0 : P.tilt);
    blob(g, [-r, -r * 0.5, -r * 0.6, -r, r * 0.6, -r, r, -r * 0.5, r * 0.85, r * 0.6, r * 0.6, r * 0.5 + mh, 0, r * 0.8 + mh, -r * 0.6, r * 0.5 + mh, -r * 0.85, r * 0.6], skin, 1.5);
    ell(g, -r * 0.42, -r * 0.22, r * 0.3, r * 0.3, '#201a22', 0, 0.3); ell(g, r * 0.42, -r * 0.22, r * 0.3, r * 0.3, '#201a22', 0, -0.3);
    line(g, [-r * 0.75, -r * 0.35 - open * 2, -r * 0.2, -r * 0.6], '#6a6470', 2.2); line(g, [r * 0.2, -r * 0.6, r * 0.75, -r * 0.35 - open * 2], '#6a6470', 2.2);
    var my = r * 0.25 + mh * 0.5;
    ell(g, 0, my, r * (0.48 + open * 0.16), mh * 0.66, '#3a0c16', 1.6);
    ell(g, 0, my + mh * 0.3, r * 0.3, mh * 0.22, '#a02a40', 0);
    var i; for (i = -2; i <= 2; i++) {
      var tx = i * r * 0.17, edge = mh * 0.64 * Math.sqrt(1 - (i * i) / 10);
      poly(g, [tx - 1.6, my - edge, tx + 1.6, my - edge, tx, my - edge + 4], '#e4dfc0', 0);
      poly(g, [tx - 1.5, my + edge, tx + 1.5, my + edge, tx, my + edge - 3.5], '#e4dfc0', 0);
    }
    line(g, [-r * 0.9, -r * 0.55, -r * 1.05, r * 0.7], hair, 2.4); line(g, [r * 0.9, -r * 0.55, r * 1.1, r * 0.5], hair, 2.4);
    line(g, [-2, -r, -6, -r * 0.55], hair, 2); line(g, [3, -r, 7, -r * 0.6], hair, 2);
    g.restore();
  }, function (g) {
    g.save(); g.translate(sw, hy); g.rotate(P.atk ? 0 : P.tilt);
    var x; for (x = -1; x <= 1; x += 2) { glow(g, x * r * 0.42, -r * 0.2, r * 0.45, '#9ff2ff', 0.8); ell(g, x * r * 0.42, -r * 0.2, 2.2, 2.2, '#e8fdff', 0); }
    g.restore();
  }));
  if (P.atk) parts.push(part('rings', sw, hy, function () {}, function (g) { // sound waves
    var i, cy = hy + 10;
    g.save(); g.lineCap = 'round';
    for (i = 0; i < 3; i++) {
      var q = frac(p * 1.5 + i / 3), rr = 18 + q * 36, a = (1 - q) * open;
      g.globalAlpha = a;
      var side; for (side = 0; side < 2; side++) {
        g.beginPath(); g.ellipse(sw, cy, rr, rr * 0.86, 0, side * Math.PI - 0.75, side * Math.PI + 0.75);
        g.strokeStyle = '#4a2a80'; g.lineWidth = 6.5 - q * 3; g.stroke(); g.strokeStyle = '#e4d4ff'; g.lineWidth = 3.4 - q * 1.6; g.stroke();
      }
    }
    g.restore();
  }));
  return parts;
};

/* bolts and highlights that make metal read as metal */
function rivet(g, x, y, r) { ell(g, x, y, r || 1.7, r || 1.7, '#d5dde6', 0.8); ell(g, x + 0.4, y + 0.4, (r || 1.7) * 0.4, (r || 1.7) * 0.4, '#4a5058', 0); }
function plate(g, pts, col, lw) {
  poly(g, pts, col, lw || 2);
  line(g, [pts[0] + 2, pts[1] + 2, pts[2] - 1, pts[3] + 2.5], 'rgba(255,255,255,0.5)', 1.8);
}

function juggernaut(v, P, armored) {
  var suit = '#56634e', suitD = '#3d4839', metal = '#8a95a0', skin = '#97a67f', flesh = '#9a5a58';
  var cy = P.crouch, sw = P.sway * 1.4, hipY = -30 + P.bob + cy, w = P.wind, h = P.hit, sy = -68 + P.bob + cy;
  var legO = { w: armored ? 11.5 : 10, knee: 4, pant: armored ? suit : '#3f4538', shoe: '#22232a', skin: skin, foot: armored ? 13 : 11.5, torn: !armored };
  var parts = [];
  function legPlate(g, x, lift, fwd, side) {
    var y = fwd * 0.45 - lift * 0.6;
    if (armored || side < 0) {
      plate(g, [x - 10, -27 + y, x + 10, -27 + y, x + 8.5, -9 + y, x, -5 + y, x - 8.5, -9 + y], armored ? metal : '#6d767e');
      line(g, [x - 7, -18 + y, x + 7, -18 + y], '#3c434c', 2.2); rivet(g, x - 5.5, -23 + y); rivet(g, x + 5.5, -23 + y);
      if (!armored) line(g, [x - 3, -27 + y, x + 2, -19 + y, x - 2, -14 + y, x + 3, -6 + y], INK, 1.4);
    } else { ell(g, x, -17 + y, 5.5, 7, flesh, 1.4); }
  }
  parts.push(part('legL', -18, -14, function (g) { leg(g, -1, -12 + sw * 0.5, hipY, -19, P.liftL, P.fwdL, legO); legPlate(g, -19, P.liftL, P.fwdL, -1); }));
  parts.push(part('legR', 18, -14, function (g) { leg(g, 1, 12 + sw * 0.5, hipY, 19, P.liftR, P.fwdR, legO); legPlate(g, 19, P.liftR, P.fwdR, 1); }));
  parts.push(part('torso', sw, -52, function (g) {
    if (armored) {
      blob(g, [-33 + sw, sy + 2, -22 + sw, sy - 14, sw, sy - 11, 22 + sw, sy - 14, 33 + sw, sy + 2, 24 + sw, -45 + P.bob, 22 + sw, hipY + 3, -22 + sw, hipY + 3, -24 + sw, -45 + P.bob], suit, 2);
      plate(g, [-22 + sw, sy - 5, 22 + sw, sy - 5, 19 + sw, sy + 21, sw, sy + 28, -19 + sw, sy + 21], metal, 2.2);
      plate(g, [-15 + sw, sy + 1, 15 + sw, sy + 1, 13 + sw, sy + 14, -13 + sw, sy + 14], '#a5b0ba', 1.6);
      var i; for (i = -1; i <= 1; i += 2) { rivet(g, sw + i * 18, sy - 1, 2.2); rivet(g, sw + i * 15.5, sy + 19, 2.2); }
      // hazard band
      rrect(g, -13 + sw, sy + 16, 26, 6, 1.5, '#f0bc2a', 1.2); for (i = -9; i < 12; i += 8) poly(g, [sw + i - 3, sy + 16, sw + i + 1, sy + 16, sw + i - 2, sy + 22, sw + i - 6, sy + 22], '#20222a', 0);
      rrect(g, -23 + sw, hipY - 9, 46, 8, 2.5, '#2c322a', 1.6);
      plate(g, [-12 + sw, hipY - 3, 12 + sw, hipY - 3, 9 + sw, hipY + 16, sw, hipY + 20, -9 + sw, hipY + 16], suitD, 2); // groin flap
      line(g, [-6 + sw, hipY + 4, 6 + sw, hipY + 4], metal, 3);
    } else {
      blob(g, [-29 + sw, sy + 3, -18 + sw, sy - 13, sw, sy - 10, 18 + sw, sy - 13, 29 + sw, sy + 3, 19 + sw, -46 + P.bob, 17 + sw, hipY + 3, -17 + sw, hipY + 3, -20 + sw, -46 + P.bob], skin, 1.9);
      // torn padding still strapped on
      blob(g, [-27 + sw, sy + 1, -15 + sw, sy - 10, -8 + sw, sy - 3, -13 + sw, sy + 9, -9 + sw, sy + 16, -18 + sw, sy + 22, -22 + sw, sy + 12], suit, 1.5);
      // open rotten chest
      blob(g, [-4 + sw, sy - 1, 17 + sw, sy + 2, 14 + sw, sy + 22, 2 + sw, sy + 27, -7 + sw, sy + 14], flesh, 1.6);
      ell(g, 6 + sw, sy + 12, 7.5, 9.5, '#4b141a', 1);
      var j; for (j = 0; j < 4; j++) line(g, [sw - 2, sy + 5 + j * 4.4, sw + 6, sy + 7 + j * 4.4, sw + 14, sy + 4 + j * 4.4], '#e4d8b6', 2.1);
      // sagging broken chest plate corner
      plate(g, [-21 + sw, sy + 17, -4 + sw, sy + 22, -9 + sw, sy + 26, -6 + sw, sy + 33, -18 + sw, sy + 34], '#7b858f', 1.8); rivet(g, -17 + sw, sy + 22);
      line(g, [-19 + sw, sy - 8, 16 + sw, hipY - 8], '#10121a', 4.4); line(g, [-19 + sw, sy - 8, 16 + sw, hipY - 8], '#4a4438', 2.4);
      rrect(g, -19 + sw, hipY - 8, 38, 8, 2.5, '#2c322a', 1.6);
      poly(g, [-10 + sw, hipY - 1, -11 + sw, hipY + 12, -4 + sw, hipY + 6, 1 + sw, hipY + 15, 4 + sw, hipY + 3, 11 + sw, hipY + 9, 10 + sw, hipY - 1], suitD, 1.5);
    }
  }));
  var hx = sw * 0.5, hy = sy - 13 + h * 5;
  parts.push(part('head', hx, hy, function (g) {
    g.save(); g.translate(hx, hy); g.rotate(P.tilt * 0.6);
    if (armored) {
      blob(g, [-16, 4, -17, -12, -9, -21, 9, -21, 17, -12, 16, 4, 9, 12, -9, 12], suit, 2.2);
      rrect(g, -12.5, -11, 25, 16, 6, '#1b2a33', 2);
      g.save(); g.globalAlpha = 0.45; rrect(g, -11, -10, 22, 7, 3.5, '#8fd6ee', 0); g.restore();
      line(g, [-9, -8, -4, -2], 'rgba(255,255,255,0.8)', 1.8);
      plate(g, [-4, -23, 4, -23, 3, -12, -3, -12], metal, 1.4);
      rivet(g, -14, -3, 2); rivet(g, 14, -3, 2);
    } else {
      zHead(g, 13, { skin: skin, mouth: 0.36 + h * 0.3, scar: true });
      // what is left of the helmet
      blob(g, [-16, -1, -16, -14, -6, -20, 4, -18, -1, -12, 4, -8, -4, -7, -10, -6], suit, 1.8);
      line(g, [-11, -15, -5, -17], 'rgba(255,255,255,0.45)', 2); rivet(g, -13, -7, 1.8);
      line(g, [5, -12, 10, -7, 8, -4], '#6e1c20', 1.8);
    }
    g.restore();
  }, function (g) {
    g.save(); g.translate(hx, hy); g.rotate(P.tilt * 0.6);
    if (armored) { var i; for (i = -1; i <= 1; i += 2) { glow(g, i * 5, -1, 6, '#ff4a2a', 0.9); ell(g, i * 5, -1, 2.4, 1.7, '#ffb08a', 0); } }
    else zEyes(g, 13, '#ff4a2a');
    g.restore();
  }));
  if (armored) parts.push(part('collar', sw, sy - 5, function (g) { // the tall blast collar
    blob(g, [-24 + sw, sy - 15, -15 + sw, sy - 8, sw, sy - 1 + h * 2, 15 + sw, sy - 8, 24 + sw, sy - 15, 22 + sw, sy, sw, sy + 8, -22 + sw, sy], suit, 2.2);
    line(g, [-19 + sw, sy - 7, -10 + sw, sy - 1, sw, sy + 2, 10 + sw, sy - 1, 19 + sw, sy - 7], '#aab894', 2.2);
  }));
  function jarm(side) {
    var sx = side * 30 + sw, ex, ey, hx2, hy2;
    if (!P.atk) { ex = side * 45 + sw; ey = sy + 21 - side * P.s * 3; hx2 = side * 42 + sw * 0.4; hy2 = -24 + P.bob + side * P.s * 6; }
    else { ex = side * (47 - h * 9); ey = sy + 16 - w * 38 + h * 12; hx2 = side * (38 - h * 22 + w * 2); hy2 = -28 - w * 72 + h * 20; }
    return part(side < 0 ? 'armL' : 'armR', ex, ey, function (g) {
      var sleeve = armored ? suit : skin;
      seg(g, sx, sy + 2, ex, ey, 12.5, 9.5, sleeve, 2); seg(g, ex, ey, hx2, hy2, 9.5, 9, sleeve, 2);
      if (armored) {
        seg(g, lerp(ex, hx2, 0.15), lerp(ey, hy2, 0.15), lerp(ex, hx2, 0.8), lerp(ey, hy2, 0.8), 10.5, 10.5, metal, 2);
        rivet(g, lerp(ex, hx2, 0.35), lerp(ey, hy2, 0.35)); rivet(g, lerp(ex, hx2, 0.62), lerp(ey, hy2, 0.62));
      } else if (side < 0) {
        seg(g, lerp(ex, hx2, 0.4), lerp(ey, hy2, 0.4), lerp(ex, hx2, 0.7), lerp(ey, hy2, 0.7), 10, 9.5, '#6d767e', 1.8);
      } else { ell(g, lerp(sx, ex, 0.6), lerp(sy, ey, 0.6), 4.5, 7, flesh, 1.4, -0.5); }
      blob(g, [hx2 - 11, hy2 - 6, hx2, hy2 - 10, hx2 + 11, hy2 - 6, hx2 + 11, hy2 + 7, hx2, hy2 + 12, hx2 - 11, hy2 + 7], armored ? '#2a2d34' : skin, 2);
      var i; for (i = -1; i <= 1; i++) line(g, [hx2 + i * 5.5, hy2 + 3, hx2 + i * 6, hy2 + 10], armored ? '#5c626e' : shade(skin, -0.5), 1.7);
      // shoulder cap
      if (armored) {
        ell(g, side * 33 + sw, sy - 3, 17, 14, metal, 2.2, side * 0.4);
        ell(g, side * 33 + sw, sy - 5, 11, 7, '#a5b0ba', 1.2, side * 0.4);
        line(g, [side * 21 + sw, sy, side * 44 + sw, sy + 4], '#f0bc2a', 3.4);
        rivet(g, side * 39 + sw, sy - 8, 2); rivet(g, side * 27 + sw, sy - 10, 2);
      } else if (side < 0) {
        plate(g, [-44 + sw, sy - 6, -30 + sw, sy - 15, -22 + sw, sy - 8, -28 + sw, sy - 5, -24 + sw, sy + 1, -40 + sw, sy + 7], '#7b858f', 2); rivet(g, -36 + sw, sy - 5, 2);
      } else {
        ell(g, 29 + sw, sy, 10, 9, skin, 1.8); line(g, [21 + sw, sy - 6, 38 + sw, sy + 9], '#4a4438', 3); ell(g, 31 + sw, sy - 2, 3.4, 4, flesh, 1);
      }
    });
  }
  parts.push(jarm(-1)); parts.push(jarm(1));
  return parts;
}
BUILD.juggernaut = function (v, P) { return juggernaut(v, P, true); };
BUILD.juggernaut_bare = function (v, P) { return juggernaut(v, P, false); };

function carDoor(g, x, y, W, H, col, rot) {
  g.save(); g.translate(x, y); g.rotate(rot || 0);
  poly(g, [-W / 2, H / 2, -W / 2, -H * 0.12, -W * 0.28, -H / 2, W * 0.42, -H / 2, W / 2, -H * 0.3, W / 2, H / 2], col, 2.2);
  poly(g, [-W * 0.38, -H * 0.1, -W * 0.23, -H * 0.4, W * 0.36, -H * 0.4, W * 0.39, -H * 0.1], '#22384a', 1.6);
  line(g, [-W * 0.22, -H * 0.16, -W * 0.08, -H * 0.36], 'rgba(220,245,255,0.8)', 1.8);
  line(g, [W * 0.1, -H * 0.38, W * 0.02, -H * 0.25, W * 0.16, -H * 0.12], '#d8f0ff', 1);
  line(g, [-W * 0.46, H * 0.04, W * 0.46, H * 0.04], 'rgba(255,255,255,0.45)', 1.8);
  line(g, [-W * 0.42, H * 0.3, W * 0.42, H * 0.3], 'rgba(0,0,0,0.35)', 2.4);
  rrect(g, W * 0.14, H * 0.1, W * 0.24, H * 0.09, 1.5, '#cfd6de', 1.2);
  ell(g, -W * 0.2, H * 0.34, W * 0.11, H * 0.06, 'rgba(130,66,30,0.75)', 0);
  g.restore();
}
function stopSign(g, x, y, r, rot, broken) {
  var pts = [], i;
  for (i = 0; i < 8; i++) { var a = Math.PI / 8 + i * Math.PI / 4 + rot, rr = broken && (i === 1 || i === 2) ? r * 0.45 : r; pts.push(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
  poly(g, pts, '#d4322c', 2.2);
  if (!broken) { g.beginPath(); for (i = 0; i < 8; i++) { g[i ? 'lineTo' : 'moveTo'](x + (pts[i * 2] - x) * 0.78, y + (pts[i * 2 + 1] - y) * 0.78); } g.closePath(); g.lineWidth = 1.8; g.strokeStyle = '#f4efe2'; g.stroke(); }
  line(g, [x - r * 0.55, y, x + r * (broken ? 0.1 : 0.55), y], '#f4efe2', r * 0.24);
  rivet(g, x - r * 0.3, y + r * 0.42, 1.8);
}
function yieldSign(g, x, y, r, rot) {
  g.save(); g.translate(x, y); g.rotate(rot);
  poly(g, [-r, -r * 0.7, r, -r * 0.7, 0, r], '#f2c22e', 2.2);
  poly(g, [-r * 0.62, -r * 0.48, r * 0.62, -r * 0.48, 0, r * 0.58], '#ffd85a', 1.4);
  line(g, [0, -r * 0.3, 0, r * 0.08], '#20222a', r * 0.2); ell(g, 0, r * 0.3, r * 0.1, r * 0.1, '#20222a', 0);
  g.restore();
}

function ironclad(v, P, armored) {
  var skin = '#86a07c', skin2 = '#778f6e', pant = '#4a4a58', flesh = '#9a5a58';
  var cy = P.crouch, sw = P.sway * 1.3, hipY = -29 + P.bob + cy, w = P.wind, h = P.hit, sy = -66 + P.bob + cy;
  var legO = { w: 10.5, knee: 5, pant: pant, shoe: '#2b2320', skin: skin, foot: 12, torn: true };
  var parts = [];
  function knee(g, x, lift, fwd, side) {
    var y = -19 + fwd * 0.45 - lift * 0.6;
    if (armored) { ell(g, x, y, 10, 10, '#aeb8c2', 2); ell(g, x, y, 5, 5, '#6d767e', 1.2); var i; for (i = 0; i < 5; i++) { var a = i * TAU / 5; line(g, [x + Math.cos(a) * 5, y + Math.sin(a) * 5, x + Math.cos(a) * 8.6, y + Math.sin(a) * 8.6], '#4a5058', 1.6); } }
    else if (side < 0) { line(g, [x - 8, y - 2, x + 8, y + 1], '#3a3430', 4); rivet(g, x, y - 0.5); }
  }
  parts.push(part('legL', -18, -14, function (g) { leg(g, -1, -12 + sw * 0.5, hipY, -20, P.liftL, P.fwdL, legO); knee(g, -19, P.liftL, P.fwdL, -1); }));
  parts.push(part('legR', 18, -14, function (g) { leg(g, 1, 12 + sw * 0.5, hipY, 20, P.liftR, P.fwdR, legO); knee(g, 19, P.liftR, P.fwdR, 1); }));
  parts.push(part('torso', sw, -52, function (g) {
    blob(g, [-36 + sw, sy + 2, -22 + sw, sy - 18, sw, sy - 13, 22 + sw, sy - 18, 36 + sw, sy + 2, 22 + sw, -45 + P.bob, 18 + sw, hipY + 3, -18 + sw, hipY + 3, -22 + sw, -45 + P.bob], skin, 2);
    if (armored) {
      carDoor(g, -12 + sw, sy + 13, 28, 41, '#3f7fb8', -0.09);
      carDoor(g, 14 + sw, sy + 14, 27, 39, '#c9a23a', 0.11);
      line(g, [sw + 1, sy - 4, sw + 1, sy + 32], '#2a2d34', 4.5); var i; for (i = 0; i < 5; i++) ell(g, sw + 1, sy - 1 + i * 7.6, 3, 2.2, '#c8d0da', 1); // weld seam
      rrect(g, -21 + sw, hipY - 6, 42, 8, 2, '#33261d', 1.6);
      rrect(g, -13 + sw, hipY - 3, 26, 13, 2, '#e8ecf0', 1.8); line(g, [-9 + sw, hipY + 3.5, 9 + sw, hipY + 3.5], '#2a4a88', 3.4); rivet(g, -10 + sw, hipY, 1.2); rivet(g, 10 + sw, hipY, 1.2);
    } else {
      line(g, [-24 + sw, sy + 2, sw, sy + 8, 25 + sw, sy + 1], '#4a4438', 2); // pectorals
      blob(g, [3 + sw, sy + 6, 19 + sw, sy + 3, 20 + sw, sy + 18, 9 + sw, sy + 27, 1 + sw, sy + 18], flesh, 1.6);
      var j; for (j = 0; j < 3; j++) line(g, [sw + 5, sy + 10 + j * 5, sw + 12, sy + 12 + j * 5, sw + 19, sy + 8 + j * 5], '#e4d8b6', 2.1);
      line(g, [-26 + sw, sy - 8, 14 + sw, hipY - 6], INK, 6); line(g, [-26 + sw, sy - 8, 14 + sw, hipY - 6], '#5a4632', 3.4);
      // scrap still welded on
      plate(g, [-25 + sw, sy + 9, -8 + sw, sy + 5, -11 + sw, sy + 14, -4 + sw, sy + 18, -10 + sw, sy + 29, -23 + sw, sy + 26], '#3f7fb8', 1.9); rivet(g, -20 + sw, sy + 13, 2); rivet(g, -18 + sw, sy + 23, 2);
      line(g, [-15 + sw, sy - 2, -11 + sw, sy + 3], '#6e1c20', 2.4); line(g, [-6 + sw, sy + 31, 2 + sw, sy + 34], '#6e1c20', 2.4);
      rrect(g, -19 + sw, hipY - 6, 38, 8, 2, '#33261d', 1.6);
      poly(g, [-12 + sw, hipY + 1, -13 + sw, hipY + 13, -6 + sw, hipY + 7, -1 + sw, hipY + 16, 3 + sw, hipY + 5, 12 + sw, hipY + 10, 12 + sw, hipY + 1], pant, 1.5);
    }
  }));
  parts.push(headPart(sw * 0.5, sy - 12 + h * 5, P.tilt, 13, { skin: skin2, mouth: 0.34 + h * 0.28, eye: '#ff7a2a', scar: !armored }, function (g) {
    blob(g, [-10, 8, 0, 11, 10, 8, 9, 17, 0, 19, -9, 17], skin2, 1.4);
    poly(g, [-7, 12, -4, 4, -1, 12], '#e0d8b4', 0.8); poly(g, [2, 12, 5, 4, 8, 11], '#e0d8b4', 0.8);
    if (armored) { // cut road sign bent into a helmet
      blob(g, [-17, -4, -15, -17, 0, -22, 15, -17, 17, -4, 0, -8], '#2f8a5a', 2);
      line(g, [-11, -13, 11, -13], '#eef4ee', 3); line(g, [-15, -6, 0, -9.5, 15, -6], '#d5dde6', 2.2);
      rivet(g, -13, -9, 1.8); rivet(g, 13, -9, 1.8);
      line(g, [0, -8, 0, 3], '#8a95a0', 3.4);
    } else { line(g, [-6, -13, -10, -20], '#2a2a20', 2); line(g, [2, -13, 4, -21], '#2a2a20', 2); line(g, [8, -11, 14, -16], '#2a2a20', 2); }
  }));
  function fist(g, x, y) {
    blob(g, [x - 12, y - 6, x, y - 11, x + 12, y - 6, x + 12, y + 8, x, y + 13, x - 12, y + 8], skin, 2);
    var i; for (i = -1; i <= 1; i++) line(g, [x + i * 6, y + 3, x + i * 6.4, y + 11], shade(skin, -0.5), 1.8);
  }
  var rex, rey, rhx, rhy;
  if (!P.atk) { rex = 48 + sw; rey = sy + 22 - P.s * 4; rhx = 44 + sw * 0.4; rhy = -19 + P.s * 7; }
  else { rex = 50 - h * 10; rey = sy + 16 - w * 42 + h * 10; rhx = 41 - h * 20 + w * 2; rhy = -24 - w * 78 + h * 18; }
  parts.push(part('armR', rex, rey, function (g) {
    seg(g, 31 + sw, sy + 1, rex, rey, 13.5, 9.5, skin, 2); seg(g, rex, rey, rhx, rhy, 9.5, 11, skin, 2);
    if (armored) {
      line(g, [lerp(rex, rhx, 0.5) - 10, lerp(rey, rhy, 0.5), lerp(rex, rhx, 0.5) + 10, lerp(rey, rhy, 0.5) + 2], '#8a95a0', 6);
      stopSign(g, 35 + sw, sy - 5, 17, 0.1);
    } else {
      line(g, [lerp(rex, rhx, 0.5) - 9, lerp(rey, rhy, 0.5), lerp(rex, rhx, 0.5) + 9, lerp(rey, rhy, 0.5) + 2], '#5a4632', 4);
      ell(g, 32 + sw, sy, 11, 10, skin, 1.8); stopSign(g, 37 + sw, sy - 6, 12, 0.3, true);
    }
    fist(g, rhx, rhy);
  }));
  var lex = -48 + sw, ley = sy + 20 + P.s * 3, lhx = -39 + sw * 0.5, lhy = -34 + P.bob + P.c * 2;
  if (P.atk) { lex = -50 + h * 8; ley = sy + 18 - w * 30 + h * 8; lhx = -42 + h * 16 - w * 6; lhy = -36 - w * 40 + h * 14; }
  parts.push(part('armL', lex, ley, function (g) {
    seg(g, -31 + sw, sy + 1, lex, ley, 13.5, 9.5, skin, 2); seg(g, lex, ley, lhx, lhy, 9.5, 10, skin, 2);
    if (armored) yieldSign(g, -36 + sw, sy - 5, 17, -0.25);
    else { ell(g, -32 + sw, sy, 11, 10, skin, 1.8); line(g, [-42 + sw, sy + 3, -24 + sw, sy - 6], '#5a4632', 3.6); ell(g, -34 + sw, sy + 4, 3.6, 4, flesh, 1); fist(g, lhx, lhy); }
  }));
  if (armored) { // car-door shield, held to one side
    var k = 1 + h * 0.14, shx = lhx - 1 + (P.atk ? h * 8 : 0), shy = lhy + 2;
    parts.push(part('shield', shx, shy, function (g) {
      carDoor(g, shx, shy, 40 * k, 56 * k, '#b8433a', -0.08 + P.tilt * 0.4);
      rivet(g, shx - 15, shy + 21, 2.2); rivet(g, shx + 15, shy + 20, 2.2);
      line(g, [shx - 12, shy + 9, shx - 2, shy + 20], '#f0bc2a', 4); line(g, [shx - 3, shy + 9, shx + 7, shy + 20], '#f0bc2a', 4);
      fist(g, shx + 18 * k, shy - 2);
    }));
  }
  return parts;
}
BUILD.ironclad = function (v, P) { return ironclad(v, P, true); };
BUILD.ironclad_bare = function (v, P) { return ironclad(v, P, false); };

/* ================================================================== CHRISTMAS NIGHTMARE dressing */
var RED = '#b8252e', RED_D = '#7e1620', SNOW = '#eef6ff', SNOW_D = '#b9cfe6', PINE = '#2f5c3a', GOLDX = '#f0bc3c';
var BULBS = ['#ff4046', '#4dff8a', '#ffd23a', '#52b6ff'];
var bulbSprites = [];
function bulbSprite(i) {
  var c = bulbSprites[i];
  if (!c) {
    c = bulbSprites[i] = canvas(24, 24);
    var g = c.getContext('2d');
    glow(g, 12, 12, 12, BULBS[i], 0.95); ell(g, 12, 12, 3.6, 3.6, BULBS[i], 0); ell(g, 11, 11, 1.4, 1.4, '#ffffff', 0);
  }
  return c;
}
/* live blinking bulbs; pts = [x, y, colour, ...] in local units */
function drawLights(g, pts, x, y, u, size) {
  if (!pts || !pts.length) return;
  var step = Math.floor(((window.performance ? performance.now() : Date.now())) / 420);
  var r = size || 5.5;
  for (var i = 0; i < pts.length; i += 3) {
    var ci = pts[i + 2];
    if (((step + ci + (i / 3 | 0)) % 3) === 0) continue;
    g.drawImage(bulbSprite(ci), x + (pts[i] - r) * u, y + (pts[i + 1] - r) * u, r * 2 * u, r * 2 * u);
  }
}
/* a sagging wire with dim bulbs; pushes bulb positions into out */
function stringLights(g, pts, out, per, wide) {
  line(g, pts, '#10181a', 2);
  var i, k, n = 0;
  for (i = 0; i + 3 < pts.length; i += 2) for (k = 0; k < per; k++) {
    var t = (k + 0.5) / per, x = lerp(pts[i], pts[i + 2], t), y = lerp(pts[i + 1], pts[i + 3], t) + Math.sin(t * Math.PI) * 2;
    var ci = n++ % 4;
    ell(g, x, y + 2, 2.1, 2.8, shade(BULBS[ci], -0.35), 0.9);
    if (out) out.push(x * (wide || 1), y + 2, ci);
  }
}
function snowLump(g, x, y, w, h) {
  blob(g, [x - w, y + h * 0.35, x - w * 0.6, y - h * 0.7, x - w * 0.1, y - h * 0.45, x + w * 0.35, y - h, x + w * 0.85, y - h * 0.3, x + w, y + h * 0.35,
    x + w * 0.55, y + h * 0.95, x + w * 0.25, y + h * 0.4, x - w * 0.45, y + h * 0.5], SNOW, 1.2);
  line(g, [x - w * 0.55, y + h * 0.15, x + w * 0.5, y + h * 0.1], SNOW_D, Math.max(1, h * 0.28));
}
function santaHat(g, r, y, side, torn, col) {
  col = col || RED; side = side || 1;
  var tipX = side * r * 1.55, tipY = y + r * 0.15;
  var pts = [-r * 0.98, y, -r * 0.7, y - r * 0.75, -r * 0.05, y - r * 1.15, r * 0.7 * side, y - r * 1.0, tipX, tipY - r * 0.1, side * r * 1.15, tipY + r * 0.1, side * r * 0.85, y - r * 0.45, r * 0.98, y];
  if (side < 0) pts = [r * 0.98, y, r * 0.7, y - r * 0.75, r * 0.05, y - r * 1.15, -r * 0.7, y - r * 1.0, tipX, tipY - r * 0.1, -r * 1.15, tipY + r * 0.1, -r * 0.85, y - r * 0.45, -r * 0.98, y];
  poly(g, pts, col, 1.4);
  line(g, [-r * 0.5 * side, y - r * 0.7, side * r * 0.45, y - r * 0.82], shade(col, 0.3), r * 0.13);
  if (torn) {
    poly(g, [-r * 0.1, y - r * 0.55, r * 0.14, y - r * 0.85, r * 0.2, y - r * 0.5, r * 0.45, y - r * 0.55, r * 0.1, y - r * 0.28], '#2a0a0e', 0.7);
    line(g, [-r * 0.55, y - r * 0.5, -r * 0.3, y - r * 0.28], '#2a0a0e', 1.2);
  }
  blob(g, [-r * 1.14, y - r * 0.12, -r * 0.6, y - r * 0.3, 0, y - r * 0.2, r * 0.6, y - r * 0.3, r * 1.14, y - r * 0.12, r * 1.08, y + r * 0.2, r * 0.4, y + r * 0.12, -r * 0.3, y + r * 0.24, -r * 1.08, y + r * 0.2], SNOW, 1.2);
  ell(g, tipX, tipY, r * 0.29, r * 0.29, SNOW, 1.2); ell(g, tipX + r * 0.07, tipY + r * 0.08, r * 0.13, r * 0.12, SNOW_D, 0);
}
function elfHat(g, r, y) {
  poly(g, [-r * 0.9, y, -r * 0.35, y - r * 0.9, r * 0.25, y - r * 1.45, r * 1.25, y - r * 1.1, r * 0.55, y - r * 0.9, r * 0.9, y], '#2f8a4a', 1.4);
  line(g, [-r * 0.35, y - r * 0.55, r * 0.45, y - r * 0.65], '#57b96e', r * 0.14);
  poly(g, [-r * 1.05, y - r * 0.18, r * 1.05, y - r * 0.18, r * 1.0, y + r * 0.2, r * 0.65, y + r * 0.02, r * 0.3, y + r * 0.3, 0, y + r * 0.04, -r * 0.35, y + r * 0.3, -r * 0.68, y + r * 0.02, -r * 1.0, y + r * 0.22], RED, 1.2);
  ell(g, r * 1.32, y - r * 1.02, r * 0.24, r * 0.24, GOLDX, 1.1); line(g, [r * 1.22, y - r * 0.98, r * 1.42, y - r * 0.98], '#7a5208', 1.2);
}
function antlers(g, r, y, broken) {
  var s;
  for (s = -1; s <= 1; s += 2) {
    var b = broken && s > 0;
    var bx = s * r * 0.55, by = y + r * 0.15;
    var main = b ? [bx, by, s * r * 0.95, y - r * 0.45] : [bx, by, s * r * 1.05, y - r * 0.55, s * r * 1.15, y - r * 1.15, s * r * 1.55, y - r * 1.5];
    var t1 = [s * r * 0.95, y - r * 0.45, s * r * 1.55, y - r * 0.65], t2 = [s * r * 1.14, y - r * 1.05, s * r * 0.65, y - r * 1.45];
    line(g, main, INK, r * 0.34); if (!b) { line(g, t1, INK, r * 0.3); line(g, t2, INK, r * 0.3); }
    line(g, main, '#a8835a', r * 0.19); if (!b) { line(g, t1, '#a8835a', r * 0.15); line(g, t2, '#a8835a', r * 0.15); }
    else poly(g, [s * r * 0.85, y - r * 0.5, s * r * 1.02, y - r * 0.68, s * r * 1.02, y - r * 0.4], '#e8d8b8', 0.8);
  }
}
function candyCane(g, x, y, len, a, w) {
  g.save(); g.translate(x, y); g.rotate(a);
  g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -len); g.arc(w * 1.5, -len, w * 1.5, Math.PI, TAU); g.lineTo(w * 3, -len + w * 1.2);
  g.lineCap = 'round'; g.strokeStyle = INK; g.lineWidth = w + 2.4; g.stroke();
  g.strokeStyle = '#f4efe6'; g.lineWidth = w; g.stroke();
  g.setLineDash([w * 0.9, w * 1.1]); g.strokeStyle = RED; g.stroke(); g.setLineDash([]);
  g.restore();
}
function ornament(g, x, y, r, col) {
  line(g, [x, y - r * 2, x, y - r], '#c8ced6', Math.max(0.9, r * 0.2));
  rrect(g, x - r * 0.4, y - r * 1.35, r * 0.8, r * 0.55, 1, GOLDX, 0.9);
  ell(g, x, y, r, r, col, 1.2); ell(g, x - r * 0.34, y - r * 0.34, r * 0.3, r * 0.24, '#ffffff', 0, -0.6);
}
function wreath(g, x, y, r) {
  var i;
  ell(g, x, y, r * 1.18, r * 1.18, 'rgba(0,0,0,0)', 0);
  for (i = 0; i < 10; i++) { var a = i * TAU / 10; ell(g, x + Math.cos(a) * r, y + Math.sin(a) * r, r * 0.46, r * 0.4, i % 2 ? PINE : '#3f7a48', 1, a); }
  for (i = 0; i < 5; i++) { var b = i * TAU / 5 + 0.5; ell(g, x + Math.cos(b) * r, y + Math.sin(b) * r, r * 0.15, r * 0.15, '#e0353c', 0.6); }
  poly(g, [x, y + r * 0.85, x - r * 0.75, y + r * 0.6, x - r * 0.6, y + r * 1.25], RED, 0.9);
  poly(g, [x, y + r * 0.85, x + r * 0.75, y + r * 0.6, x + r * 0.6, y + r * 1.25], RED, 0.9);
  ell(g, x, y + r * 0.88, r * 0.2, r * 0.2, RED_D, 0.8);
}

/* shoulder height and half width, and head radius, per type */
var DRESS = {
  walker: { sy: -59, w: 15, r: 15.5, hat: ['santa', 'antlers', 'santa'] },
  runner: { sy: -61, w: 13, r: 14, hat: ['elf', 'antlers', 'santa'] },
  brute: { sy: -77, w: 28, r: 12.5, hat: ['santa'] },
  spitter: { sy: -58, w: 13, r: 14, hat: ['elf'] },
  bloater: { sy: -73, w: 22, r: 12, hat: ['santa'] },
  armored: { sy: -65, w: 16, r: 15.5, hat: ['santa', 'santa', 'antlers'], brim: -14 },
  foreman: { sy: -79, w: 25, r: 13, hat: [''] },
  tollkeeper: { sy: -86, w: 27, r: 13.5, hat: [''] },
  crawler: { sy: -60, w: 22, r: 21, hat: ['elf', 'santa', 'elf'] },
  hound: { sy: -78, w: 16, r: 19, hat: ['antlers'] },
  screamer: { sy: -67, w: 10, r: 13.5, hat: ['elf'] },
  juggernaut: { sy: -84, w: 32, r: 15, hat: ['santa'], brim: -17 },
  juggernaut_bare: { sy: -77, w: 22, r: 13, hat: ['santa'] },
  ironclad: { sy: -82, w: 28, r: 14, hat: ['antlers'], brim: -18 },
  ironclad_bare: { sy: -80, w: 27, r: 13, hat: ['antlers'] }
};
function wrap(p, before, after) {
  var d = p.d;
  p.d = function (g) { if (before) before(g); d(g); if (after) after(g); };
}
function dress(type, v, parts, P) {
  var D = DRESS[type], by = {}, i;
  if (!D) return parts;
  for (i = 0; i < parts.length; i++) { by[parts[i].id] = parts[i]; parts[i].lights = []; }
  var wide = WIDE[type] || 1;
  var bob = P.bob + P.crouch;
  if (type === 'crawler') bob = P.atk ? -P.wind * 14 + P.hit * 8 : -Math.abs(P.c) * 4;
  if (type === 'hound') bob = P.atk ? -P.wind * 10 + P.hit * 4 : -Math.max(0, Math.sin(P.p * TAU)) * 13 + 2;
  var sy = D.sy + bob, w = D.w, T = by.torso, H = by.head, sx = T ? T.x : 0;
  var hat = D.hat[v % D.hat.length];
  if (H && hat) {
    var r = D.r, brim = D.brim || -r * 0.74, torn = (v % 2 === 0), side = v === 1 || type === 'brute' ? -1 : 1;
    var local = function (fn) {
      return function (g) {
        g.save(); g.translate(H.x, H.y); g.rotate(H.rot || 0); fn(g); g.restore();
      };
    };
    if (type === 'hound') wrap(H, local(function (g) { antlers(g, 17, -18, v === 2); }), v === 0 ? local(function (g) { glow(g, -17, 3, 13, '#ff2a2a', 0.95); ell(g, -17, 3, 6, 5, '#ff4a40', 1); }) : null);
    else if (hat === 'antlers') wrap(H, local(function (g) { antlers(g, r, brim, type === 'ironclad_bare' || type === 'walker'); }), null);
    else if (hat === 'elf') wrap(H, null, local(function (g) { elfHat(g, r, brim); }));
    else wrap(H, null, local(function (g) { santaHat(g, r, brim, side, torn || type === 'juggernaut_bare'); }));
  }
  if (type === 'hound') {
    if (T) wrap(T, null, function (g) {
      snowLump(g, 10, sy - 4, 11, 4); snowLump(g, 30, sy - 2, 8, 3.5);
      if (v === 1) stringLights(g, [-6, sy + 10, 14, sy + 22, 36, sy + 6], T.lights, 3, wide);
    });
    return parts;
  }
  if (T) wrap(T, null, function (g) {
    var big = w > 20 ? 1.35 : 1;
    snowLump(g, sx - w * 0.82, sy, 7.5 * big, 4.2 * big); snowLump(g, sx + w * 0.82, sy + 1, 6.5 * big, 3.8 * big);
    var wire = [sx - w, sy + 5, sx + w * 0.2, sy + 17, sx + w * 0.95, sy + 9];
    if ((type === 'walker' && v === 1) || type === 'armored' || type === 'runner' && v === 1) stringLights(g, wire.concat([sx - w * 0.5, sy + 28]), T.lights, 3, wide);
    else if (type === 'brute' || type === 'ironclad_bare' || type === 'juggernaut_bare') stringLights(g, [sx - w, sy + 8, sx - w * 0.1, sy + 24, sx + w, sy + 10, sx + w * 0.3, sy + 36, sx - w * 0.75, sy + 34], T.lights, 3, wide);
    else if (type === 'foreman') stringLights(g, [sx - w * 1.1, sy + 2, sx - w * 0.2, sy + 27, sx + w * 1.1, sy + 6], T.lights, 4, wide);
    if (type === 'walker' && v === 0) candyCane(g, sx + 6, sy + 16, 17, 0.55, 3.6);
    if (type === 'walker' && v === 2) { ornament(g, sx - 6, sy + 17, 4.6, '#d0303a'); ornament(g, sx + 8, sy + 22, 3.6, GOLDX); }
    if (type === 'spitter') { ornament(g, sx - 11, sy + 17, 4.4, '#3a7ad0'); ornament(g, sx + 12, sy + 20, 4, '#d0303a'); }
    if (type === 'screamer') { ell(g, sx, sy + 3, 4, 3.8, GOLDX, 1.1); line(g, [sx - 3, sy + 3.5, sx + 3, sy + 3.5], '#7a5208', 1.3); }
    if (type === 'runner' && v === 0) candyCane(g, sx - 8, sy + 8, 13, -0.6, 3);
    if (type === 'brute') candyCane(g, sx + w * 0.85, sy + 6, 24, 0.6, 5);
  });
  if (type === 'crawler' && by.guts) wrap(by.guts, null, null);
  if (type === 'crawler' && T) wrap(T, null, function (g) { candyCane(g, sx + 18, sy + 2, 20, 0.5, 4.4); if (v === 1) stringLights(g, [sx - 30, sy + 14, sx, sy + 2, sx + 30, sy + 12], T.lights, 3, wide); });
  if (type === 'bloater' && by.belly) wrap(by.belly, null, function (g) {
    var y = -47 + P.bob * 1.6 + P.crouch;
    stringLights(g, [sx - 34, y - 8, sx - 10, y + 12, sx + 14, y - 2, sx + 36, y + 6], by.belly.lights, 3, wide);
    ornament(g, sx - 22, y + 20, 5.5, '#3a7ad0'); ornament(g, sx + 24, y + 22, 5, GOLDX);
  });
  if (type === 'juggernaut') {
    var L = by.collar || T;
    wrap(L, null, function (g) {
      wreath(g, sx, sy + 26, 8.5);
      stringLights(g, [sx - 24, sy + 3, sx - 8, sy + 17, sx + 9, sy + 16, sx + 24, sy + 3], L.lights, 3, wide);
    });
  }
  if (/juggernaut|ironclad|brute|tollkeeper|foreman/.test(type)) {
    ['armL', 'armR'].forEach(function (id) {
      var A = by[id], s = id === 'armL' ? -1 : 1;
      if (A && !(type === 'ironclad' && s < 0)) wrap(A, null, function (g) { snowLump(g, sx + s * (w + 3), sy - (type === 'juggernaut' ? 1 : 0), 10, 5); });
    });
  }
  if (type === 'ironclad' && by.shield) {
    var S_ = by.shield;
    wrap(S_, null, function (g) { wreath(g, S_.x, S_.y + 2, 11); snowLump(g, S_.x + 4, S_.y - 29, 17, 5); stringLights(g, [S_.x - 20, S_.y - 20, S_.x, S_.y - 12, S_.x + 20, S_.y - 22], S_.lights, 3, wide); });
  }
  return parts;
}
/* Krampus horns and tongue for the foreman */
function krampusHead(g) {
  var s;
  for (s = -1; s <= 1; s += 2) {
    var horn = [s * 6, -9, s * 16, -24, s * 29, -26, s * 34, -15, s * 28, -10, s * 27, -17, s * 20, -16, s * 13, -5];
    blob(g, horn, '#b9a58a', 1.8);
    line(g, [s * 12, -16, s * 16, -12], '#6e5a44', 1.6); line(g, [s * 18, -22, s * 21, -17], '#6e5a44', 1.6); line(g, [s * 27, -23, s * 27, -18], '#6e5a44', 1.6);
    poly(g, [s * 11, -2, s * 23, -6, s * 14, 7], '#5a4240', 1.4);
  }
  blob(g, [-12, -7, -7, -16, 0, -12, 7, -16, 12, -7, 0, -10], '#2a1c1a', 1.4);
  blob(g, [-4, 10, 4, 10, 5, 19, 8, 27, 2, 30, -1, 22], '#d0303a', 1.4); line(g, [0, 13, 2, 26], '#7e1620', 1.2);
  blob(g, [-12, 7, -8, 17, -3, 12, -6, 9], '#2a1c1a', 1.1); blob(g, [12, 7, 8, 17, 4, 12, 6, 9], '#2a1c1a', 1.1);
}
/* a great barbed candy cane in place of the girder */
function bigCane(g, x1, y1, x2, y2) {
  var a = Math.atan2(y2 - y1, x2 - x1), L = Math.hypot(x2 - x1, y2 - y1), i;
  g.save(); g.translate(x1, y1); g.rotate(a);
  var path = function () { g.beginPath(); g.moveTo(0, 0); g.lineTo(L - 6, 0); g.arc(L - 6, 13, 13, -Math.PI / 2, Math.PI * 0.75); };
  g.lineCap = 'round';
  path(); g.strokeStyle = INK; g.lineWidth = 17; g.stroke();
  path(); g.strokeStyle = '#eee6da'; g.lineWidth = 13; g.stroke();
  path(); g.setLineDash([8, 10]); g.strokeStyle = RED; g.stroke(); g.setLineDash([]);
  line(g, [3, -3.5, L - 8, -3.5], 'rgba(255,255,255,0.5)', 2.4);
  for (i = 26; i < L - 8; i += 16) poly(g, [i - 3, -6, i + 1, -16, i + 5, -6], '#c5ced8', 1.2);
  g.restore();
}

/* ---------------- zombie cache & drawing */
var zCache = {};
function zK(type) { // canvas px per design unit
  var h = ZOMBIES[type].h;
  return h / 100 * (h > 120 ? 1.7 : 2);
}
function zOpts(type, emit) {
  var h = ZOMBIES[type].h, u = h / 100;
  if (XM) return { outline: (h > 120 ? 1.9 : 1.25) / u, rimWidth: (h > 120 ? 2.3 : 1.55) / u, emit: emit, rim: [['#cfeeff', 1, 1, 0.9], ['#ff8a6a', -1, -0.6, 0.45]] };
  return { outline: (h > 120 ? 1.9 : 1.25) / u, rimWidth: (h > 120 ? 2.1 : 1.35) / u, emit: emit };
}
function zSprite(type, v, anim, i) {
  var key = type + v + anim + i, s = zCache[key];
  if (s) return s;
  var P = pose(anim, i / FRAMES[anim], GAIT[type]);
  var parts = BUILD[type](v, P), box = BOX[type];
  if (XM) { parts = dress(type, v, parts, P); box = [box[0] - 6, box[1] - 18, box[2] + 6, box[3]]; }
  s = sprite(box, zK(type), function (g) {
    // emissive bits are interleaved so nearer parts still cover them
    g.scale(WIDE[type] || 1, 1);
    for (var j = 0; j < parts.length; j++) { parts[j].d(g); if (parts[j].e && parts[j].id !== 'rings') parts[j].e(g); }
  }, zOpts(type, function (g) {
    g.scale(WIDE[type] || 1, 1);
    for (var j = 0; j < parts.length; j++) {
      var p = parts[j];
      if (p.id === 'head' || p.id === 'lantern' || p.id === 'belly' || p.id === 'throat' || p.id === 'rings') p.e && p.e(g);
    }
  }));
  if (XM) s.lights = parts.reduce(function (a, p) { return p.lights ? a.concat(p.lights) : a; }, []);
  zCache[key] = s;
  return s;
}
var WIDE = { crawler: 1.14, walker: 1.14, runner: 1.08, spitter: 1.08 };
var GAIT = {
  walker:     { step: 12, stride: 7, sway: 4.6, bob: 3.6 },
  runner:     { step: 17, stride: 8, sway: 2,   bob: 4 },
  brute:      { step: 7,  stride: 5, sway: 4,   bob: 3.4 },
  spitter:    { step: 9,  stride: 5, sway: 3,   bob: 2.4 },
  bloater:    { step: 6,  stride: 4, sway: 3.5, bob: 2.8 },
  armored:    { step: 11, stride: 6, sway: 3,   bob: 3 },
  foreman:    { step: 8,  stride: 5, sway: 3,   bob: 2.8 },
  tollkeeper: { step: 8,  stride: 5, sway: 3,   bob: 2.6 },
  crawler:         { step: 0,  stride: 0, sway: 0,   bob: 0 },
  hound:           { step: 0,  stride: 0, sway: 0,   bob: 0 },
  screamer:        { step: 9,  stride: 5, sway: 3,   bob: 2 },
  juggernaut:      { step: 8,  stride: 5, sway: 3.6, bob: 4 },
  juggernaut_bare: { step: 11, stride: 6, sway: 3.6, bob: 4 },
  ironclad:        { step: 8,  stride: 5, sway: 3.4, bob: 3.8 },
  ironclad_bare:   { step: 11, stride: 6, sway: 3.6, bob: 3.8 }
};

/* ---------------- death: separate body parts */
var dCache = {};
function dParts(type, v) {
  var key = type + v;
  if (dCache[key]) return dCache[key];
  var P = pose('walk', 0.08, GAIT[type]), parts = BUILD[type](v, P), box = BOX[type], k = zK(type);
  if (XM) { parts = dress(type, v, parts, P); box = [box[0] - 6, box[1] - 18, box[2] + 6, box[3]]; }
  var list = parts.map(function (p) {
    var o = zOpts(type, p.e); o.floor = false;
    var wd = WIDE[type] || 1;
    if (p.e) o.emit = function (g) { g.scale(wd, 1); p.e(g); };
    var s = sprite(box, k, function (g) { g.scale(wd, 1); p.d(g); }, o);
    var sp = trim(s);
    return { id: p.id, x: p.x * wd, y: p.y, s: sp, lights: p.lights };
  });
  return (dCache[key] = list);
}
function trim(s) {
  var w = s.c.width, h = s.c.height, rc = canvas(w, h), rg = rc.getContext('2d', { willReadFrequently: true });
  rg.drawImage(s.c, 0, 0);
  var d = rg.getImageData(0, 0, w, h).data;
  var x0 = w, y0 = h, x1 = 0, y1 = 0;
  for (var y = 0; y < h; y += 2) for (var x = 0; x < w; x += 2) {
    if (d[(y * w + x) * 4 + 3] > 8) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  }
  if (x1 < x0) return s;
  x0 = Math.max(0, x0 - 3); y0 = Math.max(0, y0 - 3); x1 = Math.min(w, x1 + 4); y1 = Math.min(h, y1 + 4);
  var c = canvas(x1 - x0, y1 - y0);
  c.getContext('2d').drawImage(s.c, -x0, -y0);
  return { c: c, ox: s.ox - x0, oy: s.oy - y0, k: s.k };
}
/* per part: [vx, vy, spin, resting height] in design units */
var FLY = {
  head: [18, -70, 4.2, 8], armL: [-42, -26, -2.6, 5], armR: [44, -30, 2.8, 5], legL: [-14, 0, -1.4, 5], legR: [16, 0, 1.45, 5],
  torso: [-4, -6, -0.5, 12], belly: [0, 0, 0, 12], throat: [-8, -34, -1.6, 8], shield: [-26, -10, -1.7, 6],
  girder: [30, -18, 1.3, 6], gate: [34, -20, 1.6, 6], lantern: [-30, -26, -2.2, 8], tail: [0, -4, 0.2, 10],
  guts: [6, -12, 0.6, 10], hindL: [-24, -6, -1.6, 8], hindR: [34, -8, 1.7, 8], hair: [12, -40, 1.4, 6], collar: [-10, -36, -1.8, 8]
};
var GOO = { bloater: '#e8a31e', spitter: '#b6e524' };
function drawDie(g, type, v, t, x, y, u, flash) {
  t = clamp(t, 0, 1);
  var list = dParts(type, v), goo = GOO[type] || '#7fa828';
  var fade = t < 0.7 ? 1 : 1 - (t - 0.7) / 0.3;
  var baseA = g.globalAlpha;
  var T = ZOMBIES[type], r = T.r / u;
  g.translate(x, y); g.scale(u, u);
  // splat pool
  g.globalAlpha = baseA * fade * 0.8;
  var pr = r * (0.35 + Math.min(1, t * 2) * 0.95), i, a, d;
  ell(g, 0, 0, pr, pr * 0.28, shade(goo, -0.55), 0);
  for (i = 0; i < 7; i++) { a = i * 2.4 + v; ell(g, Math.cos(a) * pr * 1.05, Math.sin(a) * pr * 0.3, pr * 0.16, pr * 0.06, shade(goo, -0.55), 0); }
  g.globalAlpha = baseA * fade;
  var boom = type === 'bloater';
  for (i = 0; i < list.length; i++) {
    var p = list[i], F = FLY[p.id] || [0, 0, 1, 6];
    if (boom && p.id === 'belly') continue;
    var e = Math.min(1, t * 1.25), jit = 1 + ((i * 37 + v * 11) % 7 - 3) * 0.08;
    var vx = F[0] * jit, vy = F[1] * jit, mul = boom ? 2 : 1;
    // fall under gravity toward the resting height, with a small bounce
    var rest = -F[3];
    var py = p.y + vy * mul * e * 1.6 + (-p.y + 70) * e * e * 1.6;
    if (py > rest) py = rest - Math.abs(Math.sin((py - rest) * 0.06)) * 5 * (1 - e);
    var px = p.x + vx * mul * (1 - (1 - e) * (1 - e));
    var rot = F[2] * jit * Math.min(1, e * 1.4) * (p.id === 'head' ? 1 : 0.75);
    g.save(); g.translate(px, py); g.rotate(rot);
    var sq = (p.id === 'torso' || p.id === 'tail') ? 1 - e * 0.35 : 1;
    g.scale(1, sq); g.translate(-p.x, -p.y);
    blit(g, (flash || t < 0.08) ? whiten(p.s) : p.s, 0, 0, 1);
    if (XM && p.lights) drawLights(g, p.lights, 0, 0, 1);
    g.restore();
  }
  // gore spray
  if (t < 0.75) {
    var n = boom ? 34 : 14, cyy = boom ? -46 : -55;
    for (i = 0; i < n; i++) {
      a = (i * 2.399) % TAU; d = (boom ? 90 : 48) * (0.4 + (i % 5) / 6);
      var tt = t / 0.75, gx = Math.cos(a) * d * tt, gy = cyy + Math.sin(a) * d * tt * 0.7 + 75 * tt * tt;
      var s = (boom ? 5.5 : 3.6) * (1 - tt * 0.7) * (0.6 + (i % 3) * 0.35);
      ell(g, gx, Math.min(gy, 0), s, s, i % 4 === 0 ? shade(goo, 0.35) : goo, 0.9);
    }
  }
  if (boom && t < 0.45) {
    var q = t / 0.45;
    g.globalAlpha = baseA * (1 - q);
    glow(g, 0, -45, 40 + q * 55, '#ffb21e', 0.95);
    for (i = 0; i < 9; i++) { a = i * TAU / 9; ell(g, Math.cos(a) * (10 + q * 45), -45 + Math.sin(a) * (8 + q * 36), 15 * (1 - q * 0.5), 14 * (1 - q * 0.5), i % 2 ? '#ffd45a' : '#e8821e', 1.5); }
    g.strokeStyle = '#fff2b0'; g.lineWidth = 5 * (1 - q); g.beginPath(); g.ellipse(0, -30, 20 + q * 70, 10 + q * 32, 0, 0, TAU); g.stroke();
  }
}

Art.ZOMBIES = ZOMBIES;
Art.zombie = function (ctx, type, variant, anim, phase, x, y, scale, flash) {
  var T = ZOMBIES[type]; if (!T) { type = 'walker'; T = ZOMBIES.walker; }
  if (scale === undefined) scale = 1;
  var n = VARIANTS[type], v = (((variant | 0) % n) + n) % n;
  var u = T.h * scale / 100;
  ctx.save();
  if (anim === 'die') {
    shadow(ctx, x, y, T.r * scale * 1.3, T.r * scale * 0.4, 1 - clamp(phase, 0, 1));
    drawDie(ctx, type, v, phase || 0, x, y, u, flash);
  } else {
    if (anim !== 'attack') anim = 'walk';
    shadow(ctx, x, y, T.r * scale * 1.35, T.r * scale * 0.42);
    var i = Math.floor(frac(phase || 0) * FRAMES[anim]) % FRAMES[anim];
    var s = zSprite(type, v, anim, i);
    if (flash) s = whiten(s);
    blit(ctx, s, x, y, u);
    if (XM) drawLights(ctx, zCache[type + v + anim + i].lights, x, y, u);
  }
  ctx.restore();
};

/* ================================================================== WEAPONS
   Side view, pointing +x, grip at (0,0). */
var STEEL = '#69758a', STEEL_D = '#3c4352', STEEL_L = '#a9b6c9', BLACK = '#272a33', WOOD = '#9a5d32', WOOD_D = '#6d3f22';
var WEAPONS = {
  pistol:  { x0: -6,  x1: 20, y0: -11, y1: 13, muzzle: [19, -5.5], fore: 3 },
  smg:     { x0: -13, x1: 27, y0: -12, y1: 17, muzzle: [26, -5], fore: 13 },
  shotgun: { x0: -23, x1: 37, y0: -10, y1: 10, muzzle: [36, -5.5], fore: 18 },
  rifle:   { x0: -23, x1: 39, y0: -13, y1: 14, muzzle: [38, -4.5], fore: 17 },
  minigun: { x0: -17, x1: 40, y0: -16, y1: 16, muzzle: [39, 0], fore: 8 },
  flamer:  { x0: -22, x1: 37, y0: -12, y1: 16, muzzle: [36, -3], fore: 17 },
  rocket:  { x0: -28, x1: 38, y0: -16, y1: 13, muzzle: [35, -7], fore: 14 }
};
function bar(g, x, y, w, h, fill, r, lw) {
  rrect(g, x, y, w, h, r === undefined ? 1.4 : r, fill, lw === undefined ? 1.1 : lw);
  line(g, [x + 1.4, y + Math.min(1.3, h * 0.25), x + w - 1.4, y + Math.min(1.3, h * 0.25)], 'rgba(255,255,255,0.33)', Math.min(1.1, h * 0.22));
}
function grip(g, col) { poly(g, [-3.5, -1, 3, -1, 0.5, 10, -6, 9.5], col || BLACK, 1.1); line(g, [-1.5, 2, -3, 8], 'rgba(255,255,255,0.18)', 1.2); }
function trigger(g) { g.beginPath(); g.arc(5, 0.5, 3.4, 0, Math.PI); g.lineWidth = 1.2; g.strokeStyle = INK; g.stroke(); }
function scope(g, x, y, w) {
  bar(g, x + 3, y + 2.5, 3, 4, BLACK); bar(g, x + w - 7, y + 2.5, 3, 4, BLACK);
  bar(g, x, y - 2.5, w, 5.5, STEEL_D, 2.2); bar(g, x + w - 3.5, y - 3.5, 5, 7.5, BLACK, 1.5); ell(g, x + w + 1.4, y + 0.3, 1.1, 2.6, '#6fe8ff', 0);
}
function suppressor(g, x, y, w, h) {
  bar(g, x, y - h / 2, w, h, '#20232b', 2);
  for (var i = x + 3; i < x + w - 2; i += 3) line(g, [i, y - h / 2 + 1, i, y + h / 2 - 1], '#4d5464', 0.8);
}
function laser(g, x, y) { bar(g, x, y, 8, 4.5, '#32363f'); ell(g, x + 8.3, y + 2.2, 1.3, 1.5, '#ff3b4a', 0); }
var GOLD = '#f0bc3c';

/* mk: 1..3; spin: 0..3 minigun barrel frame */
function weapon(g, id, mk, spin) {
  mk = mk || 1; spin = spin || 0;
  var i;
  switch (id) {
  case 'smg':
    if (mk >= 2) { line(g, [-7, -6, -13, -5, -13, 4, -8, 4], INK, 3.6); line(g, [-7, -6, -13, -5, -13, 4, -8, 4], STEEL, 1.8); }
    grip(g);
    poly(g, [6, -1, 12, -1, 14, mk >= 2 ? 17 : 13, 8.5, mk >= 2 ? 17.5 : 13.5], STEEL_D, 1.1); line(g, [9, 2, 10.6, mk >= 2 ? 14 : 10], STEEL_L, 0.9);
    bar(g, -9, -9, 28, 9, '#4d5870', 2.4);
    bar(g, 19, -7, 7, 4, BLACK);
    for (i = 8; i < 17; i += 3) line(g, [i, -6, i, -3], '#1c1f27', 1.3);
    bar(g, -5, -11.5, 4, 3, BLACK); bar(g, 14, -11.5, 3, 3, BLACK);
    bar(g, -7, -4, 7, 3, mk >= 3 ? GOLD : '#d8742e', 0.8, 0.6);
    if (mk >= 2) bar(g, 14, 0, 5, 7, BLACK);
    if (mk >= 3) { scope(g, -1, -12, 13); suppressor(g, 24, -5, 13, 6.5); }
    trigger(g); break;
  case 'shotgun':
    poly(g, [-23, -3, -9, -8, -3, -8, -2, 1, -10, 2, -22, 9], WOOD, 1.2); line(g, [-19, 0, -7, -4], WOOD_D, 1.2); bar(g, -23.5, -3.5, 3.5, 13, BLACK);
    grip(g, WOOD_D);
    bar(g, -5, -9, 15, 10, STEEL_D, 2);
    bar(g, 9, -8, 27, 4.6, STEEL, 1.6); bar(g, 9, -3.2, 22, 3.6, STEEL_D, 1.4);
    bar(g, 13, -4.6, 12, 7.4, WOOD, 2); for (i = 16; i < 24; i += 2.8) line(g, [i, -3, i, 1.2], WOOD_D, 1.1);
    bar(g, 33, -10, 2.4, 2.6, BLACK);
    ell(g, 1, -4, 2.4, 1.7, '#d4452e', 0.7);
    if (mk >= 2) { bar(g, -16, 0, 12, 5.5, '#3a3f4a'); for (i = -14.5; i < -5; i += 3) bar(g, i, -1, 2.2, 6, '#d4452e', 0.8, 0.6); bar(g, 34, -10, 7, 8.6, '#2b2f38', 1.5); line(g, [36, -8.5, 40, -8.5], STEEL_L, 0.8); line(g, [36, -3, 40, -3], STEEL_L, 0.8); }
    if (mk >= 3) { ell(g, 13, 7, 8, 6.5, '#3a3f4a', 1.1); ell(g, 13, 7, 4, 3.3, GOLD, 0.8); laser(g, 26, 0); bar(g, -4, -13, 12, 3.6, GOLD); }
    trigger(g); break;
  case 'rifle':
    poly(g, [-23, -6, -10, -8, -6, -7, -6, -1, -12, 0, -15, 3, -23, 7], BLACK, 1.2); line(g, [-21, -2, -11, -4], '#596072', 1.6);
    grip(g);
    poly(g, [7, -1, 14, -1, 19, 11, 13, 14], '#4a5266', 1.1); line(g, [10.5, 1, 15.5, 11], STEEL_L, 0.9);
    bar(g, -8, -8, 24, 8.5, '#5d684e', 2);
    bar(g, 15, -7.4, 14, 7, '#46513a', 1.6); for (i = 18; i < 28; i += 3.4) ell(g, i, -4, 1, 1.9, '#171a14', 0);
    bar(g, 28, -6, 10, 3, STEEL); bar(g, 35, -7.5, 4, 6, BLACK, 0.8);
    bar(g, -5, -11, 14, 3.2, STEEL_D, 0.8); bar(g, 25, -11, 2.6, 4, BLACK);
    if (mk >= 2) { scope(g, -6, -13.5, 18); bar(g, 20, -0.5, 4.6, 10, BLACK, 1.5); }
    if (mk >= 3) { poly(g, [7, 0, 14, 0, 20, 12, 25, 12, 24, 16, 16, 16], '#3b4152', 1.1); suppressor(g, 36, -4.5, 13, 6.5); laser(g, 25, -0.5); bar(g, -7, -5.5, 8, 3, GOLD, 0.7, 0.6); bar(g, 15, -8.2, 14, 2, GOLD, 0.5, 0.6); }
    trigger(g); break;
  case 'minigun':
    // ammo drum
    ell(g, -3, 9, 9.5, 8, mk >= 3 ? '#6a5324' : '#4d573c', 1.2); ell(g, -3, 9, 4, 3.4, mk >= 2 ? GOLD : STEEL_D, 0.9);
    for (i = 0; i < 4; i++) bar(g, 2 + i * 1.7, 2 - i * 2, 2.4, 5, GOLD, 0.7, 0.5);
    grip(g);
    // rotating barrel cluster
    var off = spin * Math.PI / 8;
    var br = [];
    for (i = 0; i < 4; i++) { var a = off + i * Math.PI / 2; br.push([Math.sin(a) * 6.2, Math.cos(a)]); }
    br.sort(function (p, q) { return p[1] - q[1]; });
    br.forEach(function (b) { bar(g, 9, b[0] - 2.1, 30, 4.2, b[1] < -0.2 ? '#4b5364' : b[1] > 0.2 ? '#b4c0d2' : '#79859b', 1.6); ell(g, 39, b[0], 1.1, 1.5, '#14161c', 0); });
    bar(g, 20, -9, 4.4, 18, STEEL_D, 1.2); bar(g, 33, -9.6, 4.4, 19.2, mk >= 3 ? GOLD : STEEL_D, 1.2);
    bar(g, -16, -10, 27, 17, '#56617a', 4);
    bar(g, -13, -6.5, 11, 9, STEEL_D, 2); ell(g, 6, -1.5, 3.4, 3.4, mk >= 3 ? '#ff7a2a' : STEEL_L, 0.9);
    // carry handle
    line(g, [-9, -10, -6, -15, 7, -15, 10, -10], INK, 4.6); line(g, [-9, -10, -6, -15, 7, -15, 10, -10], '#2f333d', 2.4);
    if (mk >= 2) { bar(g, 11, -11, 9, 3.6, '#d8742e', 1); for (i = -14; i < 6; i += 4) line(g, [i, 5, i + 2.5, 5], GOLD, 1.6); laser(g, 0, -20); }
    if (mk >= 3) { bar(g, -20, -7, 5, 11, GOLD, 1.5); bar(g, 37, -10, 4, 20, '#2b2f38', 1.5); ell(g, -7.5, -2, 2, 2, '#6fe8ff', 0); }
    break;
  case 'flamer':
    // fuel tanks
    bar(g, -21, -3, 19, 9, '#c9472b', 4.5); line(g, [-15, -2.5, -15, 5.5], '#7a2314', 1.6); line(g, [-8, -2.5, -8, 5.5], '#7a2314', 1.6);
    if (mk >= 2) { bar(g, -20, 7, 19, 8, '#d9a32b', 4); line(g, [-11, 7.5, -11, 14.5], '#7d5a10', 1.6); }
    g.beginPath(); g.moveTo(-2, 3); g.quadraticCurveTo(7, 17, 15, -1); g.lineWidth = 4.2; g.strokeStyle = INK; g.stroke(); g.lineWidth = 2.2; g.strokeStyle = '#555c6a'; g.stroke();
    grip(g);
    bar(g, -5, -8, 23, 8, STEEL_D, 2);
    bar(g, 17, -6, 16, 5.6, STEEL, 2); for (i = 20; i < 30; i += 3) line(g, [i, -6, i, -0.6], STEEL_D, 1.2);
    poly(g, [31, -7, 37, -9, 37, 3, 31, 1], mk >= 3 ? GOLD : '#33363f', 1.2);
    bar(g, 28, 1.6, 8, 2.6, '#b9874a', 0.8, 0.8);
    ell(g, 37.5, 4, 2.6, 2.6, '#ff9a2a', 0); ell(g, 37.8, 3.4, 1.3, 1.5, '#fff0a0', 0);
    ell(g, 4, -10, 4, 4, '#dfe6ef', 1); line(g, [4, -10, 6, -11.6], '#c0392b', 1);
    if (mk >= 2) bar(g, 10, -10.5, 14, 3, '#d9a32b', 1);
    if (mk >= 3) { bar(g, 16, -8.5, 16, 2.4, '#33363f', 1); for (i = 18; i < 31; i += 4) ell(g, i, -7.3, 0.9, 0.9, '#6fe8ff', 0); bar(g, -17, -5.5, 8, 2.6, GOLD, 1); poly(g, [36, -9, 41, -12, 41, 5, 36, 3], '#33363f', 1.1); }
    trigger(g); break;
  case 'rocket':
    grip(g); bar(g, 11, -1, 4.6, 9, BLACK);
    bar(g, -22, -12, 50, 11.5, mk >= 3 ? '#3c4a5c' : '#5f7044', 3);
    poly(g, [-22, -12, -28, -15, -28, 2, -22, -0.5], '#39422a', 1.2);
    bar(g, -14, -12.6, 4, 12.6, BLACK, 0.8); bar(g, 12, -12.6, 4, 12.6, BLACK, 0.8);
    for (i = -7; i < 7; i += 5) poly(g, [i, -12, i + 2.6, -12, i - 1.4, -0.5, i - 4, -0.5], mk >= 3 ? GOLD : '#e8c63a', 0);
    bar(g, 26, -14, 4, 15.5, '#39422a', 1.2);
    // warhead
    poly(g, [30, -10.5, 33, -11.5, 39, -6.5, 33, -1.5, 30, -2.5], '#d23b2a', 1.1); ell(g, 33, -8.5, 1.6, 1.2, '#ffb0a0', 0);
    bar(g, -2, -16, 8, 4.5, BLACK); ell(g, 6.3, -13.8, 1, 1.6, '#6fe8ff', 0);
    if (mk >= 2) { scope(g, -6, -18, 18); bar(g, -20, 0, 14, 5, '#39422a', 2); ell(g, -5, 2.5, 3, 2.8, '#d23b2a', 0.9); }
    if (mk >= 3) { bar(g, 16, 0, 17, 7, '#3c4a5c', 2); ell(g, 33.5, 3.5, 2.6, 3.2, '#d23b2a', 1); laser(g, 17, -18); bar(g, -22, -10, 4, 7.5, GOLD, 0.8); }
    trigger(g); break;
  default: // pistol
    grip(g, mk >= 3 ? '#4a3320' : BLACK);
    if (mk >= 2) { bar(g, -6.6, 8, 8, 6, STEEL_D, 1); }
    bar(g, -5, -3, 20, 4.6, STEEL_D, 1.4);
    bar(g, -6, -9, 23, 6.6, mk >= 3 ? GOLD : STEEL_L, 1.8);
    for (i = -3; i < 3; i += 2.2) line(g, [i, -7.8, i - 0.8, -3.8], STEEL_D, 1);
    bar(g, -5, -11, 3, 2.6, BLACK, 0.6); bar(g, 13, -11, 2.4, 2.6, BLACK, 0.6);
    bar(g, 16.5, -7.6, 3, 4, BLACK, 0.8);
    ell(g, -1.5, 3.5, 1.2, 1.2, '#d8742e', 0);
    if (mk >= 2) laser(g, 7, 0.8);
    if (mk >= 3) { suppressor(g, 18.5, -5.6, 14, 6); bar(g, -1, -15, 8, 5, BLACK, 2); ell(g, 7.2, -12.5, 0.9, 1.8, '#ff5a4a', 0); }
    trigger(g);
  }
}

var iconCache = {};
function iconSprite(id, mk) {
  var key = id + mk, s = iconCache[key];
  if (!s) {
    var box = [-32, -24, 54, 20];
    s = sprite(box, 5, function (g) { weapon(g, id, mk, 0); }, { outline: 1.1, rimWidth: 0.9, floor: false, rim: [['#9ff5ea', 1, 1, 0.6], ['#ffb25e', -0.4, -1, 0.5]] });
    s = iconCache[key] = trim(s);
  }
  return s;
}
Art.weaponIcon = function (ctx, id, cx, cy, width, mk) {
  if (!WEAPONS[id]) id = 'pistol';
  mk = clamp(mk | 0 || 1, 1, 3);
  var s = iconSprite(id, mk), W = WEAPONS[id];
  // relative sizing: short guns do not get blown up to full width
  var frac_ = { pistol: 0.66, smg: 0.8 }[id] || 1;
  var f = Math.min(width * frac_ / s.c.width, width * 0.62 / s.c.height);
  ctx.save();
  ctx.drawImage(s.c, cx - s.c.width * f / 2, cy - s.c.height * f / 2, s.c.width * f, s.c.height * f);
  ctx.restore();
};

/* ================================================================== SOLDIERS
   Logical px at scale 1, feet at (0,0), seen from behind, firing up. */
var LOOKS = [
  { id: 'warden', name: 'Warden', head: 'helmet', skin: '#8a5a3c', coat: '#3a87ad', coat2: '#2c6a8c', pant: '#48526f', gear: '#69754d', hair: '#22160f' },
  { id: 'flare',  name: 'Flare',  head: 'cap',    skin: '#f0c29c', coat: '#c25046', coat2: '#983c35', pant: '#415777', gear: '#6a5236', hair: '#c9702c' },
  { id: 'shade',  name: 'Shade',  head: 'hood',   skin: '#5c3a28', coat: '#715ca6', coat2: '#574787', pant: '#434859', gear: '#535c6c', hair: '#141014' }
];
Art.LOOKS = LOOKS.map(function (l) { return { id: l.id, name: l.name }; });
var HERO_MARK = '#ffbe2e';
var RECRUIT_SKIN = ['#d9a47c', '#8a5a3c', '#f0c29c', '#6a4430'];

/* placement of the weapon in the hands */
var HOLD = {
  pistol:  { x: 18, y: -55, s: 1.08, a: -1.50 },
  smg:     { x: 19, y: -48, s: 1.05, a: -1.48 },
  shotgun: { x: 19, y: -44, s: 1.05, a: -1.45 },
  rifle:   { x: 19, y: -44, s: 1.05, a: -1.46 },
  minigun: { x: 20, y: -36, s: 1.08, a: -1.48 },
  flamer:  { x: 20, y: -41, s: 1.05, a: -1.43 },
  rocket:  { x: 19, y: -52, s: 1.06, a: -1.55 }
};
function gunPoint(id, px, py) {
  var H = HOLD[id], c = Math.cos(H.a), s = Math.sin(H.a);
  return { x: H.x + (px * c - py * s) * H.s, y: H.y + (px * s + py * c) * H.s };
}
Art.muzzle = function (id) {
  if (!WEAPONS[id]) id = 'pistol';
  var m = WEAPONS[id].muzzle;
  return gunPoint(id, m[0], m[1]);
};

function sLeg(g, side, L, lift, spread, stride) {
  var hx = side * 5.5, fx = side * (8 + spread) + stride, fy = -lift;
  var kx = (hx + fx) / 2 + side * (1 + lift * 0.3), ky = (-27 + fy) / 2;
  seg(g, hx, -27, kx, ky, 5.6, 4.6, L.pant, 1);
  seg(g, kx, ky, fx, fy - 6, 4.6, 3.9, L.pant, 1);
  // boot seen from behind
  blob(g, [fx - 5, fy - 8.5, fx + 5, fy - 8.5, fx + 5.8, fy, fx, fy + 1.6, fx - 5.8, fy], '#252029', 1);
  line(g, [fx - 3.6, fy - 0.8, fx + 3.6, fy - 0.8], '#6d6470', 1.2);
  rrect(g, kx - 3.4, ky - 1, 6.8, 5.5, 2, shade(L.pant, -0.3), 0.8);
}
var legCache = {};
function legSprite(L, key, frame) { // frame -1 idle, 0..7 step
  var k_ = key + ':' + frame, s = legCache[k_];
  if (s) return s;
  s = sprite([-22, -36, 22, 6], 2, function (g) {
    if (frame < 0) { sLeg(g, -1, L, 0, 0.5, 0); sLeg(g, 1, L, 0, 0.5, 0); }
    else {
      var a = frame / 8 * TAU, sn = Math.sin(a);
      var lL = Math.max(0, sn) * 6, lR = Math.max(0, -sn) * 6;
      sLeg(g, -1, L, lL, sn > 0 ? sn * 3 : 0, Math.cos(a) * 3); sLeg(g, 1, L, lR, sn < 0 ? -sn * 3 : 0, -Math.cos(a) * 3);
    }
    rrect(g, -10.5, -31, 21, 8, 3, L.pant, 1);
  }, { outline: 1.15, rimWidth: 1.1, floor: false, rim: [['#8ff2e2', 1, 1, 0.55], ['#ffb04e', -1, 1, 0.7]] });
  return (legCache[k_] = s);
}

function sHead(g, L, hero) {
  var cy = -58;
  if (L.head === 'helmet') {
    // back of the head: neck and nape below the shell, one cheek showing on the right (3/4 view)
    rrect(g, -5, cy + 3, 10, 9, 3.5, shade(L.skin, -0.12), 1);
    ell(g, 0, cy + 4.5, 7.6, 3.6, L.hair, 0);
    blob(g, [6, cy + 1, 12.5, cy + 2, 12, cy + 6.5, 8.5, cy + 9, 6, cy + 6], L.skin, 0.9);
    ell(g, 9, cy + 4.5, 1.8, 2.5, shade(L.skin, -0.2), 0.8);
    var shell = hero ? '#5d8496' : '#7d8e60';
    blob(g, [-12.5, cy + 4, -12.5, cy - 7, -6, cy - 13, 5, cy - 13, 11.5, cy - 8, 12.5, cy + 1.5, 6, cy + 3, 0, cy + 5, -7, cy + 5.5], shell, 1.3);
    line(g, [-11, cy + 1.5, -4, cy + 2.6, 3, cy + 1.6, 11, cy - 1], hero ? HERO_MARK : '#414d30', hero ? 3 : 2.2);
    line(g, [0, cy - 12, 1.5, cy - 1], 'rgba(0,0,0,0.2)', 1.3);
    line(g, [-8, cy - 7.5, -3, cy - 10.5], 'rgba(255,255,255,0.55)', 2.2);
    if (hero) { rrect(g, -3, cy - 16.5, 6, 5, 1.6, '#23262e', 1); ell(g, 0, cy - 14.5, 1.4, 1.4, '#6fffd8', 0); line(g, [-9, cy - 8, -12.5, cy - 19], INK, 1.6); ell(g, -12.5, cy - 19, 1.7, 1.7, HERO_MARK, 0.8); }
  } else if (L.head === 'cap') {
    ell(g, -9, cy + 2, 2.6, 3.6, L.skin, 0.9); ell(g, 9, cy + 2, 2.6, 3.6, L.skin, 0.9);
    ell(g, 0, cy + 1, 9.6, 10, L.hair, 1.2);
    var cap = hero ? '#e9e2cf' : '#4d5a58';
    blob(g, [-10.6, cy - 1, -9.5, cy - 10, 0, cy - 13, 9.5, cy - 10, 10.6, cy - 1, 0, cy - 3.5], cap, 1.2);
    ell(g, 0, cy - 2.5, 3.4, 2.4, L.hair, 0.8); line(g, [-3.6, cy - 4, 0, cy - 5.6, 3.6, cy - 4], shade(cap, -0.35), 1.2);
    if (hero) line(g, [-7, cy - 9.5, 7, cy - 9.5], HERO_MARK, 2.4);
    // ponytail
    blob(g, [-3, cy - 2, 3.5, cy - 2, 7, cy + 6, 5, cy + 13, 1, cy + 18, 0, cy + 11, -3.5, cy + 6], L.hair, 1.2);
    line(g, [0, cy + 1, 3, cy + 8, 2, cy + 14], shade(L.hair, 0.35), 1.4);
    rrect(g, -3.4, cy - 2.4, 6.8, 3, 1.4, hero ? HERO_MARK : '#2a2a30', 0.8);
  } else { // hood and scarf
    var sc = hero ? HERO_MARK : '#8a8f6a';
    // scarf tail flying
    blob(g, [-6, cy + 9, -14, cy + 14, -20, cy + 13, -17, cy + 18, -10, cy + 18, -3, cy + 13], sc, 1.1);
    blob(g, [-12, cy + 6, -12, cy - 6, -6, cy - 12, 0, cy - 14.5, 6, cy - 12, 12, cy - 6, 12, cy + 6, 0, cy + 10], hero ? L.coat : '#49605a', 1.2);
    line(g, [0, cy - 12, 1, cy - 2, 0, cy + 6], 'rgba(0,0,0,0.35)', 1.3);
    line(g, [-7, cy - 9, -9.5, cy - 2], 'rgba(255,255,255,0.3)', 2);
    blob(g, [-10, cy + 6, 0, cy + 8.5, 10, cy + 6, 9, cy + 11.5, 0, cy + 13, -9, cy + 11.5], sc, 1.1);
    ell(g, 9.3, cy + 2.6, 1.6, 3, L.skin, 0.8);
  }
}
function sTorso(g, L, hero) {
  blob(g, [-13.5, -49, -7, -53.5, 7, -53.5, 13.5, -49, 10.5, -36, 10, -26, -10, -26, -10.5, -36], L.coat, 1.2);
  line(g, [-9, -48, -8, -30], 'rgba(255,255,255,0.14)', 3);
  rrect(g, -10.5, -31, 21, 5.5, 2, '#27232a', 1);
  rrect(g, -10.5, -32, 5.5, 8, 1.6, L.gear, 0.9); rrect(g, 5, -32, 5.5, 8, 1.6, L.gear, 0.9);
  // backpack
  rrect(g, -8.5, -48, 17, 17, 4.5, L.gear, 1.1);
  rrect(g, -6, -39, 12, 6.5, 2, shade(L.gear, -0.22), 0.9);
  line(g, [-6, -47, -6, -51], shade(L.gear, -0.4), 2.4); line(g, [6, -47, 6, -51], shade(L.gear, -0.4), 2.4);
  if (hero) {
    // bedroll, glowing radio and command stripe
    rrect(g, -10, -52, 20, 6, 3, '#b0552c', 1); line(g, [-5, -52, -5, -46], '#4a2414', 1.3); line(g, [5, -52, 5, -46], '#4a2414', 1.3);
    poly(g, [-5, -45.5, 0, -42.5, 5, -45.5, 5, -43, 0, -40, -5, -43], HERO_MARK, 0.8);
    rrect(g, -11.6, -45, 4, 9, 1.4, '#222730', 0.9); line(g, [-10, -45, -12, -54], INK, 1.3); ell(g, -9.6, -42.5, 0.9, 0.9, '#6fffd8', 0);
  } else {
    rrect(g, -5.5, -45, 11, 3, 1, '#62e0d0', 0.6);
  }
}
function sShoulder(g, x, y, L, hero, side) {
  ell(g, x - side * 0.6, y + 0.6, 4.8, 4.2, L.coat2, 1);
  if (hero && side < 0) { // rank chevrons on one shoulder only, so they never read as eyes
    line(g, [x - 3.6, y - 1.2, x, y - 3.6, x + 3.6, y - 1.2], HERO_MARK, 1.7);
    line(g, [x - 3.2, y + 1.8, x, y - 0.4, x + 3.2, y + 1.8], HERO_MARK, 1.3);
  }
}

var gunCache = {};
function gunSprite(id, spin) {
  var k_ = id + spin;
  return gunCache[k_] || (gunCache[k_] = sprite([-32, -24, 54, 20], 2.6, function (g) { weapon(g, id, 1, spin); },
    { outline: 1.35, rimWidth: 1.5, floor: false, rim: [['#d5fff8', 0.3, 1, 0.75], ['#ffc470', -0.5, -1, 0.75]] }));
}
var upperCache = {};
function upperSprite(L, key, hero, id, spin) {
  var k_ = key + ':' + id + ':' + spin, s = upperCache[k_];
  if (s) return s;
  var H = HOLD[id], W = WEAPONS[id];
  var fore = gunPoint(id, W.fore, id === 'minigun' ? -13 : 0.5), back = { x: H.x, y: H.y + 3 };
  var gun = gunSprite(id, spin);
  s = sprite([-30, -104, 48, -12], 2, function (g) {
    var lex = -17, ley = -48;
    // left arm reaches forward behind the body
    seg(g, -11, -48, lex, ley, 4.8, 4, L.coat, 1); seg(g, lex, ley, fore.x - 4, fore.y + 1, 4, 3.4, L.coat2, 1);
    if (id === 'flamer') { // back tanks fed by a hose
      line(g, [7, -34, 21, -27, back.x + 4, back.y + 3], INK, 3.8); line(g, [7, -34, 21, -27, back.x + 4, back.y + 3], '#c9472b', 2);
    }
    sTorso(g, L, hero);
    if (id === 'minigun') { line(g, [-8, -50, 12, -31], INK, 4.4); line(g, [-8, -50, 12, -31], '#8a6a34', 2.6); }
    if (id === 'rocket') { // spare rockets on the pack
      var i; for (i = -1; i <= 0; i++) { rrect(g, -13 + i * 4.4, -46, 3.8, 14, 1.6, '#5f7044', 0.9); ell(g, -11.1 + i * 4.4, -46.5, 1.9, 2.6, '#d23b2a', 0.8); }
    }
    g.save(); g.translate(0, -55); g.scale(1.07, 1.07); g.translate(0, 55); sHead(g, L, hero);
    if (XM) { // knitted scarf and santa hat
      var sc = hero ? '#2f9a55' : '#b8323a';
      blob(g, [-9, -51.5, -15, -46, -16.5, -37, -11, -38.5, -8, -45, -3, -50], sc, 1);
      line(g, [-14.5, -41, -11, -42], SNOW, 1.4);
      blob(g, [-10.5, -53, 0, -50, 10.5, -53, 10, -48.5, 0, -46, -10, -48.5], sc, 1.1);
      line(g, [-6, -50, -5, -47.5], SNOW, 1.3); line(g, [3, -49, 4, -46.8], SNOW, 1.3);
      santaHat(g, 10.6, L.head === 'hood' ? -66 : -64.5, -1, false, hero ? RED : '#9c2a34');
      if (hero) line(g, [-10, -63.5, 0, -62.5, 10, -63.5], GOLDX, 1.6);
    }
    g.restore();
    sShoulder(g, -11.5, -48, L, hero, -1);
    if (XM) snowLump(g, -12.5, -52, 5, 2.6);
    g.save(); g.translate(H.x, H.y); g.rotate(H.a); g.scale(H.s, H.s);
    g.drawImage(gun.c, -gun.ox / gun.k, -gun.oy / gun.k, gun.c.width / gun.k, gun.c.height / gun.k);
    g.restore();
    // right arm
    // elbow tucked down by the ribs, forearm rising to the grip
    var ex = 15, ey = Math.max(-37, back.y + 9);
    seg(g, 11, -48, ex, ey, 4.8, 3.8, L.coat2, 1); seg(g, ex, ey, back.x + 0.5, back.y + 1, 3.9, 3.2, L.coat, 1);
    sShoulder(g, 11.5, -48, L, hero, 1);
    line(g, [lerp(ex, back.x, 0.7) - 2.4, lerp(ey, back.y, 0.7) - 1.2, lerp(ex, back.x, 0.7) + 1.8, lerp(ey, back.y, 0.7) + 2.6], '#22242c', 2.6); // cuff
    ell(g, back.x, back.y, 3.8, 3.5, L.skin, 1);
    ell(g, fore.x - 2, fore.y + 0.6, 3.5, 3.3, L.skin, 1);
  }, { outline: 1.15, rimWidth: 1.15, floor: false, rim: [['#8ff2e2', 1, 0.6, 0.5], ['#ffb04e', -0.8, 1, 0.8]] });
  return (upperCache[k_] = s);
}
function soldierLook(opt) {
  var hero = !!opt.hero, n = LOOKS.length;
  var li = (((opt.look | 0) % n) + n) % n;
  if (hero) return { L: LOOKS[li], key: 'h' + li };
  var v = (opt.variant | 0) & 3;
  return {
    L: { head: ['helmet', 'helmet', 'cap', 'helmet'][v], skin: RECRUIT_SKIN[v], coat: '#70917f', coat2: '#587567', pant: '#4f5d66', gear: '#75805a', hair: ['#2a1d14', '#1a1210', '#8a5a2c', '#141010'][v] },
    key: 'r' + v
  };
}

Art.soldier = function (ctx, x, y, scale, opt) {
  opt = opt || {};
  if (scale === undefined) scale = 1;
  var hero = !!opt.hero, id = WEAPONS[opt.weapon] ? opt.weapon : 'pistol';
  var t = opt.time || 0, mv = clamp(opt.moving || 0, -1, 1), rec = clamp(opt.recoil || 0, 0, 1);
  var variant = opt.variant | 0;
  var S = soldierLook(opt);
  ctx.save();
  ctx.translate(x, y); ctx.scale(scale, scale);
  shadow(ctx, 0, 0, hero ? 22 : 18, hero ? 7 : 6);
  if (hero) { // golden command ring
    var pulse = 0.5 + 0.5 * Math.sin(t * 4);
    ctx.strokeStyle = 'rgba(255,190,46,' + (0.65 + pulse * 0.3) + ')'; ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.ellipse(0, 0, 19 + pulse, 6.4 + pulse * 0.4, 0, 0, TAU); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,220,120,0.25)'; ctx.lineWidth = 5; ctx.stroke();
  } else ctx.scale(0.95, 0.95);
  var moving = Math.abs(mv) > 0.08;
  var frame = moving ? Math.floor(frac(t * 2.4 * (mv < 0 ? -1 : 1) + variant * 0.17) * 8) : -1;
  var breathe = Math.sin(t * 2.6 + variant * 1.7);
  var bob = moving ? -Math.abs(Math.sin(t * 2.4 * TAU)) * 1.6 : breathe * 0.7;
  blit(ctx, legSprite(S.L, S.key, frame), 0, 0, 1);
  ctx.translate(mv * 2.2, bob);
  ctx.translate(0, -27); ctx.rotate(mv * 0.1 - rec * 0.035); ctx.translate(-rec * 0.6, 27 + rec * 3.2);
  var spin = (id === 'minigun' && rec > 0) ? Math.floor(t * 28) & 3 : 0;
  blit(ctx, upperSprite(S.L, S.key, hero, id, spin), 0, 0, 1);
  if (id === 'flamer') { // pilot flame
    var m = gunPoint(id, 38, 3);
    glow(ctx, m.x, m.y - 1, 5 + Math.sin(t * 23) * 1.2, '#ffa030', 0.9);
  }
  if (id === 'minigun' && rec > 0.3) { var mm = Art.muzzle(id); glow(ctx, mm.x, mm.y + 5, 7, '#ff7a2a', 0.45 * rec); }
  if (hero) { // bobbing chevron marker
    var cyy = -86 + Math.sin(t * 3) * 1.5;
    poly(ctx, [-6, cyy - 5, 0, cyy - 1.5, 6, cyy - 5, 0, cyy + 3], HERO_MARK, 1.6);
  }
  ctx.restore();
};

/* ================================================================== PORTRAITS
   100x100 design space. */
var BG = {
  mara: ['#1f5c66', '#0c2230'], boone: ['#6a4526', '#1d1420'], ilyas: ['#2f4f7a', '#101a30'],
  hero0: ['#2a6a82', '#0e2030'], hero1: ['#8a4438', '#241420'], hero2: ['#4e3f7c', '#161228'], tollkeeper: ['#5c1f24', '#0b0c16']
};
function face(g, o, blink, t) {
  var skin = o.skin, dk = shade(skin, -0.22);
  seg(g, 50, 60, 50, 76, 10, 11, dk, 2, false);
  ell(g, 27.5, 49, 4.5, 6.5, skin, 2); ell(g, 72.5, 49, 4.5, 6.5, dk, 2);
  blob(g, [28, 30, 38, 20, 62, 20, 72, 30, 72, 54, 63, 70, 50, 75, 37, 70, 28, 54], skin, 2.2);
  g.save(); g.globalAlpha = 0.25; blob(g, [62, 30, 72, 34, 71, 55, 62, 70, 55, 73, 66, 56], shade(skin, -0.45), 0); g.restore();
  var i;
  for (i = -1; i <= 1; i += 2) {
    var ex = 50 + i * 11.5, ey = 46;
    if (blink) line(g, [ex - 5, ey + 0.5, ex, ey + 2, ex + 5, ey + 0.5], INK, 2.2);
    else {
      ell(g, ex, ey, 5.4, o.eyeH || 4, '#f7f2e8', 1.4);
      var lx = Math.sin(t * 0.7) > 0.6 ? 1 : 0;
      ell(g, ex + lx - i * 0.4, ey + 0.4, 2.8, 3, o.iris || '#4a3524', 0);
      ell(g, ex + lx - i * 0.4, ey + 0.4, 1.3, 1.5, '#120c0a', 0);
      ell(g, ex + lx - i * 0.4 - 1, ey - 0.8, 0.9, 0.9, '#fff', 0);
      line(g, [ex - 5.6, ey - 2.4, ex, ey - 4.2, ex + 5.6, ey - 2.4], INK, 1.8);
    }
    line(g, [ex - 6.5, ey - 8 + (o.frown && i < 0 ? -1 : 0), ex + 0, ey - 9.6, ex + 6.5, ey - 8 + (o.frown && i > 0 ? -1 : 0)], o.brow, o.browW || 2.8);
  }
  line(g, [50, 47, 52.5, 57, 48.5, 58], shade(skin, -0.38), 2);
  if (o.lips) { blob(g, [43, 64, 48, 62.5, 50, 63.5, 52, 62.5, 57, 64, 50, 68], o.lips, 1.2); line(g, [44, 64.4, 50, 65, 56, 64.4], INK, 1.1); }
  else line(g, [43, 64.5, 49, 65.5, 57, 63], '#4a1f1c', 2.4);
}
function shoulders(g, col, col2) {
  blob(g, [2, 108, 8, 84, 28, 73, 40, 70, 50, 74, 60, 70, 72, 73, 92, 84, 98, 108], col, 2.4);
  poly(g, [36, 71, 50, 90, 38, 92, 29, 74], col2, 1.8); poly(g, [64, 71, 50, 90, 62, 92, 71, 74], col2, 1.8);
}
var PORTRAIT = {
  mara: function (g, blink, t) {
    ell(g, 72, 30, 10, 11, '#3a1f18', 2); // bun
    blob(g, [20, 46, 24, 20, 42, 10, 63, 11, 79, 24, 80, 50, 76, 66, 24, 66], '#3a1f18', 2.2);
    shoulders(g, '#3f6660', '#2c4a46');
    face(g, { skin: '#c98e64', brow: '#3a1f18', lips: '#a8544a', iris: '#4a2c18', browW: 2.2 }, blink, t);
    blob(g, [27, 38, 28, 22, 44, 15, 62, 17, 73, 26, 74, 40, 66, 30, 54, 27, 46, 24, 40, 32, 31, 34], '#3a1f18', 1.8);
    line(g, [36, 22, 48, 17, 62, 21], '#6a3a28', 2.2);
    // headset
    g.beginPath(); g.arc(50, 45, 31, Math.PI * 1.06, Math.PI * 1.94); g.lineWidth = 7; g.strokeStyle = INK; g.stroke(); g.lineWidth = 3.6; g.strokeStyle = '#4a5262'; g.stroke();
    rrect(g, 17, 39, 12, 21, 5, '#2a303c', 2.2); rrect(g, 71, 39, 12, 21, 5, '#2a303c', 2.2);
    ell(g, 23, 49, 2.6, 4, '#e8802c', 0);
    line(g, [23, 58, 26, 70, 40, 72], INK, 4.5); line(g, [23, 58, 26, 70, 40, 72], '#4a5262', 2.2); rrect(g, 38, 69, 10, 6.5, 3, '#1c2028', 1.6);
    var on = Math.sin(t * 5) > -0.3;
    ell(g, 77, 43, 2.2, 2.2, on ? '#6fffb0' : '#1f5a40', 0); if (on) glow(g, 77, 43, 8, '#6fffb0', 0.7);
    rrect(g, 66, 86, 17, 9, 2, '#e8802c', 1.4); line(g, [69, 90.5, 80, 90.5], '#4a1f10', 1.6);
  },
  boone: function (g, blink, t) {
    shoulders(g, '#6a4a30', '#4c3420');
    rrect(g, 34, 82, 32, 26, 4, '#3b3f48', 2); line(g, [34, 84, 24, 74], '#2a2d34', 4); line(g, [66, 84, 76, 74], '#2a2d34', 4);
    face(g, { skin: '#d99c78', brow: '#b9bcc0', browW: 4.2, iris: '#3f5a6a', frown: true, eyeH: 3.2 }, blink, t);
    line(g, [63, 36, 67, 50], '#9a4a3c', 1.8); line(g, [62, 43, 68, 41], '#9a4a3c', 1.1);
    // grey beard and moustache
    blob(g, [28, 50, 33, 60, 40, 60, 50, 59, 60, 60, 67, 60, 72, 50, 74, 70, 66, 84, 56, 90, 50, 87, 43, 91, 33, 84, 26, 70], '#a9adb2', 2.2);
    line(g, [36, 74, 40, 84], '#d9dce0', 2); line(g, [50, 76, 50, 84], '#d9dce0', 2); line(g, [63, 73, 60, 83], '#80858c', 2);
    blob(g, [33, 66, 40, 59, 50, 61, 60, 59, 67, 66, 58, 66, 50, 64, 42, 66], '#cfd2d6', 1.6);
    ell(g, 50, 70, 6, 2.4, '#3a1a18', 1.2);
    // flat cap and shop goggles
    blob(g, [24, 34, 27, 18, 42, 11, 62, 12, 76, 20, 77, 34, 50, 28], '#4a5040', 2.4);
    poly(g, [23, 33, 50, 27, 78, 33, 76, 37, 50, 33, 25, 37], '#343a2c', 1.8);
    line(g, [27, 25, 73, 25], '#26231f', 4); ell(g, 41, 23, 7.5, 6, '#8a7a52', 2); ell(g, 59, 23, 7.5, 6, '#8a7a52', 2);
    ell(g, 41, 23, 4.6, 3.6, '#7fc8d8', 1); ell(g, 59, 23, 4.6, 3.6, '#7fc8d8', 1); line(g, [39, 21.5, 42, 21], '#fff', 1.4);
  },
  ilyas: function (g, blink, t) {
    shoulders(g, '#46586e', '#34435a');
    poly(g, [8, 108, 13, 84, 28, 74, 34, 108], '#e87a22', 2); poly(g, [92, 108, 87, 84, 72, 74, 66, 108], '#e87a22', 2);
    line(g, [16, 93, 32, 89], '#e8f27a', 5); line(g, [84, 93, 68, 89], '#e8f27a', 5);
    face(g, { skin: '#b98058', brow: '#1d1512', iris: '#3a2416' }, blink, t);
    blob(g, [30, 55, 36, 66, 44, 61, 50, 62, 56, 61, 64, 66, 70, 55, 68, 68, 58, 76, 50, 77, 42, 76, 32, 68], '#2a1d18', 1.6);
    line(g, [44, 65, 50, 66, 56, 64.5], '#e8c0a8', 1.6);
    blob(g, [27, 40, 28, 28, 36, 30, 32, 36, 30, 46], '#1d1512', 1.4); blob(g, [73, 40, 72, 28, 64, 30, 68, 36, 70, 46], '#1d1512', 1.4);
    // glasses
    var i; for (i = -1; i <= 1; i += 2) {
      g.save(); g.globalAlpha = 0.18; rrect(g, 50 + i * 12 - 9, 39.5, 18, 14, 5, '#bfeaff', 0); g.restore();
      g.beginPath(); g.rect(50 + i * 12 - 9, 39.5, 18, 14); g.lineWidth = 2.6; g.strokeStyle = INK; g.stroke();
      line(g, [50 + i * 12 - 6, 46, 50 + i * 12 - 2, 41.5], 'rgba(255,255,255,0.75)', 1.6);
    }
    line(g, [47, 43, 53, 43], INK, 2.4); line(g, [29, 43, 24, 45], INK, 2.2); line(g, [71, 43, 76, 45], INK, 2.2);
    // hard hat
    blob(g, [22, 31, 26, 14, 40, 6, 60, 6, 74, 14, 78, 31, 50, 26], '#e9e6dc', 2.4);
    poly(g, [18, 31, 50, 24, 82, 31, 80, 36, 50, 30, 20, 36], '#cfccc0', 1.8);
    rrect(g, 45, 5, 10, 21, 4, '#f8f6ee', 1.6);
    ell(g, 33, 19, 3.4, 3.4, '#2f7ac0', 1.2);
  },
  hero0: function (g, blink, t) {
    shoulders(g, '#2f6f8f', '#245671');
    rrect(g, 12, 84, 17, 13, 6, HERO_MARK, 2); rrect(g, 71, 84, 17, 13, 6, HERO_MARK, 2);
    line(g, [36, 90, 33, 108], '#56603f', 6); line(g, [64, 90, 67, 108], '#56603f', 6);
    face(g, { skin: '#8a5a3c', brow: '#22160f', iris: '#3a2010', frown: true }, blink, t);
    g.save(); g.globalAlpha = 0.3; blob(g, [33, 60, 50, 70, 67, 60, 62, 72, 50, 76, 38, 72], '#22160f', 0); g.restore();
    line(g, [36, 56, 42, 58], '#e8b090', 1.6);
    blob(g, [21, 40, 23, 18, 38, 7, 62, 7, 77, 18, 79, 40, 68, 32, 50, 29, 32, 32], '#4f6a78', 2.6);
    line(g, [25, 29, 50, 24, 75, 29], HERO_MARK, 5);
    line(g, [32, 16, 42, 11], 'rgba(255,255,255,0.5)', 3);
    rrect(g, 44, 6, 12, 13, 3, '#23262e', 2); ell(g, 50, 12.5, 3, 3, '#6fffd8', 0);
    line(g, [27, 38, 34, 68, 50, 79], INK, 4); line(g, [27, 38, 34, 68, 50, 79], '#3a3f30', 2);
  },
  hero1: function (g, blink, t) {
    var hair = '#c9702c', sw = Math.sin(t * 1.6) * 1.5;
    blob(g, [68, 26, 84, 32, 90 + sw, 52, 84 + sw, 70, 76 + sw, 78, 78, 60, 72, 46], hair, 2.2); // ponytail
    blob(g, [24, 50, 26, 24, 42, 15, 60, 15, 75, 26, 76, 52, 70, 60, 30, 60], hair, 2.2);
    shoulders(g, '#a8433a', '#83322c');
    line(g, [30, 80, 70, 106], '#6a5236', 8); rrect(g, 45, 88, 11, 9, 2, HERO_MARK, 1.6);
    face(g, { skin: '#f0c29c', brow: '#9a4e1c', iris: '#3f7a52', lips: '#c8665c', browW: 2.4 }, blink, t);
    var i; for (i = 0; i < 8; i++) ell(g, 36 + (i % 4) * 3.6 + (i > 3 ? 18 : 0), 54.5 + (i % 2) * 2.2, 0.9, 0.9, '#b87850', 0);
    line(g, [61, 58, 67, 55], '#e8e0d0', 2.6);
    blob(g, [28, 38, 30, 24, 46, 20, 40, 28, 34, 30, 30, 46], hair, 1.6); blob(g, [72, 38, 70, 24, 56, 21, 66, 30, 71, 46], hair, 1.6);
    blob(g, [24, 29, 28, 13, 44, 7, 58, 7, 73, 14, 76, 29, 50, 24], '#e9e2cf', 2.4);
    poly(g, [22, 28, 50, 21, 78, 28, 74, 36, 50, 29, 26, 36], '#c9c0a8', 2);
    line(g, [32, 18, 50, 14, 68, 18], HERO_MARK, 4);
    ell(g, 27.5, 58, 2.2, 2.2, HERO_MARK, 1);
  },
  hero2: function (g, blink, t) {
    blob(g, [16, 74, 18, 30, 32, 10, 50, 5, 68, 10, 82, 30, 84, 74, 50, 84], '#5b4a86', 2.6);
    shoulders(g, '#5b4a86', '#45376a');
    blob(g, [24, 66, 24, 30, 36, 18, 64, 18, 76, 30, 76, 66, 50, 78], '#241c3a', 2);
    face(g, { skin: '#6e4630', brow: '#141014', iris: '#7a4a1c', frown: true }, blink, t);
    line(g, [33, 36, 40, 33], '#c89878', 1.6);
    // braids at the brow
    blob(g, [29, 36, 32, 23, 50, 19, 68, 23, 71, 36, 62, 30, 50, 28, 38, 30], '#141014', 1.8);
    var i; for (i = 34; i <= 66; i += 8) line(g, [i, 29, i + 3, 22], '#3a2c3a', 1.8);
    // scarf over chin
    var fl = Math.sin(t * 2) * 2;
    blob(g, [25, 66, 37, 71, 50, 70, 63, 71, 75, 66, 78, 80, 64, 87, 50, 89, 36, 87, 22, 80], HERO_MARK, 2.4);
    line(g, [30, 76, 50, 80, 70, 75], '#b87c10', 2.4); line(g, [34, 83, 52, 85], '#ffe08a', 2);
    blob(g, [64, 84, 78, 86, 84 + fl, 104, 74 + fl, 108, 68, 96], HERO_MARK, 2);
    line(g, [27, 33, 40, 19, 50, 15], 'rgba(255,255,255,0.28)', 3);
  },
  tollkeeper: function (g, blink, t) {
    shoulders(g, XM ? '#9c222e' : '#2e3a55', XM ? '#e8e4d8' : '#3d4b6c');
    ell(g, 16, 87, 13, 7, '#d8a93e', 2, -0.35); ell(g, 84, 87, 13, 7, '#d8a93e', 2, 0.35);
    seg(g, 50, 60, 50, 78, 10, 12, '#63776c', 2, false);
    blob(g, [28, 34, 40, 26, 60, 26, 72, 34, 70, 58, 62, 74, 50, 80, 38, 74, 30, 58], '#8ba193', 2.4);
    g.save(); g.globalAlpha = 0.35; blob(g, [58, 36, 72, 36, 68, 60, 58, 74, 54, 60], '#2c4038', 0); g.restore();
    ell(g, 39, 48, 8.5, 6.5, '#14120f', 1.4, 0.25); ell(g, 61, 48, 8.5, 6.5, '#14120f', 1.4, -0.25);
    var p = 0.75 + Math.sin(t * 3) * 0.25;
    if (!blink) {
      glow(g, 39, 48.5, 11 * p, '#ff3b2a', 0.9); glow(g, 61, 48.5, 11 * p, '#ff3b2a', 0.9);
      ell(g, 39, 48.5, 3.2, 2.8, '#ff5a3a', 0); ell(g, 61, 48.5, 3.2, 2.8, '#ff5a3a', 0); ell(g, 38, 47.5, 1, 1, '#ffe0b0', 0); ell(g, 60, 47.5, 1, 1, '#ffe0b0', 0);
    } else { line(g, [35, 49, 43, 49.5], '#ff5a3a', 1.6); line(g, [57, 49.5, 65, 49], '#ff5a3a', 1.6); }
    line(g, [29, 39, 46, 45], '#3f534a', 4); line(g, [71, 39, 54, 45], '#3f534a', 4);
    poly(g, [47, 56, 50, 52, 53, 56, 50, 59], '#2c3a32', 1);
    blob(g, [37, 63, 50, 60, 63, 63, 59, 73, 50, 76, 41, 73], '#2b0d10', 1.8);
    var i; for (i = 40; i < 60; i += 4.6) poly(g, [i, 63, i + 3.6, 62.6, i + 1.8, 68], '#d9d3ac', 0.7);
    poly(g, [42, 72, 45, 67, 48, 73], '#c8c29c', 0.7); poly(g, [53, 73, 56, 68, 58, 72], '#c8c29c', 0.7);
    blob(g, [30, 60, 34, 70, 36, 84, 42, 76, 46, 94, 51, 79, 57, 90, 60, 76, 67, 82, 66, 68, 70, 58, 62, 76, 50, 79, 40, 75], '#c9cfc6', 1.8);
    if (XM) {
      poly(g, [24, 26, 7, 6, 17, 8, 34, 19], '#8b929e', 2); poly(g, [76, 26, 92, 2, 85, 24], '#8b929e', 2);
      g.save(); g.translate(50, 0); santaHat(g, 29, 34, 1, true); g.restore();
      glow(g, 4, 76, 30, '#ffc23a', 0.45 + Math.sin(t * 7) * 0.06);
      return;
    }
    poly(g, [24, 26, 7, 6, 17, 8, 34, 19], '#8b929e', 2); poly(g, [76, 26, 92, 2, 85, 24], '#8b929e', 2);
    blob(g, [14, 30, 22, 13, 50, 5, 78, 13, 86, 30, 50, 24], '#2e3a55', 2.6);
    rrect(g, 24, 24, 52, 12, 3, '#1d2438', 2);
    poly(g, [20, 36, 50, 30, 80, 36, 70, 44, 50, 38, 30, 44], '#121520', 2);
    line(g, [27, 33, 50, 28, 73, 33], '#d8a93e', 3);
    ell(g, 50, 22, 7.5, 8, '#d8a93e', 2); line(g, [46.5, 22, 53.5, 22], '#6a4a10', 2); line(g, [50, 18, 50, 26], '#6a4a10', 2);
    glow(g, 4, 76, 30, '#ffc23a', 0.45 + Math.sin(t * 7) * 0.06);
  }
};
var P_HAT = { mara: [27, 26, -1], boone: [27, 24, 1], ilyas: [28, 17, -1], hero0: [29, 21, 1], hero1: [27, 22, -1], hero2: [28, 24, 1] };
function portraitHat(g, who) {
  var h = P_HAT[who];
  if (h) { // drawn a little small and high so faces stay clear
    g.save(); g.translate(50, 0); santaHat(g, h[0] * 0.8, h[1] + 3, h[2], false); g.restore();
  }
  var i; for (i = 0; i < 9; i++) ell(g, (i * 37 + 11) % 100, (i * 53 + 7) % 96, 0.9 + i % 3 * 0.5, 0.9 + i % 3 * 0.5, 'rgba(235,245,255,0.8)', 0);
}
Art.portrait = function (ctx, who, x, y, size, time) {
  if (!PORTRAIT[who]) who = 'hero0';
  var t = time || 0, k = size / 100;
  var off = { mara: 0, boone: 1.3, ilyas: 2.1, hero0: 0.7, hero1: 2.9, hero2: 1.8, tollkeeper: 0.4 }[who];
  var blink = frac((t + off) / 3.7) > 0.958;
  ctx.save();
  ctx.translate(x, y); ctx.scale(k, k);
  ctx.beginPath(); ctx.rect(0, 0, 100, 100); ctx.clip();
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  var gr = ctx.createRadialGradient(40, 34, 6, 50, 56, 78);
  gr.addColorStop(0, BG[who][0]); gr.addColorStop(1, BG[who][1]);
  ctx.fillStyle = gr; ctx.fillRect(0, 0, 100, 100);
  ctx.globalAlpha = 0.12; line(ctx, [-10, 74, 74, -10], '#fff', 9); line(ctx, [8, 82, 92, -2], '#fff', 3); ctx.globalAlpha = 1;
  var bob = Math.sin(t * 2 + off) * 0.8;
  ctx.translate(0, bob);
  PORTRAIT[who](ctx, blink, t);
  if (XM) portraitHat(ctx, who);
  ctx.translate(0, -bob);
  // warm side light
  var lg = ctx.createLinearGradient(0, 0, 100, 0);
  lg.addColorStop(0, 'rgba(110,240,230,0.14)'); lg.addColorStop(0.45, 'rgba(0,0,0,0)'); lg.addColorStop(1, 'rgba(255,150,60,0.14)');
  ctx.fillStyle = lg; ctx.fillRect(0, 0, 100, 100);
  ctx.restore();
};

/* ================================================================== PROPS */
function rng(seed) { var s = seed >>> 0 || 1; return function () { s = (s * 16807) % 2147483647; return s / 2147483647; }; }
function sandbag(g, x, y, w, h, col, tilt, torn) {
  g.save(); g.translate(x, y); g.rotate(tilt);
  blob(g, [-w / 2, -h / 2, -w / 4, -h / 2 - 1, w / 4, -h / 2 - 1, w / 2, -h / 2, w / 2 + 2, 0, w / 2, h / 2, 0, h / 2 + 1.5, -w / 2, h / 2, -w / 2 - 2, 0], col, 1.3);
  line(g, [-w * 0.32, -h * 0.22, w * 0.1, -h * 0.3], 'rgba(255,240,200,0.35)', 2);
  line(g, [-w / 2 + 3, -h / 4, -w / 2 + 3, h / 4], shade(col, -0.35), 1.2);
  line(g, [-w * 0.3, h * 0.18, w * 0.34, h * 0.18], shade(col, -0.22), 0.9);
  if (torn) { poly(g, [-3, -h / 2, 2, -1, -1, 2, 5, h / 2 - 1, 7, -2, 4, -h / 2], '#2a2118', 0.8); ell(g, 2, h / 2 + 1, 6, 2.4, '#d8b878', 0.8); }
  g.restore();
}
function barricadeDraw(g, W, hp) { // base at y=0, x from -W/2..W/2
  var R = rng(Math.round(W) * 13 + 7), half = W / 2, dmg = 1 - hp, i, x;
  // welded steel plates behind
  var n = Math.max(2, Math.round(W / 62)), pw = W / n;
  for (i = 0; i < n; i++) {
    var broke = R() < dmg * 0.8 - 0.05, lean = (R() - 0.5) * dmg * 0.5, top = -40 - R() * 4 + (broke ? 15 : 0);
    x = -half + i * pw + pw / 2;
    g.save(); g.translate(x, 0); g.rotate(lean);
    var col = i % 2 ? '#56657a' : '#66707c';
    if (broke) poly(g, [-pw / 2 + 2, 0, -pw / 2 + 2, top - 4, -pw / 5, top + 6, 0, top - 2, pw / 5, top + 9, pw / 2 - 2, top + 1, pw / 2 - 2, 0], col, 1.4);
    else poly(g, [-pw / 2 + 2, 0, -pw / 2 + 2, top + 4, -pw / 2 + 7, top, pw / 2 - 7, top, pw / 2 - 2, top + 4, pw / 2 - 2, 0], col, 1.4);
    if (i % 3 === 1) { // hazard stripes
      for (var s = -pw / 2 + 6; s < pw / 2 - 12; s += 12) poly(g, [s, top + 17, s + 6, top + 17, s + 12, top + 7, s + 6, top + 7], '#e8b62c', 0);
    }
    line(g, [-pw / 2 + 5, top + 5, pw / 2 - 5, top + 5], 'rgba(255,255,255,0.22)', 1.4);
    ell(g, -pw / 2 + 6, top + 9, 1.6, 1.6, '#c2ccd8', 0.6); ell(g, pw / 2 - 6, top + 9, 1.6, 1.6, '#c2ccd8', 0.6);
    for (var q = 0; q < 2; q++) ell(g, (R() - 0.5) * pw * 0.7, top + 12 + R() * 14, 3 + R() * 4, 2 + R() * 2, 'rgba(120,62,34,0.55)', 0);
    if (R() < dmg * 1.3) line(g, [-6, top + 6, 1, top + 13, -3, top + 19, 5, top + 27], INK, 1.6);
    if (R() < dmg * 1.1) { for (var c = 0; c < 3; c++) line(g, [c * 6 - 8, top + 10, c * 6, top + 25], '#1a1d24', 2); }
    g.restore();
    rrect(g, -half + i * pw - 3, -38 + (R() * 6 * dmg), 6, 38 - R() * 6 * dmg, 1.5, '#3b414d', 1.3); // post
  }
  // wire coil along the top
  g.lineCap = 'round';
  for (x = -half + 8; x < half - 6; x += 13) {
    var gap = R() < dmg * 0.55, yy = -43 + (R() - 0.5) * 3 + dmg * R() * 10;
    if (gap) { line(g, [x - 4, yy, x + 3, yy + 6 + R() * 6], '#9aa6b4', 1.1); continue; }
    g.beginPath(); g.ellipse(x, yy, 8, 5.2, 0.5, 0.3, TAU - 0.5); g.lineWidth = 2.2; g.strokeStyle = INK; g.stroke(); g.lineWidth = 0.9; g.strokeStyle = '#94a3b2'; g.stroke();
    line(g, [x + 3, yy + 1, x + 12, yy - 1], '#8796a6', 0.9);
    line(g, [x - 2, yy - 8, x + 2, yy - 4], '#dfe8f0', 1); line(g, [x + 2, yy - 8, x - 2, yy - 4], '#dfe8f0', 1);
  }
  // sandbags
  var rows = 3, bw = 30, bh = 11;
  for (var r = 0; r < rows; r++) {
    var count = Math.ceil(W / bw) + 1;
    for (i = 0; i < count; i++) {
      x = -half + i * (W - bw) / Math.max(1, count - 1) + bw / 2;
      if (r % 2 && i < count - 1) x += (W - bw) / Math.max(1, count - 1) / 2;
      var gone = r === 2 ? R() < dmg * 0.9 : r === 1 ? R() < dmg * 0.5 - 0.12 : false;
      var tl = (R() - 0.5) * (0.08 + dmg * 0.55), tone = R(), torn = R() < dmg * 0.75 - 0.05;
      var yv = -6 - r * 9;
      if (gone) { if (R() < 0.6) sandbag(g, x + (R() - 0.5) * 14, -3, bw * 0.8, 7, '#8e7750', (R() - 0.5) * 0.6, true); continue; }
      sandbag(g, x, yv, bw, bh, tone < 0.33 ? '#a98f5e' : tone < 0.66 ? '#96804f' : '#b59c6c', tl, torn);
    }
  }
  if (XM) barricadeSnow(g, W, hp, null);
  // rubble
  for (i = 0; i < dmg * W / 14; i++) { x = -half + R() * W; var sz = 2 + R() * 3; poly(g, [x - sz, 0, x - sz * 0.3, -sz, x + sz, -sz * 0.3, x + sz * 0.6, 1], R() < 0.5 ? '#6e747c' : '#4a3a2c', 0.9); }
}
function barricadeSnow(g, W, hp, out) {
  var half = W / 2, R = rng(W * 7 + 3), dmg = 1 - hp, x, i;
  for (x = -half + 8; x < half - 6; x += 17) if (R() > dmg * 0.75) snowLump(g, x + R() * 6, -39 + R() * 4 + dmg * 7, 7 + R() * 5, 3 + R() * 2);
  for (x = -half + 14; x < half - 10; x += 27) if (R() > dmg * 0.5) snowLump(g, x, -12 - (R() < 0.5 ? 9 : 0), 9 + R() * 4, 2.6);
  var wire = [];
  for (x = -half + 4; x <= half - 3; x += (W - 8) / Math.max(2, Math.round(W / 62))) wire.push(x, -34 + R() * 2 + dmg * R() * 14);
  var pts = [wire[0], wire[1]];
  for (i = 2; i < wire.length; i += 2) pts.push((wire[i] + wire[i - 2]) / 2, (wire[i + 1] + wire[i - 1]) / 2 + 9, wire[i], wire[i + 1]);
  stringLights(g, pts, out, 2);
  var n = W > 200 ? 3 : 2;
  for (i = 0; i < n; i++) if (hp > 0.15 + ((i * 7) % n) * 0.22) wreath(g, -half + W * (i + 0.5) / n, -24 + dmg * 6, 9);
}
var barCache = {}, barKeys = [];
Art.barricade = function (ctx, cx, y, width, hpFrac, time) {
  var hp = clamp(hpFrac === undefined ? 1 : hpFrac, 0, 1), t = time || 0;
  var lvl = Math.ceil(hp * 10), W = Math.max(40, Math.round(width));
  var key = W + ':' + lvl, s = barCache[key];
  if (!s) {
    s = barCache[key] = sprite([-W / 2 - 14, -60, W / 2 + 14, 10], 2, function (g) { barricadeDraw(g, W, lvl / 10); },
      { outline: 1.2, rimWidth: 1.3, floor: false, rim: [['#8ff2e2', 0.4, 1, 0.55], ['#ffb04e', -0.3, -1, 0.5]] });
    if (XM) { // remember where the bulbs are so they can blink
      var probe = canvas(1, 1).getContext('2d'); s.lights = []; barricadeSnow(probe, W, lvl / 10, s.lights);
    }
    barKeys.push(key); if (barKeys.length > 14) delete barCache[barKeys.shift()];
  }
  ctx.save();
  shadow(ctx, cx, y + 1, W / 2 + 18, 11);
  blit(ctx, s, cx, y, 1);
  if (XM) drawLights(ctx, s.lights, cx, y, 1, 7);
  // smoke and embers once badly hurt
  if (hp < 0.5) {
    var R = rng(91), n = hp < 0.25 ? 3 : 2;
    for (var i = 0; i < n; i++) {
      var fx = cx + (R() - 0.5) * W * 0.8, fy = y - 22 - R() * 12;
      for (var j = 0; j < 4; j++) {
        var p = frac(t * 0.55 + j / 4 + i * 0.3);
        ctx.globalAlpha = (1 - p) * 0.4;
        ell(ctx, fx + Math.sin(p * 5 + i) * 5, fy - 8 - p * 34, 4 + p * 9, 4 + p * 8, '#555b66', 0);
      }
      ctx.globalAlpha = 1;
      if (hp < 0.35) {
        var fl = 1 + Math.sin(t * 17 + i * 3) * 0.2;
        glow(ctx, fx, fy, 14 * fl, '#ff8a20', 0.7);
        blob(ctx, [fx - 5, fy + 3, fx - 2, fy - 4, fx, fy - 12 * fl, fx + 3, fy - 3, fx + 5, fy + 3, fx, fy + 5], '#ff9a2a', 0);
        ell(ctx, fx, fy + 1, 2.2, 3.4 * fl, '#ffe27a', 0);
      }
    }
  }
  ctx.restore();
};

var crateCache = {};
function presentBox(g, kind, C) {
  var paper = { weapon: '#2f7a46', squad: '#2c67ac', repair: '#b23038' }[kind];
  var ribbon = { weapon: '#d9333c', squad: '#e9f2fc', repair: '#f0bc3c' }[kind];
  rrect(g, -26, -31, 52, 31, 2, paper, 1.5);
  var i; for (i = 0; i < 10; i++) ell(g, -22 + (i % 5) * 11 + (i > 4 ? 3 : 0), i > 4 ? -7 : -24, 1.5, 1.5, 'rgba(255,255,255,0.55)', 0);
  rrect(g, -21, -31, 7, 31, 1, ribbon, 1); rrect(g, 14, -31, 7, 31, 1, ribbon, 1);
  rrect(g, -28, -38, 56, 9, 2, shade(paper, 0.16), 1.5); rrect(g, -21, -38, 7, 9, 1, ribbon, 1); rrect(g, 14, -38, 7, 9, 1, ribbon, 1);
  blob(g, [-2, -38, -14, -47, -17, -41, -9, -37], ribbon, 1.2); blob(g, [2, -38, 14, -47, 17, -41, 9, -37], ribbon, 1.2);
  ell(g, 0, -39, 3.6, 3.2, shade(ribbon, -0.15), 1.1);
  snowLump(g, -23, -39, 6, 2.6); snowLump(g, 23, -39, 5, 2.4);
}
function crateDraw(g, kind) {
  var C = { weapon: ['#4f6b3c', '#6b8a50', '#ffb52e'], squad: ['#2f5f88', '#437fae', '#7fe8ff'], repair: ['#8a5a30', '#ac7640', '#7dff8a'] }[kind];
  if (XM) presentBox(g, kind, C); else {
  poly(g, [-28, -32, -21, -42, 21, -42, 28, -32], shade(C[1], 0.12), 1.5);
  line(g, [-16, -37, 16, -37], shade(C[0], -0.3), 2);
  rrect(g, -28, -33, 56, 33, 3, C[0], 1.5);
  rrect(g, -28, -33, 56, 7, 2, C[1], 1.2); rrect(g, -28, -6, 56, 6, 2, shade(C[0], -0.25), 1.2);
  var s; for (s = -1; s <= 1; s += 2) {
    rrect(g, s * 25 - 4, -34, 8, 34, 2, '#4a505c', 1.2);
    ell(g, s * 25, -30, 1.4, 1.4, '#c8d0da', 0.5); ell(g, s * 25, -4, 1.4, 1.4, '#c8d0da', 0.5);
    line(g, [s * 16, -23, s * 18, -9], shade(C[0], -0.3), 1.6);
  }
  }
  ell(g, 0, -17.5, 14, 14, '#141a24', 1.4); g.beginPath(); g.arc(0, -17.5, 11.8, 0, TAU); g.lineWidth = 1.6; g.strokeStyle = C[2]; g.stroke();
  var c = C[2];
  if (kind === 'weapon') { // crossed rounds
    for (s = -1; s <= 1; s += 2) {
      g.save(); g.translate(0, -17.5); g.rotate(s * 0.72);
      poly(g, [-2.6, 8, -2.6, -3, 0, -9, 2.6, -3, 2.6, 8], c, 1);
      line(g, [-2.6, 4, 2.6, 4], '#7a4a08', 1.2); g.restore();
    }
  } else if (kind === 'squad') { // three helmets
    var hs = [[-5.6, -15], [5.6, -15], [0, -18.5]];
    hs.forEach(function (h) { ell(g, h[0], h[1] + 3.4, 2.6, 2.6, '#f0d0b0', 0.8); blob(g, [h[0] - 5, h[1] + 2.5, h[0] - 4, h[1] - 3, h[0], h[1] - 5, h[0] + 4, h[1] - 3, h[0] + 5, h[1] + 2.5, h[0], h[1] + 1], c, 1); });
  } else { // wrench and plus
    g.save(); g.translate(0, -17.5); g.rotate(0.78);
    rrect(g, -2.2, -4, 4.4, 13, 2, c, 1);
    g.beginPath(); g.arc(0, -6, 5.4, -Math.PI * 0.28, Math.PI * 1.28); g.lineTo(0, -6); g.closePath(); ink(g, c, 1);
    g.restore();
  }
}
Art.crate = function (ctx, x, y, scale, kind) {
  if (scale === undefined) scale = 1;
  if (kind !== 'squad' && kind !== 'repair') kind = 'weapon';
  var s = crateCache[kind];
  if (!s) s = crateCache[kind] = sprite([-34, -48, 34, 6], 2.5, function (g) { crateDraw(g, kind); }, { outline: 1.4, rimWidth: 1.4, floor: false });
  var col = { weapon: '#ffb52e', squad: '#5fd8ff', repair: '#6dff80' }[kind];
  ctx.save();
  shadow(ctx, x, y, 38 * scale, 11 * scale);
  glow(ctx, x, y - 20 * scale, 44 * scale, col, 0.3);
  blit(ctx, s, x, y, scale);
  ctx.restore();
};

var barrelSprite = null;
function ornamentBomb(g) { // 44px explosive bauble wearing a warning sign
  var gr = g.createRadialGradient(-7, -26, 2, 0, -19, 22);
  gr.addColorStop(0, '#ff8a70'); gr.addColorStop(0.45, '#d8282e'); gr.addColorStop(1, '#6e0f18');
  ell(g, 0, -19, 19, 19, gr, 1.6);
  g.beginPath(); g.moveTo(-18.5, -23); g.quadraticCurveTo(0, -17, 18.5, -23); g.lineWidth = 3.4; g.strokeStyle = '#f0bc3c'; g.stroke();
  rrect(g, -7, -43, 14, 8, 2, '#f0bc3c', 1.4); line(g, [-3, -42, -3, -36], '#8a6410', 1.4); line(g, [3, -42, 3, -36], '#8a6410', 1.4);
  g.beginPath(); g.moveTo(1, -43); g.quadraticCurveTo(3, -51, 10, -48); g.lineWidth = 3.6; g.strokeStyle = INK; g.stroke(); g.lineWidth = 1.6; g.strokeStyle = '#d8c090'; g.stroke();
  poly(g, [0, -17, 10, -2, -10, -2], '#ffd23a', 1.3);
  blob(g, [0, -13, 3.4, -7, 2.4, -4, -2.4, -4, -3.4, -7, -1, -8], '#c22a18', 0);
  ell(g, -8, -29, 5, 3.4, 'rgba(255,255,255,0.75)', 0, -0.6);
  snowLump(g, -11, -35, 6, 3);
}
Art.barrel = function (ctx, x, y, scale) {
  if (scale === undefined) scale = 1;
  if (!barrelSprite) barrelSprite = XM ? sprite([-24, -56, 24, 8], 2.5, ornamentBomb, { outline: 1.4, rimWidth: 1.3, floor: false }) : sprite([-20, -52, 20, 6], 2.5, function (g) {
    g.beginPath(); g.moveTo(-14, -39); g.quadraticCurveTo(-18, -21, -14, -3); g.quadraticCurveTo(0, 4, 14, -3); g.quadraticCurveTo(18, -21, 14, -39); g.closePath();
    var gr = g.createLinearGradient(-17, 0, 17, 0);
    gr.addColorStop(0, '#a8231c'); gr.addColorStop(0.3, '#ef4a34'); gr.addColorStop(1, '#7a1614');
    ink(g, gr, 1.4);
    var i; for (i = 0; i < 2; i++) { var yy = i ? -10 : -31; g.beginPath(); g.moveTo(-16, yy); g.quadraticCurveTo(0, yy + 5, 16, yy); g.lineWidth = 4; g.strokeStyle = INK; g.stroke(); g.lineWidth = 2.2; g.strokeStyle = '#c9574a'; g.stroke(); }
    ell(g, 0, -39, 14, 4.6, '#c4382a', 1.4); ell(g, 0, -39, 10.5, 3, '#8e2019', 0.8); ell(g, 5, -39.4, 2.6, 1.3, '#d8dde4', 0.8);
    poly(g, [0, -28.5, 10, -12.5, -10, -12.5], '#ffd23a', 1.3);
    blob(g, [0, -24, 3.6, -18, 2.6, -14.5, -2.6, -14.5, -3.6, -18, -1, -19], '#c22a18', 0);
    line(g, [-10, -34, -12, -22], 'rgba(255,255,255,0.4)', 2.4);
  }, { outline: 1.4, rimWidth: 1.3, floor: false });
  ctx.save();
  shadow(ctx, x, y, 23 * scale, 8 * scale);
  blit(ctx, barrelSprite, x, y, scale);
  if (XM) { // sputtering fuse
    var t = (window.performance ? performance.now() : Date.now()) / 1000, f = 1 + Math.sin(t * 31 + x) * 0.3;
    glow(ctx, x + 10 * scale, y - 48 * scale, 9 * f * scale, '#ffb030', 0.95);
    ell(ctx, x + 10 * scale, y - 48 * scale, 1.8 * scale, 1.8 * scale, '#fff6c0', 0);
  }
  ctx.restore();
};

/* ================================================================== THEME */
Art.setTheme = function (name) {
  var on = name === 'xmas';
  if (on === XM) return;
  XM = on;
  // every theme-dependent sprite is rebuilt on demand
  zCache = {}; dCache = {}; upperCache = {}; legCache = {}; barCache = {}; barKeys = []; crateCache = {}; barrelSprite = null;
};

/* ================================================================== INIT */
Art.init = function () {
  var types = Object.keys(ZOMBIES).slice(0, 8), i, v, f, t; // later types build on first use
  var start = Date.now();
  // walk frames first (most visible); anything not built here is built on first use
  for (i = 0; i < types.length; i++) {
    t = types[i];
    if (t === 'foreman' || t === 'tollkeeper') continue;
    for (v = 0; v < VARIANTS[t]; v++) for (f = 0; f < FRAMES.walk; f++) {
      if (Date.now() - start > 950) return;
      zSprite(t, v, 'walk', f);
    }
  }
  for (i = 0; i < 2; i++) for (f = 0; f < FRAMES.walk; f++) {
    if (Date.now() - start > 950) return;
    zSprite(i ? 'tollkeeper' : 'foreman', 0, 'walk', f);
  }
  for (i = 0; i < types.length; i++) for (f = 0; f < FRAMES.attack; f++) {
    if (Date.now() - start > 750) return;
    zSprite(types[i], 0, 'attack', f);
  }
  // death pieces for the common dead, so the first kill does not hitch
  var common = ['walker', 'runner', 'armored'];
  for (i = 0; i < 9; i++) {
    if (Date.now() - start > 800) return;
    dParts(common[i % 3], (i / 3) | 0);
  }
};

window.Art = Art;
})();
