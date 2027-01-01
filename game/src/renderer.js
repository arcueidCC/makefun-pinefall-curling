// All sheet rendering: pebbled ice, painted house, granite stones with
// team handles, sweepers and their brush trails, ice spray, and the warm
// lodge frame around it all. Pure canvas, no images — the ice texture and
// stone speckles are generated once from seeded random numbers so every
// load (and every screenshot) looks the same.

import {
  BACK_X,
  CENTER_Y,
  HACK_X,
  HOG_X,
  HOUSE_R,
  HOUSE_X,
  SHEET,
  STONE_R,
  TEAMS,
  VIEW,
  seededRandom,
} from './sheet-geometry.js';

const BOARD_ADS = ['PINEFALL LODGE', 'CEDAR & SONS TIMBER', 'HOT CIDER · 2 COINS', 'TERNWICK FERRY'];

function roundedRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const iceTexture = paintIceTexture();
  const woodTexture = paintWoodTexture();
  const speckles = makeStoneSpeckles();

  function paintIceTexture() {
    const c = document.createElement('canvas');
    c.width = SHEET.width;
    c.height = SHEET.height;
    const g = c.getContext('2d');
    const grad = g.createLinearGradient(0, 0, SHEET.width, SHEET.height);
    grad.addColorStop(0, '#d9edf6');
    grad.addColorStop(0.45, '#b7d6e8');
    grad.addColorStop(1, '#93bcd6');
    g.fillStyle = grad;
    g.fillRect(0, 0, SHEET.width, SHEET.height);
    // Pebble: thousands of tiny frozen droplets catch the light.
    const rand = seededRandom(20261230);
    for (let i = 0; i < 5200; i++) {
      const x = rand() * SHEET.width;
      const y = rand() * SHEET.height;
      const r = 0.6 + rand() * 1.7;
      g.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.5)' : 'rgba(140,175,195,0.35)';
      g.beginPath();
      g.arc(x, y, r, 0, Math.PI * 2);
      g.fill();
    }
    // Faint skate scratches and old slide tracks.
    g.strokeStyle = 'rgba(255,255,255,0.28)';
    g.lineWidth = 1;
    for (let i = 0; i < 46; i++) {
      const y = rand() * SHEET.height;
      const x = rand() * SHEET.width * 0.7;
      const len = 60 + rand() * 260;
      g.beginPath();
      g.moveTo(x, y);
      g.quadraticCurveTo(x + len / 2, y + (rand() - 0.5) * 14, x + len, y + (rand() - 0.5) * 8);
      g.stroke();
    }
    // Hairline frozen cracks wandering under the surface.
    g.strokeStyle = 'rgba(255,255,255,0.4)';
    for (let i = 0; i < 22; i++) {
      let x = rand() * SHEET.width;
      let y = rand() * SHEET.height;
      g.lineWidth = 0.8 + rand();
      g.beginPath();
      g.moveTo(x, y);
      for (let seg = 0; seg < 5; seg++) {
        x += (rand() - 0.35) * 90;
        y += (rand() - 0.5) * 46;
        g.lineTo(x, y);
      }
      g.stroke();
    }
    // Soft blue sheen sweeping diagonally, like window light on ice.
    const sheen = g.createLinearGradient(0, 0, SHEET.width, SHEET.height);
    sheen.addColorStop(0.25, 'rgba(255,255,255,0)');
    sheen.addColorStop(0.45, 'rgba(255,255,255,0.16)');
    sheen.addColorStop(0.65, 'rgba(255,255,255,0)');
    g.fillStyle = sheen;
    g.fillRect(0, 0, SHEET.width, SHEET.height);
    return c;
  }

  function paintWoodTexture() {
    const c = document.createElement('canvas');
    c.width = VIEW.width;
    c.height = VIEW.height;
    const g = c.getContext('2d');
    g.fillStyle = '#3a2718';
    g.fillRect(0, 0, VIEW.width, VIEW.height);
    const rand = seededRandom(777);
    const plankH = 34;
    for (let y = 0; y < VIEW.height; y += plankH) {
      const tone = 0.9 + rand() * 0.25;
      g.fillStyle = `rgb(${Math.round(74 * tone)},${Math.round(50 * tone)},${Math.round(31 * tone)})`;
      g.fillRect(0, y, VIEW.width, plankH - 2);
      g.strokeStyle = 'rgba(30,18,10,0.55)';
      g.lineWidth = 1;
      for (let i = 0; i < 7; i++) {
        const gy = y + 4 + rand() * (plankH - 10);
        g.beginPath();
        g.moveTo(0, gy);
        for (let x = 0; x <= VIEW.width; x += 160) {
          g.lineTo(x, gy + Math.sin(x * 0.01 + rand() * 6) * 1.6);
        }
        g.stroke();
      }
      g.fillStyle = 'rgba(20,12,6,0.8)';
      g.fillRect(0, y + plankH - 2, VIEW.width, 2);
    }
    return c;
  }

  function makeStoneSpeckles() {
    const rand = seededRandom(4242);
    const sets = [];
    for (let s = 0; s < 8; s++) {
      const dots = [];
      for (let i = 0; i < 26; i++) {
        const a = rand() * Math.PI * 2;
        const r = Math.sqrt(rand()) * (STONE_R - 3);
        dots.push({ x: Math.cos(a) * r, y: Math.sin(a) * r, r: 0.7 + rand() * 1.3, light: rand() > 0.45 });
      }
      sets.push(dots);
    }
    return sets;
  }

  function drawSheet(state) {
    ctx.drawImage(woodTexture, 0, 0);
    // Ice slab with a soft shadow onto the lodge floor.
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.55)';
    ctx.shadowBlur = 18;
    ctx.shadowOffsetY = 5;
    roundedRect(ctx, SHEET.x, SHEET.y, SHEET.width, SHEET.height, 10);
    ctx.fillStyle = '#d7e9f1';
    ctx.fill();
    ctx.restore();
    ctx.save();
    roundedRect(ctx, SHEET.x, SHEET.y, SHEET.width, SHEET.height, 10);
    ctx.clip();
    ctx.drawImage(iceTexture, SHEET.x, SHEET.y);
    // Pools of warm light spilling from the lodge lanterns onto the ice.
    for (const [lx, ly] of [[210, 120], [640, 96], [1052, 120], [430, 392], [880, 392]]) {
      const pool = ctx.createRadialGradient(lx, ly, 8, lx, ly, 240);
      pool.addColorStop(0, 'rgba(255,214,150,0.20)');
      pool.addColorStop(1, 'rgba(255,214,150,0)');
      ctx.fillStyle = pool;
      ctx.fillRect(lx - 240, ly - 240, 480, 480);
    }
    drawCentreCrest();
    drawHouse(state);
    drawSheetLines();
    drawFrostEdges();
    drawBoards();
    ctx.restore();
    ctx.strokeStyle = 'rgba(70,45,25,0.9)';
    ctx.lineWidth = 3;
    roundedRect(ctx, SHEET.x, SHEET.y, SHEET.width, SHEET.height, 10);
    ctx.stroke();
  }

  function drawCentreCrest() {
    // The club crest painted under the ice at centre sheet: a pine in a
    // double ring with the club name curved under it, worn pale by play.
    const cx = 548;
    const cy = CENTER_Y;
    ctx.save();
    ctx.globalAlpha = 0.16;
    ctx.strokeStyle = '#14532d';
    ctx.lineWidth = 5;
    ctx.beginPath(); ctx.arc(cx, cy, 86, 0, Math.PI * 2); ctx.stroke();
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(cx, cy, 72, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#14532d';
    ctx.beginPath();
    ctx.moveTo(cx, cy - 58);
    ctx.lineTo(cx + 30, cy + 6); ctx.lineTo(cx + 12, cy + 6);
    ctx.lineTo(cx + 34, cy + 34); ctx.lineTo(cx + 7, cy + 34);
    ctx.lineTo(cx + 7, cy + 50); ctx.lineTo(cx - 7, cy + 50);
    ctx.lineTo(cx - 7, cy + 34); ctx.lineTo(cx - 34, cy + 34);
    ctx.lineTo(cx - 12, cy + 6); ctx.lineTo(cx - 30, cy + 6);
    ctx.closePath(); ctx.fill();
    ctx.font = '700 17px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('P I N E F A L L', cx, cy + 108);
    ctx.font = '700 11px Georgia, serif';
    ctx.fillText('· EST. 1962 ·', cx, cy + 126);
    ctx.restore();
  }

  function drawFrostEdges() {
    // Frost creeping in from the boards, brightest in the corners.
    const rand = seededRandom(2027);
    for (let i = 0; i < 260; i++) {
      const edge = rand();
      const along = rand();
      const depth = Math.pow(rand(), 2.2) * 34;
      const x = edge < 0.5 ? SHEET.x + along * SHEET.width : SHEET.x + (edge < 0.75 ? depth : SHEET.width - depth);
      const y = edge < 0.25 ? SHEET.y + depth : edge < 0.5 ? SHEET.y + SHEET.height - depth : SHEET.y + along * SHEET.height;
      ctx.fillStyle = `rgba(255,255,255,${0.10 + rand() * 0.22})`;
      ctx.beginPath();
      ctx.arc(x, y, 2 + rand() * 7, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function ring(radius, color) {
    ctx.beginPath();
    ctx.arc(HOUSE_X, CENTER_Y, radius, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
  }

  function drawHouse(state) {
    // Painted rings under the ice: cedar teal, white, ember, white, pin.
    // A breathing halo lifts the house off the sheet.
    const pulse = 0.10 + 0.045 * Math.sin((state ? state.time : 0) * 1.8);
    const halo = ctx.createRadialGradient(HOUSE_X, CENTER_Y, HOUSE_R * 0.4, HOUSE_X, CENTER_Y, HOUSE_R * 1.45);
    halo.addColorStop(0, `rgba(255,205,120,${pulse})`);
    halo.addColorStop(1, 'rgba(255,205,120,0)');
    ctx.fillStyle = halo;
    ctx.fillRect(HOUSE_X - HOUSE_R * 1.5, CENTER_Y - HOUSE_R * 1.5, HOUSE_R * 3, HOUSE_R * 3);
    ring(HOUSE_R, '#1b7f8e');
    ring(HOUSE_R * 0.72, '#f4f8f9');
    ring(HOUSE_R * 0.44, '#e4572e');
    ring(HOUSE_R * 0.2, '#f4f8f9');
    ctx.strokeStyle = 'rgba(20,60,75,0.35)';
    ctx.lineWidth = 1.5;
    for (const r of [HOUSE_R, HOUSE_R * 0.72, HOUSE_R * 0.44, HOUSE_R * 0.2]) {
      ctx.beginPath();
      ctx.arc(HOUSE_X, CENTER_Y, r, 0, Math.PI * 2);
      ctx.stroke();
    }
    // The pin carries the lodge's little pine mark.
    ctx.fillStyle = '#14532d';
    ctx.beginPath();
    ctx.moveTo(HOUSE_X, CENTER_Y - 11);
    ctx.lineTo(HOUSE_X + 7, CENTER_Y + 3);
    ctx.lineTo(HOUSE_X + 2.5, CENTER_Y + 3);
    ctx.lineTo(HOUSE_X + 2.5, CENTER_Y + 9);
    ctx.lineTo(HOUSE_X - 2.5, CENTER_Y + 9);
    ctx.lineTo(HOUSE_X - 2.5, CENTER_Y + 3);
    ctx.lineTo(HOUSE_X - 7, CENTER_Y + 3);
    ctx.closePath();
    ctx.fill();
  }

  function drawSheetLines() {
    const top = SHEET.y + 20;
    const bottom = SHEET.y + SHEET.height - 20;
    // Centre line, dashed.
    ctx.strokeStyle = 'rgba(90,130,150,0.5)';
    ctx.lineWidth = 2;
    ctx.setLineDash([10, 9]);
    ctx.beginPath();
    ctx.moveTo(SHEET.x + 14, CENTER_Y);
    ctx.lineTo(SHEET.x + SHEET.width - 14, CENTER_Y);
    ctx.stroke();
    ctx.setLineDash([]);
    // Hog line and back line in lodge red; tee line through the pin.
    ctx.fillStyle = 'rgba(193,54,44,0.85)';
    ctx.fillRect(HOG_X - 3, top, 6, bottom - top);
    ctx.fillRect(BACK_X - 2, top, 4, bottom - top);
    ctx.fillStyle = 'rgba(90,130,150,0.55)';
    ctx.fillRect(HOUSE_X - 1, top, 2, bottom - top);
    // Hack footholds.
    ctx.fillStyle = '#5b4632';
    for (const dy of [-16, 16]) {
      roundedRect(ctx, HACK_X - 26, CENTER_Y + dy - 6, 34, 12, 5);
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(60,90,110,0.75)';
    ctx.font = '700 11px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('HOG LINE', HOG_X, top + 30);
    ctx.fillText('BACK LINE', BACK_X, top + 30);
  }

  function drawBoards() {
    // Painted sponsor boards along both sides of the sheet.
    ctx.font = '700 12px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const y of [SHEET.y + 10, SHEET.y + SHEET.height - 10]) {
      ctx.fillStyle = 'rgba(24,44,52,0.96)';
      ctx.fillRect(SHEET.x, y - 10, SHEET.width, 20);
      ctx.fillStyle = '#c9a86a';
      ctx.fillRect(SHEET.x, y - 10, SHEET.width, 1.6);
      ctx.fillRect(SHEET.x, y + 8.4, SHEET.width, 1.6);
      ctx.fillStyle = '#e9dcc3';
      for (let i = 0; i < 4; i++) {
        const x = SHEET.x + 170 + i * 308;
        ctx.fillText(BOARD_ADS[i], x, y + 1);
        ctx.fillStyle = '#c9a86a';
        ctx.fillText('✦', x + 154, y + 1);
        ctx.fillStyle = '#e9dcc3';
      }
    }
    ctx.textBaseline = 'alphabetic';
  }

  function drawTrails(state) {
    for (const trail of state.trails) {
      if (trail.points.length < 2) continue;
      const fade = Math.max(0, 1 - trail.age / 26);
      if (fade <= 0) continue;
      // The glossy swept path: a wide pale melt streak with brush lines.
      for (const [width, alpha] of [[30, 0.24], [19, 0.3], [9, 0.32]]) {
        ctx.strokeStyle = `rgba(255,255,255,${alpha * fade})`;
        ctx.lineWidth = width;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        ctx.moveTo(trail.points[0].x, trail.points[0].y);
        for (const p of trail.points) ctx.lineTo(p.x, p.y);
        ctx.stroke();
      }
      ctx.strokeStyle = `rgba(120,170,195,${0.35 * fade})`;
      ctx.lineWidth = 1.4;
      for (const offset of [-8, 0, 8]) {
        ctx.beginPath();
        trail.points.forEach((p, i) => {
          if (i === 0) ctx.moveTo(p.x, p.y + offset);
          else ctx.lineTo(p.x, p.y + offset);
        });
        ctx.stroke();
      }
    }
  }

  function drawPreview(preview) {
    if (!preview || !preview.path || preview.path.length < 2) return;
    // A glowing amber ribbon under the dots so the called line reads from
    // across the lodge, then the dotted predicted line itself — both from
    // the same physics that will throw the stone.
    for (const [width, alpha] of [[11, 0.13], [6, 0.2]]) {
      ctx.strokeStyle = `rgba(255,176,58,${alpha})`;
      ctx.lineWidth = width;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(preview.path[0].x, preview.path[0].y);
      for (const p of preview.path) ctx.lineTo(p.x, p.y);
      ctx.stroke();
    }
    ctx.fillStyle = 'rgba(255,176,58,0.95)';
    preview.path.forEach((p, i) => {
      if (i % 2 === 1) return;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 3.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(90,50,10,0.65)';
      ctx.lineWidth = 1;
      ctx.stroke();
    });
    const stop = preview.path[preview.path.length - 1];
    ctx.strokeStyle = '#ffb03a';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(stop.x, stop.y, STONE_R + 4, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(stop.x, stop.y, STONE_R + 8, 0, Math.PI * 2);
    ctx.stroke();
    // Rest marker: a small cross where the stone is predicted to stop.
    ctx.strokeStyle = '#ffb03a';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(stop.x - 6, stop.y); ctx.lineTo(stop.x + 6, stop.y);
    ctx.moveTo(stop.x, stop.y - 6); ctx.lineTo(stop.x, stop.y + 6);
    ctx.stroke();
  }

  function drawStone(stone, state) {
    const team = TEAMS[stone.team];
    // Motion streak: a fast stone smears a translucent wake behind it.
    const speed = Math.hypot(stone.vx || 0, stone.vy || 0);
    if (speed > 90) {
      const ux = stone.vx / speed;
      const uy = stone.vy / speed;
      const len = Math.min(86, speed * 0.16);
      const wake = ctx.createLinearGradient(stone.x, stone.y, stone.x - ux * len, stone.y - uy * len);
      wake.addColorStop(0, 'rgba(255,255,255,0.34)');
      wake.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.strokeStyle = wake;
      ctx.lineWidth = STONE_R * 1.25;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(stone.x - ux * 6, stone.y - uy * 6);
      ctx.lineTo(stone.x - ux * len, stone.y - uy * len);
      ctx.stroke();
    }
    // Elongated reflection of the handle colour on the polished ice.
    ctx.fillStyle = team.handle + '2e';
    ctx.beginPath();
    ctx.ellipse(stone.x + 3, stone.y + STONE_R + 7, STONE_R * 0.92, 6.5, 0, 0, Math.PI * 2);
    ctx.fill();
    // Shadow, offset toward the lodge lights.
    ctx.fillStyle = 'rgba(35,60,80,0.35)';
    ctx.beginPath();
    ctx.ellipse(stone.x + 4, stone.y + 6, STONE_R + 1, STONE_R - 2, 0, 0, Math.PI * 2);
    ctx.fill();
    // Granite body.
    const grad = ctx.createRadialGradient(
      stone.x - 6, stone.y - 7, 3,
      stone.x, stone.y, STONE_R + 2,
    );
    grad.addColorStop(0, '#9aa5ab');
    grad.addColorStop(0.55, '#6d787f');
    grad.addColorStop(1, '#454f55');
    ctx.beginPath();
    ctx.arc(stone.x, stone.y, STONE_R, 0, Math.PI * 2);
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.strokeStyle = 'rgba(30,38,42,0.8)';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    // Speckled granite, clipped to the stone.
    ctx.save();
    ctx.beginPath();
    ctx.arc(stone.x, stone.y, STONE_R - 1, 0, Math.PI * 2);
    ctx.clip();
    for (const dot of speckles[stone.id % speckles.length]) {
      ctx.fillStyle = dot.light ? 'rgba(225,232,235,0.55)' : 'rgba(35,42,46,0.5)';
      ctx.beginPath();
      ctx.arc(stone.x + dot.x, stone.y + dot.y, dot.r, 0, Math.PI * 2);
      ctx.fill();
    }
    // Running band sheen.
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(stone.x, stone.y, STONE_R - 3.5, Math.PI * 0.9, Math.PI * 1.55);
    ctx.stroke();
    ctx.restore();
    // Handle: team-coloured disc and bar, rotating with the stone's spin.
    ctx.beginPath();
    ctx.arc(stone.x, stone.y, 8.6, 0, Math.PI * 2);
    ctx.fillStyle = team.handle;
    ctx.fill();
    ctx.strokeStyle = team.handleDark;
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.save();
    ctx.translate(stone.x, stone.y);
    ctx.rotate(stone.angle);
    ctx.fillStyle = team.handleDark;
    roundedRect(ctx, -8, -2.6, 16, 5.2, 2.6);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    roundedRect(ctx, -8, -2.6, 16, 2, 1);
    ctx.fill();
    ctx.restore();
    // Window highlight.
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    ctx.beginPath();
    ctx.ellipse(stone.x - 6.5, stone.y - 8, 4.6, 2.6, -0.7, 0, Math.PI * 2);
    ctx.fill();
    // Counting stones wear a slow gold ring so the score reads at a glance.
    if (state.countingIds && state.countingIds.includes(stone.id)) {
      ctx.strokeStyle = 'rgba(255,190,60,0.95)';
      ctx.lineWidth = 3;
      ctx.setLineDash([7, 5]);
      ctx.lineDashOffset = -state.time * 14;
      ctx.beginPath();
      ctx.arc(stone.x, stone.y, STONE_R + 5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }

  function drawFigure(x, y, team, facing, brushPhase) {
    // A top-down curler: jacket oval, head with team hat, arms to a brush.
    const t = TEAMS[team];
    ctx.fillStyle = 'rgba(35,60,80,0.3)';
    ctx.beginPath();
    ctx.ellipse(x + 3, y + 5, 15, 11, facing, 0, Math.PI * 2);
    ctx.fill();
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(facing);
    ctx.scale(1.32, 1.32);
    // Legs trailing behind, skates catching the light.
    ctx.fillStyle = '#2c3438';
    ctx.beginPath(); ctx.ellipse(-13, -6, 8, 4.2, 0.25, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(-13, 6, 8, 4.2, -0.25, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 1.1;
    ctx.beginPath(); ctx.moveTo(-20, -8); ctx.lineTo(-11, -5); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-20, 8); ctx.lineTo(-11, 5); ctx.stroke();
    ctx.fillStyle = t.jacket;
    ctx.beginPath();
    ctx.ellipse(0, 0, 16, 11.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.35)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    // Jacket stripe and a team scarf knotted at the neck.
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.fillRect(-14, -2, 28, 4);
    ctx.fillStyle = t.handle;
    ctx.fillRect(1, -8, 5, 16);
    // Head and hat.
    ctx.fillStyle = '#e8b98d';
    ctx.beginPath();
    ctx.arc(7, 0, 6.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = t.handle;
    ctx.beginPath();
    ctx.arc(6, 0, 6.8, Math.PI * 0.55, Math.PI * 1.45);
    ctx.fill();
    ctx.restore();
    return brushPhase;
  }

  function drawSweepers(state) {
    const stone = state.activeStone;
    if (!stone || state.phase !== 'sliding') return;
    const speed = Math.hypot(stone.vx, stone.vy);
    if (speed < 8) return;
    const ux = stone.vx / speed;
    const uy = stone.vy / speed;
    const px = -uy;
    const py = ux;
    const facing = Math.atan2(uy, ux);

    // The thrower slides out with the stone, then peels away.
    if (stone.x < 360) {
      const fade = Math.max(0, 1 - (stone.x - 280) / 80);
      ctx.save();
      ctx.globalAlpha = Math.max(0.25, fade);
      drawFigure(stone.x - ux * 34, stone.y - uy * 34 + 10, stone.team, facing, 0);
      ctx.restore();
    }

    if (state.sweep <= 0.04) return;
    // Two sweepers flank the stone, brushes scrubbing the ice ahead of it.
    for (const side of [-1, 1]) {
      const fx = stone.x + ux * 30 + px * side * 40;
      const fy = stone.y + uy * 30 + py * side * 40;
      drawFigure(fx, fy, stone.team, facing, side);
      const scrub = Math.sin(state.time * 26 + side * 2.1) * 9;
      const bx = stone.x + ux * (26 + scrub) + px * side * 13;
      const by = stone.y + uy * (26 + scrub) + py * side * 13;
      // Arms and brush handle.
      ctx.strokeStyle = '#7a5a38';
      ctx.lineWidth = 3.4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(fx, fy);
      ctx.lineTo(bx, by);
      ctx.stroke();
      // Brush head with bristles, angled across the line of travel.
      ctx.save();
      ctx.translate(bx, by);
      ctx.rotate(facing + Math.PI / 2);
      ctx.fillStyle = TEAMS[stone.team].handle;
      roundedRect(ctx, -13, -3.4, 26, 6.8, 3);
      ctx.fill();
      ctx.strokeStyle = 'rgba(240,230,200,0.95)';
      ctx.lineWidth = 1.3;
      for (let i = -11; i <= 11; i += 3.2) {
        ctx.beginPath();
        ctx.moveTo(i, 3);
        ctx.lineTo(i + Math.sin(state.time * 26 + i) * 1.6, 8.5);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  function drawSkipAndThrower(state) {
    // While a shot is being called, the skip stands behind the house with
    // the broom down as the target, and the thrower crouches in the hack.
    if (!['aim', 'charging', 'ai-think'].includes(state.phase)) return;
    const team = state.currentTeam;
    const skipX = HOUSE_X + 128;
    const skipY = CENTER_Y - 96;
    drawFigure(skipX, skipY, team, Math.PI * 0.78, 0);
    // The skip's broom, planted on the ice as the aiming target.
    ctx.strokeStyle = '#7a5a38';
    ctx.lineWidth = 3.6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(skipX - 10, skipY + 10);
    ctx.lineTo(skipX - 34, skipY + 34);
    ctx.stroke();
    ctx.save();
    ctx.translate(skipX - 37, skipY + 38);
    ctx.fillStyle = TEAMS[team].handle;
    roundedRect(ctx, -15, -4, 30, 8, 3.5);
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = 'rgba(255,176,58,0.9)';
    ctx.beginPath();
    ctx.arc(skipX - 37, skipY + 38, 3, 0, Math.PI * 2);
    ctx.fill();
    // Thrower settled in the hack behind the stone, hand on the handle.
    if (state.activeStone) {
      drawFigure(HACK_X - 40, CENTER_Y + 14, team, 0.12, 0);
    }
  }

  function drawRings(state) {
    // Expanding shockwave rings where granite met granite.
    for (const ringFx of state.rings || []) {
      const age = state.time - ringFx.born;
      if (age < 0 || age > 0.55) continue;
      const t = age / 0.55;
      ctx.strokeStyle = `rgba(255,255,255,${(1 - t) * 0.75})`;
      ctx.lineWidth = 3.2 * (1 - t) + 0.6;
      ctx.beginPath();
      ctx.arc(ringFx.x, ringFx.y, 14 + t * (46 + ringFx.strength * 44), 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = `rgba(255,190,90,${(1 - t) * 0.5})`;
      ctx.beginPath();
      ctx.arc(ringFx.x, ringFx.y, 9 + t * (30 + ringFx.strength * 30), 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  function drawStringLights(state) {
    // Festoon bulbs strung along both boards, sagging between posts and
    // twinkling out of phase — the lodge dressed for match night.
    for (const yBase of [SHEET.y + 1, SHEET.y + SHEET.height - 1]) {
      const dir = yBase < VIEW.height / 2 ? 1 : -1;
      for (let span = 0; span < 8; span++) {
        const x0 = SHEET.x + 26 + span * 152;
        const x1 = x0 + 152;
        ctx.strokeStyle = 'rgba(24,16,10,0.65)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(x0, yBase);
        ctx.quadraticCurveTo((x0 + x1) / 2, yBase + dir * 8, x1, yBase);
        ctx.stroke();
        for (let b = 1; b < 6; b++) {
          const t = b / 6;
          const bx = x0 + (x1 - x0) * t;
          const by = yBase + dir * 8 * 2 * t * (1 - t) + dir * 2;
          const twinkle = 0.72 + 0.28 * Math.sin(state.time * 2.6 + span * 3.1 + b * 1.7 + (dir > 0 ? 0 : 2));
          const bulb = ctx.createRadialGradient(bx, by, 0.5, bx, by, 8);
          bulb.addColorStop(0, `rgba(255,226,160,${0.95 * twinkle})`);
          bulb.addColorStop(0.35, `rgba(255,190,90,${0.5 * twinkle})`);
          bulb.addColorStop(1, 'rgba(255,190,90,0)');
          ctx.fillStyle = bulb;
          ctx.beginPath();
          ctx.arc(bx, by, 8, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#fff3d6';
          ctx.beginPath();
          ctx.arc(bx, by, 2.1, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  }

  function drawParticles(state) {
    for (const p of state.particles) {
      const alpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color.replace('ALPHA', String(alpha * 0.9));
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawAtmosphere(state) {
    // Warm lantern glow in the top corners, gentle vignette, drifting snow
    // over the lodge frame (never so much that it hides the ice).
    for (const x of [70, VIEW.width - 70]) {
      const glow = ctx.createRadialGradient(x, 26, 4, x, 26, 190);
      glow.addColorStop(0, 'rgba(255,190,90,0.34)');
      glow.addColorStop(1, 'rgba(255,190,90,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(x - 190, 0, 380, 220);
    }
    const rand = seededRandom(99);
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    for (let i = 0; i < 42; i++) {
      const baseX = rand() * VIEW.width;
      const baseY = rand() * VIEW.height;
      const drift = (state.time * (6 + rand() * 8) + rand() * 40) % 60;
      const x = baseX + Math.sin(state.time * 0.7 + i) * 5;
      const y = (baseY + drift) % VIEW.height;
      if (x > SHEET.x && x < SHEET.x + SHEET.width && y > SHEET.y + 24 && y < SHEET.y + SHEET.height - 24) continue;
      ctx.beginPath();
      ctx.arc(x, y, 1.1 + rand() * 1.5, 0, Math.PI * 2);
      ctx.fill();
    }
    const vignette = ctx.createRadialGradient(
      VIEW.width / 2, VIEW.height / 2, VIEW.height * 0.55,
      VIEW.width / 2, VIEW.height / 2, VIEW.width * 0.62,
    );
    vignette.addColorStop(0, 'rgba(0,0,0,0)');
    vignette.addColorStop(1, 'rgba(12,7,4,0.42)');
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  }

  return {
    draw(state, preview) {
      ctx.clearRect(0, 0, VIEW.width, VIEW.height);
      drawSheet(state);
      drawTrails(state);
      drawPreview(preview);
      const sorted = [...state.stones].filter((s) => !s.removed).sort((a, b) => a.y - b.y);
      for (const stone of sorted) drawStone(stone, state);
      drawSkipAndThrower(state);
      drawSweepers(state);
      drawRings(state);
      drawParticles(state);
      drawStringLights(state);
      drawAtmosphere(state);
    },
  };
}
