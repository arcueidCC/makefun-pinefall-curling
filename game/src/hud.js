// Heads-up display: the lodge scoreboard (end by end, with the hammer
// marked), stone queues, the weight meter with called-weight ticks, the
// curl selector, shot feedback, and the help / result overlays. Everything
// a skip needs to read the game at a glance, in the top and bottom bars so
// the sheet itself stays clear.

import { CALLED_WEIGHTS, MATCH, TEAMS, VIEW, powerForSpeed, speedForPower } from './sheet-geometry.js';
import { stonesRemaining } from './match.js';

export const BUTTONS = [
  { id: 'difficulty', x: 1104, y: 14, w: 62, h: 36, label: 'Club' },
  { id: 'help', x: 1172, y: 14, w: 40, h: 36, label: '? ' },
  { id: 'sound', x: 1218, y: 14, w: 46, h: 36, label: '♪' },
  { id: 'curl-minus', x: 356, y: 442, w: 34, h: 30, label: '−' },
  { id: 'curl-plus', x: 470, y: 442, w: 34, h: 30, label: '+' },
];

const CREAM = '#f3e9d2';
const PALE = '#cdbfa3';
const PANEL = 'rgba(24,36,40,0.92)';

function panel(ctx, x, y, w, h, r = 10) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
  ctx.fillStyle = PANEL;
  ctx.fill();
  ctx.strokeStyle = 'rgba(201,168,106,0.75)';
  ctx.lineWidth = 1.6;
  ctx.stroke();
}

function text(ctx, value, x, y, font, color = CREAM, align = 'left') {
  ctx.font = font;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(value, x, y);
  ctx.textBaseline = 'alphabetic';
}

// A little claw hammer, drawn (not an emoji) so it renders everywhere.
function drawHammerIcon(ctx, x, y, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-0.6);
  ctx.fillStyle = '#a97c50';
  ctx.fillRect(-2.4, -2, 4.8, 17);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(-11, -9);
  ctx.lineTo(9, -9);
  ctx.quadraticCurveTo(14, -9, 14, -4);
  ctx.lineTo(6, -4);
  ctx.lineTo(6, 0);
  ctx.lineTo(-6, 0);
  ctx.lineTo(-6, -4);
  ctx.lineTo(-11, -4);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawTitle(ctx) {
  panel(ctx, 12, 8, 262, 48);
  // Pine mark.
  ctx.fillStyle = '#7fc97f';
  ctx.beginPath();
  ctx.moveTo(38, 14);
  ctx.lineTo(48, 34);
  ctx.lineTo(42, 34);
  ctx.lineTo(42, 44);
  ctx.lineTo(34, 44);
  ctx.lineTo(34, 34);
  ctx.lineTo(28, 34);
  ctx.closePath();
  ctx.fill();
  text(ctx, 'PINEFALL', 58, 26, '700 21px Georgia, serif', CREAM);
  text(ctx, 'CURLING CLUB · EST. 1962', 58, 45, '700 10.5px Georgia, serif', PALE);
}

function drawScoreboard(ctx, state) {
  const x = 286;
  const y = 8;
  const colW = 44;
  const labelW = 108;
  const endsShown = Math.max(MATCH.ends, state.endScores.length + (state.phase === 'match-result' ? 0 : 1));
  const w = labelW + colW * (endsShown + 1) + 14;
  panel(ctx, x, y, w, 48);
  text(ctx, 'END', x + 30, y + 13, '700 10px Georgia, serif', PALE);
  for (let e = 0; e < endsShown; e++) {
    const cx = x + labelW + colW * e + colW / 2;
    const isCurrent = e === state.end - 1 && state.phase !== 'match-result';
    if (isCurrent) {
      ctx.fillStyle = 'rgba(255,176,58,0.22)';
      ctx.fillRect(cx - colW / 2 + 3, y + 4, colW - 6, 40);
    }
    text(ctx, e >= MATCH.ends ? 'X' : String(e + 1), cx, y + 13, '700 11px Georgia, serif', isCurrent ? '#ffb03a' : PALE, 'center');
  }
  text(ctx, 'TOTAL', x + labelW + colW * endsShown + colW / 2, y + 13, '700 10px Georgia, serif', '#ffb03a', 'center');

  const rows = [
    { team: 'cedar', label: 'CEDAR (you)' },
    { team: 'ember', label: 'EMBER (AI)' },
  ];
  rows.forEach((row, i) => {
    const ry = y + 27 + i * 17;
    text(ctx, row.label, x + 30, ry, '700 12px Georgia, serif', TEAMS[row.team].glow);
    for (let e = 0; e < endsShown; e++) {
      const cx = x + labelW + colW * e + colW / 2;
      const line = state.endScores[e];
      const value = line ? String(line[row.team]) : '·';
      text(ctx, value, cx, ry, '700 14px Georgia, serif', line && line[row.team] > 0 ? '#ffffff' : PALE, 'center');
    }
    const tx = x + labelW + colW * endsShown + colW / 2;
    text(ctx, String(state.totals[row.team]), tx, ry, '700 17px Georgia, serif', '#ffb03a', 'center');
    if (state.hammer === row.team) {
      drawHammerIcon(ctx, x + 16, ry - 2, '#ffb03a');
    }
  });
  return x + w;
}

function drawEndAndHammer(ctx, state, x) {
  const w = 1096 - x - 8;
  panel(ctx, x + 8, 8, w, 48);
  const endLabel = state.extraEnd ? 'EXTRA END' : `END ${state.end} OF ${MATCH.ends}`;
  text(ctx, endLabel, x + 22, 24, '700 17px Georgia, serif', '#ffffff');
  const hammerTeam = TEAMS[state.hammer];
  drawHammerIcon(ctx, x + 34, 44, '#ffb03a');
  text(ctx, `HAMMER: ${hammerTeam.name.toUpperCase()}`, x + 50, 45, '700 12.5px Georgia, serif', hammerTeam.glow);
  // Turn + stones left, as handle-coloured dots.
  const turn = state.phase === 'match-result' ? 'MATCH OVER' : state.phase === 'end-result' ? 'END COMPLETE' : `${TEAMS[state.currentTeam].name.toUpperCase()} TO THROW`;
  text(ctx, turn, x + w - 6, 24, '700 12.5px Georgia, serif', TEAMS[state.currentTeam].glow, 'right');
  for (const [i, team] of ['cedar', 'ember'].entries()) {
    const dy = 40 + i * 0; // one row: cedar dots then ember dots
    const startX = x + w - 6 - MATCH.stonesPerTeam * 2 * 13 - 8;
    const left = stonesRemaining(state, team);
    for (let s = 0; s < MATCH.stonesPerTeam; s++) {
      const cx = startX + (i * MATCH.stonesPerTeam + s) * 13 + 6;
      ctx.beginPath();
      ctx.arc(cx, dy + 4, 4.6, 0, Math.PI * 2);
      if (s < left) {
        ctx.fillStyle = TEAMS[team].handle;
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.7)';
        ctx.lineWidth = 1;
        ctx.stroke();
      } else {
        ctx.strokeStyle = 'rgba(205,191,163,0.45)';
        ctx.lineWidth = 1.2;
        ctx.stroke();
      }
    }
  }
}

function drawButtons(ctx, state) {
  for (const button of BUTTONS.slice(0, 3)) {
    panel(ctx, button.x, button.y, button.w, button.h, 8);
    const label = button.id === 'sound'
      ? (state.muted ? '♪̸' : '♪ On')
      : button.id === 'difficulty'
        ? { rookie: 'Rookie', club: 'Club', championship: 'Champ' }[state.difficulty]
        : button.label;
    text(ctx, label, button.x + button.w / 2, button.y + button.h / 2 + 1, '700 12px Georgia, serif', CREAM, 'center');
  }
}

// Curl direction as drawn chevrons: pointing down-sheet for positive spin
// (the stone bends toward the bottom), up-sheet for negative.
function drawCurlChevrons(ctx, spin, cx, cy) {
  if (spin === 0) {
    text(ctx, 'straight', cx, cy, '700 12px Georgia, serif', '#37c8b4', 'center');
    return;
  }
  const dir = spin > 0 ? 1 : -1;
  const count = Math.abs(spin);
  ctx.fillStyle = '#37c8b4';
  for (let i = 0; i < count; i++) {
    const x = cx + (i - (count - 1) / 2) * 15;
    ctx.beginPath();
    ctx.moveTo(x - 6, cy - dir * 5);
    ctx.lineTo(x + 6, cy - dir * 5);
    ctx.lineTo(x, cy + dir * 6);
    ctx.closePath();
    ctx.fill();
  }
}

function drawBottomBar(ctx, state) {
  panel(ctx, 12, 438, VIEW.width - 24, 38, 10);
  // Left: banner / feedback.
  const showFeedback = state.feedback && state.time < state.feedbackUntil;
  text(ctx, showFeedback ? state.feedback : state.banner, 26, 452, '700 14.5px Georgia, serif', showFeedback ? '#ffb03a' : '#ffffff');
  text(ctx, showFeedback ? state.banner : state.bannerSub, 26, 469, '12px Georgia, serif', PALE);

  const playerAiming = state.currentTeam === 'cedar' && (state.phase === 'aim' || state.phase === 'charging');
  if (playerAiming) {
    // Curl selector.
    text(ctx, 'CURL', 430, 446, '700 10px Georgia, serif', PALE, 'center');
    for (const button of BUTTONS.slice(3)) {
      panel(ctx, button.x, button.y, button.w, button.h, 7);
      text(ctx, button.label, button.x + button.w / 2, button.y + button.h / 2 + 1, '700 16px Georgia, serif', CREAM, 'center');
    }
    drawCurlChevrons(ctx, state.spin, 430, 464);
    drawPowerMeter(ctx, state);
  } else if (state.phase === 'sliding') {
    drawSweepMeter(ctx, state);
  } else if (state.phase === 'ai-think') {
    text(ctx, state.lastCall || 'Ember is reading the house…', 640, 458, '700 16px Georgia, serif', '#ffb03a', 'center');
  }

  // Right: who is lying shot, and the keys that matter right now.
  if (state.countingText) {
    text(ctx, state.countingText, VIEW.width - 26, 452, '700 13.5px Georgia, serif', '#ffd97a', 'right');
  }
  const hint =
    state.phase === 'sliding' && state.currentTeam === 'cedar'
      ? 'Hold mouse / Space or wiggle to SWEEP'
      : 'Mouse aim · hold to charge · Q/E curl · H help';
  text(ctx, hint, VIEW.width - 26, 469, '11.5px Georgia, serif', PALE, 'right');
}

function drawPowerMeter(ctx, state) {
  const x = 522;
  const y = 450;
  const w = 360;
  const h = 14;
  // The called weight for the current charge, in skip's language.
  const speed = speedForPower(state.power);
  const called = speed < 330 ? 'GUARD WEIGHT' : speed < 386 ? 'DRAW WEIGHT' : speed < 470 ? 'HACK WEIGHT' : 'TAKEOUT WEIGHT';
  text(ctx, state.phase === 'charging' ? `WEIGHT ${Math.round(state.power)}% · ${called}` : 'HOLD TO CHARGE WEIGHT', x, y - 7, '700 10.5px Georgia, serif', state.phase === 'charging' ? '#ffd97a' : PALE);
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.fillRect(x, y, w, h);
  const fill = ctx.createLinearGradient(x, 0, x + w, 0);
  fill.addColorStop(0, '#37c8b4');
  fill.addColorStop(0.55, '#ffb03a');
  fill.addColorStop(1, '#e4572e');
  ctx.fillStyle = fill;
  ctx.fillRect(x, y, (w * state.power) / 100, h);
  ctx.strokeStyle = 'rgba(243,233,210,0.8)';
  ctx.lineWidth = 1.4;
  ctx.strokeRect(x, y, w, h);
  // Called-weight ticks: where guard / draw / hack / takeout weight sits.
  for (const called of CALLED_WEIGHTS) {
    const tx = x + (w * powerForSpeed(called.speed)) / 100;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(tx, y - 3);
    ctx.lineTo(tx, y + h + 3);
    ctx.stroke();
    // Guard / Draw / Hack ticks sit close together, so stagger their labels.
    const labelY = called.label === 'Draw' ? y - 7 : y + h + 9;
    text(ctx, called.label, tx, labelY, '700 9.5px Georgia, serif', PALE, 'center');
  }
}

function drawSweepMeter(ctx, state) {
  const x = 522;
  const y = 452;
  const w = 360;
  const mine = state.currentTeam === 'cedar';
  const label = mine
    ? state.sweep > 0.15
      ? 'SWEEPING — straighter & farther!'
      : 'SWEEP! Hold mouse / Space, or wiggle'
    : state.sweep > 0.15
      ? 'Ember sweepers are working…'
      : 'Ember stone sliding…';
  const pulse = mine && state.sweep <= 0.15 ? 0.65 + 0.35 * Math.sin(state.time * 9) : 1;
  ctx.save();
  ctx.globalAlpha = pulse;
  text(ctx, label, x + w / 2, y - 6, '700 13px Georgia, serif', mine ? '#ffd97a' : '#ffb03a', 'center');
  ctx.restore();
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.fillRect(x, y + 4, w, 11);
  ctx.fillStyle = '#37c8b4';
  ctx.fillRect(x, y + 4, w * Math.min(1, state.sweep), 11);
  ctx.strokeStyle = 'rgba(243,233,210,0.8)';
  ctx.strokeRect(x, y + 4, w, 11);
}

export function drawHud(ctx, state) {
  drawTitle(ctx);
  const scoreRight = drawScoreboard(ctx, state);
  drawEndAndHammer(ctx, state, scoreRight);
  drawButtons(ctx, state);
  drawBottomBar(ctx, state);
}

function overlayPanel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(10,16,18,0.45)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  panel(ctx, x, y, w, h, 14);
}

export function drawOverlays(ctx, state) {
  // Big centre-sheet callout for the moments that decide ends.
  if (state.callout && state.time < state.callout.until) {
    const remain = state.callout.until - state.time;
    const age = Math.max(0, state.time - (state.callout.born ?? state.time));
    const scale = age < 0.18 ? 0.6 + (age / 0.18) * 0.45 : 1.05 - Math.min(0.05, (age - 0.18) * 0.1);
    const alpha = remain < 0.5 ? remain / 0.5 : 1;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(640, 128);
    ctx.scale(scale, scale);
    // A dark pill behind the callout so it reads over bright ice.
    ctx.font = '700 44px Georgia, serif';
    const pillW = ctx.measureText(state.callout.text).width + 56;
    ctx.fillStyle = 'rgba(16,26,30,0.55)';
    ctx.beginPath();
    ctx.roundRect(-pillW / 2, -42, pillW, state.callout.sub ? 88 : 60, 16);
    ctx.fill();
    ctx.strokeStyle = 'rgba(201,168,106,0.6)';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.lineWidth = 7;
    ctx.strokeStyle = 'rgba(16,26,30,0.85)';
    ctx.strokeText(state.callout.text, 0, 0);
    ctx.fillStyle = state.callout.color || '#ffd97a';
    ctx.fillText(state.callout.text, 0, 0);
    if (state.callout.sub) {
      ctx.font = '700 16px Georgia, serif';
      ctx.lineWidth = 4;
      ctx.strokeText(state.callout.sub, 0, 30);
      ctx.fillStyle = '#ffffff';
      ctx.fillText(state.callout.sub, 0, 30);
    }
    ctx.restore();
  }
  if (state.helpOpen) {
    overlayPanel(ctx, 300, 74, 680, 332);
    text(ctx, 'HOW TO PLAY AT PINEFALL', 640, 104, '700 24px Georgia, serif', '#ffffff', 'center');
    const lines = [
      'You skip Cedar (teal) against the Ember AI over 4 ends, 6 stones each.',
      'Only the team closest to the pin scores — one point per stone inside',
      'the opponent’s best. The team that does not score takes the hammer',
      '(last stone) next end. Tied after 4? An extra end decides it.',
      '',
      'AIM      move the mouse — the dotted line is the true predicted path',
      'CURL     Q / E, mouse wheel, or the − / + buttons (chevrons show bend)',
      'WEIGHT   hold mouse or Space to charge, release to deliver',
      'SWEEP    while your stone slides: hold mouse / Space or wiggle the',
      '             mouse — sweeping carries it farther and straightens the curl',
      '',
      'DIFFICULTY  the Rookie / Club / Champ button (or keys 1-3) sets how',
      '             sharply the Ember skip plays. Touch works too: drag to aim,',
      '             press and hold to charge, release to deliver, hold to sweep.',
      'Guards hide your counting stones; takeouts clear the house but risk',
      'rolling out. P pause · M mute · R restart · H close help',
    ];
    lines.forEach((line, i) => {
      text(ctx, line, 348, 140 + i * 19.5, '14.5px Georgia, serif', i === 0 ? CREAM : PALE);
    });
    return;
  }

  if (state.phase === 'end-result' && state.endResult) {
    const r = state.endResult;
    overlayPanel(ctx, 84, 96, 470, 262);
    const title = r.team ? `${TEAMS[r.team].name.toUpperCase()} SCORES ${r.points}` : 'BLANK END';
    text(ctx, `END ${state.end} — ${title}`, 319, 136, '700 30px Georgia, serif', r.team ? TEAMS[r.team].glow : '#ffffff', 'center');
    const detail = r.team
      ? `${r.points} counting stone${r.points === 1 ? '' : 's'} closest to the pin.`
      : 'Nobody in the house — no score, hammer stays put.';
    text(ctx, detail, 319, 168, '15px Georgia, serif', CREAM, 'center');
    text(
      ctx,
      `Match: Cedar ${state.totals.cedar} — ${state.totals.ember} Ember`,
      319, 198, '700 19px Georgia, serif', '#ffb03a', 'center',
    );
    // End-by-end scorecard so the state of the match reads at a glance.
    const card = state.endScores.map((l, i) => `E${i + 1}  ${l.cedar}–${l.ember}`).join('    ·    ');
    text(ctx, card, 319, 228, '700 14px Georgia, serif', CREAM, 'center');
    if (state.stats) {
      const c = state.stats.cedar;
      const e = state.stats.ember;
      text(ctx, `Takeouts ${c.takeouts}–${e.takeouts} · Draws home ${c.draws}–${e.draws} · Guards ${c.guards}–${e.guards}`, 319, 254, '12.5px Georgia, serif', '#ffd97a', 'center');
    }
    text(
      ctx,
      `Next end: ${TEAMS[state.hammer].name} holds the hammer`,
      319, 284, '14.5px Georgia, serif', PALE, 'center',
    );
    text(ctx, 'Click or press Space for the next end', 319, 324, '700 14px Georgia, serif', '#ffffff', 'center');
    return;
  }

  if (state.phase === 'match-result' && state.winner) {
    overlayPanel(ctx, 84, 92, 500, 272);
    const won = state.winner === 'cedar';
    text(ctx, won ? 'CEDAR WINS THE MATCH' : 'EMBER WINS THE MATCH', 334, 146, '700 31px Georgia, serif', TEAMS[state.winner].glow, 'center');
    text(
      ctx,
      `Final score — Cedar ${state.totals.cedar} : ${state.totals.ember} Ember`,
      334, 186, '700 20px Georgia, serif', '#ffb03a', 'center',
    );
    const perEnd = state.endScores.map((l, i) => `E${i + 1} ${l.cedar}–${l.ember}`).join('   ·   ');
    text(ctx, perEnd, 334, 220, '14.5px Georgia, serif', CREAM, 'center');
    text(
      ctx,
      won ? 'The lodge bell rings for Cedar. Fine skipping!' : 'Ember takes the bell tonight. Run it back?',
      334, 254, '15px Georgia, serif', PALE, 'center',
    );
    if (state.stats) {
      const c = state.stats.cedar;
      const e = state.stats.ember;
      text(ctx, `Takeouts  Cedar ${c.takeouts} · Ember ${e.takeouts}    Doubles  ${c.doubles} · ${e.doubles}`, 334, 278, '700 13px Georgia, serif', '#ffd97a', 'center');
      text(ctx, `Draws home  Cedar ${c.draws} · Ember ${e.draws}    Guards set  ${c.guards} · ${e.guards}`, 334, 296, '700 13px Georgia, serif', '#ffd97a', 'center');
    }
    text(ctx, 'Click or press R to play again', 334, 330, '700 15px Georgia, serif', '#ffffff', 'center');
    return;
  }

  if (state.paused) {
    overlayPanel(ctx, 490, 176, 300, 128);
    text(ctx, 'PAUSED', 640, 222, '700 30px Georgia, serif', '#ffffff', 'center');
    text(ctx, 'Press P to resume', 640, 260, '15px Georgia, serif', PALE, 'center');
  }
}
