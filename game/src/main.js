// Ember Banner — an original turn-based tactics skirmish. Canvas only, no assets, no network.
// Click (or arrow keys + Enter) to select a unit: blue tiles are its move range, red tiles its
// attack range. Move, then attack; Space / the button ends your turn and the enemy force acts.
// Win by defeating every enemy; lose if your banner squad falls.
const cv = document.getElementById('game'), ctx = cv.getContext('2d');
const W = 1280, H = 720, COLS = 10, ROWS = 8, TILE = 76, GX = 36, GY = 64;
let scale = 1, ox = 0, oy = 0;
function resize() {
  cv.width = innerWidth * devicePixelRatio; cv.height = innerHeight * devicePixelRatio;
  scale = Math.min(cv.width / W, cv.height / H);
  ox = (cv.width - W * scale) / 2; oy = (cv.height - H * scale) / 2;
}
addEventListener('resize', resize); resize();
let seed = Number(new URLSearchParams(location.search).get('seed') || 11) >>> 0;
const rnd = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296;

// Terrain: . plain, F forest (cover, cost 2), H hill (range+1, cost 2), ~ river (blocked), B bridge
const MAP = [
  '..F....F..',
  '.F..HH..F.',
  '....~~....',
  '.F..~~.F..',
  '....BB....',
  '..F.~~....',
  '.H..~~..H.',
  '....F...F.',
];
const CLASSES = {
  Knight: { hp: 26, move: 4, range: 1, dmg: 9, hit: 90, spd: 5, col: '#e8b64a', glyph: 'K' },
  Archer: { hp: 17, move: 4, range: 3, dmg: 7, hit: 85, spd: 7, col: '#7ac74f', glyph: 'A' },
  Mage:   { hp: 15, move: 3, range: 2, dmg: 11, hit: 80, spd: 6, col: '#b07ae8', glyph: 'M' },
  Scout:  { hp: 19, move: 6, range: 1, dmg: 6, hit: 95, spd: 9, col: '#4ab8e8', glyph: 'S' },
  Brute:  { hp: 30, move: 3, range: 1, dmg: 10, hit: 82, spd: 4, col: '#c94a3a', glyph: 'B' },
  Raider: { hp: 18, move: 5, range: 1, dmg: 7, hit: 88, spd: 8, col: '#e87a4a', glyph: 'R' },
  Hexer:  { hp: 15, move: 3, range: 3, dmg: 8, hit: 82, spd: 6, col: '#8e4a7a', glyph: 'H' },
};
let uid = 0;
function unit(cls, side, x, y, name) {
  const c = CLASSES[cls];
  return { id: uid++, cls, side, x, y, name, hp: c.hp, max: c.hp, moved: false, acted: false, flash: 0 };
}
const S = {
  mode: 'title', turn: 1, phase: 'player', sel: null, cursor: { x: 1, y: 6 },
  hover: null, log: [], floats: [], t: 0, winner: null,
  units: [
    unit('Knight', 'player', 1, 6, 'Ser Bram'), unit('Archer', 'player', 0, 7, 'Wren'),
    unit('Mage', 'player', 2, 7, 'Odile'), unit('Scout', 'player', 3, 6, 'Pip'),
    unit('Brute', 'enemy', 8, 1, 'Ghor'), unit('Raider', 'enemy', 9, 2, 'Vex'),
    unit('Raider', 'enemy', 7, 0, 'Marr'), unit('Hexer', 'enemy', 9, 0, 'Sable'),
    unit('Brute', 'enemy', 6, 1, 'Ulf'),
  ],
};
const alive = side => S.units.filter(u => u.side === side && u.hp > 0);
const at = (x, y) => S.units.find(u => u.hp > 0 && u.x === x && u.y === y);
const terrain = (x, y) => MAP[y][x];
const cost = (x, y) => terrain(x, y) === '~' ? Infinity : 'FH'.includes(terrain(x, y)) ? 2 : 1;
function log(m) { S.log.unshift(m); S.log = S.log.slice(0, 7); document.getElementById('status').textContent = m; }

// Dijkstra move range for a unit.
function moveRange(u) {
  const dist = new Map([[u.x + ',' + u.y, 0]]), q = [[u.x, u.y, 0]];
  while (q.length) {
    const [x, y, d] = q.shift();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= COLS || ny >= ROWS) continue;
      const occ = at(nx, ny);
      if (occ && occ.side !== u.side) continue;
      const nd = d + cost(nx, ny);
      if (nd > CLASSES[u.cls].move) continue;
      const k = nx + ',' + ny;
      if (dist.get(k) === undefined || nd < dist.get(k)) { dist.set(k, nd); q.push([nx, ny, nd]); }
    }
  }
  for (const k of [...dist.keys()]) { const [x, y] = k.split(',').map(Number); if (at(x, y) && at(x, y) !== u) dist.delete(k); }
  return dist;
}
function attackTiles(u) {
  const r = CLASSES[u.cls].range + (terrain(u.x, u.y) === 'H' && CLASSES[u.cls].range > 1 ? 1 : 0);
  const out = [];
  for (let x = 0; x < COLS; x++) for (let y = 0; y < ROWS; y++) {
    const d = Math.abs(x - u.x) + Math.abs(y - u.y);
    if (d >= 1 && d <= r) out.push([x, y]);
  }
  return out;
}
function forecast(att, def) {
  let hit = CLASSES[att.cls].hit;
  if (terrain(def.x, def.y) === 'F') hit -= 20;
  if (terrain(att.x, att.y) === 'H') hit += 10;
  return { hit: Math.max(5, Math.min(100, hit)), dmg: CLASSES[att.cls].dmg };
}
function attack(att, def) {
  const f = forecast(att, def);
  att.acted = true; att.moved = true;
  if (rnd() * 100 < f.hit) {
    def.hp -= f.dmg; def.flash = 0.5;
    S.floats.push({ x: def.x, y: def.y, s: '-' + f.dmg, col: '#ff6a5a', life: 1.2 });
    log(`${att.name} hits ${def.name} for ${f.dmg}${def.hp <= 0 ? ' — defeated!' : ''}`);
  } else {
    S.floats.push({ x: def.x, y: def.y, s: 'MISS', col: '#dfe8ee', life: 1.2 });
    log(`${att.name} misses ${def.name} (${f.hit}% — ${terrain(def.x, def.y) === 'F' ? 'forest cover' : 'unlucky'})`);
  }
  checkEnd();
}
function checkEnd() {
  if (!alive('enemy').length) { S.winner = 'player'; S.mode = 'end'; log('Victory — the ford is yours!'); }
  else if (!alive('player').length) { S.winner = 'enemy'; S.mode = 'end'; log('Defeat — the banner falls.'); }
}
function endTurn() {
  if (S.mode !== 'play' || S.phase !== 'player') return;
  S.sel = null; S.phase = 'enemy';
  log(`— Enemy turn ${S.turn} —`);
  let delay = 350;
  for (const e of alive('enemy')) {
    setTimeout(() => { if (S.mode === 'play') enemyAct(e); }, delay);
    delay += 650;
  }
  setTimeout(() => {
    if (S.mode !== 'play') return;
    S.turn++; S.phase = 'player';
    for (const u of alive('player')) { u.moved = false; u.acted = false; }
    log(`— Your turn ${S.turn} —`);
  }, delay + 200);
}
function enemyAct(e) {
  if (e.hp <= 0) return;
  const targets = alive('player');
  if (!targets.length) return;
  // Move toward the weakest reachable target, attack if in range after moving.
  const range = moveRange(e);
  let best = null;
  for (const k of range.keys()) {
    const [x, y] = k.split(',').map(Number);
    const ghost = { ...e, x, y };
    for (const t of targets) {
      const d = Math.abs(x - t.x) + Math.abs(y - t.y);
      const r = CLASSES[e.cls].range;
      const score = (d <= r ? 1000 - t.hp : 0) - d * 4 - t.hp * 0.1;
      if (!best || score > best.score) best = { x, y, t, score, canHit: d <= r };
    }
  }
  if (best) { e.x = best.x; e.y = best.y; }
  const inRange = targets.filter(t => Math.abs(e.x - t.x) + Math.abs(e.y - t.y) <= CLASSES[e.cls].range)
    .sort((a, b) => a.hp - b.hp)[0];
  if (inRange) attack(e, inRange);
  else log(`${e.name} advances.`);
}
function clickTile(x, y) {
  if (S.mode === 'title') { S.mode = 'play'; log('Your turn 1 — select a unit.'); return; }
  if (S.mode !== 'play' || S.phase !== 'player') return;
  S.cursor = { x, y };
  const clicked = at(x, y);
  if (S.sel && !S.sel.acted && clicked && clicked.side === 'enemy' &&
      attackTiles(S.sel).some(([ax, ay]) => ax === x && ay === y)) {
    attack(S.sel, clicked); S.sel = null; return;
  }
  if (S.sel && !S.sel.moved && moveRange(S.sel).has(x + ',' + y) && !clicked) {
    S.sel.x = x; S.sel.y = y; S.sel.moved = true;
    log(`${S.sel.name} moves. ${attackTiles(S.sel).some(([ax, ay]) => at(ax, ay)?.side === 'enemy') ? 'Enemy in range — click to attack!' : 'No target in range.'}`);
    return;
  }
  if (clicked && clicked.side === 'player' && !clicked.acted) S.sel = clicked;
  else if (!clicked) S.sel = null;
}
cv.addEventListener('pointermove', e => {
  const x = (e.clientX * devicePixelRatio - ox) / scale, y = (e.clientY * devicePixelRatio - oy) / scale;
  const tx = Math.floor((x - GX) / TILE), ty = Math.floor((y - GY) / TILE);
  S.hover = tx >= 0 && ty >= 0 && tx < COLS && ty < ROWS ? { x: tx, y: ty } : null;
  S.mouse = { x, y };
});
cv.addEventListener('pointerdown', e => {
  const x = (e.clientX * devicePixelRatio - ox) / scale, y = (e.clientY * devicePixelRatio - oy) / scale;
  if (x > 850 && y > 640 && x < 1250 && y < 700) { endTurn(); return; }
  const tx = Math.floor((x - GX) / TILE), ty = Math.floor((y - GY) / TILE);
  if (tx >= 0 && ty >= 0 && tx < COLS && ty < ROWS) clickTile(tx, ty);
  else if (S.mode === 'title') clickTile(0, 0);
});
addEventListener('keydown', e => {
  if (S.mode === 'title' && (e.code === 'Space' || e.code === 'Enter')) { S.mode = 'play'; log('Your turn 1 — select a unit.'); return; }
  if (S.mode === 'end' && e.code === 'KeyR') location.search = '';
  if (e.code === 'Space') { e.preventDefault(); endTurn(); }
  const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.code];
  if (d) { e.preventDefault(); S.cursor.x = Math.max(0, Math.min(COLS - 1, S.cursor.x + d[0])); S.cursor.y = Math.max(0, Math.min(ROWS - 1, S.cursor.y + d[1])); }
  if (e.code === 'Enter') clickTile(S.cursor.x, S.cursor.y);
  if (e.code === 'Tab') {
    e.preventDefault();
    const ready = alive('player').filter(u => !u.acted);
    if (ready.length) { S.sel = ready[(ready.indexOf(S.sel) + 1) % ready.length]; S.cursor = { x: S.sel.x, y: S.sel.y }; }
  }
});

// ---------- drawing ----------
function rr2(x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }
function text(s, x, y, size, col, align = 'left', bold = false) {
  ctx.fillStyle = col; ctx.font = `${bold ? '700 ' : ''}${size}px Georgia, serif`;
  ctx.textAlign = align; ctx.fillText(s, x, y);
}
function drawTile(x, y) {
  const px = GX + x * TILE, py = GY + y * TILE, t = terrain(x, y);
  const base = { '.': (x + y) % 2 ? '#5d7a44' : '#66854c', F: '#47663a', H: '#8a7a52', '~': '#2e6b8e', B: '#9a7a52' }[t];
  ctx.fillStyle = base; ctx.fillRect(px, py, TILE, TILE);
  if (t === 'F') for (let i = 0; i < 3; i++) {
    const tx = px + 16 + i * 22, ty = py + 58 - (i % 2) * 14;
    ctx.fillStyle = '#2c4a2a'; ctx.beginPath();
    ctx.moveTo(tx, ty - 38); ctx.lineTo(tx - 13, ty); ctx.lineTo(tx + 13, ty); ctx.fill();
    ctx.fillStyle = '#5a4030'; ctx.fillRect(tx - 3, ty, 6, 8);
  }
  if (t === 'H') {
    ctx.fillStyle = '#a08a5e'; ctx.beginPath();
    ctx.moveTo(px + 8, py + 62); ctx.lineTo(px + 38, py + 16); ctx.lineTo(px + 68, py + 62); ctx.fill();
    ctx.fillStyle = '#e8e0cc'; ctx.beginPath();
    ctx.moveTo(px + 29, py + 29); ctx.lineTo(px + 38, py + 16); ctx.lineTo(px + 47, py + 29); ctx.fill();
  }
  if (t === '~') {
    ctx.strokeStyle = 'rgba(200,235,250,.55)'; ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      const wy = py + 18 + i * 20, off = Math.sin(S.t * 2 + x + i) * 5;
      ctx.beginPath(); ctx.moveTo(px + 8 + off, wy); ctx.lineTo(px + 34 + off, wy); ctx.stroke();
    }
  }
  if (t === 'B') { ctx.fillStyle = '#7a5c3a'; for (let i = 0; i < 4; i++) ctx.fillRect(px + 4, py + 6 + i * 18, TILE - 8, 12); }
  ctx.strokeStyle = 'rgba(20,30,18,.35)'; ctx.lineWidth = 1; ctx.strokeRect(px + 0.5, py + 0.5, TILE - 1, TILE - 1);
}
function drawUnit(u) {
  const px = GX + u.x * TILE + TILE / 2, py = GY + u.y * TILE + TILE / 2;
  const c = CLASSES[u.cls];
  ctx.fillStyle = 'rgba(0,0,0,.3)'; ctx.beginPath(); ctx.ellipse(px, py + 26, 24, 8, 0, 0, 7); ctx.fill();
  const done = u.side === 'player' && u.acted;
  ctx.globalAlpha = done ? 0.55 : 1;
  ctx.fillStyle = u.flash > 0 ? '#fff' : c.col;
  ctx.beginPath(); ctx.arc(px, py, 25, 0, 7); ctx.fill();
  ctx.lineWidth = 4; ctx.strokeStyle = u.side === 'player' ? '#ffe3ae' : '#3a1410'; ctx.stroke();
  // little banner / horns to tell sides apart at a glance
  if (u.side === 'player') {
    ctx.strokeStyle = '#5a4030'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(px + 18, py - 6); ctx.lineTo(px + 18, py - 40); ctx.stroke();
    ctx.fillStyle = '#c94a3a'; ctx.beginPath();
    ctx.moveTo(px + 18, py - 40); ctx.lineTo(px + 38, py - 33); ctx.lineTo(px + 18, py - 26); ctx.fill();
  } else {
    ctx.strokeStyle = '#e8e0cc'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(px - 20, py - 16, 9, 2.4, 5.2); ctx.stroke();
    ctx.beginPath(); ctx.arc(px + 20, py - 16, 9, -2.2, 0.7); ctx.stroke();
  }
  text(c.glyph, px, py + 9, 27, '#1c2416', 'center', true);
  ctx.globalAlpha = 1;
  // HP bar
  rr2(px - 27, py + 30, 54, 8, 4); ctx.fillStyle = 'rgba(10,16,10,.8)'; ctx.fill();
  rr2(px - 26, py + 31, 52 * Math.max(0, u.hp / u.max), 6, 3);
  ctx.fillStyle = u.hp / u.max > 0.4 ? '#7ac74f' : '#ff6a5a'; ctx.fill();
  text(String(Math.max(0, u.hp)), px, py + 52, 15, '#fff', 'center', true);
}
function draw() {
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = '#141a14'; ctx.fillRect(0, 0, cv.width, cv.height);
  ctx.setTransform(scale, 0, 0, scale, ox, oy);
  const bg = ctx.createLinearGradient(0, 0, 0, 720);
  bg.addColorStop(0, '#232f22'); bg.addColorStop(1, '#141a14');
  ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
  text('EMBER BANNER', GX, 44, 34, '#ffe3ae', 'left', true);
  text(`Turn ${S.turn} · ${S.phase === 'player' ? 'Your move' : 'Enemy moving…'} · Foes left: ${alive('enemy').length}`, 420, 44, 22, '#dfe8d8');
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) drawTile(x, y);
  // ranges of the selected unit
  if (S.sel && S.mode === 'play') {
    if (!S.sel.moved) for (const k of moveRange(S.sel).keys()) {
      const [x, y] = k.split(',').map(Number);
      ctx.fillStyle = 'rgba(74,160,255,.42)'; ctx.fillRect(GX + x * TILE + 3, GY + y * TILE + 3, TILE - 6, TILE - 6);
    }
    for (const [x, y] of attackTiles(S.sel)) {
      const foe = at(x, y)?.side === 'enemy';
      if (foe) {
        ctx.fillStyle = 'rgba(255,70,50,.55)';
        ctx.fillRect(GX + x * TILE + 3, GY + y * TILE + 3, TILE - 6, TILE - 6);
        ctx.strokeStyle = '#ffd94a'; ctx.lineWidth = 3;
        ctx.strokeRect(GX + x * TILE + 4, GY + y * TILE + 4, TILE - 8, TILE - 8);
      } else {
        ctx.strokeStyle = 'rgba(255,110,80,.65)'; ctx.lineWidth = 2;
        ctx.strokeRect(GX + x * TILE + 5, GY + y * TILE + 5, TILE - 10, TILE - 10);
      }
    }
    ctx.strokeStyle = '#ffd94a'; ctx.lineWidth = 4;
    ctx.strokeRect(GX + S.sel.x * TILE + 2, GY + S.sel.y * TILE + 2, TILE - 4, TILE - 4);
  }
  const cur = S.hover || S.cursor;
  ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = 2;
  ctx.strokeRect(GX + cur.x * TILE + 1, GY + cur.y * TILE + 1, TILE - 2, TILE - 2);
  for (const u of S.units) if (u.hp > 0) drawUnit(u);
  for (const f of S.floats) text(f.s, GX + f.x * TILE + TILE / 2, GY + f.y * TILE - 6 - (1.2 - f.life) * 26, 26, f.col, 'center', true);
  drawPanel(cur);
  if (S.mode === 'title') {
    ctx.fillStyle = 'rgba(12,18,12,.62)'; ctx.fillRect(0, 0, 830, 720);
    text('EMBER BANNER', 415, 240, 76, '#ffe3ae', 'center', true);
    text('Hold the ford. Defeat the raiding force.', 415, 292, 27, '#f7e8cf', 'center');
    text('Click a unit: blue = move, red = attack range', 415, 392, 24, '#dff4ff', 'center');
    text('Arrows + Enter work too · Tab cycles units · Space ends turn', 415, 430, 24, '#dff4ff', 'center');
    text('Forest gives cover · hills extend ranged reach', 415, 468, 24, '#dff4ff', 'center');
    text('Press Space to begin', 415, 552, 30, '#ffd94a', 'center', true);
  }
  if (S.mode === 'end') {
    ctx.fillStyle = 'rgba(12,18,12,.66)'; ctx.fillRect(0, 0, 830, 720);
    text(S.winner === 'player' ? 'VICTORY' : 'DEFEAT', 415, 260, 84, S.winner === 'player' ? '#ffd94a' : '#ff6a5a', 'center', true);
    text(S.winner === 'player' ? `The ford holds after ${S.turn} turns. The banner still flies.`
                               : `The banner fell on turn ${S.turn}.`, 415, 326, 27, '#f7e8cf', 'center');
    text(`Your squad standing: ${alive('player').length}/4 · Foes defeated: ${5 - alive('enemy').length}/5`, 415, 384, 25, '#dff4ff', 'center');
    text('Press R to fight again', 415, 470, 28, '#ffd94a', 'center', true);
  }
}
function drawPanel(cur) {
  const px = 830;
  ctx.fillStyle = '#1b261b'; ctx.fillRect(px, 0, 450, 720);
  ctx.fillStyle = '#c94a3a'; ctx.fillRect(px, 0, 5, 720);
  // turn order by speed
  text('TURN ORDER', px + 225, 44, 27, '#ffe3ae', 'center', true);
  const order = S.units.filter(u => u.hp > 0).sort((a, b) => CLASSES[b.cls].spd - CLASSES[a.cls].spd);
  let x = px + 26;
  for (const u of order) {
    ctx.fillStyle = CLASSES[u.cls].col; ctx.beginPath(); ctx.arc(x + 18, 84, 18, 0, 7); ctx.fill();
    ctx.lineWidth = 3; ctx.strokeStyle = u.side === 'player' ? '#ffe3ae' : '#3a1410'; ctx.stroke();
    text(CLASSES[u.cls].glyph, x + 18, 92, 19, '#1c2416', 'center', true);
    if (S.sel === u) { ctx.strokeStyle = '#ffd94a'; ctx.beginPath(); ctx.arc(x + 18, 84, 23, 0, 7); ctx.stroke(); }
    x += 44;
  }
  // selected / hovered unit card
  const focus = S.sel || at(cur.x, cur.y);
  let y = 140;
  if (focus) {
    const c = CLASSES[focus.cls];
    rr2(px + 24, y, 402, 150, 14); ctx.fillStyle = '#243324'; ctx.fill();
    ctx.fillStyle = c.col; ctx.beginPath(); ctx.arc(px + 66, y + 52, 30, 0, 7); ctx.fill();
    text(c.glyph, px + 66, y + 62, 30, '#1c2416', 'center', true);
    text(`${focus.name} · ${focus.cls}`, px + 112, y + 44, 26, '#fff3d6', 'left', true);
    text(focus.side === 'player' ? (focus.acted ? 'Done this turn' : focus.moved ? 'Moved — may attack' : 'Ready') : 'Enemy',
         px + 112, y + 74, 20, '#b8cfe0');
    text(`HP ${Math.max(0, focus.hp)}/${focus.max}   Move ${c.move}   Range ${c.range}   Dmg ${c.dmg}   Hit ${c.hit}%`,
         px + 36, y + 118, 21, '#dfe8d8');
    // damage preview vs hovered enemy
    const hov = S.hover && at(S.hover.x, S.hover.y);
    if (S.sel && hov && hov.side === 'enemy' && attackTiles(S.sel).some(([ax, ay]) => ax === hov.x && ay === hov.y)) {
      const f = forecast(S.sel, hov);
      text(`Attack ${hov.name}: ${f.dmg} dmg · ${f.hit}% hit${terrain(hov.x, hov.y) === 'F' ? ' (forest cover)' : ''}`,
           px + 36, y + 144, 20, '#ffd94a', 'left', true);
    }
    y += 168;
  } else {
    text('Select a unit to see its move', px + 225, y + 40, 22, '#8fa88f', 'center');
    text('and attack ranges.', px + 225, y + 72, 22, '#8fa88f', 'center');
    y += 110;
  }
  text('BATTLE LOG', px + 225, y + 26, 24, '#ffe3ae', 'center', true);
  let ly = y + 62;
  for (const m of S.log) { text(m, px + 28, ly, 19, '#dfe8d8'); ly += 30; }
  text('Forest: −20% to be hit · Hill: +1 range', px + 225, 622, 19, '#8fa88f', 'center');
  rr2(px + 24, 640, 402, 58, 14);
  ctx.fillStyle = S.phase === 'player' && S.mode === 'play' ? '#c94a3a' : '#4a5548'; ctx.fill();
  text('END TURN  (Space)', px + 225, 678, 26, '#fff3d6', 'center', true);
}

// Screenshot scenes staged from real positions.
const shot = new URLSearchParams(location.search).get('shot');
function stage(name) {
  if (name === 'start') { S.mode = 'title'; S.sel = S.units[1]; }
  if (name === 'play') {
    S.mode = 'play'; S.turn = 3;
    const [knight, archer, mage, scout, brute, raider1, raider2, hexer, brute2] = S.units;
    Object.assign(knight, { x: 4, y: 4, hp: 19 });
    Object.assign(archer, { x: 4, y: 5, hp: 17 });
    Object.assign(mage, { x: 5, y: 5, hp: 11 });
    Object.assign(scout, { x: 5, y: 3, hp: 14, acted: true, moved: true });
    Object.assign(brute, { x: 6, y: 4, hp: 16 });
    Object.assign(raider1, { x: 6, y: 2, hp: 9 });
    Object.assign(raider2, { x: 7, y: 4, hp: 18 });
    Object.assign(hexer, { x: 8, y: 3, hp: 15 });
    Object.assign(brute2, { x: 7, y: 1, hp: 30 });
    S.sel = archer; S.hover = { x: 6, y: 4 }; S.cursor = { x: 6, y: 4 };
    S.floats.push({ x: 5, y: 3, s: '-7', col: '#ff6a5a', life: 1.1 });
    log('Pip hits Vex for 6'); log('Sable hits Odile for 8'); log('— Your turn 3 —');
    log('Wren selected — Brute in range!');
  }
  if (name === 'end') {
    S.mode = 'end'; S.winner = 'player'; S.turn = 6;
    const [knight, archer, mage, scout] = S.units;
    Object.assign(knight, { x: 6, y: 3, hp: 12 }); Object.assign(archer, { x: 5, y: 4, hp: 9 });
    Object.assign(mage, { x: 5, y: 5, hp: 6 }); Object.assign(scout, { x: 7, y: 2, hp: 14 });
    for (const e of alive('enemy')) e.hp = 0;
    log('Ser Bram hits Ghor for 9 — defeated!'); log('Victory — the ford is yours!');
  }
  draw();
}
if (shot) stage(shot);
else {
  let last = performance.now();
  const frame = now => {
    const dt = Math.min(0.05, (now - last) / 1000); last = now; S.t += dt;
    for (const u of S.units) u.flash = Math.max(0, u.flash - dt);
    S.floats = S.floats.filter(f => (f.life -= dt) > 0);
    draw(); requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
