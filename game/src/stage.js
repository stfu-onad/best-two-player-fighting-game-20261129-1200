/* EMBER CLASH — stage.js
 * The arena: a sunset valley with layered mountains, a stone fighting
 * platform, two braziers whose flames flicker, and drifting embers.
 * Drawn fresh every frame from code — no images. */
'use strict';

const Stage = (() => {
  const embers = [];
  for (let i = 0; i < 46; i++) {
    embers.push({
      x: Math.random() * 1280,
      y: 80 + Math.random() * 480,
      s: 1.5 + Math.random() * 2.5,
      vy: -(0.3 + Math.random() * 0.7),
      sway: Math.random() * Math.PI * 2,
    });
  }

  function ridge(ctx, baseY, color, peaks) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, 720);
    ctx.lineTo(0, baseY);
    for (const [x, y] of peaks) ctx.lineTo(x, y);
    ctx.lineTo(1280, baseY);
    ctx.lineTo(1280, 720);
    ctx.closePath();
    ctx.fill();
  }

  function draw(ctx, frame) {
    // Sky gradient: deep violet to burning orange.
    const sky = ctx.createLinearGradient(0, 0, 0, 620);
    sky.addColorStop(0, '#241536');
    sky.addColorStop(0.45, '#5c2a4d');
    sky.addColorStop(0.75, '#c65a2e');
    sky.addColorStop(1, '#ff8c2e');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, 1280, 720);

    // Low sun.
    ctx.save();
    ctx.shadowColor = '#ffb347';
    ctx.shadowBlur = 70;
    ctx.fillStyle = '#ffd98a';
    ctx.beginPath();
    ctx.arc(640, 420, 64, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Mountain layers.
    ridge(ctx, 470, '#3a2340', [[180, 330], [360, 420], [520, 300], [700, 430], [880, 320], [1060, 420], [1220, 350]]);
    ridge(ctx, 520, '#2a1830', [[120, 420], [320, 470], [560, 400], [820, 480], [1040, 410], [1200, 470]]);

    // Far torii-like gate silhouette for depth.
    ctx.fillStyle = '#1c1024';
    ctx.fillRect(560, 380, 14, 140);
    ctx.fillRect(706, 380, 14, 140);
    ctx.fillRect(540, 372, 200, 14);
    ctx.fillRect(556, 396, 168, 9);

    // Stone platform.
    ctx.fillStyle = '#4a3a52';
    ctx.fillRect(0, GROUND_Y, 1280, 160);
    ctx.fillStyle = '#5d4a66';
    ctx.fillRect(0, GROUND_Y, 1280, 10);
    ctx.fillStyle = '#3a2d42';
    for (let x = 40; x < 1280; x += 130) {
      ctx.fillRect(x, GROUND_Y + 46, 4, 114);
    }
    // Centre emblem on the platform.
    ctx.save();
    ctx.globalAlpha = 0.5;
    ctx.strokeStyle = '#ff7a1a';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(640, GROUND_Y + 78, 46, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(640, GROUND_Y + 78, 30, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // Braziers at both ends, flames flickering with the frame counter.
    drawBrazier(ctx, 96, frame);
    drawBrazier(ctx, 1184, frame);

    // Drifting embers.
    for (const e of embers) {
      e.y += e.vy;
      e.sway += 0.03;
      e.x += Math.sin(e.sway) * 0.4;
      if (e.y < 60) { e.y = 560; e.x = Math.random() * 1280; }
      ctx.fillStyle = 'rgba(255, 190, 90, 0.75)';
      ctx.beginPath();
      ctx.arc(e.x, e.y, e.s, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawBrazier(ctx, x, frame) {
    // Stone pillar.
    ctx.fillStyle = '#33263c';
    ctx.fillRect(x - 16, GROUND_Y - 64, 32, 64);
    ctx.fillStyle = '#4a3a52';
    ctx.fillRect(x - 22, GROUND_Y - 72, 44, 12);
    // Bowl.
    ctx.fillStyle = '#241a2c';
    ctx.beginPath();
    ctx.ellipse(x, GROUND_Y - 72, 26, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    // Flame: two layered, wobbling ellipses.
    const wob = Math.sin(frame * 0.22 + x) * 4;
    ctx.save();
    ctx.shadowColor = '#ff9d00';
    ctx.shadowBlur = 26;
    ctx.fillStyle = '#ff7a1a';
    ctx.beginPath();
    ctx.ellipse(x + wob, GROUND_Y - 96, 12, 24 + Math.sin(frame * 0.3) * 4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffe14d';
    ctx.beginPath();
    ctx.ellipse(x + wob, GROUND_Y - 88, 6, 12, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  return { draw };
})();
