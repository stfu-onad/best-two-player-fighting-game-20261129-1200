/* EMBER CLASH — ai.js
 * A simple demo brain: used for the attract mode (?demo=1) and for the
 * staged screenshots, so the game can show a real fight with no human
 * at the keyboard. It approaches, strikes in range, blocks sometimes,
 * jumps over projectiles, and fires its special when the meter is full.
 * It plays by the same rules as a human: it only returns an intent. */
'use strict';

const DemoAI = (() => {
  function decide(me, foe, frame) {
    const intent = { move: 0, jump: false, block: false, jab: false, kick: false, special: false };
    if (me.state === 'ko' || me.state === 'hurt') return intent;
    if (me.busy) return intent;

    const dist = Math.abs(foe.x - me.x);
    const dir = foe.x > me.x ? 1 : -1;
    const toward = dir * me.facing; // +1 when moving toward the foe
    const seed = (frame * 7919 + (me.cfg.key === 'rue' ? 13 : 57)) % 100;

    // Jump over an incoming projectile.
    const incoming = Combat.projectiles.find((p) => p.owner === foe && Math.abs(p.x - me.x) < 150);
    if (incoming && me.onGround && seed < 60) { intent.jump = true; return intent; }

    // Block a close attack wind-up sometimes.
    if ((foe.state === 'jab' || foe.state === 'kick') && dist < 140 && seed < 45) {
      intent.block = true;
      return intent;
    }

    if (dist > 130) {
      intent.move = toward;
      if (seed < 6) intent.jump = true;
      if (me.meter >= me.cfg.special.cost && dist > 260 && seed < 25) intent.special = true;
      return intent;
    }

    // In range: strike, favouring the longer kick at the edge.
    if (dist > 95) {
      if (seed < 55) intent.kick = true;
      else intent.move = toward;
    } else {
      if (seed < 60) intent.jab = true;
      else if (seed < 75) intent.kick = true;
      else intent.move = -toward; // step back, then come in again
    }
    if (me.meter >= me.cfg.special.cost && seed < 18) intent.special = true;
    return intent;
  }

  return { decide };
})();
