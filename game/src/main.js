/* EMBER CLASH — main.js
 * Game loop, screens, rounds and the HUD. One match is best of three
 * 60-second rounds; the first fighter to take two rounds wins the match.
 * Screens: title -> intro (ROUND n / FIGHT!) -> fight -> round end ->
 * match end. ?demo=1 runs an AI-vs-AI attract match; ?shot=title|fight|
 * special|ko stages a fixed, reachable game state for screenshots. */
'use strict';

const Game = (() => {
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  const W = 1280, H = 720;
  const ROUND_TIME = 60 * 60; // frames
  const params = new URLSearchParams(location.search);
  const demoMode = params.get('demo') === '1';
  const shotMode = params.get('shot') || null;

  let p1, p2;
  let screen = 'title'; // title | intro | fight | roundEnd | matchEnd
  let screenFrame = 0;
  let roundNum = 1;
  let timer = ROUND_TIME;
  let roundWinner = null;
  let matchWinner = null;
  let slowmo = 1;       // timescale during the KO moment
  let slowmoFrames = 0;
  let frame = 0;
  let frozen = false;   // staged screenshot mode: render, do not simulate
  let introText = '';
  let banner = null;    // {text, sub, frames}

  function newFighters() {
    p1 = new Fighter('rue', 420, 1);
    p2 = new Fighter('bayu', 860, -1);
    Combat.reset();
  }

  function startMatch() {
    newFighters();
    roundNum = 1;
    matchWinner = null;
    startRound();
  }

  function startRound() {
    p1.hp = p1.cfg.hp; p2.hp = p2.cfg.hp;
    p1.meter = 0; p2.meter = 0;
    p1.x = 420; p2.x = 860;
    p1.y = GROUND_Y; p2.y = GROUND_Y;
    p1.vx = 0; p2.vx = 0; p1.vy = 0; p2.vy = 0;
    p1.state = 'idle'; p2.state = 'idle';
    p1.frame = 0; p2.frame = 0;
    p1.combo = 0; p2.combo = 0;
    timer = ROUND_TIME;
    Combat.reset();
    screen = 'intro';
    screenFrame = 0;
    introText = 'ROUND ' + roundNum;
    Sfx.round();
  }

  function endRound(winner) {
    roundWinner = winner;
    if (winner) {
      winner.wins++;
      winner.state = 'win';
      winner.frame = 0;
      banner = { text: 'K.O.!', sub: winner.cfg.name + ' TAKES ROUND ' + roundNum, frames: 110 };
      slowmo = 0.25;
      slowmoFrames = 46;
      Sfx.ko();
    } else {
      banner = { text: 'DRAW', sub: 'NO WINNER THIS ROUND', frames: 110 };
    }
    screen = 'roundEnd';
    screenFrame = 0;
  }

  function endMatch(winner) {
    matchWinner = winner;
    screen = 'matchEnd';
    screenFrame = 0;
    banner = { text: winner.cfg.name + ' WINS!', sub: winner.cfg.title + ' — CHAMPION OF THE EMBER ARENA', frames: 9999 };
  }

  function stepFight() {
    // Timer.
    if (timer > 0) {
      timer--;
      if (timer === 0) {
        const winner = p1.hp === p2.hp ? null : (p1.hp > p2.hp ? p1 : p2);
        endRound(winner);
        return;
      }
    }

    // Intents: human keys, or the demo brain in attract mode.
    let i1 = null, i2 = null;
    if (screen === 'fight') {
      i1 = demoMode ? DemoAI.decide(p1, p2, frame) : Input.readPlayer(Input.P1);
      i2 = demoMode ? DemoAI.decide(p2, p1, frame + 31) : Input.readPlayer(Input.P2);
    }
    p1.update(i1, p2);
    p2.update(i2, p1);

    // Keep the fighters from walking through each other.
    const minGap = (p1.cfg.width + p2.cfg.width) / 2 - 6;
    if (Math.abs(p1.x - p2.x) < minGap && p1.y > GROUND_Y - 10 && p2.y > GROUND_Y - 10) {
      const mid = (p1.x + p2.x) / 2;
      const dir = p1.x < p2.x ? -1 : 1;
      p1.x = mid + dir * minGap / 2;
      p2.x = mid - dir * minGap / 2;
    }

    Combat.update(p1, p2);

    // KO ends the round (once the loser has hit the floor).
    const loser = !p1.alive ? p1 : (!p2.alive ? p2 : null);
    if (loser && screen === 'fight') {
      endRound(loser === p1 ? p2 : p1);
    }
  }

  function update() {
    frame++;
    if (banner && banner.frames < 9000) {
      banner.frames--;
      if (banner.frames <= 0) banner = null;
    }
    if (slowmoFrames > 0) {
      slowmoFrames--;
      if (slowmoFrames === 0) slowmo = 1;
    }

    switch (screen) {
      case 'title':
        if (Input.hit('Enter')) { Sfx.unlock(); startMatch(); }
        break;
      case 'intro':
        screenFrame++;
        if (screenFrame === 55) { introText = 'FIGHT!'; Sfx.fight(); }
        if (screenFrame > 85) { screen = 'fight'; screenFrame = 0; }
        break;
      case 'fight':
        // KO slow-mo: step the simulation only every 4th frame.
        if (slowmo < 1) { if (frame % 4 === 0) stepFight(); }
        else stepFight();
        break;
      case 'roundEnd':
        screenFrame++;
        // Loser stays down; winner idles in triumph.
        p1.update(null, p2);
        p2.update(null, p1);
        Combat.update(p1, p2);
        if (screenFrame > 130) {
          if (roundWinner && roundWinner.wins >= 2) endMatch(roundWinner);
          else { roundNum++; startRound(); }
        }
        break;
      case 'matchEnd':
        screenFrame++;
        p1.update(null, p2);
        p2.update(null, p1);
        if (Input.hit('Enter') && screenFrame > 40) startMatch();
        break;
    }
    Input.endFrame();
  }

  /* ---------------- HUD ---------------- */

  function healthBar(x, y, w, hp, max, alignRight, color, name, title, wins) {
    ctx.save();
    // Frame.
    ctx.fillStyle = 'rgba(10,6,16,0.85)';
    ctx.beginPath();
    ctx.roundRect(x - 4, y - 4, w + 8, 34, 6);
    ctx.fill();
    // Empty track.
    ctx.fillStyle = '#3a2430';
    ctx.fillRect(x, y, w, 26);
    // Fill, draining from the outer edge inward.
    const frac = Math.max(0, hp / max);
    const fw = w * frac;
    const grad = ctx.createLinearGradient(x, y, x + w, y);
    if (alignRight) { grad.addColorStop(0, '#ff5a2e'); grad.addColorStop(1, '#ffd24d'); }
    else { grad.addColorStop(0, '#ffd24d'); grad.addColorStop(1, '#ff5a2e'); }
    ctx.fillStyle = grad;
    ctx.fillRect(alignRight ? x + (w - fw) : x, y, fw, 26);
    // Low-health pulse.
    if (frac < 0.25 && Math.floor(frame / 18) % 2 === 0) {
      ctx.strokeStyle = '#ff2e2e';
      ctx.lineWidth = 3;
      ctx.strokeRect(x - 1, y - 1, w + 2, 28);
    }
    // Name + title.
    ctx.font = 'bold 20px "Trebuchet MS", Verdana, sans-serif';
    ctx.textAlign = alignRight ? 'right' : 'left';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(name, alignRight ? x + w : x, y + 52);
    ctx.font = '13px "Trebuchet MS", Verdana, sans-serif';
    ctx.fillStyle = color;
    ctx.fillText(title, alignRight ? x + w : x, y + 70);
    // Round pips.
    for (let i = 0; i < 2; i++) {
      const px = alignRight ? x + w - 14 - i * 26 : x + 14 + i * 26;
      ctx.beginPath();
      ctx.arc(px, y + 84, 8, 0, Math.PI * 2);
      ctx.fillStyle = i < wins ? '#ffd24d' : 'rgba(255,255,255,0.25)';
      ctx.fill();
      ctx.strokeStyle = '#00000088';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawHUD() {
    // Top bar.
    healthBar(36, 26, 470, p1.hp, p1.cfg.hp, false, '#ff9d5c', 'P1 · RUE', 'EMBER FOX — WASD + F/G/H', p1.wins);
    healthBar(774, 26, 470, p2.hp, p2.cfg.hp, true, '#7fe0d4', 'BAYU · P2', 'STONE BADGER — ARROWS + , . /', p2.wins);
    // Timer.
    const secs = Math.ceil(timer / 60);
    ctx.save();
    ctx.fillStyle = 'rgba(10,6,16,0.85)';
    ctx.beginPath();
    ctx.arc(640, 46, 34, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ffd24d';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.font = 'bold 30px "Trebuchet MS", Verdana, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = secs <= 10 ? '#ff5a4d' : '#ffffff';
    ctx.fillText(String(secs), 640, 48);
    ctx.restore();

    // Meter bars, bottom corners.
    drawMeter(36, H - 44, p1, false);
    drawMeter(1244, H - 44, p2, true);

    // Combo callout.
    if (p1.combo >= 2) drawCombo(330, 150, p1);
    if (p2.combo >= 2) drawCombo(950, 150, p2);

    // Round banner.
    if (banner) {
      const alpha = banner.frames >= 9000 ? 1 : Math.min(1, Math.max(0, (110 - banner.frames) / 12) + 0.2);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.textAlign = 'center';
      ctx.font = 'bold 84px "Trebuchet MS", Verdana, sans-serif';
      ctx.lineWidth = 10;
      ctx.strokeStyle = 'rgba(0,0,0,0.75)';
      ctx.strokeText(banner.text, 640, 300);
      const grad = ctx.createLinearGradient(0, 240, 0, 310);
      grad.addColorStop(0, '#ffe14d');
      grad.addColorStop(1, '#ff5a2e');
      ctx.fillStyle = grad;
      ctx.fillText(banner.text, 640, 300);
      ctx.font = 'bold 24px "Trebuchet MS", Verdana, sans-serif';
      ctx.fillStyle = '#ffffff';
      ctx.lineWidth = 5;
      ctx.strokeText(banner.sub, 640, 344);
      ctx.fillText(banner.sub, 640, 344);
      ctx.restore();
    }
  }

  function drawMeter(x, y, f, alignRight) {
    const w = 260, h = 16;
    const bx = alignRight ? x - w : x;
    ctx.save();
    ctx.fillStyle = 'rgba(10,6,16,0.8)';
    ctx.fillRect(bx - 3, y - 3, w + 6, h + 6);
    ctx.fillStyle = '#2a1a30';
    ctx.fillRect(bx, y, w, h);
    const frac = f.meter / 100;
    const grad = ctx.createLinearGradient(bx, y, bx + w, y);
    grad.addColorStop(0, '#ff9d00');
    grad.addColorStop(1, '#ffe14d');
    ctx.fillStyle = grad;
    ctx.fillRect(alignRight ? bx + (w - w * frac) : bx, y, w * frac, h);
    if (frac >= 1) {
      ctx.strokeStyle = Math.floor(frame / 10) % 2 ? '#ffe14d' : '#ffffff';
      ctx.lineWidth = 2;
      ctx.strokeRect(bx - 3, y - 3, w + 6, h + 6);
    }
    ctx.font = 'bold 13px "Trebuchet MS", Verdana, sans-serif';
    ctx.textAlign = alignRight ? 'right' : 'left';
    ctx.fillStyle = '#e8dcc8';
    ctx.fillText('EMBER ' + (f.meter >= f.cfg.special.cost ? '— SPECIAL READY (H / /)' : ''), alignRight ? bx + w : bx, y - 8);
    ctx.restore();
  }

  function drawCombo(x, y, f) {
    ctx.save();
    ctx.textAlign = 'center';
    ctx.font = 'bold 34px "Trebuchet MS", Verdana, sans-serif';
    ctx.lineWidth = 6;
    ctx.strokeStyle = 'rgba(0,0,0,0.7)';
    ctx.strokeText(f.combo + ' HITS!', x, y);
    ctx.fillStyle = '#ff9d00';
    ctx.fillText(f.combo + ' HITS!', x, y);
    ctx.restore();
  }

  /* ---------------- screens ---------------- */

  function drawTitle() {
    ctx.save();
    ctx.textAlign = 'center';
    // Logo.
    ctx.font = 'bold 110px "Trebuchet MS", Verdana, sans-serif';
    ctx.lineWidth = 12;
    ctx.strokeStyle = 'rgba(0,0,0,0.8)';
    ctx.strokeText('EMBER CLASH', 640, 190);
    const grad = ctx.createLinearGradient(0, 110, 0, 200);
    grad.addColorStop(0, '#ffe14d');
    grad.addColorStop(0.55, '#ff7a1a');
    grad.addColorStop(1, '#ff3d00');
    ctx.fillStyle = grad;
    ctx.fillText('EMBER CLASH', 640, 190);
    ctx.font = 'bold 26px "Trebuchet MS", Verdana, sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.fillText('A TWO-PLAYER FIGHTING GAME', 640, 232);

    // Fighter cards.
    drawTitleCard(330, 300, p1, 'PLAYER 1', 'A/D move · W jump · S block', 'F jab · G kick · H ember bolt');
    drawTitleCard(950, 300, p2, 'PLAYER 2', '←/→ move · ↑ jump · ↓ block', ', jab · . kick · / stone shot');

    // Start prompt, blinking.
    if (Math.floor(frame / 30) % 2 === 0) {
      ctx.font = 'bold 30px "Trebuchet MS", Verdana, sans-serif';
      ctx.fillStyle = '#ffe14d';
      ctx.fillText('PRESS ENTER TO FIGHT', 640, 620);
    }
    ctx.font = '16px "Trebuchet MS", Verdana, sans-serif';
    ctx.fillStyle = '#c9b8d6';
    ctx.fillText('First to 2 rounds takes the match · Block to stop chip damage · Land hits to charge your EMBER meter', 640, 660);
    ctx.fillText('M mute · An original game: no borrowed characters, art or music', 640, 686);
    ctx.restore();
  }

  function drawTitleCard(cx, y, f, label, line1, line2) {
    ctx.save();
    ctx.translate(cx, y);
    ctx.fillStyle = 'rgba(10,6,16,0.72)';
    ctx.beginPath();
    ctx.roundRect(-190, -10, 380, 250, 12);
    ctx.fill();
    ctx.strokeStyle = f.cfg.body;
    ctx.lineWidth = 3;
    ctx.stroke();
    // Mini fighter portrait, drawn by the same renderer.
    ctx.save();
    ctx.translate(0, 150);
    ctx.scale(1.15, 1.15);
    const keep = { x: f.x, y: f.y, state: f.state, frame: f.frame };
    f.x = 0; f.y = 0; f.state = 'idle'; f.frame = frame;
    drawFighter(ctx, f);
    f.x = keep.x; f.y = keep.y; f.state = keep.state; f.frame = keep.frame;
    ctx.restore();
    ctx.textAlign = 'center';
    ctx.font = 'bold 15px "Trebuchet MS", Verdana, sans-serif';
    ctx.fillStyle = '#ffd24d';
    ctx.fillText(label, 0, 14);
    ctx.font = 'bold 30px "Trebuchet MS", Verdana, sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(f.cfg.name + ' — ' + f.cfg.title, 0, 196);
    ctx.font = '15px "Trebuchet MS", Verdana, sans-serif';
    ctx.fillStyle = '#e8dcc8';
    ctx.fillText(line1, 0, 218);
    ctx.fillText(line2, 0, 238 - 2);
    ctx.restore();
  }

  function drawIntro() {
    ctx.save();
    ctx.textAlign = 'center';
    ctx.font = 'bold 72px "Trebuchet MS", Verdana, sans-serif';
    ctx.lineWidth = 9;
    ctx.strokeStyle = 'rgba(0,0,0,0.75)';
    ctx.strokeText(introText, 640, 330);
    ctx.fillStyle = introText === 'FIGHT!' ? '#ff5a2e' : '#ffe14d';
    ctx.fillText(introText, 640, 330);
    ctx.restore();
  }

  function drawMatchEnd() {
    ctx.save();
    ctx.textAlign = 'center';
    ctx.font = '16px "Trebuchet MS", Verdana, sans-serif';
    ctx.fillStyle = '#e8dcc8';
    if (Math.floor(frame / 30) % 2 === 0 && screenFrame > 40) {
      ctx.font = 'bold 24px "Trebuchet MS", Verdana, sans-serif';
      ctx.fillStyle = '#ffe14d';
      ctx.fillText('PRESS ENTER FOR A REMATCH', 640, 420);
    }
    ctx.restore();
  }

  /* ---------------- staged screenshots ---------------- */

  function applyShot() {
    // Each shot stages a state the real game reaches, then freezes the
    // simulation so the frame stays put for the screenshot.
    startMatch();
    screen = 'fight';
    if (shotMode === 'title') {
      screen = 'title';
      frozen = true;
      return;
    }
    if (shotMode === 'fight') {
      p1.hp = 68; p2.hp = 74;
      p1.meter = 62; p2.meter = 40;
      p1.x = 560; p2.x = 700;
      p2.state = 'hurt'; p2.frame = 2; p2._hurtFrames = 16;
      p1.state = 'kick'; p1.frame = 12;
      Combat.spawnSpark(672, 430, '#ffe14d', 18);
      Combat.spawnText(672, 396, '10', '#ffd24d', false);
      p1.combo = 3;
    } else if (shotMode === 'special') {
      p1.hp = 82; p2.hp = 58;
      p1.meter = 12; p2.meter = 88;
      p1.x = 480; p2.x = 780;
      p1.state = 'special'; p1.frame = 20;
      p2.state = 'block';
      Combat.projectiles.push({
        owner: p1, x: 640, y: 430, vx: 8, dmg: 12, color: '#ff9d00', life: 200,
      });
      Combat.spawnSpark(640, 430, '#ff9d00', 10);
    } else if (shotMode === 'ko') {
      p1.hp = 41; p2.hp = 0;
      p1.wins = 1; p2.wins = 0;
      p1.x = 560; p2.x = 720;
      p2.state = 'ko'; p2.frame = 30;
      p1.state = 'win';
      banner = { text: 'K.O.!', sub: 'RUE TAKES ROUND 1', frames: 9999 };
      Combat.spawnSpark(700, 470, '#ffe14d', 22);
    }
    frozen = true;
  }

  /* ---------------- loop ---------------- */

  function draw() {
    ctx.save();
    const sh = Combat.getShake();
    if (sh > 0) ctx.translate((Math.random() - 0.5) * sh, (Math.random() - 0.5) * sh);
    Stage.draw(ctx, frame);
    if (screen !== 'title') {
      drawFighter(ctx, p1);
      drawFighter(ctx, p2);
    }
    Combat.draw(ctx);
    if (screen === 'title') drawTitle();
    else {
      drawHUD();
      if (screen === 'intro') drawIntro();
      if (screen === 'matchEnd') drawMatchEnd();
    }
    // Controls reminder during a fight.
    if (screen === 'fight') {
      ctx.save();
      ctx.font = '13px "Trebuchet MS", Verdana, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(232,220,200,0.75)';
      ctx.fillText('P1: A/D move · W jump · S block · F jab · G kick · H bolt      P2: ←/→ · ↑ · ↓ · , jab · . kick · / shot      M mute', 640, 706);
      ctx.restore();
    }
    ctx.restore();
  }

  function loop() {
    if (!frozen) update();
    draw();
    requestAnimationFrame(loop);
  }

  function init() {
    Input.install();
    newFighters();
    if (shotMode) applyShot();
    else if (demoMode) startMatch();
    // Debug handle for automated play-testing (state only, no secrets).
    window.__emberClash = {
      get screen() { return screen; },
      get p1() { return p1; },
      get p2() { return p2; },
      get timer() { return timer; },
      get frame() { return frame; },
      startMatch,
    };
    requestAnimationFrame(loop);
  }

  document.addEventListener('keydown', (e) => {
    if (e.code === 'KeyM') Sfx.toggleMute();
  });

  init();
  return { get screen() { return screen; }, get p1() { return p1; }, get p2() { return p2; } };
})();
