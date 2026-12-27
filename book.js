// ───────── 칵테일 북 ─────────
// 쪽은 캔버스에 한 번 그려 둔 그림이다. 넘어가는 장은 그 그림을 입힌 WebGL 그물망(격자) 하나를
// 원통처럼 말아 그린다(접히는 선 = 잡은 점과 손끝의 수직이등분선). 화면 요소를 여러 겹 쌓지 않으므로
// 휴대폰에서도 가볍고 깜빡이지 않는다. 표지만 CSS 3D(두께 있는 판)로 넘긴다.
const BOOK = (() => {
  "use strict";
  let root, ctx, el = {}, P = [], dual = true, W = 400, H = 560, DPR = 1, U = 16, pos = -1, busy = false, sig = "", entered = false, drag = null, dragged = false, coverA = 0;
  const RM = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
  const COARSE = () => matchMedia("(pointer:coarse)").matches;
  const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const LINES = ["좋은 한 잔은 정확한 비율과 차가운 얼음, 그리고 함께 마실 사람에게서 나온다.", "처음엔 레시피대로, 두 번째부터는 내 입맛대로.", "모든 칵테일은 결국 단맛과 신맛과 쓴맛의 균형 잡기다.", "얼음은 아끼지 말 것. 차가울수록 덜 녹는다.", "오늘 마신 한 잔을 기록해 두면, 다음 잔이 더 맛있어진다."];
  const SANS = `"Pretendard Variable",Pretendard,Inter,-apple-system,"Apple SD Gothic Neo","Noto Sans KR",system-ui,sans-serif`;
  const SER = `"Noto Serif KR","Nanum Myeongjo","AppleMyungjo","Noto Serif CJK KR",serif`, LAT = `"Cormorant Garamond","Cormorant",Georgia,"Times New Roman",serif`;
  const DISP = `"Playfair Display","Cormorant Garamond",Georgia,serif`;
  // 여름 하늘·수영장 색: 남색 글자, 하늘색 강조, 산호색 포인트
  const INK = "#10304d", BODY = "#344b60", MUTE = "#7e8fa0", RULE = "rgba(16,48,77,.13)", PAPER = "#fbfaf6", SKY = "#2a7cc7", CORAL = "#ef6a4c", AQUA = "#eaf4fa";
  const PH = { sky1: "img/book/sky1.webp", sky2: "img/book/sky2.webp", pool: "img/book/pool.webp" };
  const redrawAll = () => { clearTimeout(rdT); rdT = setTimeout(() => refresh(), 60); }; let rdT = 0;
  // ── 쪽 구성 ──
  function build() {
    const d = ctx.data(); P = [];
    if (dual) P.push({ t: "end" });
    const per = 9, tn = Math.max(1, Math.ceil(d.chapters.length / per)); P.toc0 = P.length;
    for (let i = 0; i < tn; i++) P.push({ t: "toc", part: i, per, last: i === tn - 1 });
    d.chapters.forEach((ch, ci) => {
      // 장은 늘 오른쪽 쪽에서 시작한다. 빈 왼쪽 쪽은 다음 장을 소개하는 한 줄로 채운다(이 쪽은 앞 장에 속한다)
      if (dual && P.length % 2 === 1) P.push({ t: "note", line: LINES[ci % LINES.length], nx: ch });
      ch.no = ci + 1; ch.page = P.length; P.push({ t: "ch", ch });
      ch.items.forEach(it => { it.page = P.length; P.push({ t: "rec", ch, it }); });
    });
    P.push({ t: "fin" }); if (dual && P.length % 2 === 1) P.push({ t: "end", back: true });
    P.d = d; cache.clear();
  }
  const pno = i => dual ? i : i + 1;
  // 이 쪽은 어느 장에 속하나 (장 사이 빈 쪽은 앞 장, 목차·면지는 없음)
  function chOf(i) { for (let k = i; k >= 0; k--) { const p = P[k]; if (!p) continue; if (p.t === "ch" || p.t === "rec") return p.ch; if (p.t === "toc" || p.t === "end") return null; } return null; }
  // ── 그림 그리기 도구 ──
  const IMG = new Map(), cache = new Map(); let paperPat = null, fontsOK = false;
  function img(src, onload) { let o = IMG.get(src); if (!o) { o = { im: new Image(), ok: false, wait: [] }; IMG.set(src, o); o.im.decoding = "async"; o.im.crossOrigin = "anonymous"; o.im.onload = () => { o.ok = true; o.wait.splice(0).forEach(f => f()); }; o.im.src = (window.HB && HB.cors ? HB.cors(src) : src); } if (!o.ok && onload) o.wait.push(onload); return o.ok ? o.im : null; }
  function paper() { if (paperPat) return paperPat; const c = document.createElement("canvas"); c.width = c.height = 160; const x = c.getContext("2d"), id = x.createImageData(160, 160);
    for (let i = 0; i < id.data.length; i += 4) { const n = Math.random(); id.data[i] = 70; id.data[i + 1] = 64; id.data[i + 2] = 52; id.data[i + 3] = n * 9; } x.putImageData(id, 0, 0); return (paperPat = c); }
  const F = (w, sz, fam, it) => `${it ? "italic " : ""}${w} ${(sz * U).toFixed(2)}px ${fam || SANS}`;
  const TRK = typeof CanvasRenderingContext2D !== "undefined" && "letterSpacing" in CanvasRenderingContext2D.prototype;
  const trk = (x, em) => { if (TRK) x.letterSpacing = (em * U).toFixed(2) + "px"; };
  // 글자 한 줄: 자간(em은 U 단위) 포함, 그린 폭을 돌려준다
  function txt(x, s, X, Y, font, col, align, em) { x.font = font; x.fillStyle = col; x.textAlign = align || "left"; trk(x, em || 0); x.fillText(s, X, Y); const w = x.measureText(s).width; trk(x, 0); return w; }
  function tw(x, s, font, em) { x.font = font; trk(x, em || 0); const w = x.measureText(s).width; trk(x, 0); return w; }
  // 한글 줄바꿈: 띄어쓰기 단위로, 넘치면 글자 단위
  function wrap(x, text, maxW) { const out = []; let line = "";
    for (const word of String(text).split(/(\s+)/)) { if (!word) continue; const t = line + word;
      if (x.measureText(t).width <= maxW || !line.trim()) { if (x.measureText(t).width > maxW && !line.trim()) { for (const ch of word) { if (x.measureText(line + ch).width > maxW && line) { out.push(line); line = ""; } line += ch; } } else line = t; }
      else { out.push(line.trimEnd()); line = word.trimStart(); } }
    if (line.trim()) out.push(line.trimEnd()); return out; }
  function clampLines(x, lines, n, maxW) { if (lines.length <= n) return lines; const o = lines.slice(0, n); let l = o[n - 1]; while (l && x.measureText(l + "…").width > maxW) l = l.slice(0, -1); o[n - 1] = l + "…"; return o; }
  const fit1 = (x, s, w) => x.measureText(s).width > w ? clampLines(x, [s, "_"], 1, w)[0] : s;
  function dotC(x, X, Y, r, col) { x.fillStyle = col; x.beginPath(); x.arc(X, Y, r, 0, 7); x.fill(); }
  function rr(x, X, Y, w, h, r) { x.beginPath(); if (x.roundRect) x.roundRect(X, Y, w, h, r); else x.rect(X, Y, w, h); }
  const rgba = (hex, a) => { const n = parseInt(String(hex).slice(1, 7), 16) || 0; return `rgba(${n >> 16 & 255},${n >> 8 & 255},${n & 255},${a})`; };
  const pad2 = n => String(n).padStart(2, "0");
  const STC = { "d-ok": "#2f9e55", "d-ez": "#d0901c", "d-no": "#d2493a" };
  // ── 쪽 한 장 그리기 → { cv, hits } ──
  function pageCv(i, side) { const key = i + side; if (cache.has(key)) { const o = cache.get(key); cache.delete(key); cache.set(key, o); return o; }
    // 그려 둔 쪽은 최근 것 몇 장만 남긴다(휴대폰 메모리 보호)
    if (cache.size >= 18) for (const [k, o] of cache) { if (cache.size < 18) break; if (el.L && (el.L._pg === o || el.R._pg === o)) continue; o.cv.width = o.cv.height = 0; cache.delete(k); }
    const cv = document.createElement("canvas"); cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR); cv.className = "pgc";
    const o = { cv, hits: [], i, side }; cache.set(key, o); drawPage(o); return o; }
  function drawPage(o) { o.ver = (o.ver || 0) + 1; try { drawPage0(o); } finally { syncBoxes(o); } }
  function drawPage0(o) { const { cv, i, side } = o, x = cv.getContext("2d"), p = P[i]; o.hits = [];
    x.setTransform(DPR, 0, 0, DPR, 0, 0); x.clearRect(0, 0, W, H); x.textBaseline = "alphabetic"; trk(x, 0);
    if (p && p.t === "end") { drawEnd(o, x, p); return; }
    x.fillStyle = PAPER; x.fillRect(0, 0, W, H); x.fillStyle = x.createPattern(paper(), "repeat"); x.fillRect(0, 0, W, H);
    const L = dual && side === "L", inS = dual ? 3.1 : 2.6, x0 = (L ? 2.6 : inS) * U, x1 = W - (L ? inS : 2.6) * U, cx = (x0 + x1) / 2;
    const gutter = () => { const sp = !dual ? 0 : L ? W : 0, gw = dual ? W * .12 : W * .04, g = x.createLinearGradient(sp, 0, L ? sp - gw : sp + gw, 0);
      g.addColorStop(0, "rgba(16,40,64,.16)"); g.addColorStop(.4, "rgba(16,40,64,.04)"); g.addColorStop(1, "rgba(16,40,64,0)"); x.fillStyle = g; x.fillRect(0, 0, W, H); };
    if (!p) { gutter(); return; }
    const head = (l, r, col) => { if (l) txt(x, l, x0, 2.4 * U, F(600, .44), col || MUTE, "left", .2); if (r) txt(x, r, x1, 2.4 * U, F(500, .5), col || MUTE, "right", .06); };
    // 쪽 번호는 바깥 아래 모서리. 오른쪽 쪽(휴대폰은 모든 쪽)에는 그 옆에 '목차'
    const foot = () => { const y = H - 1.9 * U, outR = !L, n = String(pno(i));
      const nw = txt(x, n, outR ? x1 : x0, y, F(500, .78, DISP), INK, outR ? "right" : "left");
      if (!outR || p.t === "toc") return;
      const t = "목차", tW = tw(x, t, F(600, .54), .14), tx = x1 - nw - 1.5 * U - tW;
      txt(x, t, tx, y - .04 * U, F(600, .54), SKY, "left", .14); x.fillStyle = SKY; x.fillRect(tx, y + .3 * U, tW - .14 * U, 1.5);
      o.hits.push({ x: tx - .8 * U, y: y - 1.2 * U, w: tW + 1.6 * U, h: 2 * U, act: { t: "menu", i } }); };
    const d = P.d;
    if (p.t === "toc") { head("HOME BAR NOTE", p.part ? "Contents" : ""); let y = 6.6 * U;
      if (p.part === 0) { txt(x, "Contents", x0 - .1 * U, y, F(500, 2.8, DISP), INK, "left", -.02); dotC(x, x0 + tw(x, "Contents", F(500, 2.8, DISP), -.02) + .35 * U, y - .2 * U, .22 * U, CORAL); y += 1.5 * U; txt(x, `목차 — ${d.chapters.length}개의 장, ${d.total}가지 칵테일`, x0, y, F(400, .58), MUTE); y += 1.3 * U; }
      else { txt(x, "Contents, continued", x0, y - 2 * U, F(500, 1.2, DISP, 1), INK); y -= .4 * U; }
      x.fillStyle = SKY; x.fillRect(x0, y, x1 - x0, 2); y += 2 * U;
      d.chapters.slice(p.part * p.per, p.part * p.per + p.per).forEach(ch => { const rh = 1.95 * U, pn = String(pno(ch.page));
        txt(x, pad2(ch.no), x0, y, F(500, .78, DISP, 1), SKY);
        const pw = tw(x, pn, F(500, .82, DISP)), cnt = String(ch.items.length), cw = tw(x, cnt, F(500, .5)), room = x1 - pw - 1.2 * U - cw - .5 * U - (x0 + 2.1 * U);
        let fs = .86; while (tw(x, ch.name, F(500, fs, SER)) > room && fs > .64) fs -= .04; x.font = F(500, fs, SER);
        const nw = txt(x, fit1(x, ch.name, room), x0 + 2.1 * U, y, F(500, fs, SER), INK);
        txt(x, cnt, x0 + 2.1 * U + nw + .4 * U, y - .32 * U, F(500, .5), CORAL); txt(x, pn, x1, y, F(500, .82, DISP), INK, "right");
        x.fillStyle = RULE; x.fillRect(x0, y + .78 * U, x1 - x0, 1);
        o.hits.push({ x: x0, y: y - rh * .7, w: x1 - x0, h: rh, act: { t: "go", page: ch.page } }); y += rh; });
      if (p.last) { let lx = x0; const ly = H - 4.3 * U; d.legend.forEach(([c, t]) => { mark(x, lx + .2 * U, ly - .2 * U, .17 * U, c); lx += .6 * U + txt(x, t, lx + .6 * U, ly, F(400, .54), MUTE) + 1.3 * U; }); }
      gutter(); foot(); return; }
    if (p.t === "note") { x.font = F(400, .98, SER); const ls = wrap(x, p.line, (x1 - x0) * .82); let y = H * .46 - (ls.length - 1) * .9 * U;
      cloud(x, cx, y - 3.4 * U, 1.1 * U, rgba(SKY, .22)); ls.forEach(l => { txt(x, l, cx, y, F(400, .98, SER), INK, "center"); y += 1.8 * U; });
      const ny = H - 4.4 * U, s = `Next  ·  ${pad2(p.nx.no)}  ${p.nx.name}`; txt(x, s, cx, ny, F(600, .58), SKY, "center", .06); const sw = tw(x, s, F(600, .58), .06);
      o.hits.push({ x: cx - sw / 2 - U, y: ny - 1.2 * U, w: sw + 2 * U, h: 2 * U, act: { t: "go", page: p.nx.page } });
      gutter(); foot(); return; }
    if (p.t === "fin") { const ph = (x1 - x0) * 528 / 800, im = img(PH.pool, () => redrawAll()); x.fillStyle = AQUA; x.fillRect(x0, 4 * U, x1 - x0, ph); if (im) x.drawImage(im, x0, 4 * U, x1 - x0, ph);
      const y = 4 * U + ph + 5 * U; txt(x, "Cheers.", x0 - .1 * U, y, F(500, 3.2, DISP, 1), INK, "left", -.02); x.fillStyle = CORAL; x.fillRect(x0, y + 1.3 * U, 2 * U, 2);
      txt(x, `${d.total}가지 칵테일 이야기의 끝.`, x0, y + 3.1 * U, F(400, .66), BODY); txt(x, "다음 장은 직접 채울 차례다.", x0, y + 4.3 * U, F(400, .66), MUTE); gutter(); foot(); return; }
    if (p.t === "ch") { const ch = p.ch, bh = 13.6 * U;
      // 장 머리: 하늘 사진 띠(장마다 다른 자리)
      const src = ch.no % 2 ? PH.sky1 : PH.sky2, im = img(src, () => redrawAll()); x.fillStyle = SKY; x.fillRect(0, 0, W, bh);
      if (im) { const iw = im.naturalWidth, sh = iw * bh / W, maxY = im.naturalHeight - sh, sy = maxY * (((ch.no * 37) % 100) / 100) * .8; x.drawImage(im, 0, sy, iw, sh, 0, 0, W, bh); }
      const g = x.createLinearGradient(0, 0, 0, bh); g.addColorStop(0, "rgba(10,50,90,.18)"); g.addColorStop(.6, "rgba(10,50,90,0)"); g.addColorStop(1, "rgba(10,50,90,.22)"); x.fillStyle = g; x.fillRect(0, 0, W, bh);
      txt(x, "CHAPTER", x0, 3.6 * U, F(600, .46), "rgba(255,255,255,.92)", "left", .3);
      x.save(); x.shadowColor = "rgba(8,40,70,.35)"; x.shadowBlur = .8 * U; txt(x, pad2(ch.no), x0 - .2 * U, bh - 1.3 * U, F(500, 6.6, DISP), "#fff", "left", -.03); x.restore();
      let y = bh + 3 * U, fs = 2; while (tw(x, ch.name, F(600, fs, SER)) > x1 - x0 && fs > 1.2) fs -= .08; txt(x, ch.name, x0, y, F(600, fs, SER), INK);
      y += 1.4 * U; txt(x, ch.ok ? `${ch.items.length}가지 칵테일 · 지금 바로 ${ch.ok}가지` : `${ch.items.length}가지 칵테일`, x0, y, F(500, .6), MUTE);
      y += 1.2 * U; x.fillStyle = SKY; x.fillRect(x0, y, x1 - x0, 2); y += .5 * U;
      chList(x, o, ch, x0, x1, y, H - 3.6 * U); gutter(); foot(); return; }
    // ── 칵테일 한 쪽 ──
    const ch = p.ch, it = p.it, idx = ch.items.indexOf(it) + 1;
    head(L || !dual ? "HOME BAR NOTE" : "", L ? "" : `${pad2(ch.no)}  ${ch.name}`);
    const y0 = 4 * U, pw = 9.4 * U, ph = pw * 1.2;
    if (it.photo) { const im = img(it.img, () => redrawFor(it.img)); x.fillStyle = AQUA; x.fillRect(x0, y0, pw, ph); if (im) { const r = Math.max(pw / im.naturalWidth, ph / im.naturalHeight), dw = im.naturalWidth * r, dh = im.naturalHeight * r; x.save(); x.beginPath(); x.rect(x0, y0, pw, ph); x.clip(); x.drawImage(im, x0 + pw / 2 - dw / 2, y0 + ph / 2 - dh / 2, dw, dh); x.restore(); } }
    else { const im = tinted(it.img); if (im) { const r = Math.min(pw / im.width, ph / im.height), dw = im.width * r, dh = im.height * r; x.drawImage(im, x0 + pw / 2 - dw / 2, y0 + ph / 2 - dh / 2, dw, dh); } }
    o.hits.push({ x: x0, y: y0, w: pw, h: ph, act: { t: "oc", id: it.id } });
    const rx = x0 + pw + 1.4 * U, rw = x1 - rx; let ry = y0 + 1 * U;
    txt(x, `Nº ${pad2(ch.no)}.${pad2(idx)}`, rx, ry, F(500, .72, DISP, 1), SKY);
    ry += 2.3 * U; let tf = 1.5; x.font = F(600, tf, SER); let tl = wrap(x, it.ko, rw); if (tl.length > 2) { tf = 1.2; x.font = F(600, tf, SER); tl = clampLines(x, wrap(x, it.ko, rw), 2, rw); }
    tl.forEach((l, k) => { if (k) ry += tf * 1.25 * U; txt(x, l, rx, ry, F(600, tf, SER), INK, "left", -.02); });
    if (it.en) { ry += 1.3 * U; x.font = F(500, .92, DISP, 1); txt(x, fit1(x, it.en, rw), rx, ry, F(500, .92, DISP, 1), BODY); }
    ry += 1.25 * U; mark(x, rx + .17 * U, ry - .19 * U, .17 * U, it.dot); x.font = F(500, .56); const st = fit1(x, it.stl + (it.base ? "  ·  " + it.base : ""), rw - .6 * U); txt(x, st, rx + .6 * U, ry, F(500, .56), BODY);
    ry += 1.5 * U; const dx = .58 * U, dr = .15 * U, mx = x1 - 4 * dx - dr;
    it.taste.forEach(([k, v]) => { txt(x, k, rx, ry, F(500, .54), MUTE); x.fillStyle = RULE; x.fillRect(rx + 1.9 * U, ry - .2 * U, mx - dr - .4 * U - (rx + 1.9 * U), 1);
      for (let n = 0; n < 5; n++) { x.beginPath(); x.arc(mx + n * dx, ry - .2 * U, dr, 0, 7); if (n < v) { x.fillStyle = SKY; x.fill(); } else { x.strokeStyle = rgba(SKY, .4); x.lineWidth = 1; x.stroke(); } } ry += .8 * U; });
    let y = Math.max(y0 + ph, ry - .6 * U) + 1.3 * U; x.fillStyle = SKY; x.fillRect(x0, y, x1 - x0, 1.5); y += 1.9 * U;
    // 아래 정보 칸 크기를 먼저 정하고 남는 자리에 한 줄 평 + 이야기
    const cells = [["향", it.aroma.join(", ")], ["이럴 때", it.occ], ["곁들이면 좋은 것", it.food], ["예상 도수", it.pct == null ? "" : it.pct === 0 ? "무알코올" : `약 ${it.pct}% — ${it.pct >= 25 ? "꽤 세다" : it.pct >= 15 ? "와인보다 센 편" : it.pct >= 8 ? "와인 정도" : "맥주 정도로 가볍다"}`]].filter(c => c[1]);
    const colW = (x1 - x0 - 1.4 * U) / 2; x.font = F(400, .64); const cl = cells.map(([, v]) => clampLines(x, wrap(x, v, colW), 2, colW));
    const rowsH = []; for (let r = 0; r < Math.ceil(cells.length / 2); r++) rowsH.push(.95 * U + Math.max(...[cl[r * 2], cl[r * 2 + 1]].filter(Boolean).map(a => a.length)) * 1 * U + .55 * U);
    const infoH = rowsH.reduce((a, b) => a + b, 0) + .9 * U, bottom = H - 3.7 * U;
    if (it.mood) { x.font = F(500, .82, SER); txt(x, fit1(x, it.mood, x1 - x0), x0, y, F(500, .82, SER), INK); y += 1.6 * U; }
    const storyH = bottom - infoH - y + .3 * U;
    if (it.desc && storyH > 1.2 * U) { const fs = .7, lh = fs * 1.85 * U, maxL = Math.floor(storyH / lh) + 1; x.font = F(400, fs); const lines = clampLines(x, wrap(x, it.desc, x1 - x0), Math.max(1, maxL), x1 - x0);
      lines.forEach((l, k) => txt(x, l, x0, y + k * lh, F(400, fs), BODY)); }
    // 정보 칸: 옅은 하늘색 바탕
    let iy = bottom - infoH + .6 * U; rr(x, x0 - .6 * U, iy - .2 * U, x1 - x0 + 1.2 * U, infoH - .2 * U, .4 * U); x.fillStyle = AQUA; x.fill(); iy += 1.4 * U;
    cells.forEach(([k], n) => { const c = n % 2, r = n >> 1, X = x0 + c * (colW + 1.4 * U), Y = iy + rowsH.slice(0, r).reduce((a, b) => a + b, 0);
      txt(x, k, X, Y, F(700, .5), SKY, "left", .08); cl[n].forEach((l, j) => txt(x, l, X, Y + 1.1 * U + j * 1 * U, F(400, .64), INK)); });
    gutter(); foot(); }
  // 작은 구름 무늬
  function cloud(x, X, Y, s, col) { x.fillStyle = col; x.beginPath(); [[-1.1, .25, .55], [-.45, -.1, .75], [.35, -.2, .85], [1.05, .2, .55]].forEach(([a, b, r]) => { x.moveTo(X + a * s + r * s, Y + b * s); x.arc(X + a * s, Y + b * s, r * s, 0, 7); }); x.rect(X - 1.1 * s, Y + .2 * s, 2.15 * s, .55 * s); x.fill("nonzero"); }
  // 만들 수 있는 정도: ● 바로 / ◐ 간단 재료만 / ○ 주요 재료 필요
  function mark(x, X, Y, r, k) { const c = k === "d-no" ? MUTE : SKY; x.lineWidth = 1.2; x.strokeStyle = c; x.fillStyle = c; x.beginPath(); x.arc(X, Y, r, 0, 7);
    if (k === "d-ok") x.fill(); else { x.stroke(); if (k === "d-ez") { x.beginPath(); x.arc(X, Y, r, Math.PI / 2, Math.PI * 1.5); x.closePath(); x.fill(); } } }
  // 그림의 짙은 원 배경을 바다색으로 바꾼 사본
  const TINT = new Map();
  function tinted(src) { const t = TINT.get(src); if (t) return t; const im = img(src, () => redrawFor(src)); if (!im) return null;
    const c = document.createElement("canvas"); c.width = im.naturalWidth; c.height = im.naturalHeight; const g = c.getContext("2d"); g.drawImage(im, 0, 0);
    try { const d = g.getImageData(0, 0, c.width, c.height), a = d.data, tr = [20 - 26, 84 - 35, 138 - 35];
      for (let k = 0; k < a.length; k += 4) { if (!a[k + 3]) continue; const l = a[k] * .299 + a[k + 1] * .587 + a[k + 2] * .114, w = Math.max(0, Math.min(1, (140 - l) / 107)); if (!w) continue;
        a[k] = Math.min(255, Math.max(0, a[k] + tr[0] * w)); a[k + 1] = Math.min(255, a[k + 1] + tr[1] * w); a[k + 2] = Math.min(255, a[k + 2] + tr[2] * w); }
      g.putImageData(d, 0, 0); } catch (e) {}
    TINT.set(src, c); return c; }
  // 장 첫 쪽의 칵테일 목록: 한 줄로 들어가면 한 단, 아니면 두 단. 이름은 자르지 않고 두 줄까지 접는다
  function chList(x, o, ch, x0, x1, y0, y1) { const its = ch.items, gap = 1.4 * U, avH = y1 - y0;
    const plan = (fs, cols) => { const cw = cols === 1 ? x1 - x0 : (x1 - x0 - gap) / 2; x.font = F(500, .7, DISP); const pnW = x.measureText("000").width;
      x.font = F(400, fs); const tw2 = cw - .6 * U - pnW - .7 * U; let cut = false;
      const rows = its.map(it => { const all = wrap(x, it.ko, tw2); if (all.length > 2) cut = true; const ls = clampLines(x, all, 2, tw2); return { it, ls, h: fs * U + (ls.length - 1) * 1.25 * fs * U + 1 * U }; });
      if (cols === 1) return { cw, cut, colsR: [rows], ok: rows.reduce((a, r) => a + r.h, 0) <= avH && rows.every(r => r.ls.length === 1) };
      const k = Math.ceil(rows.length / 2), A = rows.slice(0, k), B = rows.slice(k), hA = A.reduce((a, r) => a + r.h, 0), hB = B.reduce((a, r) => a + r.h, 0); return { cw, cut, colsR: [A, B], ok: Math.max(hA, hB) <= avH }; };
    let pl = null; for (const fs of [.72, .68, .64, .6, .56]) { for (const c of [1, 2]) { const t = plan(fs, c); if (t.ok && !t.cut) { pl = { ...t, fs }; break; } } if (pl) break; }
    if (!pl) pl = { ...plan(.56, 2), fs: .56 };
    const fs = pl.fs; pl.colsR.forEach((rows, c) => { const X0 = x0 + c * (pl.cw + gap), X1 = X0 + pl.cw; let yt = y0;
      rows.forEach(r => { if (yt + r.h > y1 + .3 * U) return; const b = yt + .55 * U + fs * U; mark(x, X0 + .14 * U, b - .3 * fs * U - .02 * U, .12 * U, r.it.dot);
        r.ls.forEach((l, j) => txt(x, l, X0 + .6 * U, b + j * 1.25 * fs * U, F(400, fs), INK)); txt(x, String(pno(r.it.page)), X1, b, F(500, .7, DISP), MUTE, "right");
        x.fillStyle = RULE; x.fillRect(X0, yt + r.h - .05 * U, pl.cw, 1); o.hits.push({ x: X0, y: yt, w: pl.cw, h: r.h, act: { t: "go", page: r.it.page } }); yt += r.h; }); }); }
  // 면지: 앞은 구름 위 하늘, 뒤는 나무 위 하늘
  function drawEnd(o, x, p) { const src = p.back ? PH.sky1 : PH.sky2, im = img(src, () => { if (o.cv.width) { drawPage(o); if (!p.back) coverBack(); } });
    x.fillStyle = "#2f7cc4"; x.fillRect(0, 0, W, H);
    if (im) { const r = Math.max(W / im.naturalWidth, H / im.naturalHeight), dw = im.naturalWidth * r, dh = im.naturalHeight * r; x.drawImage(im, (W - dw) / 2, H - dh, dw, dh); }
    const cx = W / 2, cy = H * .42, lt = "rgba(255,255,255,.9)";
    x.save(); x.shadowColor = "rgba(10,40,80,.3)"; x.shadowBlur = .6 * U;
    if (p.back) txt(x, "Cheers.", cx, cy, F(500, 2, DISP, 1), lt, "center");
    else { txt(x, "Ex libris", cx, cy - .6 * U, F(500, 1.5, DISP, 1), lt, "center"); x.fillStyle = lt; x.fillRect(cx - .9 * U, cy + .8 * U, 1.8 * U, 1); txt(x, "HOME BAR NOTE", cx, cy + 2.4 * U, F(600, .44), lt, "center", .4); }
    x.restore(); }
  function redrawFor(src) { for (const o of cache.values()) { const p = P[o.i]; if (p && p.it && p.it.img === src) { drawPage(o); if (GL.tex && (GL.srcF === o.cv || GL.srcB === o.cv)) GL.upload(o.cv, GL.srcB === o.cv); } } }
  // ── 크기 ──
  function size() { const r = el.stage.getBoundingClientRect(), mob = r.width < 760; dual = !mob; DPR = Math.min(devicePixelRatio || 1, matchMedia("(pointer:coarse)").matches ? 1.5 : 2);   // 휴대폰(폴드 펼침 포함)은 1.5배까지
    const top = mob ? 60 : 76, bot = mob ? 64 : 72, ah = Math.max(300, r.height - top - bot - (mob ? 10 : 30)), aw = r.width - (mob ? 26 : 120);
    W = Math.floor(Math.min(dual ? aw / 2 : aw, ah * .7)); H = Math.floor(W / .7); U = W / 25;
    el.bk.style.width = (dual ? W * 2 : W) + "px"; el.bk.style.height = H + "px"; el.bk.style.fontSize = U + "px";
    const mt = top + Math.max(0, (r.height - top - bot - H) / 2); el.bk.style.marginTop = mt + "px"; el.bk.classList.toggle("single", !dual);
    el.stage.style.perspectiveOrigin = `${(r.width / 2).toFixed(0)}px ${(mt + H / 2).toFixed(0)}px`; el.bk.style.transformOrigin = dual ? "75% 50%" : "50% 50%";
    el.bk.style.setProperty("--ct", Math.max(5, Math.round(W * .022)) + "px"); TH = Math.round(W * .15);
    for (const o of [el.cover, el.tome]) { o.style.left = (dual ? W : 0) + "px"; o.style.width = W + "px"; o.style.height = H + "px"; }
    GL.size(); if (P.length || coverA != null) setCover(coverA); }
  const spreadOf = i => dual ? Math.floor(i / 2) : i;
  const last = () => dual ? Math.floor((P.length - 1) / 2) : P.length - 1;
  // 쪽 칸마다 화면용 캔버스를 하나씩 두고 그림만 옮겨 그린다(요소를 갈아 끼우면 일부 기기에서 한 프레임 검게 번쩍인다)
  function blit(box) { const o = box._pg, d = box._cv; if (!o || !d) return; if (d.width !== o.cv.width || d.height !== o.cv.height) { d.width = o.cv.width; d.height = o.cv.height; }
    const x = d.getContext("2d"); x.clearRect(0, 0, d.width, d.height); if (o.cv.width) x.drawImage(o.cv, 0, 0); }
  const put = (box, i, side) => { const o = pageCv(i, side); if (!box._cv) { const d = document.createElement("canvas"); d.className = "pgc"; box.textContent = ""; box.appendChild(d); box._cv = d; }
    if (box._pg === o && box._drawn === o.ver) return; box._pg = o; box._drawn = o.ver; blit(box); };
  const syncBoxes = o => { for (const b of [el.L, el.R]) if (b && b._pg === o) { b._drawn = o.ver; blit(b); } };
  function show() { const closed = pos < 0, s = Math.max(0, pos);
    if (dual) { put(el.L, s * 2, "L"); put(el.R, s * 2 + 1, "R"); } else put(el.R, s, "R");
    el.bk.classList.toggle("closed", closed); setCover(closed ? 0 : 180); hud(); }
  function curCh() { return pos < 0 ? null : chOf(dual ? pos * 2 + 1 : pos); }
  function hud() { if (pos < 0) { el.chap.textContent = "표지"; el.pg.textContent = "표지를 넘겨 펼친다"; el.prev.disabled = true; el.next.disabled = false; return; }
    const a = dual ? [pos * 2, pos * 2 + 1].filter(i => P[i] && P[i].t !== "end").map(pno) : [pno(pos)];
    el.pg.textContent = a.length ? `${a.join("–")} / ${pno(P.length - 1)}쪽` : ""; const ch = curCh(), cur = P[dual ? pos * 2 + 1 : pos];
    el.chap.textContent = ch ? ch.name : cur && cur.t === "toc" ? "목차" : ""; el.prev.disabled = false; el.next.disabled = pos >= last(); }
  // ── 표지(두께 있는 판, CSS 3D) ──
  // 닫힌 책은 비스듬히 놓인 두께 있는 책으로, 표지를 넘길수록 똑바로 펴진다
  let TH = 30;
  function setCover(a) { coverA = a; const e = a / 180, cv = el.cover;
    cv.style.display = a >= 179.5 ? "none" : "block"; cv.style.transform = `rotateY(${-a}deg)`;
    const t0 = Math.max(0, 1 - e * 1.9), t = .5 - .5 * Math.cos(Math.PI * t0), tx = dual ? -25 * (1 - Math.min(1, e * 1.15)) : 0;
    el.bk.style.transform = t > .001 ? `translateX(${tx.toFixed(2)}%) rotateX(${(dual ? 13 : 9) * t}deg) rotateY(${(dual ? -15 : -11) * t}deg) rotateZ(${(dual ? 1 : .6) * t}deg) scale(${(1 - (dual ? .04 : .06) * t).toFixed(4)})` : `translateX(${tx.toFixed(2)}%)`;
    el.bk.style.setProperty("--tw", (TH * t).toFixed(1) + "px"); el.bk.style.setProperty("--k", (1 - t).toFixed(4)); el.bk.classList.toggle("tilt", t > .001); el.bk.classList.toggle("flat", a >= 179.5);
    if (dual) { el.L.style.visibility = a >= 179.5 ? "visible" : "hidden"; const lo = Math.max(0, Math.min(1, (a - 80) / 70)); el.blkL.style.opacity = lo.toFixed(2); el.caseL.style.opacity = lo.toFixed(2); }
    else el.cover.style.opacity = a > 100 ? Math.max(0, 1 - (a - 100) / 70).toFixed(2) : 1;
    el.castL.style.opacity = (Math.sin(Math.PI * e) * .7).toFixed(2); }
  function coverTo(a, ms) { return new Promise(res => { const a0 = coverA; if (RM() || !ms) { setCover(a); return res(); } const t0 = performance.now();
    const f = now => { const p = Math.min(1, (now - t0) / ms), e = p < .5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2; setCover(a0 + (a - a0) * e); if (p < 1) requestAnimationFrame(f); else res(); }; requestAnimationFrame(f); }); }
  function coverBack() { const b = el.cover.querySelector(".cv-b"); if (!b || !dual) return; const o = pageCv(0, "L"), c = document.createElement("canvas"); c.width = o.cv.width; c.height = o.cv.height; c.getContext("2d").drawImage(o.cv, 0, 0); c.className = "pgc"; b.textContent = ""; b.appendChild(c); }
  function preOpen() { pos = 0; el.bk.classList.remove("closed"); if (dual) { put(el.L, 0, "L"); put(el.R, 1, "R"); } else put(el.R, 0, "R"); coverBack(); }
  async function openCover() { if (busy) return; busy = true; preOpen(); await coverTo(180, 1300); busy = false; show(); }
  async function closeCover() { if (busy) return; busy = true; coverBack(); el.cover.style.display = "block"; await coverTo(0, 1100); pos = -1; busy = false; show(); }
  // ── WebGL: 넘어가는 장 ──
  const GL = (() => { let cv, gl, prog, buf, ibuf, tF, tB, nIdx = 0, NX = 0, NY = 0, MX = 0, MY = 0, ok = false, idle = true; const o = { tex: false };
    const VS = `attribute vec3 p; attribute vec2 uv; attribute float sh; uniform vec2 vp; uniform vec2 org; uniform float per; varying vec2 vuv; varying float vsh; varying float vz;
      void main(){ float s = per/(per - p.z); vec2 q = org + (p.xy - org)*s; vec2 c = (q + vec2(${0}.0)) / vp * 2.0 - 1.0; gl_Position = vec4(c.x, -c.y, -p.z/4000.0, 1.0); vuv = uv; vsh = sh; vz = p.z; }`;
    const FS = `precision mediump float; uniform sampler2D tf; uniform sampler2D tb; uniform float faux; varying vec2 vuv; varying float vsh; varying float vz;
      void main(){ vec4 c; float sh; if (gl_FrontFacing) { c = texture2D(tf, vuv); sh = vsh; } else { c = texture2D(tb, vec2(1.0 - vuv.x, vuv.y)); sh = -vsh; }
        float lit = 1.0 - (1.0 - abs(sh)) * .2; c.rgb *= clamp(lit, .8, 1.0); gl_FragColor = vec4(c.rgb * c.a, c.a); }`;
    o.init = canvas => { cv = canvas; gl = cv.getContext("webgl", { alpha: true, premultipliedAlpha: true, antialias: true }); if (!gl) return false;
      const sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(x)); return x; };
      prog = gl.createProgram(); gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(prog); gl.useProgram(prog);
      buf = gl.createBuffer(); ibuf = gl.createBuffer(); tF = gl.createTexture(); tB = gl.createTexture(); [tF, tB].forEach(t => { gl.bindTexture(gl.TEXTURE_2D, t); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); });
      gl.uniform1i(gl.getUniformLocation(prog, "tf"), 0); gl.uniform1i(gl.getUniformLocation(prog, "tb"), 1); ok = true; return true; };
    o.size = () => { if (!ok) return; MX = Math.round(W * .45); MY = Math.round(H * .2); const cw = (dual ? 2 * W : W) + 2 * MX, ch = H + 2 * MY;
      cv.style.left = -MX + "px"; cv.style.top = -MY + "px"; cv.style.width = cw + "px"; cv.style.height = ch + "px"; const pw = Math.round(cw * DPR), ph = Math.round(ch * DPR); if (cv.width !== pw || cv.height !== ph) { cv.width = pw; cv.height = ph; }
      NX = COARSE() ? 22 : 34; NY = COARSE() ? 16 : 24; const idx = []; for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { const a = j * (NX + 1) + i, b = a + NX + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); }
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibuf); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(idx), gl.STATIC_DRAW); nIdx = idx.length; };
    o.upload = (c, back) => { if (!ok) return; gl.activeTexture(back ? gl.TEXTURE1 : gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, back ? tB : tF); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c); if (back) o.srcB = c; else o.srcF = c; o.tex = true; };
    o.begin = () => { if (!ok) return; idle = false; gl.viewport(0, 0, cv.width, cv.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL);
      gl.uniform2f(gl.getUniformLocation(prog, "vp"), cv.width / DPR, cv.height / DPR); gl.uniform2f(gl.getUniformLocation(prog, "org"), MX + (dual ? W : W / 2), MY + H / 2); gl.uniform1f(gl.getUniformLocation(prog, "per"), 2800); };
    // 장 하나 그리기: left = 이 장의 왼쪽 끝(.bk 좌표), G/T/R/mir = 말림
    o.leaf = (left, G, T, R, mir, texF, texB) => { if (!ok) return; if (texF) { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, texF); } if (texB) { gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, texB); }
      const g = geo(G, T, R, mir), N = (NX + 1) * (NY + 1), a = new Float32Array(N * 6); let k = 0;
      for (let j = 0; j <= NY; j++) for (let i = 0; i <= NX; i++) { const x = i / NX * W, y = j / NY * H, r = g(x, y); a[k++] = r[0] + left + MX; a[k++] = r[1] + MY; a[k++] = r[2]; a[k++] = i / NX; a[k++] = j / NY; a[k++] = r[3]; }
      gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, a, gl.DYNAMIC_DRAW);
      const L = n => gl.getAttribLocation(prog, n), st = 24; gl.enableVertexAttribArray(L("p")); gl.vertexAttribPointer(L("p"), 3, gl.FLOAT, false, st, 0); gl.enableVertexAttribArray(L("uv")); gl.vertexAttribPointer(L("uv"), 2, gl.FLOAT, false, st, 12); gl.enableVertexAttribArray(L("sh")); gl.vertexAttribPointer(L("sh"), 1, gl.FLOAT, false, st, 20);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibuf); gl.drawElements(gl.TRIANGLES, nIdx, gl.UNSIGNED_SHORT, 0); };
    o.end = () => { if (!ok || idle) return; idle = true; gl.viewport(0, 0, cv.width, cv.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); };
    o.newTex = c => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c); return t; };
    o.del = t => t && gl.deleteTexture(t); o.T = () => [tF, tB];
    Object.defineProperty(o, "ok", { get: () => ok }); return o; })();
  // 원통 말림 기하: 가상 좌표(제본선 x=0) → 실제 좌표 [x, y, z, 밝기(+앞 -뒤 기울기)]
  function geo(G, T, R, mir) {
    const lim = S => { const r = Math.hypot(G[0] - S[0], G[1] - S[1]), d = Math.hypot(T[0] - S[0], T[1] - S[1]); if (d > r) T = [S[0] + (T[0] - S[0]) * r / d, S[1] + (T[1] - S[1]) * r / d]; };
    lim([0, G[1] < H * .5 ? 0 : H]); lim([0, G[1] < H * .5 ? H : 0]);
    const dx = G[0] - T[0], dy = G[1] - T[1], L = Math.hypot(dx, dy);
    if (L < .5) return (x, y) => [x, y, 0, 1];
    const v = [dx / L, dy / L], dG = (L + Math.PI * R) / 2, F = [G[0] - v[0] * dG, G[1] - v[1] * dG], pR = Math.PI * R;
    return (xr, y) => { const x = mir ? W - xr : xr, qx = x - F[0], qy = y - F[1], s = qx * v[0] + qy * v[1], t = qx * -v[1] + qy * v[0];
      let ss, z, c; if (s <= 0) { ss = s; z = 0; c = 1; } else if (s < pR && R > .01) { const ph = s / R; ss = R * Math.sin(ph); z = R * (1 - Math.cos(ph)); c = Math.cos(ph); } else { ss = pR - s; z = 2 * R; c = -1; }
      const X = F[0] + t * -v[1] + ss * v[0], Y = F[1] + t * v[0] + ss * v[1]; return [mir ? W - X : X, Y, z, c]; }; }
  // ── 한 장 넘기기 ──
  const Rmax = () => W * .11;
  const pathT = (G, e) => [W - 2 * W * e, G[1] + (H * .5 - G[1]) * .22 * Math.sin(Math.PI * e)];
  // 말린 반지름: 내려앉는 쪽(end)에 가까워지면 미리 천천히 펴서, 다 펴진 뒤 제본선 쪽 음영이 한꺼번에 사라지지 않게 한다
  const sm01 = t => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };
  const radAt = (e, end) => { const base = Rmax() * Math.pow(Math.sin(Math.PI * Math.max(0, Math.min(1, e))), .75);
    const tap = end === 1 ? 1 - sm01((e - .5) / .42) : end === 0 ? 1 - sm01((.5 - e) / .42) : 1; return base * tap; };
  // 넘길 장 준비: 가만히 있는 쪽은 미리 바꾸고, 앞·뒷면 그림을 GL에 올린다
  function prep(to) { unsettle(); const dir = to > pos ? 1 : -1; let f, b, left = dual && dir > 0 ? W : 0, mir = dual && dir < 0, rev = false;
    if (dual) { if (dir > 0) { f = pageCv(pos * 2 + 1, "R"); b = pageCv(to * 2, "L"); put(el.R, to * 2 + 1, "R"); } else { f = pageCv(pos * 2, "L"); b = pageCv(to * 2 + 1, "R"); put(el.L, to * 2, "L"); } }
    else { const bl = blankCv(); if (dir > 0) { f = pageCv(pos, "R"); b = { cv: bl }; put(el.R, to, "R"); } else { f = pageCv(to, "R"); b = { cv: bl }; rev = true; } }
    GL.upload(f.cv, false); GL.upload(b.cv, true); return { dir, left, mir, rev, to, cast: castFor(left) }; }
  let blankC = null; function blankCv() { if (blankC && blankC.width === Math.round(W * DPR)) return blankC; const c = document.createElement("canvas"); c.width = Math.round(W * DPR); c.height = Math.round(H * DPR); const x = c.getContext("2d"); x.fillStyle = PAPER; x.fillRect(0, 0, c.width, c.height); x.fillStyle = x.createPattern(paper(), "repeat"); x.fillRect(0, 0, c.width, c.height); return (blankC = c); }
  function castFor(left) { const cc = el.lcast; cc.style.cssText = `left:${left}px;width:${W}px;height:${H}px;display:block`; return cc.firstChild; }
  function drawLeaf(lf, G, T, R) { GL.begin(); GL.leaf(lf.left, G, T, R, lf.mir); lf.T = T; lf.R = R;
    // 드러난 다음 쪽에 지는 그림자 (CSS 한 장)
    const dx = G[0] - T[0], dy = G[1] - T[1], L = Math.hypot(dx, dy), cg = lf.cast;
    if (L >= .5) { const v = [dx / L, dy / L], dG = (L + Math.PI * R) / 2, Fv = [G[0] - v[0] * dG, G[1] - v[1] * dG], vr = [lf.mir ? -v[0] : v[0], v[1]], Fx = lf.mir ? W - Fv[0] : Fv[0];
      const k = Math.min(1, L / (W * .25)) * Math.min(1, (T[0] + W) / (W * .5)); cg.style.cssText = `left:${Fx}px;top:${Fv[1] - 3000}px;transform:rotate(${Math.atan2(vr[1], vr[0]) * 180 / Math.PI}deg);opacity:${Math.max(0, k).toFixed(3)};background:linear-gradient(90deg,rgba(0,0,0,.24),rgba(0,0,0,.07) ${(R * 1.2 + 8) | 0}px,transparent ${(R * 1.2 + 50) | 0}px)`; }
    else cg.style.opacity = 0;
    const prog = Math.max(0, Math.min(1, (G[0] - T[0]) / (2 * G[0] || 1))); 
    // 제본선 쪽 그늘: 드러나는 쪽은 처음에, 덮이는 쪽은 끝 무렵에 옅게. 양 끝에서 0으로 이어져 갑자기 바뀌지 않는다
    const sn = Math.sin(Math.PI * prog), ap = .5 * sn * prog * prog, rv = .45 * sn * (1 - prog) * (1 - prog), [cA, cR] = lf.dir > 0 ? [el.castL, el.castR] : [el.castR, el.castL];
    cA.style.opacity = dual ? ap.toFixed(3) : 0; cR.style.opacity = rv.toFixed(3);
    if (!dual) el.gl.style.opacity = prog > .6 ? Math.max(0, 1 - (prog - .6) / .35).toFixed(3) : 1; }
  function run(lf, G, e0, e1, ms) { return new Promise(res => { if (RM()) { drawLeaf(lf, G, pathT(G, e1), radAt(e1, e1)); return res(); } const t0 = performance.now();
    const f = now => { const p = Math.min(1, (now - t0) / ms), k = .5 - .5 * Math.cos(Math.PI * p), e = e0 + (e1 - e0) * k; drawLeaf(lf, G, pathT(G, e), radAt(e, e1)); if (p < 1) requestAnimationFrame(f); else res(); }; requestAnimationFrame(f); }); }
  // 다 넘어간 장(WebGL 그림)을 바로 지우지 않고, 아래에 새 쪽을 깔아 둔 채 천천히 걷어 낸다
  let fadeTok = 0;
  function settle() { const tok = ++fadeTok, t0 = performance.now(), ms = 260, o0 = parseFloat(el.gl.style.opacity || "1") || 0;
    const f = now => { if (tok !== fadeTok) return; const p = Math.min(1, (now - t0) / ms), k = p * p * (3 - 2 * p);
      el.gl.style.opacity = (o0 * (1 - k)).toFixed(3); el.lcast.style.opacity = (1 - k).toFixed(3);
      if (p < 1) requestAnimationFrame(f); else { GL.end(); el.gl.style.opacity = 1; el.lcast.style.display = "none"; el.lcast.style.opacity = 1; } };
    requestAnimationFrame(f); }
  function unsettle() { fadeTok++; el.gl.style.opacity = 1; el.lcast.style.opacity = 1; }
  function land(to) { el.castL.style.opacity = 0; el.castR.style.opacity = 0; pos = to; show(); settle(); }
  const defG = () => [W, H * .94];
  // ── 여러 장: '파라락' (가운데 장은 인쇄된 종이처럼만) ──
  let fauxC = null; function fauxCv() { if (fauxC && fauxC.width === Math.round(W * DPR)) return fauxC; const c = document.createElement("canvas"); c.width = Math.round(W * DPR); c.height = Math.round(H * DPR); const x = c.getContext("2d"); x.scale(DPR, DPR);
    x.fillStyle = PAPER; x.fillRect(0, 0, W, H); x.fillStyle = x.createPattern(paper(), "repeat"); x.fillRect(0, 0, W, H); x.fillStyle = "rgba(20,84,138,.35)"; x.beginPath(); x.arc(2.6 * U + 4.7 * U, 4 * U + 6.3 * U, 4.6 * U, 0, 7); x.fill(); x.fillStyle = "rgba(23,23,23,.1)";
    for (let y = 17 * U; y < H - 4 * U; y += 1.3 * U) { const w = (W - 5.6 * U) * (.55 + .45 * Math.abs(Math.sin(y * 7.3))); x.fillRect(2.8 * U, y, w, .26 * U); } return (fauxC = c); }
  async function riffle(to) { unsettle(); const dir = to > pos ? 1 : -1, n = Math.min(12, Math.max(5, Math.abs(to - pos))), left = dual && dir > 0 ? W : 0, mir = dual && dir < 0, rev = !dual && dir < 0;
    let first, lastB; if (dual) { if (dir > 0) { first = pageCv(pos * 2 + 1, "R").cv; lastB = pageCv(to * 2, "L").cv; put(el.R, to * 2 + 1, "R"); } else { first = pageCv(pos * 2, "L").cv; lastB = pageCv(to * 2 + 1, "R").cv; put(el.L, to * 2, "L"); } }
    else { first = dir > 0 ? pageCv(pos, "R").cv : pageCv(to, "R").cv; lastB = blankCv(); if (dir > 0) put(el.R, to, "R"); }
    const tFirst = GL.newTex(first), tLast = GL.newTex(lastB), tFaux = GL.newTex(fauxCv()), gap = 46, dur = 470, t0 = performance.now(), G = [W, H * .9];
    await new Promise(res => { const f = now => { GL.begin(); let done = true, mid = 0;
      for (let i = 0; i < n; i++) { const p = Math.max(0, Math.min(1, (now - t0 - i * gap) / dur)); if (p < 1) done = false; if (p <= 0 && !rev && i > 0) continue;
        const k = .5 - .5 * Math.cos(Math.PI * p), e = rev ? 1 - k : k; mid += Math.sin(Math.PI * e);
        const fi = rev ? (i === n - 1 ? tFirst : tFaux) : (i === 0 ? tFirst : tFaux), bi = (!rev && i === n - 1) ? tLast : tFaux;
        if (rev && p <= 0) continue; GL.leaf(left, G, pathT(G, e), radAt(e, rev ? 0 : 1) * .7, mir, fi, bi); }
      (dir > 0 ? el.castL : el.castR).style.opacity = dual ? Math.min(.3, mid * .1).toFixed(2) : 0;
      if (!done) requestAnimationFrame(f); else res(); }; f(performance.now()); });
    [tFirst, tLast, tFaux].forEach(GL.del); const [a, b] = GL.T(); /* 기본 텍스처 묶음 되돌리기 */ el.castL.style.opacity = 0; el.castR.style.opacity = 0; }
  async function flipTo(to, G) { if (pos < 0) { if (to >= 0) await openCover(); if (to <= 0) return; }
    to = Math.max(0, Math.min(last(), to)); if (busy || to === pos) return; busy = true;
    if (!GL.ok) { pos = to; show(); busy = false; return; }
    if (Math.abs(to - pos) > 1 && !RM()) { await riffle(to); pos = to; show(); settle(); busy = false; return; }
    const lf = prep(to), g = G || defG(); { const e0 = lf.rev ? 1 : 0; drawLeaf(lf, g, pathT(g, e0), radAt(e0)); } if (lf.rev) await run(lf, g, 1, 0, 1050); else await run(lf, g, 0, 1, 1050); land(to); busy = false; }
  // ── 손으로 넘기기: 잡은 높이로 접히는 방향이 정해진다 ──
  const grabY = y => y < H * .2 ? 0 : y > H * .8 ? H : y;
  function vpt(e, dir) { const r = el.bk.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top; if (!dual) return [x, y]; return dir > 0 ? [x - W, y] : [W - x, y]; }
  function down(e) { if (busy || e.button > 0 || !P.length) return; const r = el.bk.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
    if (pos < 0) { drag = { cover: true, x0: e.clientX, a0: coverA }; dragged = false; return; }
    let dir = 0; if (dual) { if (x > r.width - W * .3 && pos < last()) dir = 1; else if (x < W * .3) dir = -1; } else { if (x > W * .65 && pos < last()) dir = 1; else if (x < W * .25) dir = -1; }
    drag = { x0: e.clientX, y0: e.clientY, dir, y }; dragged = false; }
  let raf = 0, pend = null;
  function move(e) { if (!drag) return;
    if (drag.cover) { const dx = e.clientX - drag.x0; if (Math.abs(dx) > 6) dragged = true; if (dragged) { busy = true; if (pos < 0) preOpen(); setCover(Math.max(0, Math.min(180, drag.a0 - dx / (W * (dual ? 1.6 : 1.2)) * 180))); } return; }
    const dx = e.clientX - drag.x0, dy = e.clientY - drag.y0;
    if (!drag.lf) { if (Math.hypot(dx, dy) < 8) return; let dir = drag.dir;
      if (!dir) { if (dual || Math.abs(dx) < Math.abs(dy)) { drag = null; return; } dir = dx < 0 ? 1 : -1; }
      if ((dir > 0 && pos >= last()) || (dir < 0 && pos <= 0) || (dir > 0 && dx > 4) || (dir < 0 && dx < -4)) { if (dir < 0 && pos === 0 && dx > 4) { coverBack(); drag = { cover: true, x0: e.clientX, a0: 180 }; } else drag = null; return; }
      if (!GL.ok) { drag = null; return; }
      busy = true; dragged = true; drag.dir = dir; drag.to = pos + dir; drag.lf = prep(drag.to); drag.G = [W, grabY(drag.y)]; if (drag.lf.rev) drawLeaf(drag.lf, drag.G, pathT(drag.G, 1), radAt(1)); else drawLeaf(drag.lf, drag.G, vpt(e, dir), Rmax() * .1); }
    // 포인터 이벤트는 몰아서 한 프레임에 한 번만 그린다
    pend = e; if (!raf) raf = requestAnimationFrame(() => { raf = 0; const ev = pend; if (!drag || !drag.lf) return; const lf = drag.lf, G = drag.G, ddx = ev.clientX - drag.x0;
      if (lf.rev) { const e2 = Math.max(0, Math.min(1, 1 - ddx / (W * 1.2))); drawLeaf(lf, G, pathT(G, e2), radAt(e2)); drag.e = e2; return; }
      const T = vpt(ev, drag.dir), e2 = Math.max(0, Math.min(1, (G[0] - T[0]) / (2 * W))); drawLeaf(lf, G, T, Rmax() * Math.min(1, Math.pow(Math.sin(Math.PI * Math.max(.02, e2)), .6))); drag.e = e2;
      const now = performance.now(); if (drag.lt) { const dt = now - drag.lt; if (dt > 0) drag.vx = drag.vx * .5 + .5 * (ev.clientX - drag.lx) / dt; } drag.lx = ev.clientX; drag.lt = now; }); }
  async function up() { const g = drag; drag = null; if (!g) return; cancelAnimationFrame(raf); raf = 0;
    if (g.cover) { if (!dragged) return; const open = coverA > 70; await coverTo(open ? 180 : 0, 600); pos = open ? 0 : -1; busy = false; show(); setTimeout(() => (dragged = false), 0); return; }
    if (!g.lf) return; const lf = g.lf, G = g.G, e = g.e || 0;
    if (lf.rev) { if (e < .7) { await run(lf, G, e, 0, 420); land(g.to); } else { await run(lf, G, e, 1, 300); land(pos); } }
    else { const fast = (g.dir > 0 ? -(g.vx || 0) : (g.vx || 0)) > .45, done = e > (dual ? .28 : .2) || fast, T0 = lf.T || G, R0 = lf.R || 0, t0 = performance.now(), ms = done ? 520 : 360;
      await new Promise(res => { const f = now => { const p = Math.min(1, (now - t0) / ms), k = .5 - .5 * Math.cos(Math.PI * p), tgt = done ? pathT(G, 1) : G;
        drawLeaf(lf, G, [T0[0] + (tgt[0] - T0[0]) * k, T0[1] + (tgt[1] - T0[1]) * k], R0 * (1 - k)); if (p < 1) requestAnimationFrame(f); else res(); }; requestAnimationFrame(f); });
      land(done ? g.to : pos); }
    busy = false; setTimeout(() => (dragged = false), 0); }
  // ── 누르기: 쪽 안의 단추(사진·목차 줄·'목차' 표시) 또는 가장자리 넘기기 ──
  function hitAt(e) { const r = el.bk.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top; let box = null, lx = x;
    if (dual) { if (x < W) box = el.L; else { box = el.R; lx = x - W; } } else box = el.R; const o = box && box._pg; if (!o) return null;
    const h = o.hits.find(h => lx >= h.x && lx <= h.x + h.w && y >= h.y && y <= h.y + h.h); return h ? { ...h.act, cx: e.clientX, cy: e.clientY } : null; }
  function click(e) { const r = el.bk.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
    if (pos < 0) { openCover(); return; } if (busy) return;
    const h = hitAt(e); if (h) { if (h.t === "oc") ctx.open(h.id); else if (h.t === "go") goPage(h.page); else if (h.t === "menu") menu(h.cx, h.cy, h.i); return; }
    if (dual) { if (x > r.width - W * .22) return flipTo(pos + 1, [W, grabY(y)]); if (x < W * .22) return flipTo(pos - 1, [W, grabY(y)]); }
    else { if (x > W * .78) return flipTo(pos + 1, [W, grabY(y)]); if (x < W * .18) return flipTo(pos - 1, [W, grabY(y)]); } }
  // 목차 메뉴: 맨 앞 목차 / 지금 장의 첫 쪽
  // 목차 메뉴: 맨 앞 목차 + 지금 펼친 쪽들이 속한 장의 첫 쪽(이미 펼쳐져 있는 장 첫 쪽은 빼고)
  // 목차 메뉴: 빠른 이동(처음 목차 · 이 장) + 책 전체 목차(장을 펼치면 칵테일까지 바로 간다)
  function menu(cx, cy, at) { const m = el.menu, sr = el.stage.getBoundingClientRect(), vis = dual ? [pos * 2, pos * 2 + 1] : [pos];
    const cur = chOf(at != null ? at : vis[vis.length - 1]) || chOf(vis[0]), chs = P.d.chapters;
    const quick = `<div class="mq"><button data-bkgo="toc"><b>처음 목차</b><span>${pno(P.toc0)}쪽</span></button>${cur ? `<button data-bkgo="${cur.page}"><b>이 장의 목차</b><span>${esc(cur.name)}</span></button>` : ""}</div>`;
    const list = chs.map((c, ci) => { const on = c === cur;
      return `<div class="mch${on ? " on" : ""}"><div class="mrow"><button class="mgo" data-bkgo="${c.page}"><i>${String(c.no).padStart(2, "0")}</i><b>${esc(c.name)}</b><em>${c.items.length}</em><span>${pno(c.page)}</span></button><button class="mexp" data-bkexp="${ci}" aria-expanded="false" aria-label="${esc(c.name)} 칵테일 펼치기">▾</button></div>
        <div class="msub" hidden>${c.items.map(it => `<button data-bkgo="${it.page}"${vis.includes(it.page) ? ' class="here"' : ""}><b>${esc(it.ko)}</b><span>${pno(it.page)}</span></button>`).join("")}</div></div>`; }).join("");
    m.innerHTML = quick + `<div class="mh">전체 목차</div><div class="ml">${list}</div>`;
    m.style.display = "block"; const mw = m.offsetWidth, mh = m.offsetHeight; m.style.left = Math.max(8, Math.min(sr.width - mw - 8, cx - sr.left - mw + 20)) + "px"; m.style.top = Math.max(8, cy - sr.top - mh - 12) + "px";
    const on = m.querySelector(".mch.on"), ml = m.querySelector(".ml"); if (on && ml) ml.scrollTop = Math.max(0, on.offsetTop - ml.offsetTop - 8); }
  // ── 찾기 ──
  function find(q) { q = q.trim().toLowerCase(); if (!q) { el.res.innerHTML = ""; return; } const out = [];
    P.d.chapters.forEach(ch => ch.items.forEach(it => { if ([it.ko, it.en, it.base, ...it.ingN].join(" ").toLowerCase().includes(q)) out.push([it, ch]); }));
    el.res.innerHTML = out.length ? out.slice(0, 12).map(([it, ch]) => `<button data-bkfind="${esc(it.id)}"><b>${esc(it.ko)}</b><span>${esc(ch.name)} · ${pno(it.page)}쪽</span></button>`).join("") : `<div class="none">없다</div>`; }
  function goPage(i, glowIt) { const to = spreadOf(i); const after = () => glowIt && glow(i); if (to === pos) return after(); flipTo(to).then(after); }
  function glow(i) { const box = dual ? (i % 2 ? el.R : el.L) : el.R, g = document.createElement("div"); g.className = "pglow"; box.appendChild(g); setTimeout(() => g.remove(), 1700); }
  // ── 표지 ──
  // 표지: 바닷가 칵테일 사진 위에 큰 제목
  function coverHTML() { const d = P.d || { total: 0, chapters: [] };
    return `<div class="cv-f"><div class="ph"></div><div class="sh"></div><div class="frm"></div><div class="cv-top">레시피대로 만들지만 맛은 장담 못하는</div>
    <div class="cv-in"><h1>Cocktail</h1><div class="ko">만들어 봅시다</div></div>
    <div class="cv-bot"><b>${d.total}가지 칵테일과 그 이야기</b><span>HOME BAR NOTE</span></div><div class="hint">표지를 넘겨 보세요</div></div>
    <div class="cv-b"></div><i class="cv-e r"></i><i class="cv-e t"></i><i class="cv-e b"></i><i class="cv-e s"></i>`; }
  // ── 붙이기 ──
  function mount(box, c) { root = box; ctx = c;
    root.innerHTML = `<div class="bks" id="bks"><div class="lamp"></div>
      <div class="bkh top"><div class="ttl"><b>칵테일 북</b><span id="bkst"></span></div><div class="act"><div class="bkfind"><input class="search" id="bkq" type="search" placeholder="칵테일·재료 찾기" autocomplete="off"><div class="bkres" id="bkres"></div></div><button class="btn sm ghost" data-cview="list"><span class="lg">목록으로 보기</span><span class="sm">목록</span></button><span class="admslot"></span></div></div>
      <div class="bk" id="bk"><div class="case"><i class="cl"></i></div><div class="tome"><i class="tm-r"></i><i class="tm-b"></i></div><div class="blk l"></div><div class="blk r"></div><div class="pgL" id="bkL"></div><div class="pgR" id="bkR"></div><div class="cast onL"></div><div class="cast onR"></div><div class="lcast"><div class="cg"></div></div><canvas class="bkgl" id="bkgl"></canvas><div class="cover" id="bkcv"></div></div>
      <div class="bkmenu" id="bkmenu"></div>
      <div class="bkh bot"><button class="stp" id="bkprev" aria-label="앞 장">‹</button><div class="info"><b id="bkchap"></b><span id="bkpg"></span></div><button class="stp" id="bknext" aria-label="다음 장">›</button></div></div>`;
    el = { stage: root.querySelector("#bks"), bk: root.querySelector("#bk"), L: root.querySelector("#bkL"), R: root.querySelector("#bkR"), cover: root.querySelector("#bkcv"), castL: root.querySelector(".cast.onL"), castR: root.querySelector(".cast.onR"), lcast: root.querySelector(".lcast"), gl: root.querySelector("#bkgl"),
      blkL: root.querySelector(".blk.l"), tome: root.querySelector(".tome"), caseL: root.querySelector(".case .cl"), pg: root.querySelector("#bkpg"), chap: root.querySelector("#bkchap"), prev: root.querySelector("#bkprev"), next: root.querySelector("#bknext"),
      res: root.querySelector("#bkres"), q: root.querySelector("#bkq"), st: root.querySelector("#bkst"), menu: root.querySelector("#bkmenu") };
    try { GL.init(el.gl); } catch (e) { console.warn(e); }
    el.prev.onclick = () => (pos === 0 ? closeCover() : flipTo(pos - 1)); el.next.onclick = () => (pos < 0 ? openCover() : flipTo(pos + 1));
    el.q.oninput = () => find(el.q.value);
    root.addEventListener("click", e => { if (dragged) { e.stopPropagation(); e.preventDefault(); return; }
      if (!e.target.closest("#bkmenu")) el.menu.style.display = "none";
      const x = e.target.closest("[data-bkexp]"); if (x) { e.stopPropagation(); const sub = x.closest(".mch").querySelector(".msub"), op = sub.hidden; sub.hidden = !op; x.setAttribute("aria-expanded", String(op)); return; }
      const g = e.target.closest("[data-bkgo]"); if (g) { e.stopPropagation(); el.menu.style.display = "none"; const v = g.dataset.bkgo; goPage(v === "toc" ? P.toc0 : +v); return; }
      const f = e.target.closest("[data-bkfind]"); if (f) { e.stopPropagation(); el.q.value = ""; el.res.innerHTML = ""; let it = null; P.d.chapters.forEach(ch => ch.items.forEach(x => { if (x.id === f.dataset.bkfind) it = x; })); if (it) goPage(it.page, true); return; }
      if (e.target.closest("#bk")) { e.stopPropagation(); click(e); } }, true);
    el.bk.addEventListener("pointerdown", down); addEventListener("pointermove", move); addEventListener("pointerup", up); addEventListener("pointercancel", up);
    el.bk.addEventListener("mousemove", e => { if (drag || busy) return; el.bk.style.cursor = pos < 0 || hitAt(e) ? "pointer" : ""; });
    addEventListener("keydown", e => { if (!root.offsetParent || e.target.closest("input,textarea,select") || document.querySelector("#pp.on") || (document.getElementById("ov") && getComputedStyle(document.getElementById("ov")).display !== "none")) return;
      if (e.key === "ArrowRight") el.next.click(); else if (e.key === "ArrowLeft") el.prev.click(); });
    if (document.fonts) { const want = [...[400, 500, 600, 700].map(w => `${w} 20px ${SANS}`), `500 20px ${SER}`, `600 20px ${SER}`, `400 20px ${SER}`, `500 20px ${DISP}`, `italic 500 20px ${DISP}`];
      Promise.race([Promise.all(want.map(f => document.fonts.load(f, "가나다 Aa"))), new Promise(r => setTimeout(r, 2500))]).then(() => { fontsOK = true; refresh(); }).catch(() => {});
      document.fonts.addEventListener && document.fonts.addEventListener("loadingdone", () => { clearTimeout(refT); refT = setTimeout(refresh, 150); }); }
    new ResizeObserver(() => { if (!root.offsetParent || busy) return; const keep = anchor(), d0 = dual, w0 = W; size(); if (P.length && (d0 !== dual || w0 !== W)) { build(); if (pos >= 0) pos = Math.min(last(), spreadOf(resolve(keep))); show(); } }).observe(el.stage); }
  let refT = 0;
  function refresh() { if (!P.length) return; for (const o of cache.values()) drawPage(o); }
  function anchor() { if (!P.length || pos < 0) return null; const i = dual ? pos * 2 + 1 : pos, p = P[i] || P[i - 1]; if (!p) return null; if (p.it) return { id: p.it.id }; if (p.ch) return { ch: p.ch.key }; return { i }; }
  function resolve(a) { if (!a) return 0; for (let i = 0; i < P.length; i++) { if (a.id && P[i].it && P[i].it.id === a.id) return i; if (a.ch && P[i].t === "ch" && P[i].ch.key === a.ch) return i; } return a.i || 0; }
  function update() { if (!root) return; const d = ctx.data(); el.st.textContent = d.stat;
    const ad = root.querySelector(".admslot"), ah = ctx.adminBar ? ctx.adminBar() : ""; if (ad.dataset.h !== ah) { ad.innerHTML = ah; ad.dataset.h = ah; }
    size(); const s = JSON.stringify([d.sig, dual, W]); if (s === sig && P.length) return; const a = anchor(); sig = s; build(); if (pos >= 0) pos = Math.min(last(), spreadOf(resolve(a))); el.cover.innerHTML = coverHTML(); if (!busy) show(); }
  function intro() { sig = ""; entered = true; pos = -1; update(); el.cover.innerHTML = coverHTML(); show(); }
  // 상세 창에서도 책과 같은 바다색 그림을 쓰도록
  const TURL = new Map();
  function tintURL(src) { if (TURL.has(src)) return TURL.get(src); const c = tinted(src); if (!c) return null; let u = null; try { u = c.toDataURL("image/png"); } catch (e) {} TURL.set(src, u); return u; }
  return { mount, update, intro, tint: tintURL, leave: () => { entered = false; }, get entered() { return entered; }, get ready() { return !!root; } };
})();
