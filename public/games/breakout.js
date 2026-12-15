'use strict';

// ═══════════════════════════════════════════════════════════════════════════
//  CONSTANTS
// ═══════════════════════════════════════════════════════════════════════════
const W = 480, H = 600;
const COLS = 10, BRICK_H = 20, BRICK_TOP = 60, BRICK_PAD = 3;
const BRICK_W = (W - 40) / COLS;
const ROW_COLORS = ['#ff4466','#ff6633','#ffcc00','#44ff88','#00ccff','#aa66ff'];
const LEVEL_CFGS = [
  { rows: 3, speed: 4.5 },
  { rows: 4, speed: 5.2 },
  { rows: 5, speed: 5.9 },
  { rows: 6, speed: 6.8 },
  { rows: 6, speed: 7.5, hard: true },
];
const POWERUP_TYPES = ['wide','multi','slow'];

// ═══════════════════════════════════════════════════════════════════════════
//  UTILITIES
// ═══════════════════════════════════════════════════════════════════════════
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
function lighten(hex, amt) {
  const n = parseInt(hex.replace('#',''), 16);
  const r = Math.min(255, (n>>16)+amt), g = Math.min(255, ((n>>8)&0xff)+amt), b = Math.min(255, (n&0xff)+amt);
  return `rgb(${r},${g},${b})`;
}

// ═══════════════════════════════════════════════════════════════════════════
//  AUDIO ENGINE  (Web Audio API)
// ═══════════════════════════════════════════════════════════════════════════
let AC = null;

function getAC() {
  if (!AC) AC = new (window.AudioContext || window.webkitAudioContext)();
  if (AC.state === 'suspended') AC.resume();
  return AC;
}

// Synthesize a short tone
function tone(freq, dur, type='sine', vol=0.2, pan=0, delay=0) {
  try {
    const ac = getAC(), t = ac.currentTime + delay;
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    const panner = ac.createStereoPanner();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    panner.pan.setValueAtTime(clamp(pan,-1,1), t);
    osc.connect(gain); gain.connect(panner); panner.connect(ac.destination);
    osc.start(t); osc.stop(t + dur + 0.02);
  } catch {}
}

// Synthesize filtered noise
function noise(dur, freq, vol=0.15, pan=0) {
  try {
    const ac = getAC();
    const bufSize = Math.ceil(ac.sampleRate * dur);
    const buf = ac.createBuffer(1, bufSize, ac.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < bufSize; i++) d[i] = Math.random() * 2 - 1;
    const src = ac.createBufferSource(); src.buffer = buf;
    const filt = ac.createBiquadFilter(); filt.type = 'bandpass'; filt.frequency.value = freq; filt.Q.value = 3;
    const gain = ac.createGain();
    gain.gain.setValueAtTime(vol, ac.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + dur);
    const panner = ac.createStereoPanner(); panner.pan.value = clamp(pan,-1,1);
    src.connect(filt); filt.connect(gain); gain.connect(panner); panner.connect(ac.destination);
    src.start();
  } catch {}
}

// ── Ball tracking oscillator ──────────────────────────────────────────────
// Pitch encodes URGENCY: low pitch = ball far (top), high pitch = ball near paddle (bottom)
// Stereo pan encodes horizontal position
let trackOsc=null, trackGain=null, trackPanner=null, trackRunning=false;

function startTracking() {
  stopTracking();
  try {
    const ac = getAC();
    trackOsc = ac.createOscillator();
    trackGain = ac.createGain();
    trackPanner = ac.createStereoPanner();
    trackOsc.type = 'sine';
    trackOsc.frequency.value = 300;
    trackGain.gain.value = 0;
    trackOsc.connect(trackPanner); trackPanner.connect(trackGain); trackGain.connect(ac.destination);
    trackOsc.start();
    trackRunning = true;
  } catch {}
}

function updateTracking(bx, by, active) {
  if (!trackRunning) return;
  try {
    const ac = getAC(), t = ac.currentTime;
    const urgency = by / H;                        // 0=top, 1=paddle
    const freq = 900 - urgency * 720;              // 900Hz (top) → 180Hz (near paddle)
    const pan  = (bx / W) * 2 - 1;                // -1 left → +1 right
    const vol  = active ? 0.06 + urgency * 0.11 : 0;
    trackOsc.frequency.setTargetAtTime(freq, t, 0.04);
    trackPanner.pan.setTargetAtTime(pan, t, 0.04);
    trackGain.gain.setTargetAtTime(vol, t, 0.04);
  } catch {}
}

function stopTracking() {
  if (!trackRunning) return;
  try {
    trackGain.gain.setTargetAtTime(0, AC.currentTime, 0.1);
    setTimeout(() => { try { trackOsc.stop(); } catch {} trackOsc=trackGain=trackPanner=null; }, 500);
  } catch {}
  trackRunning = false;
}

// ── Sound effects ─────────────────────────────────────────────────────────
const SFX = {
  wall(side)           { // side: -1=left, 1=right, 0=ceiling
    if (side === 0)   tone(1000, 0.05, 'square', 0.12, 0);
    else              noise(0.06, 700, 0.18, side * 0.85);
  },
  paddle(pan)          { tone(160, 0.18, 'triangle', 0.28, pan); noise(0.05, 350, 0.14, pan); },
  brickHit(pan)        { noise(0.05, 1100, 0.18, pan); },
  brickDestroy(pan, row) {
    const notes = [659,587,523,494,440,392];
    tone(notes[row % notes.length], 0.18, 'triangle', 0.22, pan);
    noise(0.08, 1500, 0.22, pan);
  },
  lifeLost()           {
    tone(440, 0.25, 'sawtooth', 0.28, 0, 0);
    tone(330, 0.25, 'sawtooth', 0.28, 0, 0.22);
    tone(220, 0.45, 'sawtooth', 0.28, 0, 0.44);
  },
  powerup(type) {
    if (type==='wide')  [523,659,784].forEach((f,i) => tone(f,0.12,'sine',0.2,0,i*0.1));
    if (type==='multi') [392,523,659,784].forEach((f,i) => tone(f,0.1,'sine',0.2,0,i*0.09));
    if (type==='slow')  { tone(440,0.15,'sine',0.2,0,0); tone(330,0.3,'sine',0.15,0,0.12); }
  },
  levelUp()            { [523,659,784,1047].forEach((f,i) => tone(f,0.2,'sine',0.25,0,i*0.15)); },
  gameOver()           { [440,370,311,261].forEach((f,i) => tone(f,0.45,'sawtooth',0.25,0,i*0.22)); },
  victory()            { [523,659,784,1047,784,1047].forEach((f,i) => tone(f,0.15,'sine',0.25,0,i*0.12)); },
  // Subtle position blip when moving paddle with keyboard
  paddlePos(pan)       { tone(400 + pan * 300, 0.03, 'square', 0.04, pan); },
};

// ═══════════════════════════════════════════════════════════════════════════
//  ARIA LIVE REGION  (leída por NVDA, JAWS, VoiceOver, etc.)
// ═══════════════════════════════════════════════════════════════════════════
const liveEl = document.getElementById('live');

function say(text) {
  // Forzar re-anuncio aunque el texto sea el mismo
  liveEl.textContent = '';
  requestAnimationFrame(() => { liveEl.textContent = text; });
}

// ═══════════════════════════════════════════════════════════════════════════
//  GAME STATE
// ═══════════════════════════════════════════════════════════════════════════
const canvas = document.getElementById('canvas');
const ctx    = canvas.getContext('2d');

let score=0, lives=3, level=1, paused=false;
let state='start'; // start | playing | dead | levelup | gameover | win
let animId=null;

const paddle = { x:200, y:H-40, w:80, h:12 };
let balls    = [];   // { x, y, vx, vy, trail[] }
let bricks   = [];
let powerups = [];

let bricksLeft = 0;

// ── Input ─────────────────────────────────────────────────────────────────
const keys = {};
let paddleSoundTimer = 0;

document.addEventListener('keydown', e => {
  if (keys[e.key]) return; // no repeat for first-press events
  keys[e.key] = true;
  handleKey(e);
});
document.addEventListener('keyup', e => { keys[e.key] = false; });

// Eventos de puntero y no de ratón: en pantallas táctiles `mousemove` solo se
// emite al tocar, no al arrastrar, y la paleta no seguía al dedo.
function movePaddleToPointer(e) {
  const rect = canvas.getBoundingClientRect();
  // El lienzo puede estar escalado por CSS: se pasa de píxeles de pantalla a
  // coordenadas del juego (clientLeft/clientWidth descuentan el borde).
  const x = (e.clientX - rect.left - canvas.clientLeft) * (W / canvas.clientWidth);
  paddle.x = clamp(x - paddle.w/2, 0, W - paddle.w);
  if (state === 'start') syncBall();
}
canvas.addEventListener('pointermove', movePaddleToPointer);
canvas.addEventListener('pointerdown', movePaddleToPointer);
canvas.addEventListener('click', () => { getAC(); activateFromClick(); });

function handleKey(e) {
  getAC(); // ensure AudioContext resumed
  switch(e.key) {
    case ' ': case 'Enter':
      e.preventDefault();
      activateFromClick();
      break;
    case 'Escape':
      if (state === 'playing') togglePause();
      break;
    case 'i': case 'I':
      announceInfo();
      break;
    case 'h': case 'H':
      announceHelp();
      break;
  }
}

function activateFromClick() {
  if (state === 'start' || state === 'dead') launch();
  else if (state === 'gameover' || state === 'win') init();
  else if (paused) togglePause();
}

// ═══════════════════════════════════════════════════════════════════════════
//  INIT & LEVEL SETUP
// ═══════════════════════════════════════════════════════════════════════════
function init() {
  score=0; lives=3; level=1; paddle.w=80;
  updateHUD();
  setupLevel();
  state = 'start';
  showMsg('BREAKOUT', 'Espacio para lanzar · I para info · H para ayuda', '#fff');
  render();
  setTimeout(() => say('Breakout accesible. Presiona Espacio para lanzar la pelota. Mueve la paleta con las flechas izquierda y derecha. Presiona I para información o H para ayuda.'), 600);
}

function setupLevel() {
  const cfg = LEVEL_CFGS[Math.min(level-1, LEVEL_CFGS.length-1)];
  bricks = []; powerups = []; balls = [];
  for (let r=0; r<cfg.rows; r++) {
    for (let c=0; c<COLS; c++) {
      const hits = (cfg.hard && r<2) ? 2 : 1;
      bricks.push({ x: 20+c*BRICK_W, y: BRICK_TOP+r*(BRICK_H+BRICK_PAD),
        w: BRICK_W-BRICK_PAD, h: BRICK_H,
        color: ROW_COLORS[r%ROW_COLORS.length], hits, maxHits: hits, alive: true, row: r });
    }
  }
  bricksLeft = bricks.length;
  paddle.x = W/2 - paddle.w/2;
  resetBall(cfg.speed);
}

function resetBall(speed) {
  const sp = speed || 4.5;
  const bx = paddle.x + paddle.w/2;
  const by = paddle.y - 9;
  balls = [{ x: bx, y: by, vx: (Math.random()*1.2-0.6)*sp, vy: -sp, trail: [] }];
  state = 'start';
}

function syncBall() {
  if (balls.length===1 && state==='start') {
    balls[0].x = paddle.x + paddle.w/2;
    balls[0].y = paddle.y - 9;
    balls[0].trail = [];
    updateTracking(balls[0].x, balls[0].y, true);
  }
}

function launch() {
  if (state === 'dead') {
    const cfg = LEVEL_CFGS[Math.min(level-1, LEVEL_CFGS.length-1)];
    resetBall(cfg.speed);
  }
  state = 'playing';
  startTracking();
  hideMsg();
  loop();
}

// ═══════════════════════════════════════════════════════════════════════════
//  PAUSE
// ═══════════════════════════════════════════════════════════════════════════
function togglePause() {
  paused = !paused;
  if (paused) {
    cancelAnimationFrame(animId);
    stopTracking();
    showMsg('PAUSA', 'Espacio o Esc para continuar', '#ffcc00');
    say('Juego pausado. Presiona Espacio para continuar.');
  } else {
    hideMsg();
    startTracking();
    say('Continuando.');
    loop();
  }
}

// ═══════════════════════════════════════════════════════════════════════════
//  ANNOUNCEMENTS
// ═══════════════════════════════════════════════════════════════════════════
let infoThrottle = 0;
function announceInfo() {
  const now = Date.now();
  if (now - infoThrottle < 1500) return;
  infoThrottle = now;
  say(`Puntuación: ${score}. Vidas: ${lives}. Bloques restantes: ${bricksLeft}. Nivel: ${level}.`);
}

function announceHelp() {
  say('Controles: flechas izquierda y derecha para mover la paleta. Espacio para lanzar. I para información. H para esta ayuda. Escape para pausar.');
}

// ═══════════════════════════════════════════════════════════════════════════
//  MAIN LOOP
// ═══════════════════════════════════════════════════════════════════════════
function loop() {
  cancelAnimationFrame(animId);
  update();
  render();
  if (state === 'playing' && !paused) animId = requestAnimationFrame(loop);
}

function update() {
  // Keyboard paddle movement
  const now = Date.now();
  if (keys['ArrowLeft']  || keys['a'] || keys['A']) {
    paddle.x = Math.max(0, paddle.x - 7);
    if (state === 'start') syncBall();
    if (now - paddleSoundTimer > 120) {
      SFX.paddlePos((paddle.x + paddle.w/2) / W * 2 - 1);
      paddleSoundTimer = now;
    }
  }
  if (keys['ArrowRight'] || keys['d'] || keys['D']) {
    paddle.x = Math.min(W - paddle.w, paddle.x + 7);
    if (state === 'start') syncBall();
    if (now - paddleSoundTimer > 120) {
      SFX.paddlePos((paddle.x + paddle.w/2) / W * 2 - 1);
      paddleSoundTimer = now;
    }
  }

  // Update each ball
  for (let i = balls.length-1; i>=0; i--) {
    const b = balls[i];
    b.trail.push({x:b.x, y:b.y});
    if (b.trail.length > 9) b.trail.shift();

    b.x += b.vx; b.y += b.vy;

    // Wall collisions
    if (b.x - 8 < 0)  { b.x = 8;   b.vx = Math.abs(b.vx);  SFX.wall(-1); }
    if (b.x + 8 > W)  { b.x = W-8; b.vx = -Math.abs(b.vx); SFX.wall(1);  }
    if (b.y - 8 < 0)  { b.y = 8;   b.vy = Math.abs(b.vy);   SFX.wall(0);  }

    // Fell off bottom
    if (b.y - 8 > H) { balls.splice(i,1); continue; }

    // Paddle collision
    if (b.vy > 0 && b.y+8 >= paddle.y && b.y+8 <= paddle.y+paddle.h &&
        b.x >= paddle.x-8 && b.x <= paddle.x+paddle.w+8) {
      const hit  = (b.x - (paddle.x+paddle.w/2)) / (paddle.w/2);
      const spd  = Math.hypot(b.vx, b.vy);
      const ang  = hit * (Math.PI/3);
      b.vx = spd * Math.sin(ang);
      b.vy = -Math.abs(spd * Math.cos(ang));
      b.y  = paddle.y - 8;
      const pan = clamp(hit, -1, 1);
      SFX.paddle(pan);
    }

    // Brick collisions
    for (const br of bricks) {
      if (!br.alive) continue;
      if (b.x+8>br.x && b.x-8<br.x+br.w && b.y+8>br.y && b.y-8<br.y+br.h) {
        const pan = (br.x+br.w/2) / W * 2 - 1;
        br.hits--;
        if (br.hits <= 0) {
          br.alive = false;
          bricksLeft--;
          score += 10 * level;
          updateHUD();
          spawnPowerup(br);
          SFX.brickDestroy(pan, br.row);
          if (bricksLeft > 0 && bricksLeft % 5 === 0) {
            setTimeout(() => say(`${bricksLeft} bloques restantes.`), 400);
          }
        } else {
          SFX.brickHit(pan);
        }
        // Bounce direction
        const ovL = (b.x+8)-br.x, ovR = (br.x+br.w)-(b.x-8);
        const ovT = (b.y+8)-br.y, ovB = (br.y+br.h)-(b.y-8);
        if (Math.min(ovL,ovR) < Math.min(ovT,ovB)) b.vx=-b.vx; else b.vy=-b.vy;
        break;
      }
    }
  }

  // Track the most urgent ball (lowest Y = closest to paddle)
  if (balls.length > 0) {
    const urgent = balls.reduce((a,b) => b.y>a.y ? b : a, balls[0]);
    updateTracking(urgent.x, urgent.y, true);
  }

  // No balls left → lose life
  if (balls.length === 0) {
    lives--;
    updateHUD();
    stopTracking();
    SFX.lifeLost();
    if (lives <= 0) {
      state = 'gameover';
      SFX.gameOver();
      showMsg('GAME OVER', `Puntos: ${score}\nEspacio para reiniciar`, '#ff4466');
      setTimeout(() => say(`Fin del juego. Puntuación final: ${score}. Presiona Espacio para reiniciar.`), 800);
      render(); return;
    } else {
      state = 'dead';
      const vStr = lives===1 ? '1 vida restante' : `${lives} vidas restantes`;
      showMsg('¡VIDA PERDIDA!', `${vStr} · Espacio para continuar`, '#ffcc00');
      setTimeout(() => say(`Vida perdida. ${vStr}.`), 600);
      resetBall(); render(); return;
    }
  }

  // Powerups
  for (let i=powerups.length-1; i>=0; i--) {
    const p = powerups[i];
    p.y += 2.5;
    if (p.y+p.h >= paddle.y && p.y <= paddle.y+paddle.h &&
        p.x+p.w >= paddle.x && p.x <= paddle.x+paddle.w) {
      applyPowerup(p.type);
      powerups.splice(i,1);
    } else if (p.y > H) powerups.splice(i,1);
  }

  // Win check
  if (bricksLeft === 0) {
    stopTracking();
    if (level < LEVEL_CFGS.length) {
      level++;
      updateHUD();
      state = 'levelup';
      SFX.levelUp();
      showLevelBanner(`NIVEL ${level}`);
      say(`¡Nivel superado! Cargando nivel ${level}.`);
      setTimeout(() => {
        setupLevel();
        state = 'start';
        showMsg(`NIVEL ${level}`, 'Espacio para continuar', '#00e5ff');
        render();
      }, 1500);
    } else {
      state = 'win';
      SFX.victory();
      showMsg('¡GANASTE!', `Puntuación: ${score}\nEspacio para reiniciar`, '#44ff88');
      setTimeout(() => say(`¡Felicidades! Has completado todos los niveles. Puntuación final: ${score}.`), 600);
      render();
    }
  }
}

// ═══════════════════════════════════════════════════════════════════════════
//  POWERUPS
// ═══════════════════════════════════════════════════════════════════════════
function spawnPowerup(brick) {
  if (Math.random() > 0.18) return;
  const type = POWERUP_TYPES[Math.floor(Math.random()*POWERUP_TYPES.length)];
  powerups.push({ x: brick.x+brick.w/2-16, y: brick.y, w:32, h:14, type });
}

function applyPowerup(type) {
  SFX.powerup(type);
  const names = { wide:'paleta ancha', multi:'bola extra', slow:'pelota lenta' };
  say(`Poder: ${names[type]}.`);
  if (type==='wide') {
    paddle.w = Math.min(140, paddle.w+30);
    setTimeout(() => { paddle.w = Math.max(80, paddle.w-30); }, 8000);
  } else if (type==='slow') {
    balls.forEach(b => { const s=Math.hypot(b.vx,b.vy)*0.65; const a=Math.atan2(b.vy,b.vx); b.vx=s*Math.cos(a); b.vy=s*Math.sin(a); });
    setTimeout(() => { balls.forEach(b => { const s=Math.hypot(b.vx,b.vy)*1.5; const a=Math.atan2(b.vy,b.vx); b.vx=s*Math.cos(a); b.vy=s*Math.sin(a); }); }, 6000);
  } else if (type==='multi') {
    const extras = balls.map(b => ({...b, vx:-b.vx*1.1, trail:[]}));
    balls.push(...extras);
  }
}

// ═══════════════════════════════════════════════════════════════════════════
//  HUD & MESSAGES
// ═══════════════════════════════════════════════════════════════════════════
function updateHUD() {
  document.getElementById('score').textContent = score;
  document.getElementById('level').textContent = level;
  document.getElementById('lives').textContent = lives;
}

function showMsg(title, sub, color='#fff') {
  const el = document.getElementById('message');
  document.getElementById('msgTitle').textContent = title;
  document.getElementById('msgTitle').style.color  = color;
  document.getElementById('msgSub').textContent    = sub.replace(/\n/g,' · ');
  el.style.display = 'block';
}
function hideMsg() { document.getElementById('message').style.display='none'; }

function showLevelBanner(txt) {
  const el = document.getElementById('levelBanner');
  el.textContent = txt; el.style.opacity='1';
  setTimeout(() => { el.style.opacity='0'; }, 1300);
}

// ═══════════════════════════════════════════════════════════════════════════
//  RENDER
// ═══════════════════════════════════════════════════════════════════════════
function render() {
  ctx.fillStyle = '#08081a';
  ctx.fillRect(0, 0, W, H);

  // Subtle grid
  ctx.strokeStyle = 'rgba(255,255,255,0.03)'; ctx.lineWidth=1;
  for (let x=0; x<W; x+=24) { ctx.beginPath(); ctx.moveTo(x,0); ctx.lineTo(x,H); ctx.stroke(); }
  for (let y=0; y<H; y+=24) { ctx.beginPath(); ctx.moveTo(0,y); ctx.lineTo(W,y); ctx.stroke(); }

  // Bricks
  for (const br of bricks) {
    if (!br.alive) continue;
    ctx.globalAlpha = br.hits < br.maxHits ? 0.45 : 1;
    const grd = ctx.createLinearGradient(br.x, br.y, br.x, br.y+br.h);
    grd.addColorStop(0, lighten(br.color, 30));
    grd.addColorStop(1, br.color);
    ctx.fillStyle = grd;
    ctx.beginPath(); ctx.roundRect(br.x, br.y, br.w, br.h, 3); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.15)';
    ctx.fillRect(br.x+2, br.y+2, br.w-4, 4);
    ctx.globalAlpha = 1;
  }

  // Powerups
  const pwColors = { wide:'#00ccff', multi:'#ff44cc', slow:'#44ff88' };
  const pwLabels = { wide:'W', multi:'×2', slow:'S' };
  for (const p of powerups) {
    ctx.globalAlpha = 0.9;
    ctx.fillStyle = pwColors[p.type] || '#fff';
    ctx.beginPath(); ctx.roundRect(p.x, p.y, p.w, p.h, 4); ctx.fill();
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#000'; ctx.font='bold 10px Courier New'; ctx.textAlign='center';
    ctx.fillText(pwLabels[p.type], p.x+p.w/2, p.y+p.h-3);
  }

  // Paddle
  const pg = ctx.createLinearGradient(paddle.x, paddle.y, paddle.x, paddle.y+paddle.h);
  pg.addColorStop(0,'#00e5ff'); pg.addColorStop(1,'#0077aa');
  ctx.fillStyle=pg; ctx.shadowColor='#00e5ff'; ctx.shadowBlur=12;
  ctx.beginPath(); ctx.roundRect(paddle.x, paddle.y, paddle.w, paddle.h, 6); ctx.fill();
  ctx.shadowBlur=0;

  // Balls
  for (const b of balls) {
    for (let t=0; t<b.trail.length; t++) {
      ctx.globalAlpha = (t/b.trail.length)*0.35;
      ctx.fillStyle='#aaddff';
      ctx.beginPath(); ctx.arc(b.trail[t].x, b.trail[t].y, 8*(t/b.trail.length)*0.8, 0, Math.PI*2); ctx.fill();
    }
    ctx.globalAlpha=1;
    const bg=ctx.createRadialGradient(b.x-2,b.y-2,1,b.x,b.y,8);
    bg.addColorStop(0,'#ffffff'); bg.addColorStop(1,'#88ccff');
    ctx.fillStyle=bg; ctx.shadowColor='#ffffff'; ctx.shadowBlur=15;
    ctx.beginPath(); ctx.arc(b.x, b.y, 8, 0, Math.PI*2); ctx.fill();
    ctx.shadowBlur=0;
  }
}

// ═══════════════════════════════════════════════════════════════════════════
//  START
// ═══════════════════════════════════════════════════════════════════════════
canvas.focus();
init();
