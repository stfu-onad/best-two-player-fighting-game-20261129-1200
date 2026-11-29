/* EMBER CLASH — input.js
 * Keyboard state for two players on one keyboard, plus the menu keys.
 * P1: A/D move, W jump, S block, F jab, G kick, H special.
 * P2: Arrow keys move/jump/block, Comma jab, Period kick, Slash special.
 * Keys are tracked by e.code so layouts do not matter. */
'use strict';

const Input = (() => {
  const down = new Set();
  const pressed = new Set(); // edge-triggered: cleared once per frame

  const P1 = {
    left: 'KeyA', right: 'KeyD', jump: 'KeyW', block: 'KeyS',
    jab: 'KeyF', kick: 'KeyG', special: 'KeyH',
  };
  const P2 = {
    left: 'ArrowLeft', right: 'ArrowRight', jump: 'ArrowUp', block: 'ArrowDown',
    jab: 'Comma', kick: 'Period', special: 'Slash',
  };

  function install() {
    window.addEventListener('keydown', (e) => {
      if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(e.code)) {
        e.preventDefault();
      }
      if (!e.repeat) pressed.add(e.code);
      down.add(e.code);
      Sfx.unlock();
    });
    window.addEventListener('keyup', (e) => down.delete(e.code));
    window.addEventListener('blur', () => { down.clear(); pressed.clear(); });
  }

  function held(code) { return down.has(code); }
  function hit(code) { return pressed.has(code); }

  // Read one player's intent for this frame. Returns {move, jump, block, jab, kick, special}
  // where move is -1 (toward own left), 0, or +1 (toward own right) in screen space;
  // the fighter flips it when facing left.
  function readPlayer(bindings) {
    return {
      move: (held(bindings.right) ? 1 : 0) - (held(bindings.left) ? 1 : 0),
      jump: hit(bindings.jump),
      block: held(bindings.block),
      jab: hit(bindings.jab),
      kick: hit(bindings.kick),
      special: hit(bindings.special),
    };
  }

  function endFrame() { pressed.clear(); }

  return { install, held, hit, readPlayer, endFrame, P1, P2 };
})();
