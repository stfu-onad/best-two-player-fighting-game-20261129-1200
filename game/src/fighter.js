/* EMBER CLASH — fighter.js
 * One Fighter class drives both combatants. The two characters differ in
 * stats, reach and silhouette: RUE the ember fox (fast, light, quick jab)
 * and BAYU the stone badger (slow, heavy, long-reaching kick).
 * A fighter is a small state machine: idle / walk / jump / block /
 * jab / kick / special / hurt / ko / win. Drawing is pure canvas vector
 * art — no image assets — so each fighter reads at a glance. */
'use strict';

const GROUND_Y = 560;
const STAGE_LEFT = 70;
const STAGE_RIGHT = 1210;

const CHARACTERS = {
  rue: {
    key: 'rue', name: 'RUE', title: 'EMBER FOX',
    body: '#ff7a1a', belly: '#ffd9a0', dark: '#c24e00', accent: '#ffe14d',
    width: 62, height: 132, walkSpeed: 4.4, jumpV: 13.5, hp: 100,
    jab:   { startup: 5, active: 4, recovery: 9,  damage: 6,  range: 78,  hitstun: 11, push: 3.5, stop: 4 },
    kick:  { startup: 10, active: 5, recovery: 15, damage: 10, range: 112, hitstun: 16, push: 6,   stop: 6 },
    special: { startup: 14, active: 2, recovery: 20, damage: 12, cost: 50, speed: 8, color: '#ff9d00' },
  },
  bayu: {
    key: 'bayu', name: 'BAYU', title: 'STONE BADGER',
    body: '#2e8f86', belly: '#d8efe8', dark: '#14524c', accent: '#e8e8e8',
    width: 78, height: 138, walkSpeed: 3.3, jumpV: 12.5, hp: 100,
    jab:   { startup: 7, active: 4, recovery: 11, damage: 8,  range: 84,  hitstun: 12, push: 4,   stop: 4 },
    kick:  { startup: 12, active: 5, recovery: 19, damage: 13, range: 122, hitstun: 18, push: 7,   stop: 7 },
    special: { startup: 16, active: 2, recovery: 22, damage: 14, cost: 50, speed: 6.5, color: '#7fe0d4' },
  },
};

class Fighter {
  constructor(charKey, x, facing) {
    this.cfg = CHARACTERS[charKey];
    this.x = x;
    this.y = GROUND_Y;
    this.vx = 0;
    this.vy = 0;
    this.facing = facing; // 1 faces right, -1 faces left
    this.hp = this.cfg.hp;
    this.meter = 0;
    this.state = 'idle';
    this.frame = 0;       // frames spent in current state
    this.onGround = true;
    this.wins = 0;
    this.attackHasHit = false;
    this.walkCycle = 0;
    this.flash = 0;       // white hurt flash frames
    this.combo = 0;       // consecutive hits this fighter landed (shown by HUD)
    this.comboTimer = 0;
  }

  get busy() {
    return ['jab', 'kick', 'special', 'hurt', 'ko'].includes(this.state);
  }

  get blocking() { return this.state === 'block'; }
  get alive() { return this.hp > 0; }

  startAttack(kind) {
    if (this.busy || !this.onGround) return false;
    this.state = kind;
    this.frame = 0;
    this.attackHasHit = false;
    if (kind === 'special') this.meter -= this.cfg.special.cost;
    return true;
  }

  takeHit(dmg, push, hitstun, blocked) {
    if (this.state === 'ko') return;
    if (blocked) {
      this.hp = Math.max(1, this.hp - 1); // chip damage, never kills
      this.state = 'hurt';
      this.frame = 0;
      this._hurtFrames = 8;
      this.vx = push * 0.5 * this.facing;
      Sfx.block();
      return;
    }
    this.hp = Math.max(0, this.hp - dmg);
    this.vx = push * this.facing;
    this.flash = 5;
    if (this.hp <= 0) {
      this.state = 'ko';
      this.frame = 0;
      this.vy = -6;
      this.onGround = false;
    } else {
      this.state = 'hurt';
      this.frame = 0;
      this._hurtFrames = hitstun;
    }
  }

  gainMeter(n) { this.meter = Math.min(100, this.meter + n); }

  // One simulation step. intent: {move, jump, block, jab, kick, special}
  // or null (no control: title screen / round end).
  update(intent, opponent) {
    this.frame++;
    if (this.flash > 0) this.flash--;
    if (this.comboTimer > 0) { this.comboTimer--; if (this.comboTimer === 0) this.combo = 0; }

    // Face the opponent while standing free.
    if (!this.busy && this.state !== 'win') {
      this.facing = opponent.x >= this.x ? 1 : -1;
    }

    switch (this.state) {
      case 'ko': break;
      case 'win': break;
      case 'hurt': {
        if (this.frame >= (this._hurtFrames || 12)) { this.state = 'idle'; this.frame = 0; }
        break;
      }
      case 'jab':
      case 'kick': {
        const atk = this.cfg[this.state];
        const total = atk.startup + atk.active + atk.recovery;
        if (this.frame >= total) { this.state = 'idle'; this.frame = 0; }
        break;
      }
      case 'special': {
        const atk = this.cfg.special;
        const total = atk.startup + atk.active + atk.recovery;
        if (this.frame >= total) { this.state = 'idle'; this.frame = 0; }
        break;
      }
      default: {
        if (!intent) { this.state = 'idle'; break; }
        if (intent.block && this.onGround) {
          this.state = 'block';
          this.vx = 0;
        } else if (intent.jab) {
          this.startAttack('jab');
          Sfx.whiff();
        } else if (intent.kick) {
          this.startAttack('kick');
          Sfx.whiff();
        } else if (intent.special && this.meter >= this.cfg.special.cost) {
          this.startAttack('special');
          Sfx.special();
        } else if (intent.jump && this.onGround) {
          this.vy = -this.cfg.jumpV;
          this.onGround = false;
          this.state = 'jump';
          Sfx.jump();
        } else if (intent.move !== 0) {
          this.state = 'walk';
          this.vx = intent.move * this.cfg.walkSpeed * this.facing;
          this.walkCycle += 0.35;
        } else {
          this.state = 'idle';
          this.vx = 0;
        }
        break;
      }
    }

    // Leaving block when the key is released.
    if (this.state === 'block' && intent && !intent.block) { this.state = 'idle'; this.frame = 0; }

    // Gravity and landing.
    if (!this.onGround) {
      this.vy += 0.7;
      this.y += this.vy;
      if (this.y >= GROUND_Y) {
        this.y = GROUND_Y;
        this.vy = 0;
        this.onGround = true;
        if (this.state === 'jump') { this.state = 'idle'; this.frame = 0; }
        Sfx.land();
        Combat.spawnDust(this.x, GROUND_Y, 6);
      }
    }

    // Horizontal motion with friction while hurt / knocked back.
    if (this.state === 'hurt' || this.state === 'ko') {
      this.x += this.vx;
      this.vx *= 0.82;
      if (Math.abs(this.vx) < 0.2) this.vx = 0;
    } else if (this.state === 'walk') {
      this.x += this.vx;
    }

    this.x = Math.max(STAGE_LEFT, Math.min(STAGE_RIGHT, this.x));
  }

  // Current attack hitbox while its active frames run, or null.
  attackBox() {
    if (this.state !== 'jab' && this.state !== 'kick') return null;
    const atk = this.cfg[this.state];
    if (this.frame < atk.startup || this.frame >= atk.startup + atk.active) return null;
    const reach = atk.range;
    return {
      x: this.facing === 1 ? this.x : this.x - reach,
      y: this.y - this.cfg.height * 0.75,
      w: reach,
      h: 46,
      dmg: atk.damage,
      hitstun: atk.hitstun,
      push: atk.push,
      stop: atk.stop,
      kind: this.state,
    };
  }

  bodyBox() {
    return {
      x: this.x - this.cfg.width / 2,
      y: this.y - this.cfg.height,
      w: this.cfg.width,
      h: this.cfg.height,
    };
  }
}

/* ---- drawing: pure canvas vector art, one silhouette per character ---- */

function drawFighter(ctx, f) {
  const c = f.cfg;
  const bob = f.state === 'idle' ? Math.sin(f.frame * 0.08) * 2 : 0;
  const walkSwing = f.state === 'walk' ? Math.sin(f.walkCycle) * 8 : 0;
  const ko = f.state === 'ko';
  const hurtLean = f.state === 'hurt' ? -0.18 : 0;
  const blockLean = f.state === 'block' ? 0.12 : 0;

  ctx.save();
  ctx.translate(f.x, f.y);
  // Ground shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(0, 2, c.width * 0.62, 8, 0, 0, Math.PI * 2);
  ctx.fill();

  if (ko) {
    // Lying flat, stars circling.
    ctx.rotate(f.facing * -Math.PI / 2 * 0.94);
    ctx.translate(0, -c.height * 0.18);
  } else {
    ctx.scale(f.facing, 1);
    ctx.rotate(hurtLean + blockLean);
    ctx.translate(0, bob);
  }

  const flash = f.flash > 0;
  const body = flash ? '#ffffff' : c.body;
  const dark = flash ? '#dddddd' : c.dark;
  const belly = flash ? '#ffffff' : c.belly;

  if (c.key === 'rue') drawFox(ctx, f, body, dark, belly, walkSwing);
  else drawBadger(ctx, f, body, dark, belly, walkSwing);

  ctx.restore();

  // Hurt flash ring + block shield shimmer.
  if (f.state === 'block') {
    ctx.save();
    ctx.strokeStyle = 'rgba(160,220,255,0.85)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(f.x + f.facing * 26, f.y - c.height * 0.55, 52, -1.2, 1.2);
    ctx.stroke();
    ctx.restore();
  }
}

function drawFox(ctx, f, body, dark, belly, swing) {
  const attacking = f.state === 'jab' || f.state === 'kick' || f.state === 'special';
  const ext = attacking ? 1 : 0;
  // Tail: big, curved, with cream tip.
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(-14, -58);
  ctx.quadraticCurveTo(-52, -70, -58, -34);
  ctx.quadraticCurveTo(-52, -16, -30, -26);
  ctx.quadraticCurveTo(-20, -38, -14, -58);
  ctx.fill();
  ctx.fillStyle = belly;
  ctx.beginPath();
  ctx.moveTo(-52, -44);
  ctx.quadraticCurveTo(-58, -34, -52, -26);
  ctx.quadraticCurveTo(-44, -30, -42, -38);
  ctx.fill();
  // Legs.
  ctx.fillStyle = dark;
  ctx.fillRect(-14, -34 + Math.max(0, swing), 10, 34 - Math.max(0, swing));
  ctx.fillRect(4, -34 + Math.max(0, -swing), 10, 34 - Math.max(0, -swing));
  // Body: slim torso leaning forward.
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(-18, -30);
  ctx.quadraticCurveTo(-22, -92, 2, -96);
  ctx.quadraticCurveTo(20, -94, 18, -34);
  ctx.quadraticCurveTo(0, -26, -18, -30);
  ctx.fill();
  // Belly patch.
  ctx.fillStyle = belly;
  ctx.beginPath();
  ctx.ellipse(4, -62, 9, 24, 0.12, 0, Math.PI * 2);
  ctx.fill();
  // Head with pointy ears.
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(-8, -118);
  ctx.lineTo(-14, -146);
  ctx.lineTo(2, -128);
  ctx.lineTo(10, -148);
  ctx.lineTo(16, -120);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.arc(2, -106, 20, 0, Math.PI * 2);
  ctx.fill();
  // Snout + nose + eye.
  ctx.fillStyle = belly;
  ctx.beginPath();
  ctx.moveTo(14, -110);
  ctx.lineTo(34, -102);
  ctx.lineTo(14, -96);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#1a0f08';
  ctx.beginPath();
  ctx.arc(30, -103, 3.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(10, -112, 3, 0, Math.PI * 2);
  ctx.fill();
  // Arms: jab extends the front arm, kick lifts the leg, special glows.
  if (f.state === 'jab') {
    ctx.strokeStyle = body;
    ctx.lineWidth = 9;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(8, -84);
    ctx.lineTo(58, -84);
    ctx.stroke();
    ctx.fillStyle = '#ffe14d';
    ctx.beginPath();
    ctx.arc(60, -84, 7, 0, Math.PI * 2);
    ctx.fill();
  } else if (f.state === 'kick') {
    ctx.strokeStyle = dark;
    ctx.lineWidth = 11;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(4, -40);
    ctx.lineTo(72, -72);
    ctx.stroke();
    ctx.fillStyle = '#ffe14d';
    ctx.beginPath();
    ctx.arc(74, -73, 8, 0, Math.PI * 2);
    ctx.fill();
  } else if (f.state === 'special') {
    ctx.fillStyle = '#ff9d00';
    ctx.beginPath();
    ctx.arc(34, -84, 12 + Math.sin(f.frame * 0.6) * 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff3c4';
    ctx.beginPath();
    ctx.arc(34, -84, 6, 0, Math.PI * 2);
    ctx.fill();
  } else if (f.state === 'block') {
    ctx.strokeStyle = body;
    ctx.lineWidth = 9;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(6, -88);
    ctx.lineTo(30, -96);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(6, -72);
    ctx.lineTo(30, -80);
    ctx.stroke();
  } else {
    ctx.strokeStyle = body;
    ctx.lineWidth = 9;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(8, -86);
    ctx.lineTo(24, -66);
    ctx.stroke();
  }
  // Ember scarf accent.
  ctx.fillStyle = '#ffe14d';
  ctx.fillRect(-14, -100, 30, 5);
}

function drawBadger(ctx, f, body, dark, belly, swing) {
  // Broad shoulders, heavy stance, white head stripe.
  ctx.fillStyle = dark;
  ctx.fillRect(-20, -36 + Math.max(0, swing), 14, 36 - Math.max(0, swing));
  ctx.fillRect(6, -36 + Math.max(0, -swing), 14, 36 - Math.max(0, -swing));
  // Bulky torso.
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(-26, -34);
  ctx.quadraticCurveTo(-30, -96, -2, -102);
  ctx.quadraticCurveTo(28, -100, 26, -34);
  ctx.quadraticCurveTo(0, -24, -26, -34);
  ctx.fill();
  // Belly.
  ctx.fillStyle = belly;
  ctx.beginPath();
  ctx.ellipse(0, -64, 14, 26, 0, 0, Math.PI * 2);
  ctx.fill();
  // Head: wide, with the badger's white stripe.
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(0, -114, 23, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f4f4f4';
  ctx.beginPath();
  ctx.moveTo(-8, -136);
  ctx.quadraticCurveTo(0, -140, 8, -136);
  ctx.quadraticCurveTo(10, -112, 6, -96);
  ctx.quadraticCurveTo(0, -92, -6, -96);
  ctx.quadraticCurveTo(-10, -112, -8, -136);
  ctx.fill();
  // Small round ears.
  ctx.fillStyle = dark;
  ctx.beginPath();
  ctx.arc(-16, -132, 6, 0, Math.PI * 2);
  ctx.arc(16, -132, 6, 0, Math.PI * 2);
  ctx.fill();
  // Snout + nose + eyes.
  ctx.fillStyle = '#123b37';
  ctx.beginPath();
  ctx.arc(22, -108, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#0c1a18';
  ctx.beginPath();
  ctx.arc(8, -118, 3.2, 0, Math.PI * 2);
  ctx.arc(-8, -118, 3.2, 0, Math.PI * 2);
  ctx.fill();
  // Arms: heavy fists.
  if (f.state === 'jab') {
    ctx.strokeStyle = body;
    ctx.lineWidth = 12;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(10, -88);
    ctx.lineTo(62, -88);
    ctx.stroke();
    ctx.fillStyle = '#e8e8e8';
    ctx.beginPath();
    ctx.arc(64, -88, 10, 0, Math.PI * 2);
    ctx.fill();
  } else if (f.state === 'kick') {
    ctx.strokeStyle = dark;
    ctx.lineWidth = 14;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(6, -42);
    ctx.lineTo(78, -78);
    ctx.stroke();
    ctx.fillStyle = '#e8e8e8';
    ctx.beginPath();
    ctx.arc(80, -79, 10, 0, Math.PI * 2);
    ctx.fill();
  } else if (f.state === 'special') {
    ctx.fillStyle = '#7fe0d4';
    ctx.beginPath();
    ctx.arc(38, -88, 13 + Math.sin(f.frame * 0.6) * 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(38, -88, 6, 0, Math.PI * 2);
    ctx.fill();
  } else if (f.state === 'block') {
    ctx.strokeStyle = body;
    ctx.lineWidth = 12;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(8, -92);
    ctx.lineTo(34, -100);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(8, -74);
    ctx.lineTo(34, -82);
    ctx.stroke();
  } else {
    ctx.strokeStyle = body;
    ctx.lineWidth = 12;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(10, -88);
    ctx.lineTo(28, -64);
    ctx.stroke();
  }
  // Stone belt accent.
  ctx.fillStyle = '#e8e8e8';
  ctx.fillRect(-24, -40, 48, 6);
}
