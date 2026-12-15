/* v12（Claude）: ヒマリの紙コマ演出・二人の掛け合いコマ・作品紹介カードの動き・グリッド反復などの除去 */
(() => {
'use strict';
const E = J.E, cl = J.clamp;
const sm = x => { x = cl(x); return x * x * (3 - 2 * x); };
const back = (x, s = 1.7) => { x = cl(x); const c = s + 1; return 1 + c * Math.pow(x - 1, 3) + s * Math.pow(x - 1, 2); };
const INK = '#16121A';
// 話者ごとの色（v11 の話者色に合わせる）。紙は使わず、トーワの吹き出しと同じ平らな図形（SVGっぽさ）で描く
const COL = {
  'ヒマリ': { gut: '#1C121B', plate: '#33202D', plateAcc: '#593449', edge: '#FFA8C8', tone: '#FFA8C8', line: '#FFA8C8', fg: '#FFEAF3', shadow: '#120A10' },
  'トーワ': { gut: '#0F1825', plate: '#172A43', plateAcc: '#243F60', edge: '#5AA0FF', tone: '#5AA0FF', line: '#5AA0FF', fg: '#E5EFFF', shadow: '#070D16' },
};
const toneCache = {};
function tonePattern(ctx, color, step) {
  const key = color + '|' + Math.round(step);
  if (!toneCache[key]) {
    const c = document.createElement('canvas'), s = Math.max(4, Math.round(step));
    c.width = c.height = s; const g = c.getContext('2d');
    g.fillStyle = color; g.beginPath(); g.arc(s / 2, s / 2, s * 0.26, 0, Math.PI * 2); g.fill();
    toneCache[key] = c;
  }
  return ctx.createPattern(toneCache[key], 'repeat');
}
const path = (ctx, p) => { ctx.beginPath(); p.forEach((q, i) => i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1])); ctx.closePath(); };
const splitPhrase = t => { const s = String(t || '').trim(); const parts = s.split(/(?<=[、。！？!?‼])\s*/).filter(Boolean); return parts.length > 3 ? [parts.slice(0, -2).join(''), ...parts.slice(-2)] : parts.length ? parts : [s]; };

/* 1コマを描く：紙、トーン、集中線または流線、太い枠。文字は1字ずつ着地する */
const isEm = ch => /[！!‼？?]/.test(ch);
function drawChars(env, o, txt, size, cx, cy, vert, t0, span) {
  const lt = env.lt, chars = [];
  const lines = txt.split('\n');
  if (vert) {
    const step = size * 1.14, cell = size * 1.0, maxLen = Math.max(...lines.map(l => [...l].length));
    lines.forEach((l, li) => { const x = cx + (lines.length - 1) / 2 * step - li * step; [...l].forEach((ch, k) => {
      let px = x, py = cy - maxLen * cell / 2 + (k + 0.5) * cell, rot = 0;
      if (J.isSmallKana && J.isSmallKana(ch)) { px += size * 0.11; py -= size * 0.11; }
      if ('、。，．'.includes(ch)) { px += size * 0.3; py -= size * 0.3; }
      if (J.VERT_ROTATE.includes(ch)) rot = 90;
      chars.push({ ch, x: px, y: py, rot }); }); });
  } else {
    const step = size * 1.18;
    lines.forEach((l, li) => { const cs = [...l], ws = cs.map(ch => J.measure({ text: ch, font: o.font, size }).w), tw = ws.reduce((a, b) => a + b, 0);
      let x = cx - tw / 2; const y = cy - (lines.length - 1) / 2 * step + li * step;
      cs.forEach((ch, k) => { chars.push({ ch, x: x + ws[k] / 2, y, rot: 0 }); x += ws[k]; }); });
  }
  const n = chars.filter(c => c.ch.trim()).length || 1, stg = Math.min(0.075, Math.max(0.025, span / n));
  let bb = null, k = 0;
  // 2回に分けて描く：先に全部のフチ、次に全部の文字（隣の字のフチが文字に重ならない）
  for (const pass of ['fringe', 'ink']) {
    k = 0;
    for (const c of chars) {
      if (!c.ch.trim()) continue;
      const tk = t0 + (k++) * stg, e = cl((lt - tk) / 0.24);
      if (e <= 0) continue;
      const em = isEm(c.ch), land = back(e, 2.2);
      const s = size * (em ? 1.22 : 1) * (1.8 - 0.8 * land);
      const rot = c.rot + (em ? 8 : 0) + (1 - E.outCubic(e)) * (k % 2 ? 14 : -14);
      const a = sm((lt - tk) / 0.12);
      const it = { text: c.ch, font: o.font, size: s, x: c.x, y: c.y, rot, alpha: a, ghost: false, noWeight: true };
      if (pass === 'fringe') env.draw(Object.assign(it, { x: c.x + s * 0.06, y: c.y + s * 0.06, color: o.col.shadow }));   // 平らな影
      else bb = J.unionBB(bb, env.draw(Object.assign(it, { color: o.col.fg })));
    }
  }
  return bb;
}

/* 長いセリフは語のまとまりに分けて、大きさと位置を少しずつずらして並べる（どの文字も読みやすく） */
const GROUPS = {
  '車壊れちゃったー！！': ['車', '壊れ', 'ちゃったー', '！！'],
  '普通に起こしても': ['普通に', '起こしても'],
  '起きないんだもーん！': ['起きないん', 'だもーん！'],
  '対ショック対閃光防御！': ['対ショック', '対閃光', '防御！'],
  '起ーーきーーろぉぉっっ‼': ['起ーー', 'きーー', 'ろぉぉっっ', '‼'],
};
function groupsOf(text) {
  const t = String(text || '').replace(/\s/g, '');
  if (GROUPS[t]) return GROUPS[t];
  if (J.glyphCount(t) < 7) return null;
  let segs = [];
  try { segs = [...new Intl.Segmenter('ja', { granularity: 'word' }).segment(t)].map(s => s.segment); } catch (e) { return null; }
  const out = [];
  const isP = s => /^[、。！？!?‼〜]+$/.test(s), kana = s => /^[ぁ-ゖァ-ヺー]+$/.test(s);
  for (let s of segs) {
    const tail = s.match(/([！？!?‼]+)$/);   // 長音「ー」は語から切り離さない
    const parts = tail && tail[0] !== s ? [s.slice(0, -tail[0].length), tail[0]] : [s];
    for (const x of parts) {
      const prev = out[out.length - 1];
      if (prev && !isP(x) && !isP(prev) && kana(x) && [...prev].length + [...x].length <= 4) out[out.length - 1] = prev + x;
      else if (prev && isP(x) && isP(prev)) out[out.length - 1] = prev + x;
      else out.push(x);
    }
  }
  return out.length > 1 ? out : null;
}
const gScale = g => /^[！？!?‼]+$/.test(g) ? 1.35 : /^ー+$/.test(g) ? 1.15 : /[一-龯々]/.test(g) ? 1.3 : 0.82;   // 漢字の語を大きく、かなは小さめにして強弱をはっきり
function drawCascade(env, o, groups, x0, y0, pw, ph, vert, t0, span) {
  const lens = groups.map(g => [...g].length), tot = lens.reduce((a, b) => a + b, 0), n = groups.length;
  const sc = g => (n <= 2 ? 1 : gScale(g));   // 2つに分けるだけのときは同じ大きさでそろえる
  const gap = 0.12, w = groups.map(g => [...g].length * sc(g)), mf = g => sc(g);
  const along = vert ? ph * 0.8 : pw * 0.82, across = vert ? pw * 0.86 : ph * 0.86;
  const U = Math.min(env.W, env.H) * 0.32;
  // 列（横なら段）の数と区切りを、文字がいちばん大きくなるように選ぶ（コマの形に合わせて余白を減らす）
  const parts = (k) => { const out = []; const rec = (s, left, cur) => { if (left === 1) { out.push([...cur, n]); return; } for (let e = s + 1; e <= n - left + 1; e++) rec(e, left - 1, [...cur, e]); }; rec(0, k, []); return out; };
  let best = null;
  for (let k = 1; k <= Math.min(3, n); k++) for (const cuts of parts(k)) {
    const cols = []; let s = 0; for (const e of cuts) { cols.push(groups.slice(s, e)); s = e; }
    const need = Math.max(...cols.map(c => c.reduce((a, g) => a + [...g].length * sc(g) + gap, -gap)));
    const maxF = Math.max(...cols.map(c => Math.max(...c.map(mf))));
    const base = Math.min(along / need, across / k * 0.78 / maxF, U);
    if (!best || base > best.base * 1.03) best = { base, cols };
  }
  const { base, cols } = best, k = cols.length;
  let bb = null, done = 0, gi = 0;
  cols.forEach((col, ci) => {
    const len = col.reduce((a, g) => a + [...g].length * sc(g) + gap, -gap) * base;
    const st = k > 1 ? ci / (k - 1) : 0.5;                          // 1列目は上（左）寄せ、最後の列は下（右）寄せ＝階段
    const start = (vert ? y0 + ph * 0.1 : x0 + pw * 0.09) + (along - len) * st;
    const lane = k > 1 ? 0.14 + 0.72 * (1 - (ci + 0.5) / k) / 1 : 0.5;   // 縦は右の列から
    let cur = 0;
    col.forEach((g, kk) => {
      const s = base * sc(g), L = [...g].length * s, c = start + cur + L / 2; cur += L + gap * base;
      const zig = (kk % 2 ? 1 : -1) * across * 0.02;
      const cx = vert ? x0 + pw * (k > 1 ? lane : 0.5) + zig : c;
      const cy = vert ? c : y0 + ph * (k > 1 ? 0.14 + 0.72 * (ci + 0.5) / k : 0.5) + zig;
      const i = gi++, gt = t0 + span * done / tot, gs = span * lens[i] / tot; done += lens[i];
      env.ctx.save(); env.ctx.translate(cx, cy); env.ctx.rotate(((i % 2 ? 4 : -4)) * Math.PI / 180); env.ctx.translate(-cx, -cy);
      bb = J.unionBB(bb, drawChars(env, o, g, s, cx, cy, vert, gt, gs));
      env.ctx.restore();
    });
  });
  return bb;
}
function drawPanel(env, poly, o) {
  const { ctx, W, H } = env, u = Math.min(W, H), lt = env.lt, C = o.col;
  const q = cl((lt - o.cue) / 0.26);
  if (q <= 0) return null;
  const xs = poly.map(p => p[0]), ys = poly.map(p => p[1]);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, pw = x1 - x0, ph = y1 - y0;
  const drop = (1 - E.outCubic(q)) * u * 0.06;
  ctx.save();
  ctx.translate(0, -drop);
  const qp = sm((lt - o.cue) / 0.5);   // 紙はゆっくり広げて、明るさが急に変わらないようにする
  ctx.save(); path(ctx, poly); ctx.clip();
  const revealY = y0 + (y1 - y0) * qp;
  ctx.beginPath(); ctx.rect(x0 - 2, y0 - 2, pw + 4, revealY - y0 + 2); ctx.clip();
  ctx.fillStyle = o.accent ? C.plateAcc : C.plate; ctx.fillRect(x0 - 2, y0 - 2, pw + 4, ph + 4);
  ctx.save(); ctx.fillStyle = tonePattern(ctx, C.tone, u * 0.014);
  ctx.globalAlpha = 0.28; ctx.beginPath(); ctx.rect(x0, y0 + ph * (o.accent ? 0.6 : 0.46), pw, ph); ctx.fill();
  ctx.globalAlpha = 0.14; ctx.beginPath(); ctx.rect(x0, y0 + ph * (o.accent ? 0.4 : 0.28), pw, ph * 0.2); ctx.fill();
  ctx.restore();
  const seed = env.cut.seed || 1, t = lt - o.cue;
  if (o.accent) {
    const R = Math.hypot(pw, ph), rin0 = Math.min(pw, ph) * 0.36;
    const rin = rin0 * (1.12 - 0.12 * sm(t / 0.5));
    ctx.fillStyle = C.line;
    for (let j = 0; j < 70; j++) {
      const a = (j / 70 + J.r(seed, j, 71) * 0.012) * Math.PI * 2, w = (0.004 + J.r(seed, j, 72) * 0.012);
      const r1 = rin * (1 + J.r(seed, j, 73) * 0.55);
      ctx.globalAlpha = 0.3;
      ctx.beginPath(); ctx.moveTo(cx + Math.cos(a - w) * R, cy + Math.sin(a - w) * R); ctx.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1); ctx.lineTo(cx + Math.cos(a + w) * R, cy + Math.sin(a + w) * R); ctx.closePath(); ctx.fill();
    }
    ctx.globalAlpha = 1;
  } else {
    ctx.strokeStyle = C.line; ctx.lineCap = 'round';
    for (let j = 0; j < 22; j++) {
      const yy = y0 + ph * J.r(seed, j, 81), len = pw * (0.2 + 0.35 * J.r(seed, j, 82));
      const xx = x0 + ((J.r(seed, j, 83) + t * 0.06 * (0.6 + J.r(seed, j, 84))) % 1.2 - 0.1) * pw;
      ctx.globalAlpha = 0.12 + 0.18 * J.r(seed, j, 85); ctx.lineWidth = Math.max(1, u * (0.0014 + 0.002 * J.r(seed, j, 86)));
      ctx.beginPath(); ctx.moveTo(xx, yy); ctx.lineTo(xx + len, yy - len * 0.12); ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }
  ctx.restore();
  // 枠：話者色の細めの線1本
  ctx.save(); path(ctx, poly); ctx.lineJoin = 'miter'; ctx.globalAlpha = qp;
  ctx.strokeStyle = C.edge; ctx.lineWidth = Math.max(3, u * 0.007); ctx.stroke(); ctx.restore();
  let bb = null;
  const t0 = o.cue + 0.3 + (/^起ーー/.test(String(o.text || '')) ? (J.yataOkiroDelay || 0) : 0);   // v30：「起きろ」はBGMの入りでコマだけ先に見せ、文字は「お」に合わせて出す
  if (lt > t0) {
    const vert = ph > pw * 0.85 && J.glyphCount(o.text) >= 3;
    const brk = s => s.replace(/([、！？!?‼]+)(?=[^\s、！？!?‼])/g, '$1\n');
    let txt = vert ? brk(o.text.replace(/\s/g, '')) : brk(o.text);
    if (o.big && !vert && !txt.includes('\n') && J.glyphCount(txt) >= 8) { const g = [...txt], h = Math.ceil(g.length / 2); txt = g.slice(0, h).join('') + '\n' + g.slice(h).join(''); }
    const opt = { vertical: vert, lead: 1.14, track: 0.02 };
    const size = Math.min(J.fitSize(txt, o.font, pw * 0.7, ph * 0.74, opt), u * (o.big ? 0.3 : 0.27));   // 枠との余白はほどほどに
    const hold = sm((lt - t0 - 0.5) / Math.max(0.5, o.dur - t0));
    const span = Math.max(0.25, Math.min(0.9, (o.end - t0) * 0.45));
    ctx.save(); path(ctx, poly); ctx.clip();
    ctx.translate(cx, cy); ctx.rotate(o.tilt * Math.PI / 180); ctx.scale(1 + 0.04 * hold, 1 + 0.04 * hold); ctx.translate(-cx, -cy);
    const groups = groupsOf(o.text);
    bb = groups ? drawCascade(env, o, groups, x0, y0, pw, ph, vert, t0, span) : drawChars(env, o, txt, size, cx, cy, vert, t0, span);
    ctx.restore();
  }
  ctx.restore();
  return bb;
}
/* カメラ：新しいコマへ寄って順に追い、最後は少し引いてページ全体を見せる */
function camera(env, polys, cues, Z, overview) {
  const { W, H, ctx } = env, lt = env.lt, dur = env.cut.dur;
  const ctr = p => [p.reduce((a, q) => a + q[0], 0) / p.length, p.reduce((a, q) => a + q[1], 0) / p.length];
  let f = 0; cues.forEach((c, i) => { if (lt >= c) f = i; });
  const b = sm((lt - cues[f]) / 0.5), A = ctr(polys[Math.max(0, f - 1)]), B = ctr(polys[f]);
  const bx = poly => { const xs = poly.map(q => q[0]), ys = poly.map(q => q[1]); return [Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)]; };
  const [bw, bh] = bx(polys[f]);
  Z = Math.max(1, Math.min(Z, W * 0.94 / bw, H * 0.94 / bh));   // 寄っても今のコマは画面からはみ出さない
  let cx = A[0] + (B[0] - A[0]) * (f ? b : 1), cy = A[1] + (B[1] - A[1]) * (f ? b : 1), z = Z;
  if (overview && dur > 2) { const ov = sm((lt - (dur - 1.1)) / 0.8); cx += (W / 2 - cx) * ov; cy += (H / 2 - cy) * ov; z += (1 - z) * ov; }
  z *= 1 + 0.03 * sm(lt / dur);
  cx = J.clamp(cx, W / (2 * z), W - W / (2 * z)); cy = J.clamp(cy, H / (2 * z), H - H / (2 * z));
  ctx.translate(W / 2, H / 2); ctx.scale(z, z); ctx.translate(-cx, -cy);
}
function columns(W, H, u, n, weights, ltr) {
  const m = u * 0.05, g = u * 0.03, L = W - 2 * m, tot = weights.reduce((a, b) => a + b, 0), sl = u * 0.05;
  const polys = []; let acc = 0;
  for (let i = 0; i < n; i++) {
    const a = acc / tot * L, b = (acc += weights[i]) / tot * L;
    const a0 = a + (i ? g / 2 : 0), b0 = b - (i < n - 1 ? g / 2 : 0);
    const sa = i ? (i % 2 ? sl : -sl) : 0, sb = i < n - 1 ? ((i + 1) % 2 ? sl : -sl) : 0;
    const q = [[a0 + sa, 0], [b0 + sb, 0], [b0 - sb, H - 2 * m], [a0 - sa, H - 2 * m]];
    polys.push(q.map(([t, c]) => ltr ? [m + t, m + c] : [W - m - t, m + c]));
  }
  return polys;
}
const fontOf = (env) => (env.cut.params && env.cut.params.font) || 'gothic_black';
J.register('layout', 'yataComic', {
  name: '八咫・紙のコマ（ヒマリ）', tags: ['pop', 'graphic'], w: 0, yataOnly: true, busy: true, treat: false, fits: () => true,
  plan(rng, cut, st) { return { font: 'gothic_black' }; },
  render(env) {
    if (env.pass !== 'main') return null;
    const { W, H, ctx, cut } = env, u = Math.min(W, H), C = COL['ヒマリ'];
    ctx.save(); ctx.fillStyle = C.gut; ctx.fillRect(0, 0, W, H); ctx.restore();
    const chunks = (cut.params.chunks && cut.params.chunks.length ? cut.params.chunks : splitPhrase(cut.text)).slice(0, 3);
    const n = chunks.length, w = chunks.map(c => Math.sqrt(J.glyphCount(c) + 3));
    const polys = columns(W, H, u, n, w, false);
    const dur = cut.dur, span = Math.max(0, Math.min(dur * 0.6, dur - 0.7)), tw = w.reduce((a, b) => a + b, 0);
    const lastEm = [...chunks].reverse().findIndex(c => /[！!‼]/.test(c)), acc = lastEm >= 0 ? n - 1 - lastEm : n - 1;
    const cues = []; let cum = 0; chunks.forEach((c, i) => { cues.push(n === 1 ? 0 : span * cum / tw); cum += w[i]; });
    let bb = null;
    const out = 1 - sm((env.lt - (dur - 0.32)) / 0.32);
    ctx.save(); ctx.globalAlpha = out;
    camera(env, polys, cues, n === 1 ? 1.0 : 1.2, true);
    chunks.forEach((c, i) => {
      bb = J.unionBB(bb, drawPanel(env, polys[i], { cue: cues[i], end: i < n - 1 ? cues[i + 1] + 0.6 : dur, text: c, font: fontOf(env), col: C, accent: i === acc, big: n === 1, tilt: (i % 2 ? 3 : -3), dur }));
    });
    ctx.restore();
    return bb || { x0: W * 0.1, y0: H * 0.1, x1: W * 0.9, y1: H * 0.9, cx: W / 2, cy: H / 2, boxes: [] };
  },
}, 'yataTrailer');
/* 掛け合い：左はトーワの吹き出し、右はヒマリのコマ。同じ画面に並ぶ */
function bubbleAt(env, x, y, w, h, t0, text, C) {
  const { ctx } = env, u = Math.min(env.W, env.H), lt = env.lt, q = cl((lt - t0) / 0.32);
  if (q <= 0) return null;
  const s = back(q, 1.7), r = Math.min(w, h) * 0.32, tipX = x - w * 0.18, tipY = y + h / 2 + h * 0.32;
  ctx.save(); ctx.translate(tipX, tipY); ctx.scale(Math.max(0.001, s), Math.max(0.001, s)); ctx.translate(-tipX, -tipY);
  const x0 = x - w / 2, y0 = y - h / 2, x1 = x + w / 2, y1 = y + h / 2;
  ctx.beginPath(); ctx.moveTo(x0 + r, y0); ctx.lineTo(x1 - r, y0); ctx.quadraticCurveTo(x1, y0, x1, y0 + r); ctx.lineTo(x1, y1 - r); ctx.quadraticCurveTo(x1, y1, x1 - r, y1);
  ctx.lineTo(x - w * 0.02, y1); ctx.lineTo(tipX, tipY); ctx.lineTo(x - w * 0.24, y1); ctx.lineTo(x0 + r, y1); ctx.quadraticCurveTo(x0, y1, x0, y1 - r); ctx.lineTo(x0, y0 + r); ctx.quadraticCurveTo(x0, y0, x0 + r, y0); ctx.closePath();
  ctx.fillStyle = C.plateAcc; ctx.fill(); ctx.lineJoin = 'round'; ctx.strokeStyle = C.edge; ctx.lineWidth = Math.max(3, u * 0.007); ctx.stroke();
  const o = { font: 'gothic_black', col: C };
  const size = Math.min(J.fitSize(text, o.font, w * 0.76, h * 0.62, { lead: 1.14 }), u * 0.16);
  const bb = drawChars(env, o, text, size, x, y, false, t0 + 0.12, 0.35);
  ctx.restore();
  return bb;
}
J.register('layout', 'yataComicDuo', {
  name: '八咫・二人の掛け合い（吹き出し＋コマ）', tags: ['pop', 'graphic'], w: 0, yataOnly: true, busy: true, treat: false, fits: () => true,
  plan() { return { font: 'gothic_black' }; },
  render(env) {
    if (env.pass !== 'main') return null;
    const { W, H, ctx, cut } = env, u = Math.min(W, H), P = cut.params;
    const g = ctx.createLinearGradient(0, 0, W, 0); g.addColorStop(0.3, COL['トーワ'].gut); g.addColorStop(0.6, COL['ヒマリ'].gut);
    ctx.save(); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); ctx.restore();
    const out = 1 - sm((env.lt - (cut.dur - 0.32)) / 0.32);
    ctx.save(); ctx.globalAlpha = out;
    const lt = String(P.left).replace(/([‼！!]+)/, '$1').replace(/^(だからって)(.+)$/, '$1\n$2');
    let bb = bubbleAt(env, W * 0.25, H * 0.42, W * 0.4, H * 0.5, 0, lt, COL['トーワ']);
    const m = u * 0.05, sl = u * 0.05, X0 = W * 0.48;
    const poly = [[X0 + sl, m], [W - m, m], [W - m, H - m], [X0 - sl, H - m]];
    bb = J.unionBB(bb, drawPanel(env, poly, { cue: P.rightAt, end: cut.dur, text: P.right, font: 'gothic_black', col: COL['ヒマリ'], accent: true, tilt: 4, dur: cut.dur }));
    ctx.restore();
    return bb || { x0: W * 0.1, y0: H * 0.1, x1: W * 0.9, y1: H * 0.9, cx: W / 2, cy: H / 2, boxes: [] };
  },
}, 'yataTrailer');


/* トーワの吹き出しで、語を言うタイミングに合わせて1語ずつ跳ねる（「毎回」「毎回」） */
const HOPS = {
  'あーのーねー‼ 毎回毎回': { lines: [[{ t: 'あーのーねー‼', at: 0.12, chars: true }], [{ t: '毎回', at: 16.31 - 14.3 }, { t: '毎回', at: 16.85 - 14.3 }]] },
};
J.register('layout', 'yataTowaWords', {
  name: '八咫・吹き出し（語ごとに跳ねる）', tags: ['pop'], w: 0, yataOnly: true, busy: true, treat: false, fits: () => true,
  plan() { return { font: 'gothic_black' }; },
  render(env) {
    if (env.pass !== 'main') return null;
    const { W, H, ctx, cut } = env, u = Math.min(W, H), C = COL['トーワ'], lt = env.lt, H0 = HOPS[cut.params.key];
    ctx.save(); ctx.fillStyle = C.gut; ctx.fillRect(0, 0, W, H); ctx.restore();
    const out = 1 - sm((lt - (cut.dur - 0.25)) / 0.25);
    ctx.save(); ctx.globalAlpha = out;
    const f = 'gothic_black', rows = H0.lines.map(r => r.map(w => w.t).join(''));
    const size = Math.min(J.fitSize(rows.join('\n'), f, W * 0.56, H * 0.36, { lead: 1.55 }), u * 0.17);
    const bw = Math.max(...rows.map(r => J.measure({ text: r, font: f, size }).w)) + size * 1.6, bh = rows.length * size * 1.55 + size * 1.1;
    const x = W / 2, y = H * 0.45, q = cl(lt / 0.32), s = back(q, 1.7), r = Math.min(bw, bh) * 0.3, tipX = x - bw * 0.2, tipY = y + bh / 2 + bh * 0.3;
    ctx.save(); ctx.translate(tipX, tipY); ctx.scale(Math.max(0.001, s), Math.max(0.001, s)); ctx.translate(-tipX, -tipY);
    const x0 = x - bw / 2, y0 = y - bh / 2, x1 = x + bw / 2, y1 = y + bh / 2;
    ctx.beginPath(); ctx.moveTo(x0 + r, y0); ctx.lineTo(x1 - r, y0); ctx.quadraticCurveTo(x1, y0, x1, y0 + r); ctx.lineTo(x1, y1 - r); ctx.quadraticCurveTo(x1, y1, x1 - r, y1);
    ctx.lineTo(x - bw * 0.06, y1); ctx.lineTo(tipX, tipY); ctx.lineTo(x - bw * 0.26, y1); ctx.lineTo(x0 + r, y1); ctx.quadraticCurveTo(x0, y1, x0, y1 - r); ctx.lineTo(x0, y0 + r); ctx.quadraticCurveTo(x0, y0, x0 + r, y0); ctx.closePath();
    ctx.fillStyle = C.plateAcc; ctx.fill(); ctx.lineJoin = 'round'; ctx.strokeStyle = C.edge; ctx.lineWidth = Math.max(3, u * 0.007); ctx.stroke();
    let bb = null;
    H0.lines.forEach((row, ri) => {
      const ry = y + (ri - (H0.lines.length - 1) / 2) * size * 1.55, ws = row.map(w => J.measure({ text: w.t, font: f, size }).w), tw = ws.reduce((a, b) => a + b, 0) + size * 0.3 * (row.length - 1);
      let rx = x - tw / 2;
      row.forEach((w, wi) => {
        const cx = rx + ws[wi] / 2; rx += ws[wi] + size * 0.3;
        if (w.chars) { bb = J.unionBB(bb, drawChars(env, { font: f, col: C }, w.t, size, cx, ry, false, w.at, 0.5)); return; }
        const e = (lt - w.at) / 0.38; if (e <= 0) return;
        // 跳ねる：上に跳び上がって着地し、少しつぶれて戻る
        const hop = e < 1 ? Math.sin(Math.PI * e) * size * 0.3 : 0, sq = e < 1 ? 1 : 1 + 0.12 * Math.sin(Math.PI * cl((e - 1) / 0.5)) * (1 - cl((e - 1) / 0.5));
        const it = { text: w.t, font: f, size: size * (e < 0.15 ? 0.8 + 1.3 * e : 1), x: cx, y: ry - hop, alpha: sm(e / 0.25), ghost: false, noWeight: true };
        ctx.save(); ctx.translate(cx, ry); ctx.scale(sq, 2 - sq); ctx.translate(-cx, -ry);
        env.draw(Object.assign({}, it, { x: cx + size * 0.06, y: ry - hop + size * 0.06, color: C.shadow }));
        bb = J.unionBB(bb, env.draw(Object.assign({}, it, { color: C.fg })));
        ctx.restore();
      });
    });
    ctx.restore(); ctx.restore();
    return bb || { x0: W * 0.1, y0: H * 0.1, x1: W * 0.9, y1: H * 0.9, cx: W / 2, cy: H / 2, boxes: [] };
  },
}, 'yataTrailer');
/* 作品紹介カード：テキストごとに動きを付ける（点滅なし） */
const CYG = [[0.02, -1.0], [0, -0.28], [-0.02, 1.05], [-0.78, -0.5], [0.74, -0.06], [-1.15, -0.78], [1.1, 0.22]];
const CYG_E = [[0, 1], [1, 2], [3, 1], [1, 4], [5, 3], [4, 6]];
function stars(env, a) {
  const { ctx, W, H, cut } = env, u = Math.min(W, H), p = env.lt / Math.max(0.1, cut.dur);
  ctx.save(); ctx.fillStyle = '#A9C4DF';
  for (let i = 0; i < 90; i++) {
    const x = ((J.r(7, i, 1) + p * 0.02 * (0.3 + J.r(7, i, 2))) % 1) * W, y = J.r(7, i, 3) * H;
    ctx.globalAlpha = (0.12 + 0.3 * J.r(7, i, 4)) * a; ctx.beginPath(); ctx.arc(x, y, u * (0.0007 + 0.0014 * J.r(7, i, 5)), 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}
const cardDraw = J.LAYOUTS.yataCard && J.LAYOUTS.yataCard.render;
J.LAYOUTS.yataCard.render = function (env) {
  const { W, H, ctx, cut } = env, u = Math.min(W, H), t = String(cut.text || '').trim(), lt = env.lt, dur = Math.max(0.5, cut.dur);
  if (env.pass !== 'main') return null;
  const f = (cut.params && cut.params.font) || 'mincho_bold';
  const out = 1 - sm((lt - (dur - 0.3)) / 0.3), inA = sm(lt / 0.5);
  const push = 1 + 0.05 * sm(lt / dur);
  ctx.save();
  const bg = ctx.createRadialGradient(W / 2, H * 0.48, 0, W / 2, H * 0.48, W * 0.62);
  bg.addColorStop(0, '#152434'); bg.addColorStop(0.6, '#0A111A'); bg.addColorStop(1, '#04070B');
  ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
  stars(env, inA * out);
  ctx.translate(W / 2, H / 2); ctx.scale(push, push); ctx.translate(-W / 2, -H / 2);
  const metal = { gradient: ['#F6F8FC', '#AFC0D2'] };
  let bb = null;
  const draw = (o) => { const b = env.draw(Object.assign({ font: f, color: '#EEF2F7', ghost: false, noWeight: true }, o, { alpha: (o.alpha == null ? 1 : o.alpha) * out })); bb = J.unionBB(bb, b); return b; };
  if (/^地球暦/.test(t)) {
    // 「地球暦」は字間を詰めながら現れ、年の数字は1桁ずつスロットのように回って止まる
    const m = t.match(/^(地球暦)\s*(\d+)(年?)$/) || [null, '地球暦', '2222', '年'];
    const size = u * 0.12, q = sm(lt / 0.9), tr = 0.55 - 0.4 * q;
    const lw = J.measure({ text: m[1], font: f, size, track: tr }).w, dw = size * 0.66, yw = J.measure({ text: m[3], font: f, size, track: 0.05 }).w;
    const total = lw + size * 0.35 + dw * m[2].length + yw, x0 = W / 2 - total / 2, cy = H / 2;
    draw({ text: m[1], size, track: tr, x: x0 + lw / 2, y: cy, alpha: q, blur: u * 0.01 * (1 - q) });
    const digs = [...m[2]], dx0 = x0 + lw + size * 0.35;
    ctx.save(); ctx.beginPath(); ctx.rect(dx0 - size * 0.05, cy - size * 0.56, dw * digs.length + size * 0.1, size * 1.12); ctx.clip();
    digs.forEach((d, i) => {
      const s0 = 0.3 + i * 0.25, k = E.outCubic(cl((lt - s0) / 1.2)), target = +d + 10, v = target - 7 * (1 - k);   // ゆっくり回って止まる
      for (let j = Math.floor(v) - 1; j <= Math.floor(v) + 1; j++) {
        const off = (j - v) * size * 1.35;
        if (Math.abs(off) > size * 1.4) continue;
        draw(Object.assign({ text: String(((j % 10) + 10) % 10), size, x: dx0 + dw * (i + 0.5), y: cy + off, alpha: cl((lt - s0 + 0.3) / 0.4) * (1 - 0.6 * Math.min(1, Math.abs(off) / size)) }, metal));
      }
    });
    ctx.restore();
    draw({ text: m[3], size, track: 0.05, x: dx0 + dw * digs.length + yw / 2 + size * 0.05, y: cy, alpha: sm((lt - 1.4) / 0.4) });
    const ll = W * 0.3 * sm((lt - 0.2) / 1.2);
    env.line([[W / 2 - ll, cy + size * 0.85], [W / 2 + ll, cy + size * 0.85]], '#7F95AC', Math.max(1, u * 0.0016), 0.7 * out, false);
  } else if (/白鳥座/.test(t)) {
    // 白鳥座（北十字）を背景に描き、文字は1行ずつ左から右へ開く
    const sc = u * 0.33, ox = W * 0.5, oy = H * 0.47, a = sm(lt / 1.0) * out;
    ctx.save();
    CYG_E.forEach(([i, j], k) => {
      const e = sm((lt - 0.2 - k * 0.15) / 0.7); if (e <= 0) return;
      const A = CYG[i], B = CYG[j];
      env.line([[ox + A[0] * sc, oy + A[1] * sc], [ox + (A[0] + (B[0] - A[0]) * e) * sc, oy + (A[1] + (B[1] - A[1]) * e) * sc]], '#5E7F9F', Math.max(1, u * 0.0014), 0.55 * a, false);
    });
    ctx.fillStyle = '#CFE2F4';
    CYG.forEach(([x, y], i) => { ctx.globalAlpha = a * (i < 3 ? 0.95 : 0.7); ctx.beginPath(); ctx.arc(ox + x * sc, oy + y * sc, u * (i === 0 ? 0.006 : 0.0042), 0, Math.PI * 2); ctx.fill(); });
    ctx.restore();
    const lines = t.split(/\s+/), size = Math.min(u * 0.075, J.fitSize(lines.join('\n'), f, W * 0.84, H * 0.4, { track: 0.1, lead: 2.1 }));
    lines.forEach((ln, i) => {
      const y = H / 2 + (i - (lines.length - 1) / 2) * size * 2.1, s0 = 0.35 + i * 0.75, e = E.outCubic(cl((lt - s0) / 0.9));
      if (e <= 0) return;
      const w = J.measure({ text: ln, font: f, size, track: 0.1 }).w;
      ctx.save(); ctx.beginPath(); ctx.rect(W / 2 - w / 2 - size, y - size * 1.6, (w + size * 2) * e, size * 3.2); ctx.clip();
      draw({ text: ln, size, track: 0.1, x: W / 2, y, alpha: 1 });
      ctx.restore();
      (cut.ruby || []).forEach(r => {
        const idx = ln.indexOf(r.base); if (idx < 0) return;
        const pre = J.measure({ text: ln.slice(0, idx), font: f, size, track: 0.1 }).w, bw = J.measure({ text: r.base, font: f, size, track: 0.1 }).w;
        draw({ text: r.rt, size: size * 0.48, track: 0.05, x: W / 2 - w / 2 + pre + bw / 2, y: y - size * 0.95, alpha: sm((lt - s0 - 0.6) / 0.4) });
      });
    });
  } else {
    // 完全オリジナル／SFボイスドラマ：1行目は字間を詰めて現れ、2行目は大きく銀色で。上下の罫線が伸び、細い光が1回だけ横切る
    const lines = t.split(/\s+/), cy = H / 2;
    const s1 = u * 0.06, s2 = u * 0.13, q1 = sm(lt / 0.8), q2 = sm((lt - 0.45) / 0.8);
    draw({ text: lines[0] || '', size: s1, track: 0.7 - 0.45 * q1, x: W / 2, y: cy - s2 * 0.75, alpha: q1, blur: u * 0.008 * (1 - q1) });
    draw(Object.assign({ text: lines.slice(1).join(' ') || '', size: s2 * (0.92 + 0.08 * q2), track: 0.08, x: W / 2, y: cy + s2 * 0.35, alpha: q2, blur: u * 0.012 * (1 - q2) }, metal));
    const ll = W * 0.34 * sm((lt - 0.3) / 1.1), yA = cy - s2 * 1.35, yB = cy + s2 * 1.1;
    env.line([[W / 2 - ll, yA], [W / 2 + ll, yA]], '#7F95AC', Math.max(1, u * 0.0016), 0.7 * out, false);
    env.line([[W / 2 - ll, yB], [W / 2 + ll, yB]], '#7F95AC', Math.max(1, u * 0.0016), 0.7 * out, false);
    const sw = sm((lt - 1.1) / 1.2), sx = W * (0.15 + 0.7 * sw), st = Math.sin(Math.PI * sw) * 0.35 * out;
    if (st > 0.01) { const gl = ctx.createLinearGradient(sx - W * 0.08, 0, sx + W * 0.08, 0); gl.addColorStop(0, 'rgba(160,200,240,0)'); gl.addColorStop(0.5, 'rgba(160,200,240,0.8)'); gl.addColorStop(1, 'rgba(160,200,240,0)'); ctx.save(); ctx.globalAlpha = st; ctx.fillStyle = gl; ctx.fillRect(W * 0.1, yB - u * 0.002, W * 0.8, u * 0.004); ctx.restore(); }
  }
  ctx.restore();
  return bb || { x0: W * 0.1, y0: H * 0.1, x1: W * 0.9, y1: H * 0.9, cx: W / 2, cy: H / 2, boxes: [] };
};
J.LAYOUTS.yataCard.busy = true; J.LAYOUTS.yataCard.treat = false;

/* 計画の差し替え */
const DROP = /^(gridRepeat|slice|rgbSplit)$/;   // 画面が分裂・コマ送りのように見える短い効果（点滅っぽく見える）を外す
const prev = J.plan;
J.plan = (project, audio) => {
  const plan = prev(project, audio);
  if (project.style !== 'yata' || plan.centerFree) return plan;
  const ov = i => Object.keys((project.overrides || {})[i] || {}).some(k => !['seed', 'reroll'].includes(k));
  const reset = c => Object.assign(c, { enter: 'cut', exit: 'cut', hold: 'still', inDur: 0.12, outDur: 0, treat: 'none', treatP: {}, decor: [], bg: 'none', bgP: {}, cam: 'push', camP: {}, trans: null, transP: {}, transDur: 0, morph: null, weightGrow: false });
  const touched = [];
  // 二人の掛け合い：「だからってねー‼」（左）と「おーっと、そこまで！」（右）を同じ画面に
  const a = plan.cuts.find(c => /^だからってねー/.test(c.text) && !c.companion), b = a && plan.cuts[a.index + 1];
  if (a && b && /^おーっと/.test(b.text) && !ov(a.line) && !ov(b.line)) {
    // 「だからってねー‼」は23.0秒から（中本さん指定 2026-12-11）。前のヒマリのコマはそこで終える
    const from = 23.0, prevC = plan.cuts[a.index - 1];
    if (prevC && prevC.end > from && prevC.start < from) { prevC.end = from; prevC.dur = prevC.end - prevC.start; }
    a.start = from;
    const right = b.text, rightAt = 24.0 - a.start;   // 「おーっと、そこまで！」は24.0秒から（中本さん指定）
    reset(a); a.layout = 'yataComicDuo'; a.params = { font: 'gothic_black', left: a.text, right, rightAt }; a.end = b.end; a.dur = a.end - a.start; a.speaker = null;
    plan.cuts.splice(b.index, 1); plan.cuts.forEach((c, i) => c.index = i); touched.push(a);
  }
  for (const c of plan.cuts) {
    if (c.speaker === 'トーワ' && HOPS[c.text] && !ov(c.line)) { reset(c); c.layout = 'yataTowaWords'; c.params = { font: 'gothic_black', key: c.text }; touched.push(c); }
    if (c.speaker === 'ヒマリ' && /^(mangaPanel|panels$)/.test(c.layout) && !ov(c.line)) {
      const chunks = c.params && c.params.chunks; reset(c); c.layout = 'yataComic'; c.params = { font: 'gothic_black', chunks }; touched.push(c);
    }
    if (c.layout === 'yataCard') { Object.assign(c, { enter: 'cut', exit: 'cut', hold: 'still', inDur: 0.12, outDur: 0, decor: [], treat: 'none', treatP: {}, bg: 'none', bgP: {} }); touched.push(c); }
  }
  // 終わりの並び：「通常業務に戻ろっかー」の直後にキャスト・スタッフ、最後に COMING SOON（近日公開）
  const cr = plan.cuts.find(c => c.layout === 'yataCreditsStill'), sf = plan.cuts.find(c => c.layout === 'yataTrailerSF'), ret = plan.cuts.find(c => c.layout === 'yataReturn');
  if (cr && sf && ret) {
    // 「通常業務に戻ろっかー」を少し長く（＋1.3秒）、キャスト・スタッフは約8.6秒、近日公開は約6.1秒（中本さん指定 2026-12-11）
    const retEnd0 = ret.end; ret.end = retEnd0 + 1.3; ret.dur = ret.end - ret.start;
    const crS = ret.end + 0.2, sfLen = 5.6, crE = plan.duration - sfLen;   // v24：クレジットの前に1枚ものを3枚足したので、近日公開を5.6秒に
    // 「通称、八咫烏」は v11 の以前の映像（固定）のまま。近日公開のあった所は、文字なしの間（BGMだけ）にする
    const hold = null, gapFrom = sf.start, gapTo = sf.end;
    const tmpl = plan.cuts.find(c => c.layout === 'interlude');
    if (tmpl) plan.cuts.push(Object.assign({}, tmpl, { start: gapFrom, end: gapTo, dur: gapTo - gapFrom, line: tmpl.line, text: '', lineText: '', decor: [], bg: 'none', bgP: {}, treat: 'none', treatP: {} }));
    plan.cuts.filter(c => c.layout === 'interlude' && c.start >= retEnd0 - 0.05).forEach(c => { c.start = ret.end; c.end = crS; c.dur = Math.max(0.01, c.end - c.start); });
    Object.assign(cr, { start: crS, end: crE, dur: crE - crS });
    Object.assign(sf, { start: crE, end: plan.duration, dur: plan.duration - crE });
    plan.yataCreditsStart = crS; plan.yataCreditsEnd = crE; J.yataCreditsDur = crE - crS;
    plan.cuts = plan.cuts.filter(c => c.dur > 0.02).sort((a, b) => a.start - b.start); plan.cuts.forEach((c, i) => c.index = i);
    touched.push(sf, cr); if (hold) touched.push(hold);
    plan.events = plan.events.filter(e => !(e.t < gapTo && e.t + e.dur > gapFrom));
  }
  // 「それにしても凝った依頼だこと。」は50.0〜53.0秒（中本さん指定）。前後の間を合わせる
  const kotta = plan.cuts.find(c => c.layout === 'yataSerious' && /^それにしても/.test(c.text));
  if (kotta) {
    plan.cuts.forEach(c => { if (c !== kotta && c.layout === 'interlude') {
      if (c.end > 50.0 && c.start < 50.0) { c.end = 50.0; c.dur = c.end - c.start; }
      else if (c.start >= 50.0 && c.start < 53.0 && c.end > 53.0) { c.start = 53.0; c.dur = c.end - c.start; }
    } });
    Object.assign(kotta, { start: 50.0, end: 53.0, dur: 3.0 }); touched.push(kotta);
    plan.cuts = plan.cuts.filter(c => c.dur > 0.02).sort((a, b) => a.start - b.start); plan.cuts.forEach((c, i) => c.index = i);
  }
  plan.events = plan.events.filter(e => !DROP.test(e.type) && !touched.some(c => e.t < c.end && e.t + e.dur > c.start));
  return plan;
};
const lbl = () => { const s = document.querySelector('#yataLoadPreview'); if (s && s.previousSibling) s.previousSibling.textContent = '八咫・映画予告風 v33｜音声v14（冒頭は2段「SFボイスドラマ／予告」、予告は1拍目）'; };
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => setTimeout(lbl, 0)); else setTimeout(lbl, 0);
})();

/* クレジット：文字が順に現れる（行ごとに横から滑り込み、字間が詰まって止まる）。最後は1秒かけて暗くなる */
(() => {
  if (!J.yataCreditsData) return;
  const sm = x => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
  const drawList = (ctx, w, h, t, total, bgFull) => {
    const { staff, cast } = J.yataCreditsData;
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; ctx.filter = 'none';
    ctx.fillStyle = '#070B12'; ctx.fillRect(0, 0, w, h);
    const k = Math.min(w / 1920, h / 1080); ctx.translate((w - 1920 * k) / 2, (h - 1080 * k) / 2); ctx.scale(k, k);
    const fin = 1 - sm((t - (total - 1.0)) / 1.0);
    const drift = 1 + 0.025 * sm(t / total);
    ctx.translate(960, 540); ctx.scale(drift, drift); ctx.translate(-960, -540);
    ctx.globalAlpha = (bgFull ? 1 : sm(t / 0.6)) * fin;
    const g = ctx.createRadialGradient(960, 930, 30, 960, 740, 1200); g.addColorStop(0, '#172C43'); g.addColorStop(.57, '#0B1522'); g.addColorStop(1, '#050911'); ctx.fillStyle = g; ctx.fillRect(-100, -100, 2120, 1280);
    // 地平線はゆっくりせり上がる
    const rise = bgFull ? 0 : (1 - sm(t / 2.2)) * 60;
    ctx.save(); ctx.beginPath(); ctx.rect(0, 913, 1920, 167); ctx.clip(); const halo = ctx.createLinearGradient(0, 930, 0, 1080); halo.addColorStop(0, '#24496D'); halo.addColorStop(1, '#080E16'); ctx.fillStyle = halo; ctx.beginPath(); ctx.ellipse(960, 1375 + rise, 1800, 405, 0, 0, Math.PI * 2); ctx.fill(); ctx.strokeStyle = '#6F9DBD'; ctx.lineWidth = 2.5; ctx.stroke(); ctx.restore();
    const jp = '"Hiragino Kaku Gothic ProN","Noto Sans CJK JP","Noto Sans JP",sans-serif', serif = '"Hiragino Mincho ProN","Noto Serif CJK JP","Noto Serif JP",serif';
    const label = '#D0D9E5', white = '#F2F5FA', silver = '#D5E6F8';
    const A = (s, d = 0.5) => sm((t - s) / d) * fin;
    const txt = (text, x, y, size, weight = 400, fill = white, max = Infinity, align = 'left', family = jp, a = 1, dx = 0, sp = 0) => {
      if (a <= 0.001) return;
      ctx.save(); ctx.globalAlpha = a; ctx.font = `${weight} ${size}px ${family}`;
      if (sp) { try { ctx.letterSpacing = sp + 'px'; } catch (e) {} }
      let wd = ctx.measureText(text).width; if (wd > max) { size *= max / wd; ctx.font = `${weight} ${size}px ${family}`; }
      ctx.fillStyle = fill; ctx.textAlign = align; ctx.textBaseline = 'middle'; ctx.fillText(text, x + dx, y); ctx.restore();
    };
    const line = (x, y, X, Y, col = '#34495C', width = 1, e = 1, a = 1) => { if (e <= 0 || a <= 0) return; ctx.save(); ctx.globalAlpha = a; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + (X - x) * e, y + (Y - y) * e); ctx.strokeStyle = col; ctx.lineWidth = width; ctx.stroke(); ctx.restore(); };
    line(80, 59, 1840, 59, '#526F88', 1, sm((t - 0.2) / 1.0), fin);
    txt('特務機関八咫暗行部隊', 960, 120, 62, 700, white, 1700, 'center', serif, A(0.3, 0.8), 0, 30 * (1 - sm((t - 0.3) / 1.2)));
    txt('A Touch of the VIII Feathers', 960, 184, 28, 400, label, 1200, 'center', serif, A(0.7, 0.8));
    const left = 100, right = 1350;
    txt('S T A F F', left, 252, 50, 700, silver, 600, 'left', serif, A(1.0), (1 - sm((t - 1.0) / 0.6)) * -40);
    txt('C A S T', right, 252, 50, 700, silver, 460, 'left', serif, A(1.2), (1 - sm((t - 1.2) / 0.6)) * 40);
    line(left, 294, 1240, 294, '#7895B1', 2, sm((t - 1.1) / 0.8), fin); line(right, 294, 1820, 294, '#7895B1', 2, sm((t - 1.3) / 0.8), fin);
    line(1290, 222, 1290, 884, '#46617A', 1, sm((t - 1.0) / 1.2), fin);
    let y = 310;
    staff.forEach(([role, names], i) => {
      const rh = names.length > 1 ? 100 : 70, s0 = 1.5 + i * 0.22, a = A(s0), dx = (1 - sm((t - s0) / 0.6)) * -36;   // 2人ずつ2行の欄も、ほかと同じ文字の大きさ
      txt(role, left, y + rh / 2, 32, 400, label, 432, 'left', jp, a, dx);
      names.forEach((name, j) => txt(name, 550, y + rh / 2 + (j - (names.length - 1) / 2) * 46, 39, 700, white, 680, 'left', jp, A(s0 + 0.12), dx * 0.6));
      if (i < 7) line(left, y + rh, 1240, y + rh, '#34495C', 1, sm((t - s0) / 0.7), fin);
      y += rh;
    });
    cast.forEach((name, i) => {
      const yy = 310 + i * 72.5, s0 = 1.7 + i * 0.2, dx = (1 - sm((t - s0) / 0.6)) * 36;
      txt(name, right, yy + 36, 43, 700, white, 470, 'left', jp, A(s0), dx);
      if (i < 7) line(right, yy + 72.5, 1820, yy + 72.5, '#34495C', 1, sm((t - s0) / 0.7), fin);
    });
    line(80, 908, 1840, 908, '#718BA5', 1, sm((t - 3.4) / 1.0), fin);
    ctx.restore();
  };
  /* v24：一覧の前に「原案」「原作・脚本」「Special Thanks」を1枚ずつ（2026-12-12 中本さん決定の並び） */
  const CARDS = [
    { role: '原案', name: '鷹城 亮太', size: 104 },
    { role: '原作・脚本・プロデューサー', name: '鳥井 和希', size: 104 },
    { role: 'Special Thanks', name: 'ソエジマ ヤスフミ', sub: '（ディレクションアドバイザー）', size: 88 }
  ];
  const CARD = 1.3, INTRO = CARD * CARDS.length, SP = 1.8;
  const drawIntro = (ctx, w, h, t) => {
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; ctx.filter = 'none';
    ctx.fillStyle = '#070B12'; ctx.fillRect(0, 0, w, h);
    const k = Math.min(w / 1920, h / 1080); ctx.translate((w - 1920 * k) / 2, (h - 1080 * k) / 2); ctx.scale(k, k);
    // 背景は一覧と同じ（一覧へ切り替わっても明るさが変わらない）
    ctx.globalAlpha = sm(t / 0.6);
    const g = ctx.createRadialGradient(960, 930, 30, 960, 740, 1200); g.addColorStop(0, '#172C43'); g.addColorStop(.57, '#0B1522'); g.addColorStop(1, '#050911'); ctx.fillStyle = g; ctx.fillRect(-100, -100, 2120, 1280);
    const rise = (1 - sm(t / 2.2)) * 60;
    ctx.save(); ctx.beginPath(); ctx.rect(0, 913, 1920, 167); ctx.clip(); const halo = ctx.createLinearGradient(0, 930, 0, 1080); halo.addColorStop(0, '#24496D'); halo.addColorStop(1, '#080E16'); ctx.fillStyle = halo; ctx.beginPath(); ctx.ellipse(960, 1375 + rise, 1800, 405, 0, 0, Math.PI * 2); ctx.fill(); ctx.strokeStyle = '#6F9DBD'; ctx.lineWidth = 2.5; ctx.stroke(); ctx.restore();
    const i = Math.min(CARDS.length - 1, Math.floor(t / CARD)), u = t - i * CARD, c = CARDS[i];
    const a = sm(u / 0.3) * (1 - sm((u - (CARD - 0.28)) / 0.28)), tight = 1 - sm(u / 0.9);
    const jp = '"Hiragino Kaku Gothic ProN","Noto Sans CJK JP","Noto Sans JP",sans-serif', serif = '"Hiragino Mincho ProN","Noto Serif CJK JP","Noto Serif JP",serif';
    const put = (text, y, size, weight, fill, family, sp, alpha) => {
      if (alpha <= 0.001) return; ctx.save(); ctx.globalAlpha = alpha; ctx.font = `${weight} ${size}px ${family}`;
      try { ctx.letterSpacing = sp + 'px'; } catch (e) {}
      ctx.fillStyle = fill; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(text, 960, y); ctx.restore();
    };
    const cy = c.sub ? 500 : 520;
    put(c.role, cy - 120, 42, 400, '#D0D9E5', /^[A-Za-z]/.test(c.role) ? serif : jp, 6 + 10 * tight, a);
    ctx.save(); ctx.globalAlpha = a; ctx.beginPath(); const lw = 220 * sm(u / 0.6); ctx.moveTo(960 - lw, cy - 72); ctx.lineTo(960 + lw, cy - 72); ctx.strokeStyle = '#7895B1'; ctx.lineWidth = 2; ctx.stroke(); ctx.restore();
    put(c.name, cy + 10, c.size, 700, '#F2F5FA', jp, 8 + 24 * tight, a);
    if (c.sub) put(c.sub, cy + 112, 36, 400, '#D0D9E5', jp, 4, a);
    ctx.restore();
  };
  J.yataDrawCredits = (ctx, w, h, t) => {
    const total = J.yataCreditsDur || 12;
    if (t < INTRO) return drawIntro(ctx, w, h, t);
    return drawList(ctx, w, h, (t - INTRO) * SP, (total - INTRO) * SP, true);   // 一覧は字の出方を速めて、読める時間を残す
  };
})();

/* クレジットの後（COMING SOON）は通常の描画に戻す */
(() => {
  const fr = J.Renderer.prototype.frame;
  J.Renderer.prototype.frame = function (ctx, plan, t, opt = {}) {
    if (plan && plan.yataCreditsEnd != null && t >= plan.yataCreditsEnd) {
      const s = plan.yataCreditsStart; plan.yataCreditsStart = null;
      try { return fr.call(this, ctx, plan, t, opt); } finally { plan.yataCreditsStart = s; }
    }
    return fr.call(this, ctx, plan, t, opt);
  };
})();

/* 「通称、八咫烏」を「さーて通常業務に…」の直前まで表示し続ける（固定映像の文字がはっきりしたコマで止め、ゆっくり寄って、最後に暗くする） */
(() => {
  const fr = J.Renderer.prototype.frame, HOLD = 59.274, END = 62.84;
  J.Renderer.prototype.frame = function (ctx, plan, t, opt = {}) {
    const ok = J.yataTitleLock && !opt.transparent && !opt.glyphLog && plan && plan.cuts && plan.cuts.some(c => c.layout === 'yataSerious' && c.text === '通称、八咫烏' && Math.abs(c.end - 59.94) < 0.01);
    if (!ok || t < HOLD || t >= END) return fr.call(this, ctx, plan, t, opt);
    const r = fr.call(this, ctx, plan, HOLD, opt);
    const w = ctx.canvas.width, h = ctx.canvas.height, k = (t - HOLD) / (END - HOLD), z = 1 + 0.03 * k;
    const fade = Math.max(0, Math.min(1, (t - (END - 0.4)) / 0.4));
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
    try { const tmp = document.createElement('canvas'); tmp.width = w; tmp.height = h; tmp.getContext('2d').drawImage(ctx.canvas, 0, 0);
      ctx.fillStyle = '#08090b'; ctx.fillRect(0, 0, w, h); ctx.drawImage(tmp, w * (1 - z) / 2, h * (1 - z) / 2, w * z, h * z); } catch (e) {}
    if (fade > 0) { ctx.globalAlpha = fade * fade * (3 - 2 * fade); ctx.fillStyle = '#08090b'; ctx.fillRect(0, 0, w, h); }
    ctx.restore();
    return r;
  };
})();
