/* Hold the Line: story, systems and rendering. Sprite art lives in art.js. */
(() => {
const $ = id => document.getElementById(id);
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const rnd = (a, b) => a + Math.random() * (b - a);
const pick = a => a[Math.random() * a.length | 0];

/* ---------- content ---------- */
const WEAPONS = {
  pistol:  {name:'Sidearm',       dmg:12, rate:3.2, n:1, spread:.00, pierce:0, col:'#ffe9a8', cost:0},
  smg:     {name:'SMG',           dmg:8,  rate:8,   n:1, spread:.06, pierce:0, col:'#ffd36b', cost:120},
  shotgun: {name:'Shotgun',       dmg:10, rate:1.5, n:6, spread:.34, pierce:0, col:'#ffb45a', cost:220, range:.62},
  rifle:   {name:'Battle rifle',  dmg:30, rate:3,   n:1, spread:.01, pierce:2, col:'#bdf3ff', cost:380},
  flamer:  {name:'Flamethrower',  dmg:5,  rate:14,  n:2, spread:.30, pierce:9, col:'#ff7a2a', cost:460, range:.42},
  minigun: {name:'Minigun',       dmg:10, rate:15,  n:1, spread:.09, pierce:1, col:'#fff29a', cost:700},
  rocket:  {name:'Rocket tube',   dmg:80, rate:.9,  n:1, spread:.00, pierce:0, col:'#ff6a4a', cost:760, splash:.3}
};
const WIDS = Object.keys(WEAPONS);

const ZSTAT = {
  walker:    {hp:30,   sp:.075, dps:4,  scrap:1},
  runner:    {hp:20,   sp:.17,  dps:3,  scrap:1},
  armored:   {hp:110,  sp:.06,  dps:6,  scrap:3},
  spitter:   {hp:55,   sp:.065, dps:7,  scrap:3},
  bloater:   {hp:90,   sp:.055, dps:5,  scrap:3},
  brute:     {hp:320,  sp:.048, dps:16, scrap:8},
  crawler:   {hp:16,   sp:.11,  dps:3,  scrap:1},
  hound:     {hp:26,   sp:.23,  dps:5,  scrap:1},
  screamer:  {hp:80,   sp:.06,  dps:4,  scrap:6},
  juggernaut:{hp:420,  sp:.05,  dps:24, scrap:22, armor:true},
  ironclad:  {hp:850,  sp:.038, dps:38, scrap:40, armor:true},
  foreman:   {hp:4200, sp:.025, dps:45, scrap:120, name:'THE FOREMAN'},
  tollkeeper:{hp:12000,sp:.019, dps:80, scrap:300, name:'THE TOLLKEEPER'}
};

const PERKS = [
  ['dmg',  'Hollow points',   '+15% damage',                 r => r.dmg += .15],
  ['rate', 'Fast hands',      '+10% fire rate',              r => r.rate += .1],
  ['recruit','Volunteers',    '+4 soldiers now',             r => r.squad = Math.min(36, r.squad + 4)],
  ['pierce','Steel core',     'Bullets pierce 1 more zombie',r => r.pierce += 1],
  ['wall', 'Welded plating',  '+40 max barricade, repaired', r => { r.wallMax += 40; r.wall = r.wallMax; }],
  ['crit', 'Marksman drills', '+10% chance of triple damage',r => r.crit += .1],
  ['scrap','Scavengers',      '+25% scrap',                  r => r.greed *= 1.25],
  ['nade', 'Bandolier',       '+2 grenades, bigger blast',   r => { r.nades += 2; r.blast *= 1.15; }],
  ['wire', 'Razor wire',      'The barricade cuts attackers',r => r.thorns += 8]
];

const NIGHT = [
 ['8 PM','mara',"Anchor, this is Mara. The ferry needs until sunrise. That bridge is the only road to it. Hold the line."],
 ['9 PM','boone',"Boone here. Bring me scrap and I'll bring you something bigger than that sidearm."],
 ['10 PM','ilyas',"Ilyas. Watch for runners. My barricade was built for tired dead people, not fast ones."],
 ['11 PM','mara',"Scouts see riot gear in the crowd. Those were our people once. Aim true."],
 ['MIDNIGHT','ilyas',"Something is dragging a girder up the bridge. That's my old foreman. Oh no."],
 ['1 AM','boone',"Spitters now. Don't let them stand there and drool on my sandbags."],
 ['2 AM','mara',"Half the ferry is loaded. Children first. You're doing it, Anchor."],
 ['3 AM','ilyas',"The swollen ones pop. Pop them in the middle of their friends."],
 ['4 AM','boone',"Last crate's on the house. Figuratively. Still costs scrap."],
 ['5 AM','mara',"He ran the toll gate for thirty years. Nobody crossed without paying. Don't let him cross."]
];
const HERO_LINES = {boss:["Big one. Everybody focus.","Don't stop firing!"]};

const XMAS_NIGHT = {
  1:"Anchor, it's Mara. Christmas Eve, and they're still wearing the hats. Hold until sunrise.",
  2:"Boone here. Santa's not coming. I am. Bring me scrap.",
  5:"That's my old foreman... with horns. Somebody put him on the naughty list.",
  7:"Half the ferry's loaded. The kids keep asking about sleigh bells. Don't let them hear the other ones.",
  10:"He played Santa at the toll gate for thirty years. Nobody crosses without paying. Don't let him cross."
};
const nightLine = n => (xmas && XMAS_NIGHT[n]) || NIGHT[(n-1) % 10][2];

/* ---------- canvas ---------- */
const cv = $('c'), g = cv.getContext('2d'), stage = $('stage');
let W = 420, H = 844, LINE = 600, HOR = 110, K = 1.7, sf = 1, bg;
function resize(){
  const box = $('wrap').getBoundingClientRect();
  const vw = Math.min(box.width, box.height * .62), vh = box.height;
  sf = vw / W; H = clamp(vh / sf, 640, 1000);
  if (H * sf > vh) sf = vh / H;
  stage.style.width = W * sf + 'px';
  const dpr = Math.min(2, devicePixelRatio || 1);
  cv.width = W * sf * dpr; cv.height = H * sf * dpr;
  cv.style.width = W * sf + 'px'; cv.style.height = H * sf + 'px';
  g.setTransform(sf * dpr, 0, 0, sf * dpr, 0, 0);
  LINE = H - 250; HOR = H * .12;
  paintBg();
}
const geom = () => ({W, H, PX, PY, S});
const S = z => 1 / (1 + K * Math.max(z, -.2));
const PY = z => HOR + (LINE - HOR) * S(z);
const PX = (x, z) => W / 2 + x * 195 * S(z);

function paintBg(){
  bg = document.createElement('canvas'); bg.width = W * 2; bg.height = H * 2;
  const c = bg.getContext('2d'); c.scale(2, 2);
  const top = PY(1.25);
  let gr = c.createLinearGradient(0, 0, 0, top);
  gr.addColorStop(0, '#070b1c'); gr.addColorStop(1, '#2a3350'); c.fillStyle = gr; c.fillRect(0, 0, W, top);
  for (let i = 0; i < 70; i++){ c.fillStyle = `rgba(255,255,255,${rnd(.1,.6)})`; c.fillRect(rnd(0,W), rnd(0,top*.7), 1.3, 1.3); }
  c.fillStyle = '#d9e4ff'; c.beginPath(); c.arc(W*.8, top*.35, 14, 0, 7); c.fill();
  for (let x = -10; x < W; ){ const bw = rnd(20,46), bh = rnd(18,70); c.fillStyle = '#0d1224'; c.fillRect(x, top - bh, bw, bh);
    for (let k = 0; k < 8; k++){ c.fillStyle = Math.random() < .12 ? '#ff8a3a' : '#e9c46a'; if (Math.random() < .4) c.fillRect(x + rnd(3,bw-5), top - rnd(3,bh-3), 2.5, 3); } x += bw + 1; }
  gr = c.createLinearGradient(0, top, 0, H); gr.addColorStop(0,'#0c2436'); gr.addColorStop(1,'#041019'); c.fillStyle = gr; c.fillRect(0, top, W, H - top);
  c.strokeStyle = 'rgba(150,200,255,.12)';
  for (let i = 0; i < 90; i++){ const y = rnd(top, H), x = rnd(0, W); c.beginPath(); c.moveTo(x, y); c.lineTo(x + rnd(6,20), y); c.stroke(); }
  const quad = (a, b, col) => { c.fillStyle = col; c.beginPath(); c.moveTo(PX(a,1.25), PY(1.25)); c.lineTo(PX(b,1.25), PY(1.25)); c.lineTo(PX(b,-.18), PY(-.18)); c.lineTo(PX(a,-.18), PY(-.18)); c.fill(); };
  quad(-1.12, 1.12, '#4a525e'); quad(-1.02, 1.02, '#262c35');
  for (let i = 0; i < 260; i++){ const z = rnd(-.18,1.2), x = rnd(-1,1); c.fillStyle = Math.random()<.5?'rgba(0,0,0,.25)':'rgba(255,255,255,.05)'; c.fillRect(PX(x,z), PY(z), 9*S(z)*rnd(.4,2), 3*S(z)); }
  quad(-1.02, -.985, '#c9a23a'); quad(.985, 1.02, '#c9a23a');
  for (let z = 0; z < 1.2; z += .14){ c.fillStyle = 'rgba(230,230,210,.45)'; c.beginPath(); c.moveTo(PX(-.012,z), PY(z)); c.lineTo(PX(.012,z), PY(z)); c.lineTo(PX(.012,z+.07), PY(z+.07)); c.lineTo(PX(-.012,z+.07), PY(z+.07)); c.fill(); }
  /* suspension rails and lamps */
  for (const side of [-1.14, 1.14]){
    for (let z = 1.2; z > -.2; z -= .1){ const s = S(z), x = PX(side,z), y = PY(z);
      c.strokeStyle = '#6b3b2c'; c.lineWidth = 5*s; c.beginPath(); c.moveTo(x, y); c.lineTo(x, y - 44*s); c.stroke(); }
    c.strokeStyle = '#8a4a35'; c.lineWidth = 3; c.beginPath(); c.moveTo(PX(side,1.2), PY(1.2)-44*S(1.2)); for (let z = 1.1; z > -.2; z -= .1) c.lineTo(PX(side,z), PY(z)-44*S(z)); c.stroke();
    for (const z of [.02,.35,.75]){ const s = S(z), x = PX(side,z), y = PY(z) - 110*s;
      c.strokeStyle = '#2c343f'; c.lineWidth = 6*s; c.beginPath(); c.moveTo(x, PY(z)); c.lineTo(x, y); c.stroke();
      const l = c.createRadialGradient(x, y, 1, x, y, 70*s); l.addColorStop(0,'rgba(255,205,120,.8)'); l.addColorStop(1,'rgba(255,180,80,0)'); c.fillStyle = l; c.fillRect(x-70*s, y-70*s, 140*s, 140*s); }
  }
  if (xmas) Xmas.backdrop(c, geom());
}

/* ---------- sound ---------- */
let ac, muted = false, lastShot = 0;
function tone(f, d, type = 'square', v = .05, to){
  if (muted || !ac) return;
  const t = ac.currentTime, o = ac.createOscillator(), a = ac.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(Math.max(30, to || f * .3), t + d);
  a.gain.setValueAtTime(v, t); a.gain.exponentialRampToValueAtTime(.001, t + d);
  o.connect(a).connect(ac.destination); o.start(t); o.stop(t + d);
}
function audio(){ try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); ac.resume(); } catch(e){} }

/* ---------- state ---------- */
let xmas = false, run = null, mode = 'title', W_ = null, time = 0, look = 0, best = 0;
const store = {get(k){ try { return JSON.parse(localStorage.getItem('htl.'+k)); } catch(e){ return null; } }, set(k,v){ try { localStorage.setItem('htl.'+k, JSON.stringify(v)); } catch(e){} }};
look = store.get('look') || 0; best = store.get('best') || 0;

const newRun = () => ({wave:1, squad:3, wall:120, wallMax:120, scrap:0, guns:{pistol:1}, gun:'pistol',
  dmg:1, rate:1, pierce:0, crit:0, greed:1, thorns:0, nades:3, blast:1, air:1, kills:0});

function startWave(){
  const n = run.wave;
  const list = [], count = Math.round(16 + n * 10 + n * n * 1.3);
  const bag = [['walker',10]];
  if (n >= 2) bag.push(['runner', 3 + n*.3]);
  if (n >= 4) bag.push(['armored', 2 + n*.3]);
  if (n >= 6) bag.push(['spitter', 1.5]);
  if (n >= 3) bag.push(['brute', .4 + n*.08]);
  if (n >= 7) bag.push(['bloater', 1.5]);
  if (n >= 2) bag.push(['crawler', 2.5]);
  if (n >= 5) bag.push(['screamer', .5]);
  const tot = bag.reduce((a,b)=>a+b[1],0);
  const dur = 26 + Math.min(n, 10) * 2;
  for (let i = 0; i < count; i++){
    let r = Math.random() * tot, t = 'walker';
    for (const [k,w] of bag){ r -= w; if (r <= 0){ t = k; break; } }
    list.push({t, at: 2 + dur * Math.pow(i / count, .85) + rnd(-.6,.6)});
  }
  // named hordes: a tight pack that arrives together behind a warning
  const surges = [];
  const SURGE = [[2,'CRAWLER SWARM','crawler',n=>10+n*2],[3,'HOUND PACK','hound',n=>5+n],[5,'THE STAMPEDE','runner',n=>8+n*2],[6,'WALL OF FLESH','walker',n=>18+n*3]];
  const open = SURGE.filter(q => n >= q[0]);
  const waves = n < 2 ? 0 : n < 6 ? 1 : n < 9 ? 2 : 3;
  for (let i = 0; i < waves; i++){
    const [, name, t, num] = i === 0 ? open[open.length-1] : pick(open), at = dur * (.3 + .6 * (i+.5) / waves);
    surges.push({at: at - 2, name});
    for (let k = 0, m = Math.min(48, num(n)); k < m; k++) list.push({t, at: at + k * .11 + rnd(0,.3)});
  }
  // armored giants: only explosives from grenades or the airstrike crack them
  const jug = n < 4 ? 0 : n < 7 ? 1 : n < 10 ? 2 : 2 + (n-8 >> 1);
  for (let i = 0; i < jug; i++) list.push({t: n >= 8 && i % 2 === 0 ? 'ironclad' : 'juggernaut', at: dur * (.25 + .65 * (i+.3) / jug)});
  list.sort((a,b)=>a.at-b.at);
  if (n % 5 === 0) list.push({t: n % 10 === 0 ? 'tollkeeper' : 'foreman', at: dur * .55});
  list.sort((a,b)=>a.at-b.at);
  const items = [];
  for (let t = 3, i = 0; t < dur; t += 8.5, i++) items.push({at:t, i});
  W_ = {t:0, queue:list, items, surges, regen:0, frac:0, zs:[], bullets:[], fx:[], gibs:[], decals:[], objs:[], spits:[], nades:[], x:0, tx:0, recoil:0, move:0, cool:[], shake:0, air:run.air, done:0, over:false};
  warm(list);
  mode = 'play'; run.nades = Math.max(run.nades, 2); $('warn').style.display = 'none'; show('hud'); syncGuns(); hud();
  const [hr, who] = NIGHT[(n-1) % 10];
  radio(who, n <= 10 ? `${hr}. ${nightLine(n)}` : `Endless night, wave ${n}. The sun is up and they are still coming.`, 7);
  store.set('run', run);
}

const warmed = new Set(), scratch = document.createElement('canvas').getContext('2d');
function warm(list){               // build this wave's sprite frames up front so nothing stutters mid-fight
  for (const t of new Set(list.map(q => q.t))) for (const id of ZSTAT[t].armor ? [t, t+'_bare'] : [t]){
    if (warmed.has(id)) continue; warmed.add(id);
    for (let v = 0; v < 3; v++) for (let f = 0; f < 10; f++){ Art.zombie(scratch, id, v, 'walk', f/10, 0, 0, 1, false); Art.zombie(scratch, id, v, 'attack', f/10, 0, 0, 1, false); }
  }
}
let radioT = 0;
const NAMES = {mara:'Mara · dispatch', boone:'Boone · armory', ilyas:'Ilyas · engineer', hero:'Anchor'};
function radio(who, text, secs){
  radioT = secs; const r = $('radio'); r.innerHTML = '';
  r.append(portraitCanvas(who, 64), Object.assign(document.createElement('div'), {innerHTML:`<b>${NAMES[who]}</b>${text}`}));
  r.style.display = 'flex';
}
function portraitCanvas(who, size){
  const c = document.createElement('canvas'); c.className = 'ic'; c.width = c.height = size * 2; c.style.width = c.style.height = size + 'px';
  const x = c.getContext('2d'); x.scale(2,2); Art.portrait(x, who === 'hero' ? 'hero' + look : who, 0, 0, size, 0); return c;
}
function iconCanvas(id, w, h, mk){
  const c = document.createElement('canvas'); c.className = 'ic'; c.width = w*2; c.height = h*2;
  const x = c.getContext('2d'); x.scale(2,2); Art.weaponIcon(x, id, w/2, h/2, w*.9, mk); return c;
}

/* ---------- combat ---------- */
const speedScale = n => Math.min(2.1, 1 + (n-1) * .085);
const hpScale = n => (1 + (n-1) * .45 + Math.max(0, n-3) ** 2 * .3) * Math.pow(1.3, Math.max(0, n-4));
function spawnZ(t, x, z){
  const st = ZSTAT[t], boss = !!st.name, hp = st.hp * (boss ? 1 + Math.max(0,run.wave-5)*.3 : hpScale(run.wave));
  const z_ = {t, x: x ?? rnd(-1,1) * Math.min(.88, .46 + run.wave*.12), z: z ?? (boss ? 1.05 : rnd(1.05,1.2)), hp, max:hp, st, boss, v: Math.random()*6|0, ph: Math.random(), flash:0, atk:0, die:-1, spit:rnd(1,2.5), sp: st.sp * rnd(.85,1.15) * (boss ? 1 + Math.min(.3,(run.wave-5)*.03) : speedScale(run.wave)), armor: !!st.armor};
  W_.zs.push(z_);
  if (st.armor && !W_.armorSeen){ W_.armorSeen = true; warn('ARMORED! BOMB IT'); radio('boone', "That plate eats bullets. Grenade or airstrike it open, then shoot.", 5); }
  if (boss){ radio('hero', pick(HERO_LINES.boss), 3); W_.shake = 14; tone(70,.9,'sawtooth',.14,35); }
}
const squadShown = () => Math.min(run.squad, 12);
function slots(){
  const n = squadShown();
  const pos = [[0,-.045],[-.13,-.055],[.13,-.055],[-.26,-.047],[.26,-.047],[-.065,-.085],[.065,-.085],[-.195,-.085],[.195,-.085],[-.325,-.082],[.325,-.082],[0,-.1]];
  return pos.slice(0, n);
}
function fire(dt){
  const w = WEAPONS[run.gun], mk = run.guns[run.gun], sl = slots();
  const power = run.squad / sl.length;
  const boost = Math.pow(power, .45);      // hidden reinforcements add damage, not bullets
  const rate = w.rate * run.rate * (1 + (mk-1)*.12);
  sl.forEach((p, i) => {
    let c = W_.cool[i] ?? Math.random() / rate;
    c -= dt;
    if (c <= 0){
      c += 1 / rate;
      const x = clamp(W_.x + p[0], -1, 1);
      for (let k = 0; k < w.n; k++){
        const ang = w.n > 2 ? (k/(w.n-1) - .5) * w.spread + rnd(-.03,.03) : rnd(-w.spread, w.spread);
        W_.bullets.push({x, z: p[1] + .06, vx: ang * 1.3, vz: run.gun === 'rocket' ? 1.1 : run.gun === 'flamer' ? .9 : 2.1,
          dmg: w.dmg * run.dmg * (1 + (mk-1)*.35) * boost, pierce: w.pierce + (w.splash ? 0 : run.pierce), hit: null, w: run.gun, end: w.range || 1.25});
      }
      if (i === 0) W_.recoil = 1;
      if (time - lastShot > .07){ lastShot = time; run.gun === 'rocket' ? tone(160,.25,'sawtooth',.07) : run.gun === 'flamer' ? tone(90,.1,'sawtooth',.025) : tone(rnd(300,380),.05,'square',.025,80); }
    }
    W_.cool[i] = c;
  });
}
const art = z => z.st.armor && !z.armor ? z.t + '_bare' : z.t;
function crack(z){
  z.armor = false; z.flash = .25; float(z.x, z.z, 'ARMOR BROKEN', '#ffd36b'); W_.shake = Math.max(W_.shake, 10);
  for (let i = 0; i < 18 && W_.gibs.length < 160; i++) W_.gibs.push({x:z.x, z:z.z, h:rnd(30,100), vx:rnd(-.6,.6), vh:rnd(60,230), t:rnd(.5,.9), c:pick(['#aab6c2','#5d6873','#c9a23a'])});
  tone(1100,.3,'square',.09,200);
}
function hurt(z, dmg){
  if (z.die >= 0) return;
  if (z.armor){                      // bullets, fire and rockets glance off
    if (Math.random() < .25 && W_.gibs.length < 160) W_.gibs.push({x:z.x + rnd(-.08,.08), z:z.z, h:rnd(30,80), vx:rnd(-.4,.4), vh:rnd(40,140), t:.25, c:'#fff3b0'});
    return;
  }
  if (run.crit && Math.random() < run.crit) dmg *= 3;
  z.hp -= dmg; z.flash = .06;
  if (z.hp <= 0){
    z.die = 0; run.kills++; const got = z.st.scrap * run.greed * (run.wave > 4 ? .65 : 1); W_.frac += got; run.scrap += Math.floor(W_.frac); W_.frac %= 1;
    gore(z.x, z.z, z.boss ? 40 : 7);
    W_.decals.push({x:z.x, z:z.z, r: z.boss ? 46 : rnd(10,20), a:1});
    if (z.boss || Math.random() < .12) float(z.x, z.z, '+'+Math.ceil(got), '#ffd36b');
    if (z.t === 'bloater') blast(z.x, z.z, .34, 160 * hpScale(run.wave), '#9be23a');
    if (Math.random() < .25) tone(rnd(90,140),.14,'sawtooth',.04);
  }
}
function blast(x, z, r, dmg, col = '#ffae3a', breaker){
  W_.fx.push({k:'boom', x, z, r, t:0, col}); W_.shake = Math.max(W_.shake, 8); tone(90,.35,'sawtooth',.13,30);
  for (const q of W_.zs) if (q.die < 0 && Math.hypot(q.x - x, (q.z - z) * 2.2) < r + (q.st.armor ? .08 : 0)){ if (breaker && q.armor) crack(q); hurt(q, dmg); }
}
function gore(x, z, n){ for (let i = 0; i < n && W_.gibs.length < 160; i++) W_.gibs.push({x, z, h:rnd(15,45), vx:rnd(-.35,.35), vh:rnd(40,200), t:rnd(.4,.8), c: pick(['#7fbf3a','#4f8a2a','#8a2b34','#a9d65a'])}); }
function float(x, z, s, col){ W_.fx.push({k:'txt', x, z, s, col, t:0}); }

function warn(t){ const e = $('warn'); e.textContent = t; e.style.display = 'block'; W_.warnT = 2.2; tone(220,.6,'sawtooth',.1,110); }
function spawnItems(i){
  const n = run.wave, side = Math.random() < .5 ? -.52 : .52;
  const gate = (x, forceGood) => {
    const kind = Math.random() < .68 ? 'squad' : pick(['rate','dmg']);
    const v = kind === 'squad' ? (forceGood ? 1 + (Math.random()*3|0) : -(4 + (Math.random()*(4+n)|0))) : (forceGood ? 8 : -10);
    return {k:'gate', x, z:1.1, kind, v, acc:0, w:.44};
  };
  if (i % 2 === 0){ const good = Math.random() < .5; W_.objs.push(gate(-.5, good), gate(.5, !good)); return; }
  const locked = WIDS.filter(id => !run.guns[id]);
  const r = Math.random();
  const kind = r < .4 ? 'weapon' : r < .75 ? 'squad' : 'repair';
  const gun = locked.length ? locked[Math.random() * Math.min(2, locked.length) | 0] : pick(WIDS.slice(1));
  const hp = Math.round((90 + n * n * 14 + n * 70) * (kind === 'weapon' ? 1.4 : 1));
  W_.objs.push({k:'crate', kind, gun, x:side, z:1.1, hp, max:hp, w:.18});
  if (n >= 2) W_.objs.push({k:'barrel', x: rnd(-.8,.8), z:1.18, hp:30 + n*8, w:.11});
}
function takeCrate(o){
  if (o.kind === 'weapon'){
    const had = run.guns[o.gun]; run.guns[o.gun] = Math.min(3, (had || 0) + 1); run.gun = o.gun; syncGuns();
    float(o.x, o.z, had ? `${WEAPONS[o.gun].name} Mk ${run.guns[o.gun]}` : WEAPONS[o.gun].name + '!', '#7fe0c3');
  } else if (o.kind === 'squad'){ run.squad = Math.min(36, run.squad + 3); float(o.x, o.z, '+3 soldiers', '#7fe0c3'); }
  else { run.wall = Math.min(run.wallMax, run.wall + run.wallMax*.35); float(o.x, o.z, 'Barricade repaired', '#7fe0c3'); }
  gore(o.x, o.z, 0); tone(520,.2,'triangle',.1,900);
}
function shatter(o){                 // maxed gate: pay out at once and stop blocking shots
  o.dead = true; passGate(o, o.z);
  for (let i = 0; i < 28 && W_.gibs.length < 160; i++) W_.gibs.push({x:o.x + rnd(-.2,.2), z:o.z, h:rnd(5,95), vx:rnd(-.6,.6), vh:rnd(30,230), t:rnd(.5,.95), c:pick(['#8fe6ff','#d9f6ff','#2ab8ff'])});
  tone(1400,.28,'triangle',.1,300); W_.shake = Math.max(W_.shake, 4);
}
function passGate(o, at = 0){
  if (o.kind === 'squad'){ run.squad = clamp(run.squad + o.v, 1, 36); float(o.x, at, (o.v >= 0 ? '+' : '') + o.v + ' soldiers', o.v >= 0 ? '#7fe0c3' : '#ff6a6a'); }
  else { const m = 1 + o.v/100; run[o.kind] *= m; float(o.x, at, `${o.v>=0?'+':''}${o.v}% ${o.kind==='rate'?'fire rate':'damage'}`, o.v >= 0 ? '#7fe0c3' : '#ff6a6a'); }
  tone(o.v >= 0 ? 660 : 180, .22, 'triangle', .1, o.v >= 0 ? 990 : 90);
}

function throwNade(){
  if (mode !== 'play' || run.nades < 1) return; run.nades--;
  // aim at the thickest cluster
  let bz = .35, bx = W_.x, top = 0;
  for (const a of W_.zs){ if (a.die >= 0) continue; let s = 0; for (const b of W_.zs) if (b.die < 0 && Math.hypot(a.x-b.x,(a.z-b.z)*2.2) < .35) s += b.armor ? 40 * (1.2 - b.z) : b.boss ? 8 : 1; if (s > top){ top = s; bx = a.x; bz = a.z - .02; } }
  W_.nades.push({x0:W_.x, x:bx, z:Math.max(0, bz), t:0}); hud();
}
function airstrike(){
  if (mode !== 'play' || W_.air < 1) return; W_.air--;
  radio('mara', 'Gunship inbound. Heads down!', 2.5);
  for (let i = 0; i < 9; i++) W_.nades.push({x0:rnd(-.9,.9), x:(i%3-1)*.6 + rnd(-.15,.15), z:.12 + (i/3|0)*.3, t:-i*.11, air:true});
    for (const a of W_.zs) if (a.armor && a.die < 0) W_.nades.push({x0:a.x, x:a.x, z:Math.max(0, a.z - a.sp*.6), t:-.2, air:true});
  hud();
}

function update(dt){
  const w = W_; w.t += dt; time += dt;
  if (radioT > 0 && (radioT -= dt) <= 0) $('radio').style.display = 'none';
  const dx = w.tx - w.x, step = clamp(dx, -2.6*dt, 2.6*dt); w.x += step; w.move = clamp(dx*8, -1, 1);
  w.recoil = Math.max(0, w.recoil - dt*9);
  while (w.queue.length && w.queue[0].at <= w.t) spawnZ(w.queue.shift().t);
  while (w.items.length && w.items[0].at <= w.t) spawnItems(w.items.shift().i);
  fire(dt);
  if (w.surges.length && w.surges[0].at <= w.t){ const q = w.surges.shift(); warn(q.name); }
  if (w.warnT > 0 && (w.warnT -= dt) <= 0) $('warn').style.display = 'none';
  if (run.nades < 2){ w.regen += dt; if (w.regen >= 14){ w.regen = 0; run.nades++; float(w.x, 0, '+1 grenade', '#ffd36b'); } }
  const screamers = w.zs.filter(z => z.t === 'screamer' && z.die < 0 && z.z < 1);

  for (const b of w.bullets){
    b.z += b.vz * dt; b.x += b.vx * dt;
    if (b.z > b.end || Math.abs(b.x) > 1.15){ b.dead = true; if (WEAPONS[b.w].splash) blast(b.x, b.z, .25, b.dmg*.7); continue; }
    for (const o of w.objs){
      if (o.dead || Math.abs(o.z - b.z) > .045 || Math.abs(o.x - b.x) > o.w) continue;
      if (o.k === 'gate'){
        o.acc += b.dmg / (26 + run.wave*16);
        const cap = o.kind === 'squad' ? 3 : 15;
        while (o.acc >= 1 && o.v < cap){ o.acc--; o.v++; }
        o.pop = .08;
        if (o.v >= cap) shatter(o);
      } else { o.hp -= b.dmg; o.pop = .08; if (o.hp <= 0){ o.dead = true; o.k === 'barrel' ? blast(o.x, o.z, .38, 120 * hpScale(run.wave)) : takeCrate(o); } }
      b.dead = true; break;
    }
    if (b.dead) continue;
    for (const z of w.zs){
      if (z.die >= 0 || b.hit?.has(z)) continue;
      const rad = Art.ZOMBIES[art(z)].r / 195 + .025;
      if (Math.abs(z.x - b.x) < rad && Math.abs(z.z - b.z) < (z.boss ? .07 : .04)){
        const s = WEAPONS[b.w].splash;
        if (s){ hurt(z, b.dmg); blast(z.x, z.z, s * (1 + .1*(run.guns[b.w]-1)), b.dmg*.7); b.dead = true; }
        else { hurt(z, b.dmg); if (z.armor){ b.dead = true; break; } if (!z.boss && !z.st.armor) z.z += .004; (b.hit ||= new Set()).add(z); if (b.pierce-- <= 0) b.dead = true; }
        break;
      }
    }
  }
  w.bullets = w.bullets.filter(b => !b.dead);

  for (const z of w.zs){
    z.flash = Math.max(0, z.flash - dt);
    if (z.die >= 0){ z.die += dt * (z.boss ? .7 : 2.2); continue; }
    const stopAt = z.t === 'spitter' ? .3 : .02;
    if (z.z > stopAt){
      const rage = screamers.length && z.t !== 'screamer' && !z.boss && screamers.some(q => Math.hypot(q.x-z.x, q.z-z.z) < .4) ? 1.6 : 1;
      z.z -= z.sp * rage * dt; z.ph += dt * rage * (z.t === 'runner' || z.t === 'hound' ? 2.4 : z.boss ? .7 : 1.15); z.atk = 0;
      if (z.boss || z.z < .3){ const d = w.x - z.x; if (z.boss) z.x += clamp(d, -.05*dt, .05*dt); }
    } else if (z.t === 'spitter'){
      z.atk = 1; z.ph += dt * .8; z.spit -= dt;
      if (z.spit <= 0){ z.spit = 2.4; w.spits.push({x:z.x, z:z.z, t:0, dmg:z.st.dps*1.5}); }
    } else {
      z.atk = 1; z.ph += dt * 1.4; run.wall -= z.st.dps * dt * (1 + (run.wave-1)*.3);
      if (run.thorns) hurt(z, run.thorns * dt);
      if (z.boss) w.shake = Math.max(w.shake, 3);
      if (run.wall <= 0){ // breach: the wall is gone, the dead take soldiers
        run.wall = 0; z.bite = (z.bite || 0) + dt;
        if (z.bite > (z.boss ? .35 : 1.1)){ z.bite = 0; run.squad = Math.max(0, run.squad-1); w.shake = 10; tone(200,.3,'sawtooth',.1,60); }
      }
    }
  }
  w.zs = w.zs.filter(z => z.die < 1);

  for (const s of w.spits){ s.t += dt * 1.6; if (s.t >= 1){ run.wall = Math.max(0, run.wall - s.dmg); if (run.wall <= 0){ run.squad = Math.max(0, run.squad-1); } gore(s.x, 0, 4); } }
  w.spits = w.spits.filter(s => s.t < 1);
  for (const n of w.nades){ n.t += dt * 1.8; if (n.t >= 1) blast(n.x, n.z, (n.air ? .36 : .4) * run.blast, (n.air ? 220 : 180) * hpScale(run.wave) * run.dmg, '#ffae3a', true); }
  w.nades = w.nades.filter(n => n.t < 1);

  for (const o of w.objs){
    o.z -= (o.k === 'gate' ? .095 : .07) * dt; o.pop = Math.max(0, (o.pop||0) - dt);
    if (o.z <= 0 && !o.dead){
      o.dead = true;
      if (o.k === 'gate'){ if (Math.abs(w.x - o.x) < o.w + .04) passGate(o); }
      else if (o.k === 'crate') float(o.x, 0, 'Crate lost', '#ff9a6a');
      else blast(o.x, .02, .2, 60);
    }
  }
  w.objs = w.objs.filter(o => !o.dead);
  for (const p of w.gibs){ p.t -= dt; p.x += p.vx*dt; p.h += p.vh*dt; p.vh -= 420*dt; if (p.h < 0){ p.h = 0; p.vx *= .8; p.vh = 0; } }
  w.gibs = w.gibs.filter(p => p.t > 0);
  for (const d of w.decals) d.a -= dt / 9;
  w.decals = w.decals.filter(d => d.a > 0);
  for (const f of w.fx) f.t += dt;
  w.fx = w.fx.filter(f => f.t < (f.k === 'boom' ? .45 : 1.3));
  w.shake = Math.max(0, w.shake - dt*30);
  hud();

  if (run.squad <= 0) return lose();
  if (!w.queue.length && !w.zs.length){ w.done += dt; if (w.done > 1.4) waveClear(); }
}

/* ---------- draw ---------- */
function drawGate(o, textOnly){
  const s = S(o.z), x = PX(o.x,o.z), y = PY(o.z), wd = o.w*195*s*2 - 6*s, h = 100*s, good = o.v >= 0;
  g.save(); if (!textOnly){ g.fillStyle = good ? 'rgba(40,190,255,.38)' : 'rgba(255,55,70,.4)'; g.fillRect(x-wd/2, y-h, wd, h);
  g.strokeStyle = good ? '#8fe6ff' : '#ff8088'; g.lineWidth = (o.pop ? 7 : 4)*s; g.strokeRect(x-wd/2, y-h, wd, h); }
  g.fillStyle = '#fff'; g.strokeStyle = '#06121c'; g.lineWidth = 6*s; g.textAlign = 'center';
  g.font = `${46*s}px "Black Ops One", Impact`; const t = (good?'+':'') + o.v + (o.kind==='squad'?'':'%');
  g.strokeText(t, x, y-h*.42); g.fillText(t, x, y-h*.42);
  g.font = `700 ${24*s}px "Barlow Condensed"`; const l = o.kind === 'squad' ? 'SOLDIERS' : o.kind === 'rate' ? 'FIRE RATE' : 'DAMAGE';
  g.strokeText(l, x, y-h*.14); g.fillText(l, x, y-h*.14); g.restore();
}
function label(x, y, t, s, col = '#fff'){ g.font = `${s}px "Black Ops One", Impact`; g.textAlign = 'center'; g.lineWidth = s*.22; g.strokeStyle = '#08121a'; g.lineJoin = 'round'; g.strokeText(t, x, y); g.fillStyle = col; g.fillText(t, x, y); }

function draw(){
  g.drawImage(bg, 0, 0, W, H);
  if (xmas) Xmas.ambient(g, geom(), time);
  if (!W_ || mode === 'title'){ drawAttract(); if (xmas) Xmas.weather(g, geom(), time); return; }
  const w = W_;
  g.save();
  if (w.shake) g.translate(rnd(-1,1)*w.shake*.5, rnd(-1,1)*w.shake*.5);
  for (const d of w.decals){ const s = S(d.z); g.fillStyle = `rgba(70,120,40,${d.a*.55})`; g.beginPath(); g.ellipse(PX(d.x,d.z), PY(d.z), d.r*s*1.3, d.r*s*.45, 0, 0, 7); g.fill(); }

  const things = [...w.zs.map(z => ({z:z.z, a:z})), ...w.objs.map(o => ({z:o.z, o}))].sort((a,b) => b.z - a.z);
  for (const it of things){
    if (it.o){
      const o = it.o, s = S(o.z), x = PX(o.x,o.z), y = PY(o.z);
      if (o.k === 'gate') drawGate(o);
      else if (o.k === 'barrel') Art.barrel(g, x, y, s*(o.pop?1.1:1.05));
      else {
        Art.crate(g, x, y, s*(o.pop?1.4:1.3), o.kind);
        label(x, y - 78*s, String(Math.max(0, Math.ceil(o.hp))), 26*s);
        if (o.kind === 'weapon') Art.weaponIcon(g, o.gun, x, y - 122*s, 76*s, Math.min(3,(run.guns[o.gun]||0)+1));
      }
    } else {
      const z = it.a, s = S(z.z);
      Art.zombie(g, art(z), z.v, z.die >= 0 ? 'die' : z.atk ? 'attack' : 'walk', z.die >= 0 ? Math.min(.999,z.die) : z.ph, PX(z.x,z.z), PY(z.z), s*1.34, z.flash > 0);
      if (z.die < 0 && z.armor) label(PX(z.x,z.z), PY(z.z) - Art.ZOMBIES[z.t].h*s*1.34 - 6, 'ARMOR', Math.max(11, 20*s), '#cfe0ee');
      if (z.die < 0 && !z.armor && !z.boss && z.hp < z.max && z.max > 80){ const y = PY(z.z) - Art.ZOMBIES[art(z)].h*s*1.34, bw = 34*s; g.fillStyle = '#200'; g.fillRect(PX(z.x,z.z)-bw/2, y, bw, 4*s); g.fillStyle = '#f0556a'; g.fillRect(PX(z.x,z.z)-bw/2, y, bw*z.hp/z.max, 4*s); }
    }
  }
  for (const o of w.objs) if (o.k === 'gate') drawGate(o, true);
  Art.barricade(g, W/2, PY(0)+6, 195*2.06, run.wall / run.wallMax, time);

  g.save(); g.globalCompositeOperation = 'lighter'; g.lineCap = 'round';
  for (const b of w.bullets){
    const s = S(b.z), x = PX(b.x,b.z), y = PY(b.z) - 52*s;
    if (b.w === 'flamer'){ const r = (6 + b.z*45)*s; g.fillStyle = `rgba(255,${120+rnd(0,80)|0},30,.4)`; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
    else if (b.w === 'rocket'){ g.fillStyle = '#ffdd88'; g.beginPath(); g.arc(x, y, 7*s, 0, 7); g.fill(); g.fillStyle = 'rgba(255,100,40,.45)'; g.beginPath(); g.arc(x, y+12*s, 11*s, 0, 7); g.fill(); }
    else { const s2 = S(b.z - .045); g.strokeStyle = WEAPONS[b.w].col; g.lineWidth = (b.w==='rifle'?4.5:3)*s; g.beginPath(); g.moveTo(x, y); g.lineTo(PX(b.x - b.vx*.02, b.z-.045), PY(b.z-.045) - 52*s2); g.stroke(); }
  }
  g.restore();

  const sl = slots().map((p,i) => ({p,i})).sort((a,b) => b.p[1] - a.p[1]);
  for (const {p,i} of sl){
    const x = clamp(w.x + p[0], -1, 1), s = S(p[1]);
    Art.soldier(g, PX(x,p[1]), PY(p[1]), s*(i===0?.98:.8), {look, hero:i===0, weapon:run.gun, time: time + i*.37, moving:w.move, recoil: Math.max(0, (w.cool[i]||0) * WEAPONS[run.gun].rate*run.rate - .6) * 2.5, variant:i});
    if (w.recoil > .5 && i % 3 === 0 && run.gun !== 'flamer'){ const m = Art.muzzle(run.gun), k = s*(i===0?.98:.8); g.save(); g.globalCompositeOperation='lighter'; g.fillStyle='rgba(255,210,100,.8)'; g.beginPath(); g.ellipse(PX(x,p[1])+m.x*k, PY(p[1])+m.y*k, 7*k, 12*k, 0, 0, 7); g.fill(); g.restore(); }
  }
  label(PX(w.x,-.045), PY(-.045) - 90, String(run.squad), 20, '#7fe0c3');

  for (const s of w.spits){ const z = s.z * (1 - s.t), k = S(z); g.fillStyle = '#a6e83a'; g.beginPath(); g.arc(PX(s.x,z), PY(z) - (50 + Math.sin(s.t*Math.PI)*70)*k, 8*k, 0, 7); g.fill(); }
  for (const n of w.nades){ if (n.t < 0) continue; const x = n.x0 + (n.x-n.x0)*n.t, z = n.air ? n.z : n.z*n.t, k = S(z); const lift = n.air ? (1-n.t)*420 : Math.sin(n.t*Math.PI)*130; g.fillStyle = n.air ? '#ffb347' : '#8fae5a'; g.beginPath(); g.arc(PX(n.air?n.x:x,z), PY(z) - lift*k, 7*k, 0, 7); g.fill(); }
  for (const p of w.gibs){ const k = S(p.z); g.fillStyle = p.c; g.fillRect(PX(p.x,p.z)-3*k, PY(p.z)-p.h*k-3*k, 6*k, 6*k); }
  for (const f of w.fx){
    const k = S(f.z), x = PX(f.x,f.z), y = PY(f.z);
    if (f.k === 'boom'){ const p = f.t/.45; g.save(); g.globalAlpha = 1-p; g.globalCompositeOperation = 'lighter'; const r = f.r*195*k*(.4 + p*.8); const gr = g.createRadialGradient(x, y-20*k, 1, x, y-20*k, r); gr.addColorStop(0,'#fff6c8'); gr.addColorStop(.4,f.col); gr.addColorStop(1,'rgba(120,40,10,0)'); g.fillStyle = gr; g.beginPath(); g.arc(x, y-20*k, r, 0, 7); g.fill(); g.restore(); }
    else { g.globalAlpha = clamp((1.3 - f.t)*2, 0, 1); label(clamp(x, 80, W-80), y - 70*k - f.t*36, f.s, 19, f.col); g.globalAlpha = 1; }
  }
  g.restore();
  if (xmas) Xmas.weather(g, geom(), time);
}
let attract = [];
function drawAttract(){
  if (!attract.length) for (let i = 0; i < 16; i++) attract.push({t: pick(['walker','walker','walker','runner','armored','brute','spitter','bloater']), x: rnd(-.85,.85), z: rnd(.05,1.1), v:i, ph:Math.random()});
  for (const a of attract.sort((p,q) => q.z - p.z)){ a.z -= .0006; a.ph += .016; if (a.z < .05) a.z = 1.15; Art.zombie(g, a.t, a.v, 'walk', a.ph, PX(a.x,a.z), PY(a.z), S(a.z)*1.34, false); }
  Art.barricade(g, W/2, PY(0)+6, 195*2.06, 1, time);
  Art.soldier(g, W/2, PY(-.05), 1.3, {look, hero:true, weapon:'rifle', time, moving:0, recoil:0, variant:0});
}

/* ---------- UI ---------- */
function show(id){ for (const l of document.querySelectorAll('.layer')) l.classList.toggle('on', l.id === id); }
let hudKey = '';
function hud(){
  const boss = W_.zs.find(z => z.boss && z.die < 0);
  $('boss').style.display = boss ? 'block' : 'none';
  if (boss){ $('bn').textContent = boss.st.name; $('bb').style.width = 100*boss.hp/boss.max + '%'; }
  const wall = Math.ceil(run.wall);
  $('bar').style.transform = `scaleX(${run.wall/run.wallMax})`;
  const k = [run.wave, run.squad, run.scrap, wall, run.nades, W_.air].join();
  if (k === hudKey) return; hudKey = k;
  $('wv').textContent = 'Wave ' + run.wave; $('sq').textContent = '👤 ' + run.squad; $('sc').textContent = '⚙ ' + run.scrap;
  $('bt').textContent = wall > 0 ? 'WALL ' + wall : 'BREACHED';
  $('bNade').textContent = `💣 Grenade ${run.nades}`; $('bNade').disabled = !run.nades;
  $('bAir').textContent = `✈ Airstrike ${W_.air}`; $('bAir').disabled = !W_.air;
}
function syncGuns(){
  const box = $('guns'); box.innerHTML = '';
  for (const id of WIDS) if (run.guns[id]){
    const b = document.createElement('button'); b.setAttribute('aria-label', WEAPONS[id].name); b.append(iconCanvas(id, 50, 34, run.guns[id]));
    b.className = id === run.gun ? 'sel' : ''; b.onclick = () => { run.gun = id; W_.cool = []; tone(420,.06,'triangle',.08); syncGuns(); };
    box.append(b);
  }
}

let offered = [], chosen = null;
function waveClear(){
  mode = 'shop';
  const bonus = 20 + run.wave * 5; run.scrap += bonus;
  const cleared = run.wave; run.wave++;
  if (cleared > best){ best = cleared; store.set('best', best); }
  offered = [...PERKS].sort(() => Math.random() - .5).slice(0, 3); chosen = null;
  if (cleared === 10){ $('eh').textContent = 'SUNRISE'; $('ep').textContent = `The ferry is away. Anchor, you held Ashford Bridge all night with ${run.squad} standing and ${run.kills} dead put down for good.`; $('eA').textContent = 'Keep going (endless)'; $('eA').onclick = openShop; show('end'); return; }
  $('sh').textContent = `WAVE ${cleared} HELD  +${bonus} ⚙`;
  openShop();
}
function openShop(){
  mode = 'shop'; if (run.wave === 11) $('sh').textContent = 'ENDLESS NIGHT';
  const ss = $('ss'); ss.innerHTML = ''; const [hr, who] = NIGHT[(run.wave-1)%10], line = nightLine(run.wave);
  const say = document.createElement('div'); say.className = 'say';
  say.append(portraitCanvas(who, 64), Object.assign(document.createElement('div'), {innerHTML: run.wave <= 10 ? `<b>${NAMES[who]} · next: ${hr}</b>${line}` : `<b>${NAMES.mara}</b>No more clock. Just you and them.`})); ss.append(say);
  store.set('shop', {run, perks: offered.map(p => p[0]), chosen});
  renderShop(); show('shop'); $('shop').scrollTop = 0;
}
function renderShop(){
  $('money').textContent = run.scrap;
  const P = $('perks'); P.innerHTML = '';
  for (const p of offered){
    const b = document.createElement('button'); b.className = 'card' + (chosen === p[0] ? ' sel' : ''); b.disabled = !!chosen && chosen !== p[0];
    b.innerHTML = `<span>${p[1]}<small>${p[2]}</small></span>`;
    b.onclick = () => { if (chosen) return; chosen = p[0]; p[3](run); tone(600,.15,'triangle',.1,900); store.set('shop', {run, perks: offered.map(q => q[0]), chosen}); renderShop(); };
    P.append(b);
  }
  const A = $('armory'); A.innerHTML = '';
  const row = (icon, name, sub, cost, fn, off) => {
    const d = document.createElement('div'); d.className = 'arm'; if (icon) d.append(icon);
    d.append(Object.assign(document.createElement('div'), {className:'t', innerHTML:`${name}<small>${sub}</small>`}));
    const b = document.createElement('button'); b.textContent = cost === null ? off : '⚙ ' + cost; b.disabled = cost === null || run.scrap < cost;
    b.onclick = () => { run.scrap -= cost; fn(); tone(520,.12,'square',.06,800); store.set('shop', {run, perks: offered.map(q => q[0]), chosen}); renderShop(); };
    d.append(b); A.append(d);
  };
  row(null, 'Recruit 3 soldiers', `Squad: ${run.squad}`, 60 + run.wave*18, () => run.squad = Math.min(36, run.squad + 3));
  row(null, 'Repair barricade', `${Math.ceil(run.wall)} / ${run.wallMax}`, run.wall < run.wallMax ? 30 + run.wave*5 : null, () => run.wall = run.wallMax, 'Full');
  row(null, '2 grenades', `Carrying ${run.nades}`, 45, () => run.nades += 2);
  for (const id of WIDS){
    const mk = run.guns[id] || 0, w = WEAPONS[id];
    const cost = mk >= 3 ? null : mk === 0 ? w.cost : Math.round((w.cost || 110) * (mk === 1 ? 1.1 : 2));
    row(iconCanvas(id, 92, 44, Math.max(1,mk)), w.name, mk === 0 ? 'Not owned' : `Mk ${mk}${mk < 3 ? ' → Mk '+(mk+1)+': +35% damage' : ''}`, cost, () => { run.guns[id] = mk+1; run.gun = id; }, 'MAX');
  }
}
function lose(){
  mode = 'end'; store.set('run', null); store.set('shop', null);
  $('eh').textContent = 'THE LINE BROKE'; $('ep').textContent = `Wave ${run.wave}. ${run.kills} zombies put down.`;
  const wv = run.wave, snap = waveStart;
  $('eA').textContent = 'Retry wave ' + wv; $('eA').onclick = () => { run = JSON.parse(snap); startWave(); }; show('end');
}
let waveStart = '';
const begin = () => { waveStart = JSON.stringify(run); hudKey = ''; store.set('shop', null); startWave(); };

function brief(){
  $('bh').textContent = 'The last crossing';
  const box = $('bs'); box.innerHTML = '';
  for (const [who, text] of [['mara',"The city's gone. Four hundred people are boarding the last ferry, and it can't leave before sunrise."],['ilyas',"One bridge leads to the dock. I welded a barricade across it. It needs someone behind it."],['hero',"Then it's got someone. Squad, on me."]]){
    const d = document.createElement('div'); d.className = 'say';
    d.append(portraitCanvas(who, 64), Object.assign(document.createElement('div'), {innerHTML:`<b>${NAMES[who]}</b>${text}`})); box.append(d);
  }
  mode = 'brief'; show('brief');
}
function title(){
  mode = 'title'; W_ = null; show('title');
  const saved = store.get('shop') || (store.get('run') && {run: store.get('run')});
  $('bCont').disabled = !saved;
  $('bCont').textContent = saved ? `Continue · wave ${saved.run.wave}` : 'Continue';
  $('best').textContent = best ? `Best: held wave ${best}` : '';
  const L = $('looks'); L.innerHTML = '';
  Art.LOOKS.forEach((l, i) => {
    const b = document.createElement('button'); b.className = 'look' + (i === look ? ' sel' : '');
    const c = document.createElement('canvas'); c.width = c.height = 144; const x = c.getContext('2d'); x.scale(2,2); Art.portrait(x, 'hero'+i, 0, 0, 72, 0);
    b.append(c, l.name); b.onclick = () => { look = i; store.set('look', i); title(); }; L.append(b);
  });
}

function setTheme(on){
  xmas = on; store.set('xmas', on); Art.setTheme(on ? 'xmas' : 'night'); warmed.clear(); paintBg();
  $('tXmas').classList.toggle('sel', on); $('tNight').classList.toggle('sel', !on);
}

/* field guide: live animation sheet */
const GUIDE = [['walker','Walker','Slow and many.'],['runner','Runner','Fast. Shotgun them.'],['armored','Riot walker','Tough. Rifle rounds pierce.'],['spitter','Spitter','Stops short and spits.'],['bloater','Bloater','Explodes. Use it.'],['brute','Brute','Wrecks barricades.'],['crawler','Crawler','Low swarms.'],['hound','Hound','Fastest of all.'],['screamer','Screamer','Speeds up others.'],['juggernaut','Juggernaut','Bomb the armor off.'],['ironclad','Ironclad','Bomb it, then shoot.'],['foreman','The Foreman','Boss, wave 5.'],['tollkeeper','The Tollkeeper','Boss, wave 10.']];
function drawGuide(){
  const c = $('bestc'), cw = 380, rowH = 132, ch = GUIDE.length*rowH + WIDS.length*56;
  if (c.width !== cw*2){ c.width = cw*2; c.height = ch*2; }
  const x = c.getContext('2d'); x.setTransform(2,0,0,2,0,0); x.clearRect(0,0,cw,ch);
  GUIDE.forEach(([t,n,d], i) => {
    const y = i*rowH, h = Art.ZOMBIES[t].h, big = h > 125 ? .6 : h > 100 ? .72 : 1.05;
    x.fillStyle = '#111b24'; x.fillRect(0, y+3, cw, rowH-6);
    Art.zombie(x, t, 0, 'walk', time*1.1, 52, y+rowH-14, big, false);
    const cyc = (time*.45 + i*.1) % 2;
    Art.zombie(x, t, 1, cyc < 1.2 ? 'attack' : 'die', cyc < 1.2 ? time*1.4 : (cyc-1.2)/.8, 148, y+rowH-14, big, false);
    x.fillStyle = '#ffc24a'; x.font = '18px "Black Ops One"'; x.textAlign = 'left'; x.fillText(n, 208, y+56);
    x.fillStyle = '#c3d2de'; x.font = '500 16px "Barlow Condensed"'; x.fillText(d, 208, y+80);
  });
  WIDS.forEach((id, i) => { const y = GUIDE.length*rowH + i*56; Art.weaponIcon(x, id, 80, y+28, 110, 3); x.fillStyle = '#ffc24a'; x.font = '18px "Black Ops One"'; x.fillText(WEAPONS[id].name, 170, y+34); });
}

/* ---------- input ---------- */
let drag = null;
cv.addEventListener('pointerdown', e => { if (mode !== 'play') return; drag = {px:e.clientX, x:W_.tx}; cv.setPointerCapture?.(e.pointerId); });
cv.addEventListener('pointermove', e => { if (drag && mode === 'play') W_.tx = clamp(drag.x + (e.clientX - drag.px) / (sf*170), -.86, .86); });
addEventListener('pointerup', () => drag = null); addEventListener('pointercancel', () => drag = null);
const keys = {};
addEventListener('keydown', e => { keys[e.key] = 1; if (mode === 'play'){ if (e.key === ' ') { e.preventDefault(); throwNade(); } if (e.key === 'e') airstrike(); const own = WIDS.filter(i => run.guns[i]); const n = +e.key; if (n && own[n-1]){ run.gun = own[n-1]; syncGuns(); } if (e.key === 'Escape') pause(); } });
addEventListener('keyup', e => keys[e.key] = 0);
const pause = () => { if (mode === 'play'){ mode = 'pause'; show('pause'); } };
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });

$('bNew').onclick = () => { audio(); run = newRun(); brief(); };
$('bCont').onclick = () => { audio(); const s = store.get('shop'); if (s){ run = s.run; offered = PERKS.filter(p => s.perks.includes(p[0])); chosen = s.chosen; $('sh').textContent = `WAVE ${run.wave-1} HELD`; openShop(); } else { run = store.get('run'); begin(); } };
$('bGo').onclick = () => { audio(); begin(); };
$('bNext').onclick = begin;
$('bBest').onclick = () => { mode = 'guide'; show('guide'); $('guide').scrollTop = 0; };
$('bBack').onclick = title;
$('tXmas').onclick = () => { setTheme(true); title(); }; $('tNight').onclick = () => { setTheme(false); title(); };
$('bNade').onclick = throwNade; $('bAir').onclick = airstrike; $('bPause').onclick = pause;
$('bRes').onclick = () => { mode = 'play'; show('hud'); };
$('bMute').onclick = () => { muted = !muted; $('bMute').textContent = 'Sound: ' + (muted ? 'off' : 'on'); };
$('bQuit').onclick = title; $('eB').onclick = title;

/* ---------- loop ---------- */
let last = performance.now();
function frame(now){
  const dt = Math.min(.04, (now - last)/1000); last = now;
  if (mode === 'play'){
    const k = (keys.ArrowRight || keys.d ? 1 : 0) - (keys.ArrowLeft || keys.a ? 1 : 0);
    if (k) W_.tx = clamp(W_.tx + k*1.8*dt, -.86, .86);
    update(dt);
  } else if (mode !== 'pause') time += dt;
  if (mode === 'guide') drawGuide(); else if (mode !== 'shop') draw();
  requestAnimationFrame(frame);
}
Art.init(); resize(); addEventListener('resize', resize); setTheme(store.get('xmas') ?? new Date().getMonth() === 11); title(); requestAnimationFrame(frame);

window.__t = {get run(){return run}, get w(){return W_}, get mode(){return mode}, update, draw, begin, newRun, set run(v){run=v}, throwNade, airstrike,
  buy(){ const b = [...document.querySelectorAll('#perks button')][0]; b && b.click(); for (let n = 0; n < 30; n++){ const btns = [...document.querySelectorAll('#armory .arm')].map(d => ({t:d.textContent, b:d.querySelector('button')})).filter(o => !o.b.disabled); const want = btns.find(o => run.wall < run.wallMax*.6 && o.t.startsWith('Repair')) || btns.find(o => /Mk|Not owned/.test(o.t) && !/Sidearm/.test(o.t)) || btns.find(o => o.t.startsWith('Recruit')); if (!want) break; want.b.click(); } }};
})();
