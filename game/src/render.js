// Everything the player sees: the coastal circuit, the cars, the HUD and the screens. The
// whole track fits on screen at once — the circuit is the picture — with the world scaled
// to the window and letterboxed. Screens are plain canvas panels: title, countdown, pause
// and the finish table. Nothing here advances the race; it only paints a state.

import { CAR, LAPS, WORLD } from './config.js';
import { PALETTE, FONT } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_COUNTDOWN = 'countdown';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

function formatTime(ms) {
  const total = Math.max(0, Math.round(ms));
  const minutes = Math.floor(total / 60000);
  const seconds = Math.floor((total % 60000) / 1000);
  const tenths = Math.floor((total % 1000) / 100);
  return `${minutes}:${String(seconds).padStart(2, '0')}.${tenths}`;
}

function ordinal(n) {
  return n === 1 ? '1st' : n === 2 ? '2nd' : n === 3 ? '3rd' : `${n}th`;
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');

  function fit() {
    const scale = Math.min(canvas.width / WORLD.width, canvas.height / WORLD.height);
    const ox = (canvas.width - WORLD.width * scale) / 2;
    const oy = (canvas.height - WORLD.height * scale) / 2;
    return { scale, ox, oy };
  }

  function roadPath(track) {
    ctx.beginPath();
    const pts = track.samples;
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i += 1) ctx.lineTo(pts[i][0], pts[i][1]);
    ctx.closePath();
  }

  function drawScenery(track) {
    // Sea along the top-right, sand beside it, grass everywhere else.
    ctx.fillStyle = PALETTE.grassA;
    ctx.fillRect(0, 0, WORLD.width, WORLD.height);
    ctx.fillStyle = PALETTE.grassB;
    for (let i = 0; i < 26; i += 1) {
      const x = ((i * 379) % 1600) + 40;
      const y = ((i * 211) % 1000) + 40;
      ctx.beginPath();
      ctx.arc(x, y, 26 + (i % 3) * 8, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = PALETTE.sea;
    ctx.beginPath();
    ctx.moveTo(1180, 0);
    ctx.lineTo(1600, 0);
    ctx.lineTo(1600, 300);
    ctx.bezierCurveTo(1480, 260, 1420, 180, 1330, 130);
    ctx.bezierCurveTo(1260, 90, 1220, 40, 1180, 0);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = PALETTE.sand;
    ctx.beginPath();
    ctx.moveTo(1180, 0);
    ctx.lineTo(1600, 0);
    ctx.lineTo(1600, 300);
    ctx.bezierCurveTo(1480, 260, 1420, 180, 1330, 130);
    ctx.bezierCurveTo(1260, 90, 1220, 40, 1180, 0);
    ctx.closePath();
    ctx.strokeStyle = PALETTE.sand;
    ctx.lineWidth = 26;
    ctx.stroke();
    ctx.fillStyle = PALETTE.sea;
    ctx.beginPath();
    ctx.moveTo(1180, 0);
    ctx.lineTo(1600, 0);
    ctx.lineTo(1600, 300);
    ctx.bezierCurveTo(1480, 260, 1420, 180, 1330, 130);
    ctx.bezierCurveTo(1260, 90, 1220, 40, 1180, 0);
    ctx.closePath();
    ctx.fill();
  }

  function drawRoad(track) {
    // Red/white curbs: two dashed strokes offset by half a dash, then the tarmac on top.
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    roadPath(track);
    ctx.strokeStyle = PALETTE.curbA;
    ctx.lineWidth = track.roadHalf * 2 + 10;
    ctx.setLineDash([30, 30]);
    ctx.stroke();
    roadPath(track);
    ctx.strokeStyle = PALETTE.curbB;
    ctx.lineDashOffset = 30;
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.lineDashOffset = 0;
    roadPath(track);
    ctx.strokeStyle = PALETTE.road;
    ctx.lineWidth = track.roadHalf * 2;
    ctx.stroke();
    // Centre dashes.
    roadPath(track);
    ctx.strokeStyle = 'rgba(244, 241, 230, 0.5)';
    ctx.lineWidth = 4;
    ctx.setLineDash([26, 34]);
    ctx.stroke();
    ctx.setLineDash([]);

    // Start/finish line: a chequered bar across the road at progress 0.
    const [sx, sy] = track.pointAt(0);
    const heading = track.headingAt(0);
    const px = -Math.sin(heading);
    const py = Math.cos(heading);
    const half = track.roadHalf;
    for (let row = -1; row <= 1; row += 1) {
      for (let col = 0; col < 8; col += 1) {
        const across = -half + (col + 0.5) * (half * 2 / 8);
        const along = row * 7;
        ctx.fillStyle = (row + col) % 2 === 0 ? '#111111' : PALETTE.startLine;
        ctx.fillRect(
          sx + px * across + Math.cos(heading) * along - 6,
          sy + py * across + Math.sin(heading) * along - 6,
          12, 12,
        );
      }
    }
    // Boost pads: glowing chevrons on the straights.
    for (const pad of track.boostPads) {
      ctx.save();
      ctx.translate(pad.x, pad.y);
      ctx.rotate(pad.angle);
      ctx.fillStyle = PALETTE.boost;
      ctx.globalAlpha = 0.85;
      for (let i = -1; i <= 1; i += 1) {
        ctx.beginPath();
        ctx.moveTo(-14 + i * 0, -26);
        ctx.lineTo(10, 0);
        ctx.lineTo(-14, 26);
        ctx.lineTo(-2, 0);
        ctx.closePath();
        ctx.fill();
        ctx.translate(16, 0);
      }
      ctx.restore();
    }
  }

  function drawCar(car, isPlayer) {
    ctx.save();
    ctx.translate(car.x, car.y);
    ctx.rotate(car.angle);
    if (car.boostTimer > 0) {
      ctx.fillStyle = 'rgba(56, 225, 255, 0.35)';
      ctx.beginPath();
      ctx.ellipse(-CAR.length / 2 - 8, 0, 22, 16, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    // Shadow, body, nose stripe, cockpit, wheels.
    ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
    ctx.beginPath();
    ctx.roundRect(-CAR.length / 2 + 2, -CAR.width / 2 + 3, CAR.length, CAR.width, 8);
    ctx.fill();
    ctx.fillStyle = '#101418';
    ctx.fillRect(-CAR.length / 2 + 2, -CAR.width / 2 - 3, 10, 7);
    ctx.fillRect(-CAR.length / 2 + 2, CAR.width / 2 - 4, 10, 7);
    ctx.fillRect(CAR.length / 2 - 12, -CAR.width / 2 - 3, 10, 7);
    ctx.fillRect(CAR.length / 2 - 12, CAR.width / 2 - 4, 10, 7);
    ctx.fillStyle = car.colour;
    ctx.beginPath();
    ctx.roundRect(-CAR.length / 2, -CAR.width / 2, CAR.length, CAR.width, 8);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.fillRect(-6, -CAR.width / 2, 12, CAR.width);
    ctx.fillStyle = '#101418';
    ctx.beginPath();
    ctx.roundRect(-2, -8, 16, 16, 5);
    ctx.fill();
    if (isPlayer) {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.roundRect(-CAR.length / 2 - 3, -CAR.width / 2 - 3, CAR.length + 6, CAR.width + 6, 10);
      ctx.stroke();
    }
    ctx.restore();
    // Name tag above the car.
    ctx.font = `600 15px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(10, 16, 26, 0.65)';
    const label = car.name;
    const w = ctx.measureText(label).width + 12;
    ctx.beginPath();
    ctx.roundRect(car.x - w / 2, car.y - CAR.width / 2 - 30, w, 20, 6);
    ctx.fill();
    ctx.fillStyle = PALETTE.text;
    ctx.fillText(label, car.x, car.y - CAR.width / 2 - 15);
  }

  function panel(x, y, w, h) {
    ctx.fillStyle = PALETTE.panel;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 10);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  function drawHud(race) {
    const { player } = race;
    const kmh = Math.round(Math.abs(player.speed) * 0.45);
    // Top-left: lap, position, time.
    panel(18, 16, 340, 108);
    ctx.textAlign = 'left';
    ctx.fillStyle = PALETTE.text;
    ctx.font = `700 30px ${FONT}`;
    ctx.fillText(`LAP ${Math.min(race.lap, LAPS)}/${LAPS}`, 34, 52);
    ctx.font = `700 30px ${FONT}`;
    ctx.fillStyle = race.position === 1 ? PALETTE.gold : PALETTE.text;
    ctx.fillText(ordinal(race.position), 200, 52);
    ctx.font = `400 20px ${FONT}`;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText(`/ ${race.cars.length}`, 262, 52);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `600 24px ${FONT}`;
    ctx.fillText(`TIME ${formatTime(race.raceMs)}`, 34, 94);
    if (race.bestMs > 0) {
      ctx.fillStyle = PALETTE.muted;
      ctx.font = `400 18px ${FONT}`;
      ctx.fillText(`BEST ${formatTime(race.bestMs)}`, 34, 118);
    }
    // Bottom-right: speed.
    panel(WORLD.width - 238, WORLD.height - 118, 220, 100);
    ctx.textAlign = 'right';
    ctx.fillStyle = player.boostTimer > 0 ? PALETTE.boost : PALETTE.text;
    ctx.font = `700 52px ${FONT}`;
    ctx.fillText(String(kmh), WORLD.width - 92, WORLD.height - 48);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `400 18px ${FONT}`;
    ctx.fillText('km/h', WORLD.width - 34, WORLD.height - 48);
    if (player.offRoad) {
      ctx.fillStyle = PALETTE.toast;
      ctx.font = `700 20px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText('OFF TRACK — SLOW!', WORLD.width - 128, WORLD.height - 128);
    }
    // Bottom-left: minimap.
    const mapW = 210;
    const mapH = 132;
    const mapX = 18;
    const mapY = WORLD.height - 18 - mapH;
    panel(mapX, mapY, mapW, mapH);
    const scale = Math.min((mapW - 24) / WORLD.width, (mapH - 24) / WORLD.height);
    const ox = mapX + (mapW - WORLD.width * scale) / 2;
    const oy = mapY + (mapH - WORLD.height * scale) / 2;
    ctx.strokeStyle = PALETTE.roadEdge;
    ctx.lineWidth = 3;
    ctx.beginPath();
    const pts = race.track.samples;
    ctx.moveTo(ox + pts[0][0] * scale, oy + pts[0][1] * scale);
    for (let i = 1; i < pts.length; i += 1) ctx.lineTo(ox + pts[i][0] * scale, oy + pts[i][1] * scale);
    ctx.closePath();
    ctx.stroke();
    for (const car of race.cars) {
      ctx.fillStyle = car.colour;
      ctx.beginPath();
      ctx.arc(ox + car.x * scale, oy + car.y * scale, car === player ? 6 : 4.5, 0, Math.PI * 2);
      ctx.fill();
    }
    // Centre toast (GO!, LAP 2, FINAL LAP!).
    if (race.toastTimer > 0 && race.toast) {
      ctx.font = `800 64px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(10, 16, 26, 0.6)';
      const tw = ctx.measureText(race.toast).width + 60;
      ctx.beginPath();
      ctx.roundRect(WORLD.width / 2 - tw / 2, 300, tw, 92, 14);
      ctx.fill();
      ctx.fillStyle = PALETTE.toast;
      ctx.fillText(race.toast, WORLD.width / 2, 362);
    }
  }

  function drawCountdown(race) {
    const n = Math.ceil(race.countdown);
    const label = n > 0 ? String(n) : 'GO!';
    ctx.font = `800 150px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(10, 16, 26, 0.55)';
    ctx.beginPath();
    ctx.arc(WORLD.width / 2, 400, 130, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = n > 0 ? PALETTE.text : PALETTE.gold;
    ctx.fillText(label, WORLD.width / 2, 448);
    // A dark pill behind the hint so it reads over road and grass alike.
    ctx.font = `600 26px ${FONT}`;
    const hint = 'Hold UP / W to launch — lights out on GO';
    const hintW = ctx.measureText(hint).width + 48;
    ctx.fillStyle = 'rgba(10, 16, 26, 0.7)';
    ctx.beginPath();
    ctx.roundRect(WORLD.width / 2 - hintW / 2, 522, hintW, 44, 12);
    ctx.fill();
    ctx.fillStyle = PALETTE.text;
    ctx.fillText(hint, WORLD.width / 2, 552);
  }

  function drawTitle(race, bestMs) {
    ctx.fillStyle = 'rgba(10, 16, 26, 0.72)';
    ctx.fillRect(0, 0, WORLD.width, WORLD.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.gold;
    ctx.font = `800 84px ${FONT}`;
    ctx.fillText('EMBER COAST', WORLD.width / 2, 210);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `800 84px ${FONT}`;
    ctx.fillText('GRAND PRIX', WORLD.width / 2, 300);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `400 28px ${FONT}`;
    ctx.fillText('Three laps of the sunset coast. Three rivals. One winner.', WORLD.width / 2, 356);
    // Solid panel: the shared translucent panel let the track bleed through
    // and the rules ran together. Opaque here so every line reads clean.
    ctx.fillStyle = '#0a101a';
    ctx.beginPath();
    ctx.roundRect(WORLD.width / 2 - 330, 400, 660, 210, 10);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.textAlign = 'left';
    ctx.fillStyle = PALETTE.text;
    ctx.font = `700 24px ${FONT}`;
    ctx.fillText('HOW TO RACE', WORLD.width / 2 - 306, 440);
    ctx.font = `400 22px ${FONT}`;
    ctx.fillStyle = PALETTE.text;
    const rules = [
      '↑ / W  accelerate      ↓ / S  brake & reverse',
      '← → / A D  steer          P  pause      R  restart',
      'Pass all 3 checkpoints each lap or the lap will not count.',
      'Cyan chevrons are boost pads. Grass is slow — stay on the road.',
      'First across the line after 3 laps wins. Click also works to start.',
    ];
    rules.forEach((line, i) => ctx.fillText(line, WORLD.width / 2 - 306, 476 + i * 30));
    if (bestMs > 0) {
      ctx.textAlign = 'center';
      ctx.fillStyle = PALETTE.gold;
      ctx.font = `600 24px ${FONT}`;
      ctx.fillText(`Your best finish: ${formatTime(bestMs)}`, WORLD.width / 2, 660);
    }
    ctx.fillStyle = PALETTE.text;
    ctx.font = `700 30px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('Press SPACE or click to start', WORLD.width / 2, 730);
  }

  function drawPaused() {
    ctx.fillStyle = 'rgba(10, 16, 26, 0.66)';
    ctx.fillRect(0, 0, WORLD.width, WORLD.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.text;
    ctx.font = `800 72px ${FONT}`;
    ctx.fillText('PAUSED', WORLD.width / 2, 420);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `400 26px ${FONT}`;
    ctx.fillText('P or Esc to resume  •  R to restart', WORLD.width / 2, 480);
  }

  function drawResults(race) {
    ctx.fillStyle = 'rgba(10, 16, 26, 0.78)';
    ctx.fillRect(0, 0, WORLD.width, WORLD.height);
    const results = race.results ?? [];
    const playerRank = results.findIndex((r) => r.name === 'You') + 1;
    ctx.textAlign = 'center';
    ctx.fillStyle = playerRank === 1 ? PALETTE.gold : PALETTE.text;
    ctx.font = `800 64px ${FONT}`;
    ctx.fillText(playerRank === 1 ? 'YOU WIN!' : `YOU FINISH ${ordinal(playerRank).toUpperCase()}`, WORLD.width / 2, 150);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `400 26px ${FONT}`;
    ctx.fillText(
      playerRank === 1 ? 'Champion of the Ember Coast — three laps, no mercy.' : 'The coast keeps its crown this time. Run it back.',
      WORLD.width / 2, 196,
    );
    const tableW = 640;
    const tableX = WORLD.width / 2 - tableW / 2;
    const tableY = 240;
    const rowH = 62;
    panel(tableX, tableY, tableW, rowH * results.length + 56);
    ctx.font = `700 22px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText('POS', tableX + 24, tableY + 36);
    ctx.fillText('DRIVER', tableX + 110, tableY + 36);
    ctx.textAlign = 'right';
    ctx.fillText('TIME', tableX + tableW - 24, tableY + 36);
    results.forEach((row, i) => {
      const y = tableY + 56 + i * rowH;
      if (i % 2 === 0) {
        ctx.fillStyle = 'rgba(244, 241, 230, 0.05)';
        ctx.fillRect(tableX + 8, y - 28, tableW - 16, rowH);
      }
      ctx.textAlign = 'left';
      ctx.fillStyle = i === 0 ? PALETTE.gold : PALETTE.text;
      ctx.font = `800 26px ${FONT}`;
      ctx.fillText(ordinal(i + 1), tableX + 24, y + 8);
      ctx.fillStyle = row.colour;
      ctx.beginPath();
      ctx.arc(tableX + 92, y - 2, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = PALETTE.text;
      ctx.font = `600 26px ${FONT}`;
      ctx.fillText(row.name, tableX + 116, y + 8);
      ctx.textAlign = 'right';
      ctx.font = `600 26px ${FONT}`;
      const gap = i === 0 ? '' : `  +${((row.ms - results[0].ms) / 1000).toFixed(1)}s`;
      ctx.fillStyle = PALETTE.muted;
      ctx.font = `400 20px ${FONT}`;
      ctx.fillText(gap, tableX + tableW - 120, y + 8);
      ctx.fillStyle = PALETTE.text;
      ctx.font = `600 26px ${FONT}`;
      ctx.fillText(formatTime(row.ms), tableX + tableW - 24, y + 8);
    });
    ctx.fillStyle = PALETTE.text;
    ctx.font = `700 28px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('Press R to race again', WORLD.width / 2, tableY + rowH * results.length + 110);
  }

  function draw(race, screen, bestMs) {
    const { scale, ox, oy } = fit();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = PALETTE.backdrop;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(scale, 0, 0, scale, ox, oy);
    drawScenery(race.track);
    drawRoad(race.track);
    for (const car of race.cars) drawCar(car, car === race.player);
    // The HUD and screens paint in world space, on top of the track.
    if (screen === SCREEN_TITLE) drawTitle(race, bestMs);
    else if (screen === SCREEN_COUNTDOWN) {
      drawHud(race);
      drawCountdown(race);
    } else if (screen === SCREEN_PLAY) drawHud(race);
    else if (screen === SCREEN_PAUSED) {
      drawHud(race);
      drawPaused();
    } else if (screen === SCREEN_OVER) drawResults(race);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
  }

  return { draw, formatTime };
}
