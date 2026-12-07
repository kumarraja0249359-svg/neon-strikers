// Neon Strikers — Mini Soccer
// A complete 2-minute soccer match: you (blue) vs AI rivals (red).
// Controls: WASD / Arrows to move, Space to shoot, Shift to sprint, Click to pass.
const cv = document.getElementById('cv');
const ctx = cv.getContext('2d');
const W = 960, H = 540;
const GOAL_H = 140, GOAL_Y0 = (H - GOAL_H) / 2, GOAL_Y1 = (H + GOAL_H) / 2;
const PITCH = { x: 30, y: 30, w: W - 60, h: H - 60 };

// ---- audio (tiny WebAudio blips, no files) ----
let AC = null;
function beep(f, t, type, vol) {
  try {
    AC = AC || new (window.AudioContext || window.webkitAudioContext)();
    const o = AC.createOscillator(), g = AC.createGain();
    o.type = type || 'sine'; o.frequency.value = f;
    g.gain.setValueAtTime(vol || 0.12, AC.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, AC.currentTime + (t || 0.12));
    o.connect(g); g.connect(AC.destination);
    o.start(); o.stop(AC.currentTime + (t || 0.12));
  } catch (e) {}
}
const sndKick = () => beep(180, 0.08, 'square', 0.08);
const sndGoal = () => { beep(523, 0.18, 'sine', 0.14); setTimeout(() => beep(659, 0.18, 'sine', 0.14), 120); setTimeout(() => beep(784, 0.3, 'sine', 0.14), 240); };
const sndWhistle = () => { beep(2200, 0.15, 'square', 0.05); setTimeout(() => beep(2200, 0.25, 'square', 0.05), 200); };

// ---- entities ----
function mkTeam(color, dir) {
  // dir: +1 attacks right, -1 attacks left
  const base = dir > 0 ? PITCH.x + 120 : PITCH.x + PITCH.w - 120;
  const gkX = dir > 0 ? PITCH.x + 26 : PITCH.x + PITCH.w - 26;
  return [
    { x: gkX, y: H / 2, vx: 0, vy: 0, r: 15, gk: true, num: 1 },
    { x: base, y: H / 2 - 90, vx: 0, vy: 0, r: 13, num: 2 },
    { x: base, y: H / 2 + 90, vx: 0, vy: 0, r: 13, num: 3 },
    { x: base + dir * 110, y: H / 2, vx: 0, vy: 0, r: 13, num: 9 },
  ].map(p => ({ ...p, color, dir, homeX: p.x, homeY: p.y, speed: 0 }));
}
let blue, red, ball, scoreB, scoreR, timeLeft, over, kickoffT, scorer;
let keys = {};
let mouse = { x: 0, y: 0, clicked: false };
let selected = 3; // index of controlled blue player (not GK by default)

function resetPositions() {
  blue = mkTeam('#38bdf8', 1);
  red = mkTeam('#f87171', -1);
  ball = { x: W / 2, y: H / 2, vx: 0, vy: 0, r: 9 };
  selected = 3;
}
// ---- deterministic screenshot scenes (?shot=start|play|end) ----
const qp = new URLSearchParams(location.search);
const shotMode = qp.get('shot') || '';
function applyShotScene() {
  if (shotMode === 'play') {
    // mid-match: 1-0 to you, 1:24 left, ball near the rivals' box, players spread
    scoreB = 1; scoreR = 0; timeLeft = 84;
    ball.x = W * 0.68; ball.y = H * 0.42; ball.vx = 2.5; ball.vy = 1.2;
    blue[1].x = W * 0.55; blue[1].y = H * 0.30;
    blue[2].x = W * 0.52; blue[2].y = H * 0.72;
    blue[3].x = W * 0.62; blue[3].y = H * 0.48;
    red[1].x = W * 0.74; red[1].y = H * 0.30;
    red[2].x = W * 0.76; red[2].y = H * 0.66;
    red[3].x = W * 0.70; red[3].y = H * 0.55;
    red[0].y = H * 0.44;
  } else if (shotMode === 'end') {
    // full time: you win 2-1, clock at 00:00, overlay up
    scoreB = 2; scoreR = 1; timeLeft = 0;
    ball.x = W * 0.5; ball.y = H * 0.5;
    endMatch();
  }
  updateBoard();
}

function restart() {
  resetPositions();
  scoreB = 0; scoreR = 0; timeLeft = 120; over = false; kickoffT = 0;
  document.getElementById('overlay').style.display = 'none';
  updateBoard();
  sndWhistle();
}
function updateBoard() {
  document.getElementById('score').textContent = scoreB + ' - ' + scoreR;
  const m = Math.floor(Math.max(0, timeLeft) / 60), s = Math.floor(Math.max(0, timeLeft) % 60);
  document.getElementById('clock').textContent = String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0');
}
function endMatch() {
  over = true;
  const t = document.getElementById('endTitle'), x = document.getElementById('endText');
  if (scoreB > scoreR) { t.textContent = 'You Win!'; x.textContent = 'Final score ' + scoreB + ' - ' + scoreR + '. Brilliant finishing, striker!'; }
  else if (scoreR > scoreB) { t.textContent = 'Rivals Win'; x.textContent = 'Final score ' + scoreB + ' - ' + scoreR + '. So close — run it back!'; }
  else { t.textContent = 'Draw!'; x.textContent = 'Final score ' + scoreB + ' - ' + scoreR + '. Evenly matched — one more?'; }
  document.getElementById('overlay').style.display = 'flex';
  sndWhistle();
}
function goal(team) {
  if (team === 'B') { scoreB++; sndGoal(); flash('YOU SCORE!'); }
  else { scoreR++; sndGoal(); flash('RIVALS SCORE'); }
  updateBoard();
  kickoffT = 90; // pause ~1.5s then reset to kickoff
}
let flashT = 0, flashMsg = '';
function flash(msg) { flashMsg = msg; flashT = 90; }

// ---- input ----
window.addEventListener('keydown', e => {
  keys[e.key.toLowerCase()] = true;
  if (e.key === ' ') { e.preventDefault(); shoot(); }
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(e.key.toLowerCase())) e.preventDefault();
});
window.addEventListener('keyup', e => { keys[e.key.toLowerCase()] = false; });
cv.addEventListener('mousemove', e => {
  const r = cv.getBoundingClientRect();
  mouse.x = (e.clientX - r.left) * (W / r.width);
  mouse.y = (e.clientY - r.top) * (H / r.height);
});
cv.addEventListener('click', () => { mouse.clicked = true; });

function nearestBlueToBall() {
  let bi = 1, bd = 1e9;
  for (let i = 1; i < 4; i++) {
    const d = (blue[i].x - ball.x) ** 2 + (blue[i].y - ball.y) ** 2;
    if (d < bd) { bd = d; bi = i; }
  }
  return bi;
}
function shoot() {
  if (over || kickoffT > 0) return;
  const p = blue[selected];
  const d = Math.hypot(ball.x - p.x, ball.y - p.y);
  if (d < p.r + ball.r + 14) {
    // shoot toward right goal, aim at the far corner from the keeper
    const gy = red[0].y > H / 2 ? GOAL_Y0 + 22 : GOAL_Y1 - 22;
    const dx = (PITCH.x + PITCH.w) - ball.x, dy = gy - ball.y;
    const L = Math.hypot(dx, dy) || 1;
    ball.vx = dx / L * 11; ball.vy = dy / L * 11;
    sndKick();
  }
}
function passBall() {
  if (over || kickoffT > 0) return;
  const p = blue[selected];
  const d = Math.hypot(ball.x - p.x, ball.y - p.y);
  if (d > p.r + ball.r + 14) return;
  // pass to the teammate nearest the mouse, in the direction of attack
  let ti = -1, best = -1e9;
  for (let i = 1; i < 4; i++) {
    if (i === selected) continue;
    const s = (blue[i].x - p.x) * (mouse.x - p.x) + (blue[i].y - p.y) * (mouse.y - p.y);
    if (s > best) { best = s; ti = i; }
  }
  if (ti >= 0) {
    const dx = blue[ti].x - ball.x, dy = blue[ti].y - ball.y, L = Math.hypot(dx, dy) || 1;
    ball.vx = dx / L * 8; ball.vy = dy / L * 8;
    selected = ti; sndKick();
  }
}

// ---- AI ----
function aiMove(p, targetX, targetY, speed) {
  const dx = targetX - p.x, dy = targetY - p.y, L = Math.hypot(dx, dy) || 1;
  if (L > 6) { p.vx = dx / L * speed; p.vy = dy / L * speed; }
  else { p.vx *= 0.8; p.vy *= 0.8; }
}
function aiShoot(p, goalX, goalY0, goalY1) {
  const d = Math.hypot(ball.x - p.x, ball.y - p.y);
  if (d < p.r + ball.r + 12) {
    const gy = Math.random() < 0.5 ? goalY0 + 24 : goalY1 - 24;
    const dx = goalX - ball.x, dy = gy - ball.y, L = Math.hypot(dx, dy) || 1;
    ball.vx = dx / L * 10; ball.vy = dy / L * 10;
    sndKick();
  }
}
function stepAI() {
  // Red team: nearest outfield chases the ball, others hold shape; striker shoots.
  let ri = 1, rd = 1e9;
  for (let i = 1; i < 4; i++) {
    const d = (red[i].x - ball.x) ** 2 + (red[i].y - ball.y) ** 2;
    if (d < rd) { rd = d; ri = i; }
  }
  for (let i = 1; i < 4; i++) {
    if (i === ri) aiMove(red[i], ball.x, ball.y, 2.6);
    else {
      const tx = red[i].homeX + (ball.x - W / 2) * 0.25, ty = red[i].homeY + (ball.y - H / 2) * 0.3;
      aiMove(red[i], tx, ty, 1.9);
    }
  }
  aiShoot(red[ri], PITCH.x, GOAL_Y0, GOAL_Y1);
  // Red goalkeeper tracks the ball
  const rgk = red[0];
  rgk.vy = Math.max(-2.4, Math.min(2.4, (ball.y - rgk.y) * 0.08));
  rgk.vx = 0;
  // Blue goalkeeper tracks the ball
  const bgk = blue[0];
  bgk.vy = Math.max(-2.4, Math.min(2.4, (ball.y - bgk.y) * 0.08));
  bgk.vx = 0;
  // Blue teammates (not controlled) support: drift toward the ball a little
  for (let i = 1; i < 4; i++) {
    if (i === selected) continue;
    const tx = blue[i].homeX + (ball.x - W / 2) * 0.3, ty = blue[i].homeY + (ball.y - H / 2) * 0.3;
    aiMove(blue[i], tx, ty, 1.7);
  }
}

// ---- physics ----
function clampPitch(p) {
  p.x = Math.max(PITCH.x + p.r, Math.min(PITCH.x + PITCH.w - p.r, p.x));
  p.y = Math.max(PITCH.y + p.r, Math.min(PITCH.y + PITCH.h - p.r, p.y));
}
function collide(p) {
  const dx = ball.x - p.x, dy = ball.y - p.y, d = Math.hypot(dx, dy), min = p.r + ball.r;
  if (d > 0 && d < min) {
    const nx = dx / d, ny = dy / d;
    ball.x = p.x + nx * min; ball.y = p.y + ny * min;
    const push = 3.2 + Math.hypot(p.vx, p.vy) * 0.9;
    ball.vx = nx * push + p.vx * 0.6; ball.vy = ny * push + p.vy * 0.6;
    if (Math.hypot(p.vx, p.vy) > 2) sndKick();
  }
}
function step() {
  if (over) return;
  if (kickoffT > 0) { kickoffT--; if (kickoffT === 0) resetPositions(); return; }
  timeLeft -= 1 / 60;
  if (timeLeft <= 0) { timeLeft = 0; updateBoard(); endMatch(); return; }
  if (Math.floor(timeLeft * 60) % 60 === 0) updateBoard();
  if (flashT > 0) flashT--;

  // player control: auto-select nearest blue outfield player to the ball
  selected = nearestBlueToBall();
  const p = blue[selected];
  let mx = (keys['d'] || keys['arrowright'] ? 1 : 0) - (keys['a'] || keys['arrowleft'] ? 1 : 0);
  let my = (keys['s'] || keys['arrowdown'] ? 1 : 0) - (keys['w'] || keys['arrowup'] ? 1 : 0);
  const L = Math.hypot(mx, my) || 1;
  const sprint = (keys['shift']) ? 1.55 : 1;
  p.vx = mx / L * 3.4 * sprint * (mx || my ? 1 : 0);
  p.vy = my / L * 3.4 * sprint * (mx || my ? 1 : 0);
  if (!mx && !my) { p.vx *= 0.7; p.vy *= 0.7; }
  if (mouse.clicked) { mouse.clicked = false; passBall(); }

  stepAI();

  for (const pl of [...blue, ...red]) { pl.x += pl.vx; pl.y += pl.vy; clampPitch(pl); }

  // ball
  ball.x += ball.vx; ball.y += ball.vy;
  ball.vx *= 0.985; ball.vy *= 0.985;
  if (Math.abs(ball.vx) < 0.05) ball.vx = 0;
  if (Math.abs(ball.vy) < 0.05) ball.vy = 0;
  // top/bottom walls
  if (ball.y - ball.r < PITCH.y) { ball.y = PITCH.y + ball.r; ball.vy = Math.abs(ball.vy) * 0.8; }
  if (ball.y + ball.r > PITCH.y + PITCH.h) { ball.y = PITCH.y + PITCH.h - ball.r; ball.vy = -Math.abs(ball.vy) * 0.8; }
  // left/right: goal mouth or wall
  if (ball.x - ball.r < PITCH.x) {
    if (ball.y > GOAL_Y0 && ball.y < GOAL_Y1) { goal('R'); return; }
    ball.x = PITCH.x + ball.r; ball.vx = Math.abs(ball.vx) * 0.8;
  }
  if (ball.x + ball.r > PITCH.x + PITCH.w) {
    if (ball.y > GOAL_Y0 && ball.y < GOAL_Y1) { goal('B'); return; }
    ball.x = PITCH.x + PITCH.w - ball.r; ball.vx = -Math.abs(ball.vx) * 0.8;
  }
  for (const pl of [...blue, ...red]) collide(pl);
}

// ---- render ----
function drawPitch() {
  ctx.fillStyle = '#15803d'; ctx.fillRect(0, 0, W, H);
  // mowing stripes
  for (let i = 0; i < 12; i++) {
    if (i % 2 === 0) { ctx.fillStyle = 'rgba(255,255,255,0.05)'; ctx.fillRect(PITCH.x + i * (PITCH.w / 12), PITCH.y, PITCH.w / 12, PITCH.h); }
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.lineWidth = 2.5;
  ctx.strokeRect(PITCH.x, PITCH.y, PITCH.w, PITCH.h);
  // halfway line + centre circle
  ctx.beginPath(); ctx.moveTo(W / 2, PITCH.y); ctx.lineTo(W / 2, PITCH.y + PITCH.h); ctx.stroke();
  ctx.beginPath(); ctx.arc(W / 2, H / 2, 62, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(W / 2, H / 2, 4, 0, Math.PI * 2); ctx.fill();
  // penalty boxes
  ctx.strokeRect(PITCH.x, H / 2 - 95, 110, 190);
  ctx.strokeRect(PITCH.x + PITCH.w - 110, H / 2 - 95, 110, 190);
  ctx.strokeRect(PITCH.x, H / 2 - 55, 48, 110);
  ctx.strokeRect(PITCH.x + PITCH.w - 48, H / 2 - 55, 48, 110);
  // goals
  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(PITCH.x - 14, GOAL_Y0, 14, GOAL_H);
  ctx.fillRect(PITCH.x + PITCH.w, GOAL_Y0, 14, GOAL_H);
  ctx.strokeStyle = '#e2e8f0';
  ctx.strokeRect(PITCH.x - 14, GOAL_Y0, 14, GOAL_H);
  ctx.strokeRect(PITCH.x + PITCH.w, GOAL_Y0, 14, GOAL_H);
  // corner arcs
  for (const [cx, cy, a0] of [[PITCH.x, PITCH.y, 0], [PITCH.x + PITCH.w, PITCH.y, Math.PI / 2], [PITCH.x + PITCH.w, PITCH.y + PITCH.h, Math.PI], [PITCH.x, PITCH.y + PITCH.h, -Math.PI / 2]]) {
    ctx.beginPath(); ctx.arc(cx, cy, 12, a0, a0 + Math.PI / 2); ctx.stroke();
  }
}
function drawPlayer(p, isSelected) {
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.45)'; ctx.shadowBlur = 6; ctx.shadowOffsetY = 3;
  ctx.fillStyle = p.color;
  ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  if (isSelected) {
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r + 5, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#fff';
    ctx.beginPath(); ctx.moveTo(p.x, p.y - p.r - 16); ctx.lineTo(p.x - 6, p.y - p.r - 7); ctx.lineTo(p.x + 6, p.y - p.r - 7); ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = '#0f172a'; ctx.font = 'bold 11px Arial'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(String(p.num), p.x, p.y + 0.5);
  if (p.gk) {
    ctx.fillStyle = '#fff'; ctx.font = 'bold 9px Arial';
    ctx.fillText('GK', p.x, p.y - p.r - 9);
  }
}
function drawBall() {
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.5)'; ctx.shadowBlur = 8; ctx.shadowOffsetY = 4;
  ctx.fillStyle = '#fff';
  ctx.beginPath(); ctx.arc(ball.x, ball.y, ball.r, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  ctx.fillStyle = '#0f172a';
  ctx.beginPath(); ctx.arc(ball.x, ball.y, 3.2, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(15,23,42,0.55)'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.arc(ball.x, ball.y, 6, 0.4, 2.2); ctx.stroke();
}
function draw() {
  ctx.clearRect(0, 0, W, H);
  drawPitch();
  // kickoff countdown / flash message
  for (const p of blue) drawPlayer(p, p === blue[selected] && !over);
  for (const p of red) drawPlayer(p, false);
  drawBall();
  if (flashT > 0) {
    ctx.save();
    ctx.globalAlpha = Math.min(1, flashT / 40);
    ctx.fillStyle = '#fff'; ctx.font = '800 44px Arial'; ctx.textAlign = 'center';
    ctx.shadowColor = 'rgba(0,0,0,0.6)'; ctx.shadowBlur = 12;
    ctx.fillText(flashMsg, W / 2, 120);
    ctx.restore();
  }
  if (kickoffT > 0 && !over) {
    ctx.fillStyle = 'rgba(2,6,23,0.45)'; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#fff'; ctx.font = '800 34px Arial'; ctx.textAlign = 'center';
    ctx.fillText('GOAL!  Kick-off...', W / 2, H / 2);
  }
}
function loop() {
  if (!shotMode) step(); // screenshot scenes stay frozen for a stable shot
  draw();
  requestAnimationFrame(loop);
}
restart();
applyShotScene();
loop();
