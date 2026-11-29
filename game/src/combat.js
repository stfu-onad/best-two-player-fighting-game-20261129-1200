/* EMBER CLASH — combat.js
 * Hit resolution, projectiles, particles, floating damage text and the
 * hit-stop freeze that makes a landed blow feel heavy. Pure logic and
 * canvas effects; no assets. */
'use strict';

const Combat = (() => {
  const projectiles = [];
  const particles = [];
  const texts = [];
  let hitStop = 0;
  let shake = 0;

  function spawnDust(x, y, n) {
    for (let i = 0; i < n; i++) {
      particles.push({
        kind: 'dust',
        x: x + (Math.random() - 0.5) * 30,
        y: y - Math.random() * 6,
        vx: (Math.random() - 0.5) * 2.4,
        vy: -Math.random() * 1.6,
        life: 22, max: 22, size: 4 + Math.random() * 4,
      });
    }
  }

  function spawnSpark(x, y, color, n) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 2 + Math.random() * 6;
      particles.push({
        kind: 'spark',
        x, y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - 1,
        life: 16, max: 16, size: 3 + Math.random() * 4,
        color: color || '#ffe14d',
      });
    }
  }

  function spawnText(x, y, str, color, big) {
    texts.push({ x, y, str, color: color || '#ffffff', life: big ? 46 : 34, max: big ? 46 : 34, big: !!big });
  }

  function reset() {
    projectiles.length = 0;
    particles.length = 0;
    texts.length = 0;
    hitStop = 0;
    shake = 0;
  }

  function boxesOverlap(a, b) {
    return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
  }

  function applyHit(attacker, defender, box) {
    if (attacker.attackHasHit) return;
    const body = defender.bodyBox();
    if (!boxesOverlap(box, body)) return;
    attacker.attackHasHit = true;
    const blocked = defender.blocking && defender.onGround && defender.facing === -attacker.facing;
    const dmg = box.dmg;
    defender.takeHit(dmg, box.push, box.hitstun, blocked);
    attacker.gainMeter(blocked ? 4 : 8);
    if (!blocked) defender.gainMeter(4);
    hitStop = box.stop;
    shake = box.kind === 'kick' ? 7 : 4;
    const hx = defender.x - defender.facing * defender.cfg.width * 0.4;
    const hy = defender.y - defender.cfg.height * 0.62;
    if (blocked) {
      spawnSpark(hx, hy, '#a8dcff', 8);
      spawnText(hx, hy - 26, 'BLOCK', '#a8dcff', false);
    } else {
      spawnSpark(hx, hy, '#ffe14d', 16);
      spawnText(hx, hy - 26, String(dmg), '#ffd24d', false);
      attacker.combo++;
      attacker.comboTimer = 45;
      if (attacker.combo >= 2) {
        spawnText(attacker.x, attacker.y - attacker.cfg.height - 34,
          attacker.combo + ' HITS!', '#ff9d00', true);
      }
      if (box.kind === 'kick') Sfx.kick(); else Sfx.jab();
      if (defender.hp <= 0) Sfx.ko();
    }
  }

  function fireProjectile(owner) {
    const cfg = owner.cfg.special;
    projectiles.push({
      owner,
      x: owner.x + owner.facing * (owner.cfg.width / 2 + 12),
      y: owner.y - owner.cfg.height * 0.62,
      vx: owner.facing * cfg.speed,
      dmg: cfg.damage,
      color: cfg.color,
      life: 200,
    });
  }

  function update(a, b) {
    if (hitStop > 0) { hitStop--; return; }

    // Melee hitboxes.
    for (const [atk, def] of [[a, b], [b, a]]) {
      const box = atk.attackBox();
      if (box) applyHit(atk, def, box);
      // Special fires its projectile once, at the end of startup.
      if (atk.state === 'special' && atk.frame === atk.cfg.special.startup && !atk._fired) {
        atk._fired = true;
        fireProjectile(atk);
      }
      if (atk.state !== 'special') atk._fired = false;
    }

    // Projectiles: fly, trail, hit the other fighter, die on the floor edge.
    for (let i = projectiles.length - 1; i >= 0; i--) {
      const p = projectiles[i];
      p.x += p.vx;
      p.life--;
      if (Math.random() < 0.7) {
        particles.push({
          kind: 'spark', x: p.x, y: p.y,
          vx: (Math.random() - 0.5) * 1.5, vy: (Math.random() - 0.5) * 1.5,
          life: 10, max: 10, size: 3, color: p.color,
        });
      }
      const target = p.owner === a ? b : a;
      const body = target.bodyBox();
      const hitBox = { x: p.x - 12, y: p.y - 12, w: 24, h: 24 };
      if (boxesOverlap(hitBox, body) && target.state !== 'ko') {
        const blocked = target.blocking && target.onGround;
        target.takeHit(p.dmg, 5, 16, blocked);
        spawnSpark(p.x, p.y, p.color, 18);
        spawnText(p.x, p.y - 24, String(p.dmg), '#ffd24d', false);
        hitStop = 7;
        shake = 6;
        if (!blocked) Sfx.kick();
        projectiles.splice(i, 1);
        continue;
      }
      if (p.life <= 0 || p.x < 20 || p.x > 1260) projectiles.splice(i, 1);
    }

    // Particles and floating text decay.
    for (let i = particles.length - 1; i >= 0; i--) {
      const pt = particles[i];
      pt.x += pt.vx;
      pt.y += pt.vy;
      pt.vy += pt.kind === 'spark' ? 0.22 : 0.05;
      pt.life--;
      if (pt.life <= 0) particles.splice(i, 1);
    }
    for (let i = texts.length - 1; i >= 0; i--) {
      const t = texts[i];
      t.y -= 1.1;
      t.life--;
      if (t.life <= 0) texts.splice(i, 1);
    }
    if (shake > 0) shake *= 0.86;
    if (shake < 0.3) shake = 0;
  }

  function draw(ctx) {
    // Projectiles glow.
    for (const p of projectiles) {
      ctx.save();
      ctx.shadowColor = p.color;
      ctx.shadowBlur = 18;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(p.x, p.y, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    for (const pt of particles) {
      const alpha = Math.max(0, pt.life / pt.max);
      ctx.save();
      ctx.globalAlpha = alpha;
      if (pt.kind === 'spark') {
        ctx.fillStyle = pt.color;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.size * alpha + 1, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = '#cbb59a';
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
    for (const t of texts) {
      const alpha = Math.max(0, t.life / t.max);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.font = (t.big ? 'bold 30px' : 'bold 22px') + ' "Trebuchet MS", Verdana, sans-serif';
      ctx.textAlign = 'center';
      ctx.lineWidth = 4;
      ctx.strokeStyle = 'rgba(0,0,0,0.7)';
      ctx.strokeText(t.str, t.x, t.y);
      ctx.fillStyle = t.color;
      ctx.fillText(t.str, t.x, t.y);
      ctx.restore();
    }
  }

  function getShake() { return shake; }
  function getHitStop() { return hitStop; }

  return {
    reset, update, draw, spawnDust, spawnSpark, spawnText,
    getShake, getHitStop, projectiles, particles, texts,
  };
})();
