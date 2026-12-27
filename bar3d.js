// ───────── 마셔 봅시다: 바 3D (three.js · Poly Haven 재질) ─────────
// 앱은 예전처럼 B3.init / build / set… 만 부른다. 실제 장면은 bar3d-engine.js(three.js 묶음)가 그리고,
// 이 파일은 바 화면을 처음 열 때 그 묶음을 불러와 이어 준다. 재질·HDRI는 img/ph/ 아래(polyhaven.com, CC0).
// 바 모양: 기본은 모던. 예전 벽돌 바는 주소에 ?bar=loft (다시 모던은 ?bar=modern)
function barStyle() { try { const q = new URLSearchParams(location.search).get("bar"); if (q) localStorage.setItem("hbBar", q); return localStorage.getItem("hbBar") || "modern"; } catch { return "modern"; } }
const B3 = (() => {
  "use strict";
  let cv = null, api = null, loading = null, view = null, shift = 0, onFrame = null, okGL = null;
  const GT = s => { s = s || ""; return /마티니/.test(s) ? "martini" : /쿠페/.test(s) ? "coupe" : /와인|플루트|샴페인/.test(s) ? "wine" : /샷/.test(s) ? "shot" : /머그/.test(s) ? "mug" : /록|올드/.test(s) ? "rocks" : "highball"; };
  function init(canvas) { cv = canvas;
    if (okGL === null) { try { const t = document.createElement("canvas"), g = t.getContext("webgl2"); okGL = !!g; const lx = g && g.getExtension("WEBGL_lose_context"); if (lx) lx.loseContext(); } catch { okGL = false; } }
    return okGL; }
  const label = t => { const el = cv && cv.parentElement && cv.parentElement.querySelector(".b3load"); if (el) el.textContent = t; };
  function load(root) { if (window.B3Engine) return Promise.resolve(); if (window.__b3load) return window.__b3load;
    if (!loading) window.__b3load = loading = new Promise((res, rej) => { const s = document.createElement("script"); s.src = (root || "") + "bar3d-engine.js" + (window.HB_V ? "?v=" + window.HB_V : ""); s.async = true; s.onload = res; s.onerror = () => { loading = null; rej(new Error("bar3d-engine.js")); }; document.head.appendChild(s); });
    return loading; }
  async function build(root) {
    if (!cv) return false;
    try { await load(root); } catch (e) { console.error(e); label("3D 바를 불러오지 못했다. 새로 고쳐 보자."); return false; }
    if (!api) { api = window.B3Engine.create(cv, { style: barStyle(), onProgress: p => label(`바 불을 켜는 중… ${Math.round(p * 100)}%`) });
      if (view) api.setView(view); api.shift = shift; if (onFrame) api.onFrame = onFrame; }
    return api.build(root || "");
  }
  const call = k => (...a) => api ? api[k](...a) : undefined;
  return { init, build, glassType: GT,
    setCalendar: call("setCalendar"), setBottles: call("setBottles"), setGlasses: call("setGlasses"), setStools: call("setStools"),
    setOpen: call("setOpen"), setSpin: call("setSpin"), nudge: call("nudge"), home: call("home"), kick: call("kick"), resize: call("resize"),
    setView(v, ms) { view = v; if (api) api.setView(v, ms); },
    ttView: m => (api ? api.ttView(m) : null), setCover: call("setCover"),
    pick: (x, y) => (api ? api.pick(x, y) : null), project: p => (api ? api.project(p) : null), stoolTags: () => (api ? api.stoolTags() : []), _dbg: () => (api && api._dbg ? api._dbg() : null), hostAt: () => (api && api.hostAt ? api.hostAt() : null),
    set shift(v) { shift = v; if (api) api.shift = v; }, get ok() { return !!okGL; }, get ready() { return !!(api && api.ready); },
    set onFrame(f) { onFrame = f; if (api) api.onFrame = f; }, get size() { return api ? api.size : [1, 1]; } };
})();
