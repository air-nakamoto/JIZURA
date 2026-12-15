/* v33：「おーきーろー」の前のBGM（だだんだんだん）の間に、予告そのものの画面（紺・HUD）で「SFボイスドラマ／予告」を見せる。
   ヒマリの台詞ではないので、ヒマリのコマ（ピンク）は使わない。v32の3分割は忙しかったので2段にし、「予告」を1拍目に出す（2026-12-13 中本さん決定）。
   BGMの入りで「SFボイスドラマ」、1拍目で「予告」、2拍目で細い線、3拍目で青い線。ヒマリのコマは「お」の直後（9.97秒）に切り替えて開く。点滅はさせない。 */
(() => {
 const IN = 8.4533, B1 = 9.01, B2 = 9.46, B3 = 9.80;
 const T0 = 8.0, T1 = 9.9667;
 const cl = v => Math.max(0, Math.min(1, v)), sm = v => { v = cl(v); return v * v * (3 - 2 * v); };
 const back = (q, s = 1.6) => { q -= 1; return q * q * ((s + 1) * q + s) + 1; };
 const jp = '"Hiragino Kaku Gothic ProN","Noto Sans CJK JP","Noto Sans JP",sans-serif';
 const draw = (ctx, t) => {
  const W = ctx.canvas.width, H = ctx.canvas.height, k = Math.min(W / 1920, H / 1080);
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; ctx.filter = 'none';
  ctx.fillStyle = '#050911'; ctx.fillRect(0, 0, W, H);
  ctx.translate((W - 1920 * k) / 2, (H - 1080 * k) / 2); ctx.scale(k, k);
  const g = ctx.createRadialGradient(960, 560, 40, 960, 540, 1150); g.addColorStop(0, '#172C43'); g.addColorStop(.6, '#0B1522'); g.addColorStop(1, '#050911');
  ctx.fillStyle = g; ctx.fillRect(0, 0, 1920, 1080);
  ctx.save(); ctx.globalAlpha = 0.10; ctx.strokeStyle = '#7C93AF'; ctx.lineWidth = 1;
  for (let x = 0; x <= 1920; x += 60) { ctx.beginPath(); ctx.moveTo(x + .5, 0); ctx.lineTo(x + .5, 1080); ctx.stroke(); }
  for (let y = 0; y <= 1080; y += 60) { ctx.beginPath(); ctx.moveTo(0, y + .5); ctx.lineTo(1920, y + .5); ctx.stroke(); }
  ctx.restore();
  ctx.save(); ctx.strokeStyle = 'rgba(140,146,156,0.45)'; ctx.lineWidth = 2; ctx.strokeRect(48, 48, 1824, 984);
  ctx.strokeStyle = '#7C93AF'; ctx.lineWidth = 5; ctx.beginPath();
  ctx.moveTo(48, 104); ctx.lineTo(48, 48); ctx.lineTo(104, 48); ctx.moveTo(1816, 48); ctx.lineTo(1872, 48); ctx.lineTo(1872, 104);
  ctx.moveTo(48, 976); ctx.lineTo(48, 1032); ctx.lineTo(104, 1032); ctx.moveTo(1816, 1032); ctx.lineTo(1872, 1032); ctx.lineTo(1872, 976); ctx.stroke(); ctx.restore();
  const put = (text, x, y, size, weight, fill, sp, a, sc = 1) => {
   if (a <= 0.001) return; ctx.save(); ctx.globalAlpha = a; ctx.translate(x, y); ctx.scale(sc, sc);
   ctx.font = `${weight} ${size}px ${jp}`; try { ctx.letterSpacing = sp + 'px'; } catch (e) {}
   ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = fill; ctx.fillText(text, 0, 0); ctx.restore();
  };
  const hline = (y, w, col, lw, a) => { if (w <= 1) return; ctx.save(); ctx.globalAlpha = a; ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.beginPath(); ctx.moveTo(960 - w, y); ctx.lineTo(960 + w, y); ctx.stroke(); ctx.restore(); };
  put('SFボイスドラマ', 960, 420, 84, 700, '#D0D9E5', 14, sm((t - IN) / 0.3));
  hline(500, 520 * sm((t - B2) / 0.3), '#7C93AF', 2, 0.9);
  const q = cl((t - B1) / 0.18); put('予告', 960, 640, 250, 900, '#F2F5FA', 40, cl((t - B1) / 0.07), 1.12 - 0.12 * back(q));
  hline(790, 300 * sm((t - B3) / 0.25), '#5AA0FF', 4, 1);
  ctx.restore();
 };
 const frame = J.Renderer.prototype.frame;
 J.Renderer.prototype.frame = function (ctx, plan, t, opt = {}) {
  if (t >= T0 && t < T1) { draw(ctx, t); return; }
  return frame.call(this, ctx, plan, t, opt);
 };
})();
