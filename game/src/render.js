// All drawing: the world (grass, lake, trees, grandstand, asphalt, kerbs and
// the checkered line), the four cars in distinct silhouettes, skid marks and
// smoke, and the HUD (lap, position, speed, timer, minimap) plus the title,
// countdown and results screens.
import { VIEW, WORLD, RACE_LAPS, TRACK_HALF, LAKE, toKmh, mulberry32 } from './config.js';
import { SAMPLES, sampleAt } from './track.js';
import { fmtTime } from './race.js';

const ORDINALS = ['1st', '2nd', '3rd', '4th', '5th', '6th'];

// Seeded scenery: trees dotted outside the track, tyre stacks at the corners.
function buildScenery(track, rng) {
  const trees = [];
  for (let i = 0; i < 90; i++) {
    const x = 80 + rng() * (WORLD.w - 160), y = 80 + rng() * (WORLD.h - 160);
    let ok = true;
    for (let s = 0; s < SAMPLES; s += 8) {
      const p = track.samples[s];
      const d = Math.hypot(p.x - x, p.y - y);
      if (d < TRACK_HALF + 70) { ok = false; break; }
    }
    const inLake = ((x - LAKE.x) / (LAKE.rx + 40)) ** 2 + ((y - LAKE.y) / (LAKE.ry + 40)) ** 2 < 1;
    if (ok && !inLake) trees.push({ x, y, r: 14 + rng() * 16, shade: rng() });
  }
  const stacks = [];
  for (let s = 0; s < SAMPLES; s += 1) {
    if (Math.abs(track.samples[s].curve) > 0.09 && s % 7 === 0) {
      const p = track.samples[s];
      const nx = Math.cos(p.heading + Math.PI / 2), ny = Math.sin(p.heading + Math.PI / 2);
      const side = (s % 14 === 0) ? 1 : -1;
      stacks.push({ x: p.x + nx * side * (TRACK_HALF + 42), y: p.y + ny * side * (TRACK_HALF + 42) });
    }
  }
  return { trees, stacks: stacks.slice(0, 60) };
}

export function makeRenderer(canvas, track) {
  const ctx = canvas.getContext('2d');
  const rng = mulberry32(20261202);
  const scenery = buildScenery(track, rng);
  const skidMarks = []; // {x1,y1,x2,y2,life}
  const puffs = [];     // {x,y,r,life}
  const cam = { x: 0, y: 0 };

  // Pre-render the static world once: grass, lake, track, scenery. Per frame
  // the visible slice is blitted, so the 1600-point track is never re-stroked.
  const worldCanvas = document.createElement('canvas');
  worldCanvas.width = WORLD.w + 400; worldCanvas.height = WORLD.h + 400;
  {
    const wc = worldCanvas.getContext('2d');
    wc.translate(200, 200);
    drawGrass(wc, 0, 0);
    drawLake(wc, 0, 0);
    drawTrack(wc, 0, 0);
    drawScenery(wc, 0, 0);
  }

  function carScreenPos(player) {
    return { x: VIEW.w / 2, y: VIEW.h / 2 + 40 };
  }

  function updateCamera(player) {
    cam.x = player.x - VIEW.w / 2;
    cam.y = player.y - (VIEW.h / 2 + 40);
    cam.x = Math.max(-160, Math.min(WORLD.w - VIEW.w + 160, cam.x));
    cam.y = Math.max(-160, Math.min(WORLD.h - VIEW.h + 160, cam.y));
  }

  // ---- world ----
  function drawGrass(c, ox, oy) {
    c.fillStyle = '#3d8b3f';
    c.fillRect(ox - 200, oy - 200, WORLD.w + 400, WORLD.h + 400);
    // Mow stripes, in world space.
    c.save();
    c.translate(-ox, -oy);
    c.fillStyle = 'rgba(255,255,255,0.045)';
    for (let x = -400; x < WORLD.w + 400; x += 320) c.fillRect(x, -400, 160, WORLD.h + 800);
    c.restore();
  }

  function drawLake(c, ox, oy) {
    c.save();
    c.translate(-ox, -oy);
    c.fillStyle = '#c9a86a';
    c.beginPath(); c.ellipse(LAKE.x, LAKE.y, LAKE.rx + 26, LAKE.ry + 26, 0, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#2f7fc4';
    c.beginPath(); c.ellipse(LAKE.x, LAKE.y, LAKE.rx, LAKE.ry, 0, 0, Math.PI * 2); c.fill();
    c.fillStyle = 'rgba(255,255,255,0.25)';
    c.beginPath(); c.ellipse(LAKE.x - 90, LAKE.y - 50, 110, 26, -0.3, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#e8e0c8';
    c.font = 'italic 28px Georgia, serif'; c.textAlign = 'center';
    c.fillText('Sunset Lake', LAKE.x, LAKE.y + 8);
    c.restore();
  }

  function drawTrack(c, ox, oy) {
    c.save();
    c.translate(-ox, -oy);
    const S = SAMPLES;
    // Asphalt: wide stroke along the centreline.
    c.lineJoin = 'round'; c.lineCap = 'round';
    c.strokeStyle = '#33302e'; c.lineWidth = TRACK_HALF * 2 + 16;
    c.beginPath();
    c.moveTo(track.samples[0].x, track.samples[0].y);
    for (let s = 1; s <= S; s++) { const p = track.samples[s % S]; c.lineTo(p.x, p.y); }
    c.closePath(); c.stroke();
    c.strokeStyle = '#454140'; c.lineWidth = TRACK_HALF * 2;
    c.stroke();
    // Edge lines.
    c.strokeStyle = '#e8e4d8'; c.lineWidth = 4;
    for (const off of [-TRACK_HALF + 6, TRACK_HALF - 6]) {
      c.beginPath();
      for (let s = 0; s <= S; s++) {
        const p = track.samples[s % S];
        const nx = Math.cos(p.heading + Math.PI / 2), ny = Math.sin(p.heading + Math.PI / 2);
        const x = p.x + nx * off, y = p.y + ny * off;
        if (s === 0) c.moveTo(x, y); else c.lineTo(x, y);
      }
      c.closePath(); c.stroke();
    }
    // Centre dashes.
    c.strokeStyle = 'rgba(232,228,216,0.55)'; c.lineWidth = 4;
    c.setLineDash([26, 34]);
    c.beginPath();
    c.moveTo(track.samples[0].x, track.samples[0].y);
    for (let s = 1; s <= S; s++) { const p = track.samples[s % S]; c.lineTo(p.x, p.y); }
    c.closePath(); c.stroke();
    c.setLineDash([]);
    // Red/white kerbs on the corners.
    for (let s = 0; s < S; s++) {
      const p = track.samples[s];
      if (Math.abs(p.curve) < 0.055) continue;
      const nx = Math.cos(p.heading + Math.PI / 2), ny = Math.sin(p.heading + Math.PI / 2);
      const side = p.curve > 0 ? 1 : -1;
      const red = (Math.floor(s / 6) % 2) === 0;
      c.strokeStyle = red ? '#d33a2c' : '#f2ede0';
      c.lineWidth = 12;
      c.beginPath();
      const a = track.samples[(s - 2 + S) % S], b = track.samples[(s + 2) % S];
      c.moveTo(a.x + nx * side * (TRACK_HALF - 2), a.y + ny * side * (TRACK_HALF - 2));
      c.lineTo(b.x + nx * side * (TRACK_HALF - 2), b.y + ny * side * (TRACK_HALF - 2));
      c.stroke();
    }
    drawStartLine(c);
    // Grandstand + pit building beside the main straight.
    c.fillStyle = '#5a5148';
    c.fillRect(880, 1620, 420, 46);
    c.fillStyle = '#8a7f72';
    for (let i = 0; i < 10; i++) c.fillRect(892 + i * 42, 1628, 30, 12);
    c.fillStyle = '#2c2a28';
    c.font = 'bold 26px system-ui, sans-serif'; c.textAlign = 'center';
    c.fillText('SUNSET RIDGE', 1090, 1700);
    c.fillStyle = '#c94f43';
    c.fillRect(1500, 1616, 260, 54);
    c.fillStyle = '#fff'; c.font = 'bold 24px system-ui, sans-serif';
    c.fillText('PIT LANE', 1630, 1650);
    c.restore();
  }

  function drawStartLine(c) {
    const s = track.samples[0];
    const nx = Math.cos(s.heading + Math.PI / 2), ny = Math.sin(s.heading + Math.PI / 2);
    const dx = Math.cos(s.heading), dy = Math.sin(s.heading);
    const sq = 15;
    for (let r = -5; r < 5; r++) {
      for (let col = 0; col < 2; col++) {
        const even = (r + col) % 2 === 0;
        c.fillStyle = even ? '#111' : '#f5f2e8';
        const cx = s.x + nx * (r * sq + sq / 2) + dx * (col * sq - sq);
        const cy = s.y + ny * (r * sq + sq / 2) + dy * (col * sq - sq);
        c.save();
        c.translate(cx, cy); c.rotate(s.heading);
        c.fillRect(-sq / 2, -sq / 2, sq, sq);
        c.restore();
      }
    }
    // Start gantry.
    c.strokeStyle = '#d8d2c2'; c.lineWidth = 10;
    c.beginPath();
    c.moveTo(s.x - nx * (TRACK_HALF + 8), s.y - ny * (TRACK_HALF + 8));
    c.lineTo(s.x - nx * (TRACK_HALF + 8), s.y - ny * (TRACK_HALF + 8) - 64);
    c.lineTo(s.x + nx * (TRACK_HALF + 8), s.y + ny * (TRACK_HALF + 8) - 64);
    c.lineTo(s.x + nx * (TRACK_HALF + 8), s.y + ny * (TRACK_HALF + 8));
    c.stroke();
  }

  function drawScenery(c, ox, oy) {
    c.save();
    c.translate(-ox, -oy);
    for (const t of scenery.trees) {
      c.fillStyle = 'rgba(0,0,0,0.18)';
      c.beginPath(); c.ellipse(t.x + 6, t.y + 8, t.r, t.r * 0.6, 0, 0, Math.PI * 2); c.fill();
      c.fillStyle = t.shade > 0.5 ? '#2c6e2e' : '#357a35';
      c.beginPath(); c.arc(t.x, t.y, t.r, 0, Math.PI * 2); c.fill();
      c.fillStyle = '#3f9142';
      c.beginPath(); c.arc(t.x - t.r * 0.3, t.y - t.r * 0.3, t.r * 0.55, 0, Math.PI * 2); c.fill();
    }
    for (const st of scenery.stacks) {
      c.fillStyle = '#222';
      c.beginPath(); c.arc(st.x, st.y, 13, 0, Math.PI * 2); c.fill();
      c.fillStyle = '#f2ede0';
      c.beginPath(); c.arc(st.x, st.y, 9, 0, Math.PI * 2); c.fill();
      c.fillStyle = '#222';
      c.beginPath(); c.arc(st.x, st.y, 4, 0, Math.PI * 2); c.fill();
    }
    c.restore();
  }

  // ---- cars ----
  function drawCar(car) {
    const x = car.x - cam.x, y = car.y - cam.y;
    if (x < -80 || x > VIEW.w + 80 || y < -80 || y > VIEW.h + 80) return;
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath(); ctx.ellipse(2, 4, 26, 15, car.heading, 0, Math.PI * 2); ctx.fill();
    ctx.rotate(car.heading);
    const spec = car.spec;
    // Wheels.
    ctx.fillStyle = '#161513';
    for (const [wx, wy] of [[-15, -13], [15, -13], [-15, 13], [15, 13]]) {
      ctx.fillRect(wx - 6, wy - 4, 12, 8);
    }
    // Body by silhouette.
    ctx.fillStyle = spec.color;
    ctx.strokeStyle = spec.dark; ctx.lineWidth = 2;
    ctx.beginPath();
    if (spec.shape === 'wedge') {
      ctx.moveTo(26, 0); ctx.lineTo(12, -11); ctx.lineTo(-20, -11); ctx.lineTo(-26, -6);
      ctx.lineTo(-26, 6); ctx.lineTo(-20, 11); ctx.lineTo(12, 11); ctx.closePath();
    } else if (spec.shape === 'hatch') {
      ctx.moveTo(22, -10); ctx.lineTo(24, 0); ctx.lineTo(22, 10); ctx.lineTo(-22, 10);
      ctx.lineTo(-24, -10); ctx.closePath();
      ctx.moveTo(10, -10); ctx.lineTo(-14, -10); ctx.lineTo(-14, 10); ctx.lineTo(10, 10); ctx.closePath();
    } else if (spec.shape === 'long') {
      ctx.moveTo(30, -8); ctx.lineTo(30, 8); ctx.lineTo(-24, 10); ctx.lineTo(-28, 0); ctx.lineTo(-24, -10); ctx.closePath();
    } else { // compact
      ctx.moveTo(20, -9); ctx.lineTo(24, 0); ctx.lineTo(20, 9); ctx.lineTo(-18, 9); ctx.lineTo(-22, 0); ctx.lineTo(-18, -9); ctx.closePath();
    }
    ctx.fill(); ctx.stroke();
    // Windshield + roof.
    ctx.fillStyle = 'rgba(20,30,44,0.9)';
    if (spec.shape === 'wedge') { ctx.fillRect(-2, -8, 12, 16); }
    else if (spec.shape === 'hatch') { ctx.fillRect(-12, -8, 16, 16); }
    else if (spec.shape === 'long') { ctx.fillRect(2, -7, 10, 14); }
    else { ctx.fillRect(-6, -7, 12, 14); }
    // Spoiler for the wedge, roof stripe for the rest.
    if (spec.shape === 'wedge') {
      ctx.fillStyle = spec.dark; ctx.fillRect(-27, -13, 5, 26);
    } else {
      ctx.fillStyle = spec.dark; ctx.fillRect(-16, -2, 10, 4);
    }
    // Number.
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 13px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(String(spec.num), -8, 0);
    // Player marker.
    if (spec.player) {
      ctx.fillStyle = '#ffd23d';
      ctx.beginPath(); ctx.moveTo(0, -24); ctx.lineTo(-7, -34); ctx.lineTo(7, -34); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  }

  function drawSkidsAndPuffs(dt) {
    ctx.save();
    ctx.translate(-cam.x, -cam.y);
    ctx.strokeStyle = 'rgba(20,18,16,0.55)'; ctx.lineWidth = 5; ctx.lineCap = 'round';
    for (let i = skidMarks.length - 1; i >= 0; i--) {
      const m = skidMarks[i];
      m.life -= dt;
      if (m.life <= 0) { skidMarks.splice(i, 1); continue; }
      ctx.globalAlpha = Math.min(0.6, m.life / 4);
      ctx.beginPath(); ctx.moveTo(m.x1, m.y1); ctx.lineTo(m.x2, m.y2); ctx.stroke();
    }
    ctx.globalAlpha = 1;
    for (let i = puffs.length - 1; i >= 0; i--) {
      const p = puffs[i];
      p.life -= dt; p.r += 26 * dt;
      if (p.life <= 0) { puffs.splice(i, 1); continue; }
      ctx.fillStyle = `rgba(230,228,222,${Math.min(0.5, p.life * 0.5)})`;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  // ---- HUD ----
  function panel(x, y, w, h, alpha = 0.82) {
    ctx.fillStyle = `rgba(12,14,18,${alpha})`;
    roundRect(x, y, w, h, 10); ctx.fill();
  }
  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function drawHud(race) {
    const p = race.player;
    // On the results screen the badge shows the player's finishing place.
    const pos = race.state === 'finished' && race.results
      ? race.results.findIndex((r) => r.player) + 1
      : race.playerPosition();
    const lapShow = Math.min(p.lap + 1, RACE_LAPS);
    ctx.textBaseline = 'alphabetic';
    // Top-left: lap counter.
    panel(16, 14, 190, 64);
    ctx.fillStyle = '#ffd23d'; ctx.font = 'bold 26px system-ui, sans-serif'; ctx.textAlign = 'left';
    ctx.fillText(`LAP ${lapShow}/${RACE_LAPS}`, 30, 42);
    ctx.fillStyle = '#cfd3da'; ctx.font = '15px system-ui, sans-serif';
    ctx.fillText(p.bestLap ? `BEST ${fmtTime(p.bestLap)}` : 'BEST --:--.---', 30, 66);
    // Top-centre: position.
    panel(VIEW.w / 2 - 80, 14, 160, 64);
    ctx.fillStyle = '#fff'; ctx.font = 'bold 30px system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(ORDINALS[pos - 1], VIEW.w / 2, 46);
    ctx.fillStyle = '#ffd23d'; ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.fillText(`OF ${race.cars.length}`, VIEW.w / 2, 68);
    // Top-right: race time + lap time.
    panel(VIEW.w - 216, 14, 200, 64);
    ctx.fillStyle = '#fff'; ctx.font = 'bold 22px system-ui, sans-serif'; ctx.textAlign = 'right';
    ctx.fillText(fmtTime(race.time), VIEW.w - 30, 40);
    ctx.fillStyle = '#cfd3da'; ctx.font = '14px system-ui, sans-serif';
    ctx.fillText(p.lastLap ? `LAST ${fmtTime(p.lastLap)}` : 'LAST --:--.---', VIEW.w - 30, 64);
    // Bottom-right: speed readout.
    panel(VIEW.w - 216, VIEW.h - 96, 200, 82);
    ctx.fillStyle = '#fff'; ctx.font = 'bold 44px system-ui, sans-serif'; ctx.textAlign = 'right';
    ctx.fillText(String(toKmh(p.speed)), VIEW.w - 78, VIEW.h - 40);
    ctx.fillStyle = '#ffd23d'; ctx.font = 'bold 15px system-ui, sans-serif'; ctx.textAlign = 'left';
    ctx.fillText('km/h', VIEW.w - 72, VIEW.h - 40);
    // Speed bar.
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.fillRect(VIEW.w - 200, VIEW.h - 28, 168, 8);
    ctx.fillStyle = p.offTrack ? '#e2483d' : '#ffd23d';
    ctx.fillRect(VIEW.w - 200, VIEW.h - 28, 168 * Math.min(1, Math.abs(p.speed) / 565), 8);
    if (p.offTrack) {
      ctx.fillStyle = '#ff6b5e'; ctx.font = 'bold 14px system-ui, sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('OFF TRACK', VIEW.w - 116, VIEW.h - 104);
    }
    drawMinimap(race);
    // Centre message.
    if (race.messageT > 0 && race.message) {
      ctx.globalAlpha = Math.min(1, race.messageT);
      ctx.fillStyle = '#fff'; ctx.font = 'bold 54px system-ui, sans-serif'; ctx.textAlign = 'center';
      ctx.shadowColor = 'rgba(0,0,0,0.6)'; ctx.shadowBlur = 12;
      ctx.fillText(race.message, VIEW.w / 2, 210);
      ctx.shadowBlur = 0; ctx.globalAlpha = 1;
    }
    // Pause + mute buttons (top-right corner, below the timer).
    drawIconButton(VIEW.w - 52, 92, 36, race.paused ? '▶' : '❚❚', 'pause');
    drawIconButton(VIEW.w - 52, 136, 36, race.audioMuted ? '✕' : '♪', 'mute');
  }

  function drawIconButton(x, y, s, glyph, id) {
    panel(x, y, s, s, 0.7);
    ctx.fillStyle = '#fff'; ctx.font = 'bold 17px system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(glyph, x + s / 2, y + s / 2 + 6);
    buttons[id] = { x, y, w: s, h: s };
  }

  function drawMinimap(race) {
    const mw = 190, mh = 128, mx = 16, my = VIEW.h - mh - 16;
    panel(mx, my, mw, mh, 0.78);
    const sx = (mw - 24) / WORLD.w, sy = (mh - 24) / WORLD.h;
    const ox = mx + 12, oy = my + 12;
    ctx.strokeStyle = '#e8e4d8'; ctx.lineWidth = 5; ctx.lineJoin = 'round';
    ctx.beginPath();
    for (let s = 0; s <= SAMPLES; s++) {
      const p = track.samples[s % SAMPLES];
      const x = ox + p.x * sx, y = oy + p.y * sy;
      if (s === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.closePath(); ctx.stroke();
    // Start line tick.
    const s0 = track.samples[0];
    ctx.strokeStyle = '#ffd23d'; ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(ox + s0.x * sx - 5, oy + s0.y * sy); ctx.lineTo(ox + s0.x * sx + 5, oy + s0.y * sy); ctx.stroke();
    for (const car of race.cars) {
      ctx.fillStyle = car.spec.color;
      ctx.beginPath();
      ctx.arc(ox + car.x * sx, oy + car.y * sy, car.spec.player ? 5 : 4, 0, Math.PI * 2);
      ctx.fill();
      if (car.spec.player) { ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.stroke(); }
    }
    ctx.fillStyle = '#cfd3da'; ctx.font = '11px system-ui, sans-serif'; ctx.textAlign = 'left';
    ctx.fillText('CRESCENT RIDGE', mx + 8, my + mh - 6);
  }

  // ---- screens ----
  function drawTitle(race) {
    ctx.fillStyle = 'rgba(8,10,14,0.45)';
    ctx.fillRect(0, 0, VIEW.w, VIEW.h);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd23d'; ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.fillText('MAKE.FUN  ·  BEST RACING GAME', VIEW.w / 2, 128);
    ctx.fillStyle = '#fff'; ctx.font = 'bold 64px system-ui, sans-serif';
    ctx.shadowColor = 'rgba(0,0,0,0.7)'; ctx.shadowBlur = 16;
    ctx.fillText('SUNSET RIDGE', VIEW.w / 2, 196);
    ctx.fillText('GRAND PRIX', VIEW.w / 2, 262);
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#ffd23d'; ctx.font = 'bold 24px system-ui, sans-serif';
    ctx.fillText('3 LAPS  ·  CRESCENT RIDGE CIRCUIT  ·  4 DRIVERS', VIEW.w / 2, 306);
    ctx.fillStyle = '#e8e4d8'; ctx.font = '19px system-ui, sans-serif';
    ctx.fillText('↑ / W accelerate    ↓ / S brake    ← → steer    SPACE drift', VIEW.w / 2, 352);
    ctx.fillText('Mouse: hold to throttle, drag left / right to steer', VIEW.w / 2, 380);
    ctx.fillText('Beat Comet, Bolt and Nova — brake early for the hairpin.', VIEW.w / 2, 412);
    drawButton(VIEW.w / 2 - 130, 448, 260, 64, 'START RACE', 'start');
    ctx.fillStyle = '#9aa0aa'; ctx.font = '15px system-ui, sans-serif';
    ctx.fillText('or press ENTER', VIEW.w / 2, 540);
  }

  function drawButton(x, y, w, h, label, id) {
    ctx.fillStyle = '#e2483d';
    roundRect(x, y, w, h, 12); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.font = 'bold 26px system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText(label, x + w / 2, y + h / 2 + 9);
    buttons[id] = { x, y, w, h };
  }

  function drawCountdown(race) {
    const n = 3 - Math.floor(race.countT);
    ctx.textAlign = 'center';
    // Start lights.
    const cy = 150;
    for (let i = 0; i < 3; i++) {
      const lit = race.countT >= i && race.countT < i + 1;
      ctx.fillStyle = lit ? '#ff3b30' : '#3a3d42';
      ctx.beginPath(); ctx.arc(VIEW.w / 2 - 52 + i * 52, cy, 24, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#111'; ctx.lineWidth = 3; ctx.stroke();
    }
    if (n >= 1) {
      ctx.fillStyle = '#fff'; ctx.font = 'bold 110px system-ui, sans-serif';
      ctx.shadowColor = 'rgba(0,0,0,0.7)'; ctx.shadowBlur = 18;
      ctx.fillText(String(n), VIEW.w / 2, 330);
      ctx.shadowBlur = 0;
    }
    ctx.fillStyle = '#e8e4d8'; ctx.font = '20px system-ui, sans-serif';
    ctx.fillText('Lights out in…', VIEW.w / 2, 96);
  }

  function drawResults(race) {
    ctx.fillStyle = 'rgba(8,10,14,0.62)';
    ctx.fillRect(0, 0, VIEW.w, VIEW.h);
    const p = race.player;
    const pos = race.results ? race.results.findIndex((r) => r.player) + 1 : 4;
    ctx.textAlign = 'center';
    ctx.fillStyle = pos === 1 ? '#ffd23d' : '#fff';
    ctx.font = 'bold 56px system-ui, sans-serif';
    ctx.shadowColor = 'rgba(0,0,0,0.7)'; ctx.shadowBlur = 14;
    ctx.fillText(pos === 1 ? 'YOU WIN!' : `YOU FINISHED ${ORDINALS[pos - 1].toUpperCase()}`, VIEW.w / 2, 120);
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#e8e4d8'; ctx.font = '20px system-ui, sans-serif';
    ctx.fillText(`Total ${fmtTime(p.totalTime)}   ·   Best lap ${fmtTime(p.bestLap)}`, VIEW.w / 2, 158);
    // Results table.
    panel(VIEW.w / 2 - 250, 186, 500, 240);
    ctx.textAlign = 'left';
    (race.results || []).forEach((r, i) => {
      const y = 226 + i * 52;
      ctx.fillStyle = r.color;
      ctx.fillRect(VIEW.w / 2 - 230, y - 18, 14, 14);
      ctx.fillStyle = r.player ? '#ffd23d' : '#fff';
      ctx.font = 'bold 22px system-ui, sans-serif';
      ctx.fillText(`${r.place}.  ${r.name}`, VIEW.w / 2 - 206, y);
      ctx.fillStyle = '#cfd3da'; ctx.font = '18px system-ui, sans-serif'; ctx.textAlign = 'right';
      ctx.fillText(fmtTime(r.time), VIEW.w / 2 + 230, y);
      ctx.textAlign = 'left';
    });
    drawButton(VIEW.w / 2 - 130, 452, 260, 64, 'RACE AGAIN', 'restart');
    ctx.fillStyle = '#9aa0aa'; ctx.font = '15px system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('or press R', VIEW.w / 2, 544);
  }

  function drawPaused() {
    ctx.fillStyle = 'rgba(8,10,14,0.55)';
    ctx.fillRect(0, 0, VIEW.w, VIEW.h);
    ctx.fillStyle = '#fff'; ctx.font = 'bold 48px system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('PAUSED', VIEW.w / 2, VIEW.h / 2 - 10);
    ctx.fillStyle = '#cfd3da'; ctx.font = '19px system-ui, sans-serif';
    ctx.fillText('Press P or tap ❚❚ to resume', VIEW.w / 2, VIEW.h / 2 + 30);
  }

  const buttons = {};

  const renderer = {
    buttons,
    skidCount() { return skidMarks.length; },
    addSkid(x1, y1, x2, y2) {
      if (skidMarks.length > 420) skidMarks.shift();
      skidMarks.push({ x1, y1, x2, y2, life: 6 });
    },
    addPuff(x, y) {
      if (puffs.length > 120) puffs.shift();
      puffs.push({ x, y, r: 7, life: 0.9 });
    },
    render(race, dt) {
      const p = race.player;
      updateCamera(p);
      ctx.drawImage(worldCanvas, cam.x + 200, cam.y + 200, VIEW.w, VIEW.h, 0, 0, VIEW.w, VIEW.h);
      drawSkidsAndPuffs(dt);
      // Draw far cars first so the player sits on top when overlapped.
      const sorted = [...race.cars].sort((a, b) => (a.spec.player ? 1 : 0) - (b.spec.player ? 1 : 0));
      for (const car of sorted) drawCar(car);
      drawHud(race);
      if (race.state === 'title') drawTitle(race);
      else if (race.state === 'countdown') drawCountdown(race);
      else if (race.state === 'finished') drawResults(race);
      if (race.paused) drawPaused();
    },
    screenPos: carScreenPos,
  };
  return renderer;
}
