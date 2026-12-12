// All drawing for Tideglass Maze: the drowned observatory board, the
// chart that fills as you explore, the HUD and the end panels.
// Canvas 2D only, no images — stone, brass and tide are painted in code.
import { VIEW_W, VIEW_H, BOARD_X, BOARD_Y, BOARD_W, BOARD_H, PANEL_X, PANEL_W, COLORS, SHARDS_PER_LEVEL } from './config.js';
import { key, isWall } from './maze.js';
import { hash2 } from './random.js';

export function tileSize(state) {
  return Math.min(BOARD_W / state.maze.cols, BOARD_H / state.maze.rows);
}
export function boardOrigin(state) {
  const t = tileSize(state);
  return {
    x: BOARD_X + (BOARD_W - t * state.maze.cols) / 2,
    y: BOARD_Y + (BOARD_H - t * state.maze.rows) / 2,
    t,
  };
}
export function formatTime(sec) {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  const tenth = Math.floor((sec % 1) * 10);
  return `${m}:${String(s).padStart(2, '0')}.${tenth}`;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawBackdrop(ctx, state) {
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  grad.addColorStop(0, '#0b2a3d');
  grad.addColorStop(0.55, COLORS.deep);
  grad.addColorStop(1, COLORS.ink);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  // Star-chart speckle behind the dome glass.
  for (let i = 0; i < 150; i++) {
    const x = hash2(i, 7, 1) * VIEW_W;
    const y = hash2(i, 13, 2) * VIEW_H;
    const tw = 0.35 + 0.65 * Math.abs(Math.sin(state.now * 0.7 + i));
    ctx.fillStyle = `rgba(207,238,242,${0.10 + 0.22 * tw})`;
    ctx.fillRect(x, y, i % 9 === 0 ? 2.4 : 1.4, i % 9 === 0 ? 2.4 : 1.4);
  }
  // Observatory dome arcs.
  ctx.strokeStyle = 'rgba(217,164,65,0.16)';
  ctx.lineWidth = 2;
  for (const r of [330, 470, 620]) {
    ctx.beginPath();
    ctx.arc(VIEW_W / 2, VIEW_H + 190, r, Math.PI * 1.12, Math.PI * 1.88);
    ctx.stroke();
  }
  // Rising bubbles along the edges.
  for (let i = 0; i < 26; i++) {
    const speed = 14 + hash2(i, 3, 5) * 22;
    const y = VIEW_H - ((state.now * speed + hash2(i, 9, 6) * VIEW_H) % (VIEW_H + 40));
    const x = (i % 2 ? VIEW_W - 18 - hash2(i, 4, 7) * 26 : 14 + hash2(i, 4, 7) * 22)
      + Math.sin(state.now * 1.6 + i * 2.1) * 4;
    ctx.strokeStyle = 'rgba(160,225,235,0.35)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(x, y, 2 + hash2(i, 6, 8) * 4, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function drawBoardFrame(ctx, state) {
  const { x, y, t } = boardOrigin(state);
  const w = t * state.maze.cols;
  const h = t * state.maze.rows;
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.55)';
  ctx.shadowBlur = 26;
  ctx.shadowOffsetY = 8;
  roundRect(ctx, x - 12, y - 12, w + 24, h + 24, 16);
  ctx.fillStyle = '#0d2f42';
  ctx.fill();
  ctx.restore();
  roundRect(ctx, x - 12, y - 12, w + 24, h + 24, 16);
  ctx.strokeStyle = COLORS.brass;
  ctx.lineWidth = 2.5;
  ctx.stroke();
  roundRect(ctx, x - 6, y - 6, w + 12, h + 12, 12);
  ctx.strokeStyle = 'rgba(244,201,93,0.35)';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  // Brass rivets on the frame corners.
  for (const [rx, ry] of [[x - 12, y - 12], [x + w + 12, y - 12], [x - 12, y + h + 12], [x + w + 12, y + h + 12]]) {
    ctx.fillStyle = COLORS.brassLight;
    ctx.beginPath(); ctx.arc(rx, ry, 4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#8a5f16';
    ctx.beginPath(); ctx.arc(rx - 1, ry - 1, 1.6, 0, Math.PI * 2); ctx.fill();
  }
  return { x, y, t, w, h };
}

function drawTiles(ctx, state, frame) {
  const { maze, explored, pools } = state;
  const { x: ox, y: oy, t } = frame;
  for (let ty = 0; ty < maze.rows; ty++) {
    for (let tx = 0; tx < maze.cols; tx++) {
      const px = ox + tx * t;
      const py = oy + ty * t;
      const known = explored.has(key(tx, ty));
      if (isWall(maze, tx, ty)) {
        // Stone block with a lit top edge; uncharted walls stay ghostly.
        ctx.fillStyle = known ? '#2b6d87' : '#1c4e66';
        ctx.fillRect(px, py, t, t);
        ctx.fillStyle = known ? '#57a8c2' : 'rgba(87,168,194,0.55)';
        ctx.fillRect(px, py, t, Math.max(2, t * 0.16));
        ctx.strokeStyle = 'rgba(4,18,26,0.55)';
        ctx.lineWidth = 1;
        ctx.strokeRect(px + 0.5, py + 0.5, t - 1, t - 1);
        if (known) {
          ctx.fillStyle = COLORS.wallTop;
          ctx.fillRect(px, py, t, Math.max(2, t * 0.16));
          ctx.fillStyle = 'rgba(0,0,0,0.28)';
          ctx.fillRect(px, py + t - Math.max(2, t * 0.14), t, Math.max(2, t * 0.14));
          if (hash2(tx, ty, 11) > 0.72) {
            ctx.fillStyle = 'rgba(217,164,65,0.55)';
            ctx.beginPath();
            ctx.arc(px + t / 2, py + t / 2, Math.max(1.4, t * 0.07), 0, Math.PI * 2);
            ctx.fill();
          }
          if (hash2(tx, ty, 12) > 0.78) { // coral polyps clustered on the stone
            ctx.fillStyle = 'rgba(255,140,105,0.85)';
            for (let i = 0; i < 3; i++) {
              ctx.beginPath();
              ctx.arc(px + t * (0.3 + hash2(tx, ty, 13 + i) * 0.4),
                py + t * (0.45 + hash2(tx, ty, 16 + i) * 0.35),
                Math.max(1.3, t * 0.055), 0, Math.PI * 2);
              ctx.fill();
            }
          }
        }
      } else {
        const checker = (tx + ty) % 2 === 0;
        ctx.fillStyle = known
          ? (checker ? '#1a5d7d' : '#17536f')
          : (checker ? '#10384f' : '#0e3247');
        ctx.fillRect(px, py, t, t);
        if (known && hash2(tx, ty, 21) > 0.62) {
          ctx.fillStyle = 'rgba(207,238,242,0.10)';
          ctx.fillRect(px + t * 0.2, py + t * 0.55, t * 0.34, 1.6);
        }
        if (pools.has(key(tx, ty))) {
          const wave = Math.sin(state.now * 2.4 + tx * 1.3 + ty) * 1.6;
          ctx.fillStyle = known ? 'rgba(64,190,220,0.5)' : 'rgba(64,190,220,0.16)';
          ctx.beginPath();
          ctx.ellipse(px + t / 2, py + t / 2 + wave * 0.3, t * 0.42, t * 0.3, 0, 0, Math.PI * 2);
          ctx.fill();
          if (known) {
            ctx.strokeStyle = 'rgba(220,250,255,0.65)';
            ctx.lineWidth = 1.3;
            ctx.beginPath();
            for (let i = 0; i <= 4; i++) {
              const wx = px + t * (0.24 + i * 0.13);
              const wy = py + t / 2 + Math.sin(state.now * 3 + tx + i * 1.4) * t * 0.05;
              if (i === 0) ctx.moveTo(wx, wy); else ctx.lineTo(wx, wy);
            }
            ctx.stroke();
          }
        }
      }
    }
  }
}

function drawWaypoint(ctx, state, frame) {
  if (!state.path || state.path.length < 2) return;
  const { x: ox, y: oy, t } = frame;
  ctx.save();
  ctx.strokeStyle = 'rgba(244,201,93,0.85)';
  ctx.lineWidth = Math.max(2, t * 0.11);
  ctx.setLineDash([t * 0.32, t * 0.24]);
  ctx.lineDashOffset = -state.now * 26;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(ox + state.player.x * t, oy + state.player.y * t);
  for (const [tx, ty] of state.path) ctx.lineTo(ox + (tx + 0.5) * t, oy + (ty + 0.5) * t);
  ctx.stroke();
  ctx.setLineDash([]);
  const [gx, gy] = state.path[state.path.length - 1];
  const pulse = 1 + Math.sin(state.now * 5) * 0.14;
  ctx.strokeStyle = COLORS.brassLight;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.arc(ox + (gx + 0.5) * t, oy + (gy + 0.5) * t, t * 0.34 * pulse, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

function drawShard(ctx, cx, cy, r, now, phase) {
  const bob = Math.sin(now * 2.6 + phase) * r * 0.16;
  ctx.save();
  ctx.translate(cx, cy + bob);
  const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, r * 2.5);
  glow.addColorStop(0, 'rgba(84,240,210,0.5)');
  glow.addColorStop(1, 'rgba(84,240,210,0)');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(0, 0, r * 2.5, 0, Math.PI * 2); ctx.fill();
  ctx.rotate(Math.sin(now * 1.8 + phase) * 0.22);
  ctx.fillStyle = COLORS.shard;
  ctx.beginPath();
  ctx.moveTo(0, -r);
  ctx.lineTo(r * 0.62, 0);
  ctx.lineTo(0, r);
  ctx.lineTo(-r * 0.62, 0);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.beginPath();
  ctx.moveTo(0, -r);
  ctx.lineTo(r * 0.3, 0);
  ctx.lineTo(0, r * 0.35);
  ctx.lineTo(-r * 0.3, 0);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawGate(ctx, state, frame) {
  const { x: ox, y: oy, t } = frame;
  const [gx, gy] = state.exit;
  const cx = ox + (gx + 0.5) * t;
  const cy = oy + (gy + 0.5) * t;
  const open = state.shardsGot >= SHARDS_PER_LEVEL;
  const known = state.explored.has(key(gx, gy));
  ctx.save();
  ctx.globalAlpha = known ? 1 : 0.45;
  if (open) {
    const glow = ctx.createRadialGradient(cx, cy, 0, cx, cy, t * 2.1);
    glow.addColorStop(0, 'rgba(244,201,93,0.65)');
    glow.addColorStop(1, 'rgba(244,201,93,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(cx, cy, t * 2.1, 0, Math.PI * 2); ctx.fill();
  }
  // Brass arch with bars while locked, open light when the shards are in.
  ctx.strokeStyle = COLORS.brass;
  ctx.lineWidth = Math.max(3, t * 0.16);
  ctx.beginPath();
  ctx.arc(cx, cy + t * 0.34, t * 0.46, Math.PI, 0);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx - t * 0.46, cy + t * 0.34);
  ctx.lineTo(cx - t * 0.46, cy + t * 0.52);
  ctx.moveTo(cx + t * 0.46, cy + t * 0.34);
  ctx.lineTo(cx + t * 0.46, cy + t * 0.52);
  ctx.stroke();
  if (open) {
    ctx.fillStyle = 'rgba(255,236,170,0.9)';
    ctx.beginPath();
    ctx.arc(cx, cy + t * 0.2, t * 0.3, Math.PI, 0);
    ctx.lineTo(cx + t * 0.3, cy + t * 0.52);
    ctx.lineTo(cx - t * 0.3, cy + t * 0.52);
    ctx.closePath();
    ctx.fill();
  } else {
    ctx.strokeStyle = 'rgba(244,201,93,0.85)';
    ctx.lineWidth = Math.max(2, t * 0.09);
    for (const off of [-0.26, 0, 0.26]) {
      ctx.beginPath();
      ctx.moveTo(cx + off * t, cy - t * 0.34);
      ctx.lineTo(cx + off * t, cy + t * 0.52);
      ctx.stroke();
    }
    ctx.fillStyle = COLORS.brassLight;
    ctx.beginPath(); ctx.arc(cx, cy + t * 0.08, t * 0.13, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#7a5210';
    ctx.beginPath(); ctx.arc(cx, cy + t * 0.08, t * 0.055, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
  // EXIT label so the way out reads at a glance in a screenshot.
  ctx.save();
  ctx.font = `700 ${Math.max(11, t * 0.42)}px Georgia, serif`;
  ctx.textAlign = 'center';
  ctx.fillStyle = open ? '#ffe9a8' : 'rgba(244,201,93,0.9)';
  ctx.shadowColor = 'rgba(0,0,0,0.8)';
  ctx.shadowBlur = 4;
  ctx.fillText(open ? 'EXIT OPEN' : 'EXIT', cx, cy - t * 0.62);
  ctx.restore();
}

function drawWarden(ctx, w, frame, now) {
  const { x: ox, y: oy, t } = frame;
  const cx = ox + w.x * t;
  const cy = oy + w.y * t;
  const r = t * 0.42;
  const scuttle = Math.sin(now * 9 + w.phase) * r * 0.08;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath(); ctx.ellipse(0, r * 0.75, r * 0.95, r * 0.32, 0, 0, Math.PI * 2); ctx.fill();
  // Legs
  ctx.strokeStyle = '#c94f38';
  ctx.lineWidth = Math.max(2, t * 0.09);
  ctx.lineCap = 'round';
  for (const side of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const lift = Math.sin(now * 10 + w.phase + i * 2 + (side > 0 ? Math.PI : 0)) * r * 0.16;
      ctx.beginPath();
      ctx.moveTo(side * r * 0.55, r * 0.1 + i * r * 0.22);
      ctx.lineTo(side * r * 1.25, r * 0.35 + i * r * 0.3 + lift);
      ctx.stroke();
    }
    // Claw
    ctx.fillStyle = COLORS.coral;
    ctx.beginPath();
    ctx.arc(side * r * 1.05, -r * 0.55 + scuttle * side, r * 0.34, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0a2231';
    ctx.beginPath();
    ctx.moveTo(side * r * 1.05, -r * 0.55 + scuttle * side);
    ctx.lineTo(side * r * 1.45, -r * 0.85 + scuttle * side);
    ctx.lineTo(side * r * 1.4, -r * 0.3 + scuttle * side);
    ctx.closePath();
    ctx.fill();
  }
  // Shell
  const shell = ctx.createRadialGradient(-r * 0.3, -r * 0.4, r * 0.2, 0, 0, r * 1.15);
  shell.addColorStop(0, '#ffa07e');
  shell.addColorStop(0.6, COLORS.coral);
  shell.addColorStop(1, '#b23c26');
  ctx.fillStyle = shell;
  ctx.beginPath(); ctx.ellipse(0, 0, r * 0.92, r * 0.72, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(120,30,16,0.55)';
  ctx.lineWidth = 1.6;
  for (const off of [-0.45, 0, 0.45]) {
    ctx.beginPath();
    ctx.arc(off * r, 0, r * 0.42, Math.PI * 1.15, Math.PI * 1.85);
    ctx.stroke();
  }
  // Eye stalks, always watching the diver.
  for (const side of [-1, 1]) {
    ctx.strokeStyle = '#8a2f1d';
    ctx.lineWidth = Math.max(1.8, t * 0.07);
    ctx.beginPath();
    ctx.moveTo(side * r * 0.3, -r * 0.55);
    ctx.lineTo(side * r * 0.42, -r * 1.0);
    ctx.stroke();
    ctx.fillStyle = '#fff7e6';
    ctx.beginPath(); ctx.arc(side * r * 0.42, -r * 1.05, r * 0.2, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#14202a';
    ctx.beginPath(); ctx.arc(side * r * 0.42 + w.lookX * r * 0.08, -r * 1.05 + w.lookY * r * 0.08, r * 0.1, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

function drawPlayer(ctx, state, frame) {
  const { x: ox, y: oy, t } = frame;
  const p = state.player;
  const cx = ox + p.x * t;
  const cy = oy + p.y * t;
  const r = t * 0.52;
  const bob = p.moving ? Math.abs(Math.sin(state.now * 11)) * r * 0.12 : Math.sin(state.now * 2.2) * r * 0.05;
  ctx.save();
  ctx.translate(cx, cy - bob);
  if (state.invuln > 0 && Math.floor(state.now * 10) % 2 === 0) ctx.globalAlpha = 0.45;
  // Lamp glow
  const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, t * 2.6);
  glow.addColorStop(0, 'rgba(255,224,150,0.34)');
  glow.addColorStop(1, 'rgba(255,224,150,0)');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(0, 0, t * 2.6, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  ctx.beginPath(); ctx.ellipse(0, r * 0.95 + bob, r * 0.8, r * 0.28, 0, 0, Math.PI * 2); ctx.fill();
  // Scarf trailing behind the facing direction
  ctx.strokeStyle = COLORS.coral;
  ctx.lineWidth = r * 0.34;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-p.faceX * r * 0.4, r * 0.15);
  ctx.quadraticCurveTo(
    -p.faceX * r * 1.3 + Math.sin(state.now * 6) * r * 0.2,
    r * 0.35 - p.faceY * r * 0.6,
    -p.faceX * r * 1.45 + Math.sin(state.now * 6 + 1) * r * 0.3,
    r * 0.55 - p.faceY * r * 1.1,
  );
  ctx.stroke();
  // Suit
  ctx.fillStyle = '#1b7f8c';
  ctx.beginPath(); ctx.ellipse(0, r * 0.42, r * 0.62, r * 0.58, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#14616d';
  ctx.beginPath(); ctx.ellipse(0, r * 0.62, r * 0.5, r * 0.36, 0, 0, Math.PI * 2); ctx.fill();
  // Brass diving helmet
  const helm = ctx.createRadialGradient(-r * 0.3, -r * 0.55, r * 0.15, 0, -r * 0.25, r * 1.05);
  helm.addColorStop(0, '#ffe1a0');
  helm.addColorStop(0.55, COLORS.brass);
  helm.addColorStop(1, '#96690f');
  ctx.fillStyle = helm;
  ctx.beginPath(); ctx.arc(0, -r * 0.25, r * 0.78, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#0d2c3d';
  ctx.beginPath(); ctx.arc(p.faceX * r * 0.16, -r * 0.25 + p.faceY * r * 0.1, r * 0.5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(160,230,240,0.5)';
  ctx.beginPath(); ctx.arc(p.faceX * r * 0.16 - r * 0.16, -r * 0.42, r * 0.17, 0, Math.PI * 2); ctx.fill();
  // Eyes in the porthole
  ctx.fillStyle = '#ffe9c4';
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.arc(p.faceX * r * 0.2 + side * r * 0.18, -r * 0.25 + p.faceY * r * 0.12, r * 0.075, 0, Math.PI * 2);
    ctx.fill();
  }
  // Helmet bolts
  ctx.fillStyle = '#7a5210';
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.3;
    ctx.beginPath();
    ctx.arc(Math.cos(a) * r * 0.68, -r * 0.25 + Math.sin(a) * r * 0.68, r * 0.07, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawParticles(ctx, state, frame) {
  const { x: ox, y: oy, t } = frame;
  for (const p of state.particles) {
    const a = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color.replace('A', String(a.toFixed(3)));
    ctx.beginPath();
    ctx.arc(ox + p.x * t, oy + p.y * t, p.r * t * (0.5 + a * 0.5), 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawHeader(ctx, state) {
  ctx.save();
  ctx.textAlign = 'left';
  ctx.fillStyle = COLORS.brassLight;
  ctx.font = '700 34px Georgia, "Times New Roman", serif';
  ctx.fillText('TIDEGLASS MAZE', 36, 48);
  ctx.fillStyle = 'rgba(207,238,242,0.85)';
  ctx.font = 'italic 16px Georgia, serif';
  ctx.fillText('The Drowned Observatory — chart the maze, raise the shards, escape the tide', 38, 74);
  // Objective pill
  const objective = state.phase === 'win'
    ? 'Escaped — every depth charted, every shard raised'
    : state.shardsGot >= SHARDS_PER_LEVEL
    ? 'The Brass Gate is open — reach the EXIT!'
    : `Find ${SHARDS_PER_LEVEL - state.shardsGot} more Tide Shard${SHARDS_PER_LEVEL - state.shardsGot === 1 ? '' : 's'} to open the Brass Gate`;
  ctx.font = '600 16px system-ui, sans-serif';
  const w = ctx.measureText(objective).width + 34;
  roundRect(ctx, VIEW_W - PANEL_W - 36 - w + PANEL_W - 292, 22, w, 34, 17);
  ctx.fillStyle = 'rgba(13,47,66,0.9)';
  ctx.fill();
  ctx.strokeStyle = state.shardsGot >= SHARDS_PER_LEVEL ? COLORS.shard : 'rgba(217,164,65,0.7)';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.fillStyle = state.shardsGot >= SHARDS_PER_LEVEL ? '#b8fff0' : '#ffe1a0';
  ctx.textAlign = 'center';
  ctx.fillText(objective, VIEW_W - 36 - 292 - w / 2 + PANEL_W - PANEL_W, 44);
  ctx.restore();
}

function statBlock(ctx, x, y, label, value, accent = COLORS.foam) {
  ctx.fillStyle = 'rgba(160,210,220,0.75)';
  ctx.font = '700 12px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(label, x, y);
  ctx.fillStyle = accent;
  ctx.font = '700 27px system-ui, sans-serif';
  ctx.fillText(value, x, y + 30);
}

function drawPanel(ctx, state) {
  const x = PANEL_X;
  ctx.save();
  roundRect(ctx, x, BOARD_Y - 12, PANEL_W, BOARD_H + 24, 16);
  ctx.fillStyle = 'rgba(10,36,51,0.92)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(217,164,65,0.75)';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = COLORS.brassLight;
  ctx.font = '700 19px Georgia, serif';
  ctx.textAlign = 'left';
  ctx.fillText(state.levelName, x + 22, BOARD_Y + 22);
  ctx.fillStyle = 'rgba(207,238,242,0.8)';
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillText(`Depth ${state.levelIndex + 1} of 3 · seed ${state.seed}`, x + 22, BOARD_Y + 44);

  // The chart: fills tile by tile as the diver explores.
  const chartX = x + 22;
  const chartY = BOARD_Y + 58;
  const chartW = PANEL_W - 44;
  const ct = Math.min(chartW / state.maze.cols, 236 / state.maze.rows);
  const chartH = ct * state.maze.rows;
  const cx0 = chartX + (chartW - ct * state.maze.cols) / 2;
  ctx.fillStyle = '#071c29';
  roundRect(ctx, chartX - 6, chartY - 6, chartW + 12, chartH + 12, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(120,200,215,0.35)';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  for (let ty = 0; ty < state.maze.rows; ty++) {
    for (let tx = 0; tx < state.maze.cols; tx++) {
      if (!state.explored.has(key(tx, ty))) continue;
      ctx.fillStyle = isWall(state.maze, tx, ty) ? '#8a6420' : '#2e8aa8';
      ctx.fillRect(cx0 + tx * ct, chartY + ty * ct, Math.max(1, ct - 0.4), Math.max(1, ct - 0.4));
    }
  }
  const dot = (tx, ty, color, r) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(cx0 + (tx + 0.5) * ct, chartY + (ty + 0.5) * ct, r, 0, Math.PI * 2);
    ctx.fill();
  };
  for (const s of state.shards) if (!s.got && state.explored.has(key(s.x, s.y))) dot(s.x, s.y, COLORS.shard, 3.4);
  if (state.explored.has(key(state.exit[0], state.exit[1]))) dot(state.exit[0], state.exit[1], COLORS.brassLight, 4);
  dot(Math.floor(state.player.x), Math.floor(state.player.y), '#ffffff', 3.6);
  ctx.fillStyle = 'rgba(207,238,242,0.85)';
  ctx.font = '700 12px system-ui, sans-serif';
  ctx.fillText(`CHART ${Math.round(state.chartPct)}% FILLED`, chartX, chartY + chartH + 28);

  // Compass to the current objective.
  const compX = x + PANEL_W - 52;
  const compY = chartY + chartH + 44;
  ctx.strokeStyle = COLORS.brass;
  ctx.lineWidth = 1.8;
  ctx.beginPath(); ctx.arc(compX, compY, 21, 0, Math.PI * 2); ctx.stroke();
  ctx.save();
  ctx.translate(compX, compY);
  ctx.rotate(state.compassAngle);
  ctx.fillStyle = state.shardsGot >= SHARDS_PER_LEVEL ? COLORS.brassLight : COLORS.shard;
  ctx.beginPath();
  ctx.moveTo(15, 0); ctx.lineTo(-8, -6); ctx.lineTo(-3, 0); ctx.lineTo(-8, 6);
  ctx.closePath(); ctx.fill();
  ctx.restore();
  ctx.fillStyle = 'rgba(207,238,242,0.8)';
  ctx.font = '700 10px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(state.shardsGot >= SHARDS_PER_LEVEL ? 'EXIT' : 'SHARD', compX, compY + 36);
  ctx.textAlign = 'left';

  const statsY = chartY + chartH + 96;
  statBlock(ctx, x + 22, statsY, 'TIME', formatTime(state.time), '#ffe1a0');
  statBlock(ctx, x + 168, statsY, 'STEPS', String(state.steps));
  statBlock(ctx, x + 22, statsY + 66, 'TIDE SHARDS', `${'◆'.repeat(state.shardsGot)}${'◇'.repeat(SHARDS_PER_LEVEL - state.shardsGot)} ${state.shardsGot}/${SHARDS_PER_LEVEL}`, COLORS.shard);
  statBlock(ctx, x + 168, statsY + 66, 'WARDEN HITS', String(state.hits), state.hits ? COLORS.danger : COLORS.foam);

  // Stamina for the dash.
  const barY = statsY + 132;
  ctx.fillStyle = 'rgba(160,210,220,0.75)';
  ctx.font = '700 12px system-ui, sans-serif';
  ctx.fillText('DASH STAMINA — HOLD SHIFT', x + 22, barY);
  roundRect(ctx, x + 22, barY + 8, PANEL_W - 44, 13, 6);
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.fill();
  roundRect(ctx, x + 22, barY + 8, (PANEL_W - 44) * Math.max(0, state.stamina / 100), 13, 6);
  ctx.fillStyle = state.stamina > 25 ? COLORS.brassLight : COLORS.coral;
  ctx.fill();

  ctx.fillStyle = 'rgba(207,238,242,0.78)';
  ctx.font = '13.5px system-ui, sans-serif';
  const lines = [
    'WASD / arrows — swim the corridors',
    'Mouse click — chart a course there',
    state.muted ? 'Shift — dash · P pause · M unmute (muted) · R restart' : 'Shift — dash · P pause · M mute · R restart',
    'Reef Wardens cost +5s. Tide pools slow you.',
  ];
  lines.forEach((line, i) => ctx.fillText(line, x + 22, barY + 52 + i * 21));
  if (state.best) {
    ctx.fillStyle = 'rgba(244,201,93,0.9)';
    ctx.font = '600 13px system-ui, sans-serif';
    ctx.fillText(`Best escape: ${formatTime(state.best.time)} · ${state.best.steps} steps`, x + 22, barY + 52 + lines.length * 21 + 4);
  }
  ctx.restore();
}

function drawBanner(ctx, state) {
  if (!state.banner || state.now > state.banner.until) return;
  const remain = state.banner.until - state.now;
  const alpha = Math.min(1, remain / 0.4, (state.banner.until - state.banner.since) / 0.3);
  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
  ctx.font = '700 30px Georgia, serif';
  const w = ctx.measureText(state.banner.text).width + 56;
  roundRect(ctx, (BOARD_X + BOARD_W / 2) - w / 2, BOARD_Y + BOARD_H - 72, w, 52, 14);
  ctx.fillStyle = 'rgba(7,24,35,0.88)';
  ctx.fill();
  ctx.strokeStyle = COLORS.brass;
  ctx.lineWidth = 1.8;
  ctx.stroke();
  ctx.fillStyle = '#ffe9a8';
  ctx.textAlign = 'center';
  ctx.fillText(state.banner.text, BOARD_X + BOARD_W / 2, BOARD_Y + BOARD_H - 37);
  ctx.restore();
}

function drawTitle(ctx, state) {
  ctx.save();
  ctx.fillStyle = 'rgba(4,16,24,0.62)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const w = 640, h = 430;
  const x = (VIEW_W - w) / 2, y = (VIEW_H - h) / 2;
  roundRect(ctx, x, y, w, h, 22);
  ctx.fillStyle = 'rgba(10,38,54,0.97)';
  ctx.fill();
  ctx.strokeStyle = COLORS.brass;
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.brassLight;
  ctx.font = '700 52px Georgia, serif';
  ctx.fillText('TIDEGLASS MAZE', VIEW_W / 2, y + 84);
  ctx.fillStyle = 'rgba(207,238,242,0.9)';
  ctx.font = 'italic 19px Georgia, serif';
  ctx.fillText('The Drowned Observatory', VIEW_W / 2, y + 118);
  ctx.font = '16.5px system-ui, sans-serif';
  ctx.fillStyle = COLORS.foam;
  const lines = [
    'Three flooded depths. In each, raise 3 Tide Shards ◆',
    'to open the Brass Gate, then escape through the EXIT.',
    'Your chart fills as you explore — wardens and tide pools',
    'are waiting in the corridors. Every second and step counts.',
    '',
    'WASD / arrows move · click to chart a course · Shift dash',
  ];
  lines.forEach((line, i) => ctx.fillText(line, VIEW_W / 2, y + 168 + i * 27));
  const pulse = 1 + Math.sin(state.now * 3.2) * 0.03;
  ctx.save();
  ctx.translate(VIEW_W / 2, y + h - 58);
  ctx.scale(pulse, pulse);
  roundRect(ctx, -150, -27, 300, 54, 27);
  ctx.fillStyle = COLORS.brass;
  ctx.fill();
  ctx.fillStyle = '#2a1c04';
  ctx.font = '700 21px system-ui, sans-serif';
  ctx.fillText('▶  DIVE IN — CLICK OR SPACE', 0, 7);
  ctx.restore();
  ctx.restore();
}

function drawWin(ctx, state) {
  ctx.save();
  ctx.fillStyle = 'rgba(4,16,24,0.55)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const w = 620, h = 452;
  const x = (VIEW_W - w) / 2, y = (VIEW_H - h) / 2;
  roundRect(ctx, x, y, w, h, 22);
  ctx.fillStyle = 'rgba(10,38,54,0.97)';
  ctx.fill();
  ctx.strokeStyle = COLORS.shard;
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#b8fff0';
  ctx.font = '700 46px Georgia, serif';
  ctx.fillText('YOU ESCAPED THE TIDE!', VIEW_W / 2, y + 76);
  ctx.fillStyle = 'rgba(207,238,242,0.9)';
  ctx.font = 'italic 17px Georgia, serif';
  ctx.fillText('All three depths escaped — the observatory is yours.', VIEW_W / 2, y + 108);
  // Grade medallion
  ctx.beginPath();
  ctx.arc(VIEW_W / 2, y + 182, 46, 0, Math.PI * 2);
  ctx.fillStyle = COLORS.brass;
  ctx.fill();
  ctx.strokeStyle = '#ffe1a0';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = '#2a1c04';
  ctx.font = '700 52px Georgia, serif';
  ctx.fillText(state.grade, VIEW_W / 2, y + 201);
  ctx.font = '600 19px system-ui, sans-serif';
  ctx.fillStyle = COLORS.foam;
  const rows = [
    `Total time   ${formatTime(state.time)}`,
    `Steps counted   ${state.steps}`,
    `Tide Shards raised   ${state.totalShards} / 9`,
    `Warden hits   ${state.hits}   (+${state.hits * 5}s)`,
    `Chart filled   ${Math.round(state.chartPct)}% on the final depth`,
  ];
  rows.forEach((row, i) => ctx.fillText(row, VIEW_W / 2, y + 272 + i * 30));
  ctx.fillStyle = COLORS.brassLight;
  ctx.font = '700 19px system-ui, sans-serif';
  ctx.fillText('Click or press R to dive again', VIEW_W / 2, y + h - 30);
  ctx.restore();
}

function drawPaused(ctx) {
  ctx.save();
  ctx.fillStyle = 'rgba(4,16,24,0.55)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.fillStyle = COLORS.foam;
  ctx.font = '700 44px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('PAUSED', VIEW_W / 2, VIEW_H / 2 - 8);
  ctx.font = '17px system-ui, sans-serif';
  ctx.fillText('Press P to keep swimming', VIEW_W / 2, VIEW_H / 2 + 30);
  ctx.restore();
}

export function draw(ctx, state) {
  drawBackdrop(ctx, state);
  drawHeader(ctx, state);
  const frame = drawBoardFrame(ctx, state);
  ctx.save();
  roundRect(ctx, frame.x, frame.y, frame.w, frame.h, 8);
  ctx.clip();
  drawTiles(ctx, state, frame);
  drawWaypoint(ctx, state, frame);
  drawGate(ctx, state, frame);
  for (const s of state.shards) {
    if (s.got) continue;
    const known = state.explored.has(key(s.x, s.y));
    ctx.save();
    ctx.globalAlpha = known ? 1 : 0.62;
    drawShard(ctx, frame.x + (s.x + 0.5) * frame.t, frame.y + (s.y + 0.5) * frame.t, frame.t * 0.34, state.now, s.phase);
    ctx.restore();
  }
  for (const w of state.wardens) {
    ctx.save();
    if (!state.explored.has(key(Math.floor(w.x), Math.floor(w.y)))) ctx.globalAlpha = 0.38;
    drawWarden(ctx, w, frame, state.now);
    ctx.restore();
  }
  drawParticles(ctx, state, frame);
  drawPlayer(ctx, state, frame);
  // Soft vignette inside the board.
  const vig = ctx.createRadialGradient(
    frame.x + frame.w / 2, frame.y + frame.h / 2, frame.h * 0.42,
    frame.x + frame.w / 2, frame.y + frame.h / 2, frame.h * 0.95,
  );
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(2,10,16,0.42)');
  ctx.fillStyle = vig;
  ctx.fillRect(frame.x, frame.y, frame.w, frame.h);
  ctx.restore();
  drawPanel(ctx, state);
  drawBanner(ctx, state);
  if (state.phase === 'title') drawTitle(ctx, state);
  if (state.phase === 'win') drawWin(ctx, state);
  if (state.paused && state.phase === 'play') drawPaused(ctx);
}
