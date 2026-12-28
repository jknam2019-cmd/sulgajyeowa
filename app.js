{
// ───────── 기본 ─────────
const $ = s => document.querySelector(s);
const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
const uid = p => p + "_" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const stars = s => { s = Number(s) || 0; const f = Math.floor(s), h = s - f >= 0.5; return "★".repeat(f) + (h ? "⯪" : "") + "☆".repeat(5 - f - (h ? 1 : 0)); };
let toastT;
function toast(m) { const t = $("#toast"); t.textContent = m; t.classList.add("on"); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove("on"), 2600); }

const CATN = { whisky: "위스키", spirit: "스피릿 (진·보드카·데킬라·럼)", korean: "우리술", liqueur: "리큐르", wine: "와인" };
const CATC = { whisky: "#B8741A", spirit: "#2E7D6B", korean: "#8C2F55", liqueur: "#B3242E", wine: "#7A3E6B" };
const ICAT = { syrup: "시럽 · 믹스", mixer: "탄산 · 믹서", juice: "주스 · 코코넛", dairy: "우유 · 크림 · 달걀", fresh: "과일 · 허브", pantry: "부엌 재료", buy: "아직 없는 주요 재료" };
const NEWSCAT = { deal: ["할인 · 행사", "#C0561B"], whisky: ["위스키", "#B8741A"], ginvodka: ["진 · 보드카", "#2E7D6B"], tequila: ["데킬라 · 럼", "#6E8B23"], liqueur: ["리큐르", "#B3242E"], wine: ["와인", "#7A3E6B"], korean: ["우리술", "#8C2F55"] };
const ST = { x: ["지금은 불가", "p-no", "d-no", "var(--no)"], ok: ["바로 가능", "p-ok", "d-ok", "var(--ok)"], ez: ["간단 재료만 있으면", "p-ez", "d-ez", "var(--ez)"], no: ["주요 재료 필요", "p-no", "d-no", "var(--no)"] };

const S = { base: null, guide: null, ov: { cocktails: {}, bottles: {}, ingredients: {} }, reviews: [], made: {}, sessions: [], rsvps: [], news: [], meta: {},
  db: null, assets: null, canWrite: false, admin: false, me: null, user: null, names: {}, members: [], raw: {}, local: !!window.__HB_LOCAL, ready: false, view: "cocktails", f: { c: "all", csec: "all", b: "all", p: "all", n: "all", g: "whisky", bc: "whisky", cv: (() => { try { return localStorage.getItem("hb.cview") || "book"; } catch { return "book"; } })() }, cal: null, modal: [] };

// 초대장 링크에 실린 카드 내용 (Claude판: 링크 끝의 #iv-…, 설치형: local.js가 서버에서 받아 둔다)
const b64e = o => btoa(unescape(encodeURIComponent(JSON.stringify(o)))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const b64d = t => JSON.parse(decodeURIComponent(escape(atob(t.replace(/-/g, "+").replace(/_/g, "/")))));
S.inv = (() => { const hh = location.hash; if (!hh.startsWith("#iv-")) return null; try { const o = b64d(hh.slice(4)); history.replaceState(null, "", location.pathname + location.search); return o; } catch { return null; } })();
const invInfo = () => (S.local ? (window.HB && window.HB.inv) : S.inv) || {};
function invCardHTML(to, msg, ids) { return `<div class="invcard"><div class="ic-k">INVITATION</div><div class="ic-t">술 가져와!</div><div class="ic-s">예! 들고 갑니다요!</div><div class="ic-to"${ids ? ' id="ivcto"' : ""}>${to ? "To. " + esc(to) : ""}</div><div class="ic-n"${ids ? ' id="ivcnote"' : ""}>${esc(msg || "")}</div><div class="ic-f">칵테일 북 · 우리들의 술장 · 마셔 봅시다</div></div>`; }

// ───────── 데이터 병합 ─────────
function merged(kind) {
  const base = S.base ? S.base[kind] : [];
  const ov = S.ov[kind]; const out = []; const seen = new Set();
  for (const b of base) { seen.add(b.id); const o = ov[b.id]; if (o && o.deleted) continue; out.push(o ? { ...b, ...o, id: b.id, _edited: true } : b); }
  for (const id in ov) if (!seen.has(id) && !ov[id].deleted) out.push({ ...ov[id], id, _user: true });
  return out;
}
let M = null;
function model() {
  if (M) return M;
  const bottles = merged("bottles"), ingredients = merged("ingredients"), cocktails = merged("cocktails");
  const byB = Object.fromEntries(bottles.map(b => [b.id, b])), byI = Object.fromEntries(ingredients.map(i => [i.id, i])), byC = Object.fromEntries(cocktails.map(c => [c.id, c]));
  const owned = id => (byB[id] ? byB[id].owned !== false : byI[id] ? !!byI[id].owned : false);
  const easy = id => (byI[id] ? !!byI[id].easy : false);
  const nameOf = id => (byB[id] ? byB[id].ko : byI[id] ? byI[id].name : id);
  const status = {};
  for (const c of cocktails) {
    const mE = [], mN = [];
    for (const l of c.ing || []) {
      if (l.opt) continue;
      for (const g of l.req || []) {
        const ids = g.filter(id => byB[id] || byI[id]);
        if (!ids.length || ids.some(owned)) continue;
        (ids.some(easy) ? mE : mN).push(ids.map(nameOf).join(" 또는 "));
      }
    }
    status[c.id] = { s: mN.length ? "no" : mE.length ? "ez" : "ok", mE: [...new Set(mE)], mN: [...new Set(mN)] };
  }
  const usedBy = {};
  for (const c of cocktails) for (const l of c.ing || []) for (const g of l.req || []) for (const id of g) (usedBy[id] = usedBy[id] || new Set()).add(c.id);
  const rv = { c: {}, b: {} };
  for (const r of S.reviews) { (rv[r.type] = rv[r.type] || {}); (rv[r.type][r.target] = rv[r.type][r.target] || []).push(r); }
  for (const t in rv) for (const k in rv[t]) rv[t][k].sort((a, b) => (b.date || "").localeCompare(a.date || "") || (b.ts || 0) - (a.ts || 0));
  const avg = (t, id) => { const l = rv[t][id]; if (!l || !l.length) return null; return l.reduce((s, r) => s + Number(r.score || 0), 0) / l.length; };
  M = { bottles, ingredients, cocktails, byB, byI, byC, owned, easy, nameOf, status, usedBy, rv, avg };
  return M;
}
const dirty = () => { M = null; IDX = null; };
// 관리자는 3단계(가능/간단 재료/주요 재료), 사용자는 2단계(가능/불가)
const sv = id => { const s = model().status[id].s; return S.admin ? s : s === "ok" ? "ok" : "x"; };
const mine = o => S.admin || (o && o.by && o.by === S.me);
// 사람 이름: 이 사이트에 등록한 이름(닉네임) → Claude 프로필 이름 → '손님'
const memOf = id => S.members.find(m => m.id === id);
const nameOf = id => (memOf(id) && memOf(id).name) || (S.names[id] === undefined ? "" : S.names[id]);
const who = id => id ? `<span class="who" data-uid="${esc(id)}">${esc(nameOf(id))}</span>` : "";
async function fillNames() {
  if (!S.user) return; const els = [...document.querySelectorAll(".who[data-uid]")]; const ids = [...new Set(els.map(e => e.dataset.uid))]; if (!ids.length) return;
  try { const ps = await S.user.profiles(ids); for (const id of ids) S.names[id] = (ps[id] && ps[id].isMe) ? "나" : (ps[id] && ps[id].name) || "손님"; } catch { return; }
  document.querySelectorAll(".who[data-uid]").forEach(e => (e.textContent = nameOf(e.dataset.uid) || "손님"));
}

// 재료 이름 → id 매칭 (카탈로그 빌드와 같은 규칙)
let IDX = null;
function index() {
  if (IDX) return IDX;
  const m = model(), keys = [];
  for (const b of m.bottles) for (const k of [b.ko, ...(b.keys || [])]) if (k) keys.push([k, b.id]);
  for (const i of m.ingredients) for (const k of [i.name, ...(i.keys || [])]) if (k) keys.push([k, i.id]);
  keys.sort((a, b) => b[0].length - a[0].length);
  return (IDX = keys);
}
function scan(s) { const f = []; let t = s; for (const [k, id] of index()) if (t.includes(k)) { if (!f.includes(id)) f.push(id); t = t.split(k).join("\u0000"); } return f; }
function parseLine(name) {
  const opt = /선택/.test(name) || /^\(/.test(name);
  const s = name.replace(/\([^)]*대신[^)]*\)/g, "").replace(/\((플로트|선택[^)]*|정석[^)]*)\)/g, "");
  let req = [];
  if (/또는/.test(s)) { const ids = scan(s); if (ids.length) req.push(ids); }
  else s.split(/\s\+\s|·|,/).forEach(p => scan(p).forEach(id => req.push([id])));
  const seen = new Set(); req = req.filter(g => { const k = g.join("|"); if (seen.has(k)) return false; seen.add(k); return true; });
  return { opt, req };
}

// ───────── 이미지 ─────────
const blob = id => (window.HB && HB.blobUrl ? HB.blobUrl(id) : "/_blob/" + encodeURIComponent(id));   // Firebase판: Storage 주소
function glassSVG(color) {
  const c = color || "#C9883A";
  return "data:image/svg+xml;utf8," + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 240"><circle cx="100" cy="130" r="96" fill="${c}" opacity=".16"/><path d="M58 70h84l-6 120c-1 10-8 16-18 16H82c-10 0-17-6-18-16z" fill="#fff" opacity=".7" stroke="#8a8f96" stroke-width="3"/><path d="M63 110h74l-4 80c-1 8-6 12-14 12H81c-8 0-13-4-14-12z" fill="${c}" opacity=".8"/></svg>`);
}
function bottleSVG(color, bare) {
  const c = color || "#B8741A";
  return "data:image/svg+xml;utf8," + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${bare ? "50 20 100 220" : "0 0 200 240"}">${bare ? "" : `<circle cx="100" cy="130" r="96" fill="${c}" opacity=".14"/>`}<path d="M88 28h24v40c22 10 30 26 30 46v96c0 8-6 14-14 14H72c-8 0-14-6-14-14v-96c0-20 8-36 30-46z" fill="${c}" opacity=".85" stroke="#5a4a40" stroke-width="3"/><rect x="66" y="128" width="68" height="54" rx="6" fill="#fff" opacity=".85"/></svg>`);
}
const cImg = c => (c.photo ? blob(c.photo) : c.img || glassSVG(S.base?.sections?.[c.sec]?.color && "#" + S.base.sections[c.sec].color));
const bImg = b => (b.photo ? blob(b.photo) : b.cut ? blob(b.cut) : b.img || bottleSVG(CATC[b.cat]));
const imgTag = (src, alt, photo) => `<img src="${esc(src)}" alt="${esc(alt)}" loading="lazy" class="${photo ? "photo" : ""}" onerror="this.onerror=null;this.src='${glassSVG()}'">`;

// ───────── 저장 ─────────
function guard() { if (!S.db) { toast("이 화면에서는 저장할 수 없다 (로그인 상태를 확인)"); return false; } if (!S.canWrite) { toast("보기 권한만 있어 저장할 수 없다"); return false; } return true; }
async function put(path, data) {
  if (!guard()) return false;
  try { await S.db.doc(path).set(JSON.parse(JSON.stringify(data))); return true; }
  catch (e) { failed(e); return false; }
}
async function del(path) { if (!guard()) return false; try { await S.db.doc(path).delete(); return true; } catch (e) { failed(e); return false; } }
function failed(e) {
  const c = e && e.code;
  if (c === "invalid_argument") { S.canWrite = false; toast("저장이 거부되었다 (권한 없음 또는 잘못된 값)"); }
  else if (c === "quota_exceeded") toast("저장 공간이 가득 찼다. 오래된 기록을 지워 주세요");
  else if (c === "resource_exhausted") toast("요청이 너무 많다. 잠시 후 다시 시도");
  else if (c === "already_exists") toast(e.message || "이미 있는 값이다");
  else toast("저장 실패: " + (e && e.message ? e.message : "알 수 없는 오류"));
}
const STRIP = o => { const r = { ...o }; delete r._edited; delete r._user; delete r.id; return r; };
async function saveItem(kind, item) { return put(`${kind}/${item.id}`, STRIP(item)); }
async function removeItem(kind, item) {
  const isBase = S.base[kind].some(x => x.id === item.id);
  return isBase ? put(`${kind}/${item.id}`, { deleted: true }) : del(`${kind}/${item.id}`);
}
// 사진 넣기 창: 붙여넣기(Ctrl+V) · 끌어다 놓기 · 파일 고르기
function pickPhoto(title, o = {}) {
  if (!S.assets) { toast("사진 올리기는 관리자(편집 권한)만 할 수 있다"); return Promise.resolve(null); }
  return new Promise(res => {
    let el = $("#pp"); if (!el) { el = document.createElement("div"); el.id = "pp"; el.className = "pp"; document.body.appendChild(el); }
    const q = o.search ? encodeURIComponent(o.search + " bottle") : "";
    el.innerHTML = `<div class="ppbox" role="dialog" aria-modal="true" aria-label="${esc(title)}">${o.sub ? `<div class="ppsub">${esc(o.sub)}</div>` : ""}<h3>${esc(title)}</h3>${o.search ? `<div class="ppen">${esc(o.search)}</div>` : ""}
      ${q ? `<div class="ppq"><a class="btn sm" href="https://www.google.com/search?tbm=isch&q=${q}" target="_blank" rel="noopener">구글 이미지에서 찾기 ↗</a><a class="btn sm ghost" href="https://www.bing.com/images/search?q=${q}" target="_blank" rel="noopener">빙 ↗</a></div>` : ""}
      <div class="ppdrop" tabindex="0"><b>여기서 붙여넣기 (Ctrl+V · ⌘V)</b><span>사진을 오른쪽 클릭 → '이미지 복사' 한 뒤 이 창으로 돌아와 붙여넣는다. 파일을 끌어다 놓아도 된다.${o.cut ? " 흰 배경은 자동으로 지우고 병만 남긴다." : ""}</span></div>
      <div class="ppact">${o.many ? `<button class="btn ghost" data-pp="stop">그만</button><button class="btn ghost" data-pp="x">건너뛰기</button>` : `<button class="btn ghost" data-pp="x">취소</button>`}<button class="btn pri" data-pp="file">파일 고르기</button></div></div>`;
    el.classList.add("on");
    const msg = t => { const b = el.querySelector(".ppdrop b"); if (b) b.textContent = t; };
    const done = id => { el.classList.remove("on"); document.removeEventListener("paste", onPaste, true); document.removeEventListener("keydown", onKey, true); res(id); };
    const up = async file => { if (!file || !/^image\//.test(file.type)) { toast("이미지가 아니다"); return; } if (file.size > 20 * 1024 * 1024) { toast("20MB 이하 사진만 올릴 수 있다"); return; }
      msg(o.cut ? "배경 정리하고 올리는 중…" : "올리는 중…"); try { if (o.cut) file = await cutout(file); const r = await S.assets.upload(file, ["image/png", "image/jpeg", "image/webp", "image/gif"].includes(file.type) ? undefined : { type: "image/png" }); if (!o.many) toast("사진을 넣었다"); done(r.id); }
      catch (e) { msg("다시 붙여넣기"); toast("업로드 실패: " + (e && e.message || "")); } };
    const onPaste = e => { const it = [...((e.clipboardData && e.clipboardData.items) || [])].find(i => i.type.startsWith("image/")); e.preventDefault(); if (it) up(it.getAsFile()); else toast("클립보드에 사진이 없다. 사진을 '이미지 복사'로 복사해 주세요"); };
    const onKey = e => { if (e.key === "Escape") { e.stopPropagation(); done(o.many ? false : null); } };
    document.addEventListener("paste", onPaste, true); document.addEventListener("keydown", onKey, true);
    const dz = el.querySelector(".ppdrop"); dz.focus();
    dz.ondragover = e => { e.preventDefault(); dz.classList.add("hv"); }; dz.ondragleave = () => dz.classList.remove("hv");
    dz.ondrop = e => { e.preventDefault(); dz.classList.remove("hv"); const f = [...e.dataTransfer.files].find(f => f.type.startsWith("image/")); if (f) up(f); else toast("사진 파일을 놓아 주세요(웹 사진은 복사 → 붙여넣기)"); };
    el.onclick = async e => { const b = e.target.closest("[data-pp]"); if ((e.target === el && !o.many) || (b && b.dataset.pp === "x")) return done(null); if (b && b.dataset.pp === "stop") return done(false);
      if (b && b.dataset.pp === "file") { const f = $("#file"); f.value = ""; f.onchange = () => { if (f.files[0]) up(f.files[0]); }; f.click(); } };
  });
}
async function uploadPhoto() {
  if (!S.assets) { toast("사진 업로드는 편집 권한이 있을 때만 쓸 수 있다"); return null; }
  const f = $("#file");
  return new Promise(res => {
    f.value = ""; f.onchange = async () => {
      const file = f.files[0]; if (!file) return res(null);
      if (file.size > 20 * 1024 * 1024) { toast("20MB 이하 사진만 올릴 수 있다"); return res(null); }
      toast("사진 올리는 중…");
      try { const r = await S.assets.upload(file, ["image/png", "image/jpeg", "image/webp", "image/gif"].includes(file.type) ? undefined : { type: "image/jpeg" }); res(r.id); }
      catch (e) { toast(e && e.code === "unsupported_type" ? "PNG·JPG·WEBP·GIF만 가능" : "업로드 실패: " + (e && e.message || "")); res(null); }
    };
    f.click();
  });
}

// ───────── 라우팅 ─────────
const VIEWS = ["guide", "bottles", "cocktails", "pantry", "tasting", "news"];
function route() {
  const h = location.hash.slice(1); S.view = VIEWS.includes(h) && (S.admin || !["guide", "pantry"].includes(h)) ? h : "tasting";   // 첫 화면은 마셔 봅시다
  document.body.classList.toggle("is-admin", S.admin);
  requestAnimationFrame(moveInd);
  for (const v of VIEWS) $("#v-" + v).classList.toggle("on", v === S.view);
  for (const a of document.querySelectorAll("#tabs a")) a.setAttribute("aria-current", a.getAttribute("href") === "#" + S.view ? "page" : "false");
  render();
}
let raf = 0;
// 탭 줄이 넘치면 이름을 단계별로 줄인다: 우리들의 술장 → 우리 술장 → 술장
function fitTabs() { const nav = $("#tabs"); if (!nav) return; const tl = [...nav.querySelectorAll(".tl[data-l]")];
  tl.forEach(t => (t.textContent = t.dataset.l.split("|")[0]));
  for (let k = 1; k < 3 && nav.scrollWidth > nav.clientWidth + 1; k++) tl.forEach(t => { const a = t.dataset.l.split("|"); t.textContent = a[Math.min(k, a.length - 1)]; });
  moveInd(); }
if (window.ResizeObserver) document.addEventListener("DOMContentLoaded", () => { const nav = $("#tabs"); if (nav) new ResizeObserver(() => fitTabs()).observe(nav); });
function moveInd() { const a = document.querySelector('#tabs a[aria-current="page"]'), ind = $("#ind"); if (!a || !ind) return; ind.style.left = a.offsetLeft + 12 + "px"; ind.style.width = a.offsetWidth - 24 + "px"; }
window.addEventListener("resize", () => { fitTabs(); if (S.view === "bottles") { if (CB.mob !== null && CB.mob !== MOB()) render(); else layoutCab(); } });
const countTo = (el, to) => { const from = Number(el.dataset.v || 0); el.dataset.v = to; if (from === to || matchMedia("(prefers-reduced-motion: reduce)").matches) { el.textContent = to; return; }
  const t0 = performance.now(), d = 900; const step = t => { const k = Math.min(1, (t - t0) / d), e = 1 - Math.pow(1 - k, 3); el.textContent = Math.round(from + (to - from) * e); if (k < 1) requestAnimationFrame(step); }; requestAnimationFrame(step); };
let CI = 0, lastAnimKey = "";
function render() { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => { if (!S.base) return; dirty(); const m = model();
  const ak = S.view + JSON.stringify(S.f) + ["bq", "cq", "pq"].map(i => $("#" + i).value).join("|") + $("#csort").value + (S.admin ? "A" : "U");
  document.body.dataset.anim = ak !== lastAnimKey ? "1" : "0"; lastAnimKey = ak; CI = 0;
  $("#nB").textContent = m.bottles.filter(b => b.owned !== false).length; requestAnimationFrame(fitTabs); $("#nC").textContent = m.cocktails.length;
  if (S.view !== "cocktails" && BOOK.ready) BOOK.leave();
  ({ guide: rGuide, bottles: rBottles, cocktails: rCocktails, pantry: rPantry, tasting: rTasting, news: rNews })[S.view]();
  if (S.modal.length && !modalDirty) drawModal(); refreshSpot(); fillNames(); }); }

// ───────── 1. 주류 설명 ─────────
const exKey = (cid, en) => `${cid}.ex.${String(en).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}`;
// 사진이 필요한 대표 병 자리(내 술장에 있는 병은 그 병 사진을 쓰므로 뺀다)
const exSlots = c => { const m = model(), out = [];
  c.styles.forEach(st => (st.ex || []).slice(0, 3).forEach(([ko, en, own]) => { if (own && m.byB[own]) return; out.push({ key: exKey(c.id, en), ko, en, st: st.name }); })); return out; };
async function fillPhotos(cid) { const c = S.guide.cats.find(x => x.id === cid); if (!c) return;
  const list = exSlots(c).filter(x => !((S.meta || {}).gphotos || {})[x.key]); let n = 0;
  for (let i = 0; i < list.length; i++) { const it = list[i];
    const id = await pickPhoto(it.ko, { sub: `${it.st} · ${i + 1} / ${list.length}`, search: it.en, cut: true, many: true });
    if (id === false) break; if (!id) continue;
    const gp = { ...((S.meta || {}).gphotos || {}), [it.key]: id }; S.meta = { ...(S.meta || {}), gphotos: gp }; if (await put("meta/gphotos", { gphotos: gp })) n++; }
  render(); if (n) toast(`사진 ${n}장을 넣었다`); }
// ▼ 배경 지우기 공통
// 테두리 색으로 배경을 잰다: 배경색·잡티 정도·단색 여부
function bgStats(px, w, h) { const B = []; for (let i = 0; i < w; i += 2) B.push(i, (h - 1) * w + i); for (let j = 0; j < h; j += 2) B.push(j * w, j * w + w - 1);
  const med = k => { const v = B.map(i => px[i * 4 + k]).sort((p, q) => p - q); return v[v.length >> 1]; }, bg = [med(0), med(1), med(2)];
  const ds = B.map(i => Math.abs(px[i * 4] - bg[0]) + Math.abs(px[i * 4 + 1] - bg[1]) + Math.abs(px[i * 4 + 2] - bg[2])).sort((p, q) => p - q);
  const noise = ds[Math.floor(ds.length * .8)], uniform = ds.filter(d => d < 24).length / ds.length > .8;
  return { bg, noise, uniform, tol: uniform ? Math.max(8, Math.min(22, Math.round(noise * 1.5 + 6))) : 28 }; }
// 병은 좌우 대칭이고 가로로 볼록하다: 흰 병처럼 배경과 같은 색이라 같이 지워진 부분을 거울·이웃 줄로 메운다
// bg: 1=배경(지움). 가장 큰 덩어리의 윤곽만 보고 안쪽을 채운다. 기울었거나 옆에 다른 물건이 있으면 건드리지 않는다
function bottleShape(bg, w, h, box) { const N = w * h, lab = new Int32Array(N), Q = new Int32Array(N); let L = 0, bestL = 0, best = 0;
  for (let p = 0; p < N; p++) if (!bg[p] && !lab[p]) { L++; let qh = 0, qt = 0, n = 0; Q[qt++] = p; lab[p] = L;
    while (qh < qt) { const a = Q[qh++], ax = a % w; n++; if (ax > 0 && !bg[a - 1] && !lab[a - 1]) { lab[a - 1] = L; Q[qt++] = a - 1; } if (ax < w - 1 && !bg[a + 1] && !lab[a + 1]) { lab[a + 1] = L; Q[qt++] = a + 1; } if (a >= w && !bg[a - w] && !lab[a - w]) { lab[a - w] = L; Q[qt++] = a - w; } if (a < N - w && !bg[a + w] && !lab[a + w]) { lab[a + w] = L; Q[qt++] = a + w; } }
    if (n > best) { best = n; bestL = L; } }
  if (!bestL || best < 200) return 0;
  const Lx = new Int32Array(h).fill(-1), Rx = new Int32Array(h).fill(-1);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (lab[y * w + x] === bestL) { if (Lx[y] < 0) Lx[y] = x; Rx[y] = x; }
  const rows = []; let maxW = 0; for (let y = 0; y < h; y++) if (Lx[y] >= 0) { rows.push(y); maxW = Math.max(maxW, Rx[y] - Lx[y]); }
  if (rows.length < 12) return 0;
  const mids = rows.filter(y => Rx[y] - Lx[y] >= maxW * .35).map(y => (Lx[y] + Rx[y]) / 2).sort((p, q) => p - q), ax = mids[mids.length >> 1];
  // 좌우가 크게 다른 줄이 많으면(기운 병, 옆 물건) 대칭으로 메우지 않는다
  if (rows.filter(y => Math.abs((ax - Lx[y]) - (Rx[y] - ax)) > maxW * .12).length > rows.length * .35) return 0;
  const top = rows[0], bot = rows[rows.length - 1], r = new Float32Array(h).fill(-1);
  for (const y of rows) r[y] = Math.max(ax - Lx[y], Rx[y] - ax);
  // 위아래 이웃 줄보다 움푹 꺼진 줄(양쪽이 함께 지워진 곳)은 둘 중 좁은 쪽 폭까지 메운다 — 어깨·목처럼 좁아지는 곳은 그대로
  const k = Math.max(3, Math.round((bot - top) * .04)), r2 = Float32Array.from(r);
  for (let y = top; y <= bot; y++) { let up = -1, dn = -1; for (let i = 1; i <= k; i++) { if (y - i >= top) up = Math.max(up, r[y - i]); if (y + i <= bot) dn = Math.max(dn, r[y + i]); } r2[y] = Math.max(r[y], Math.min(up, dn)); }
  const X0 = box ? box.x0 : 0, X1 = box ? box.x1 : w, Y0 = box ? box.y0 : 0, Y1 = box ? box.y1 : h; let n = 0;
  for (let y = Math.max(top, Y0); y <= Math.min(bot, Y1 - 1); y++) { if (r2[y] < 0) continue; const a = Math.max(X0, Math.ceil(ax - r2[y])), b = Math.min(X1 - 1, Math.floor(ax + r2[y])); for (let x = a; x <= b; x++) { const p = y * w + x; if (bg[p]) { bg[p] = 0; n++; } } }
  return n; }
// 붙여넣은 제품 사진 정리: 단색 배경을 투명하게 지우고 병만 남도록 잘라 낸다
async function cutout(file) {
  try { const bm = await createImageBitmap(file), sc = Math.min(1, 1000 / Math.max(bm.width, bm.height)), w = Math.max(1, Math.round(bm.width * sc)), h = Math.max(1, Math.round(bm.height * sc)), N = w * h;
    const cv = document.createElement("canvas"); cv.width = w; cv.height = h; const x = cv.getContext("2d", { willReadFrequently: true }); x.drawImage(bm, 0, 0, w, h);
    const im = x.getImageData(0, 0, w, h), a = im.data, border = [];
    for (let i = 0; i < w; i++) border.push(i, (h - 1) * w + i); for (let j = 0; j < h; j++) border.push(j * w, j * w + w - 1);
    const clear = border.filter(i => a[i * 4 + 3] < 20).length / border.length;
    if (clear < .5) { const st = bgStats(a, w, h), bg = st.bg, tol = st.uniform ? st.tol : 60;
      // 잡티를 줄인 사본(3×3 평균)으로 판단
      const bl = new Float32Array(N * 3); for (let y = 0; y < h; y++) for (let X = 0; X < w; X++) { let r = 0, g = 0, b = 0, n = 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const xx = X + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= w || yy >= h) continue; const q = (yy * w + xx) * 4; r += a[q]; g += a[q + 1]; b += a[q + 2]; n++; } const p = (y * w + X) * 3; bl[p] = r / n; bl[p + 1] = g / n; bl[p + 2] = b / n; }
      const dist = i => Math.abs(bl[i * 3] - bg[0]) + Math.abs(bl[i * 3 + 1] - bg[1]) + Math.abs(bl[i * 3 + 2] - bg[2]);
      if (border.filter(i => dist(i) < Math.max(tol, 24)).length / border.length > .6) { const m = new Uint8Array(N), stk = border.filter(i => dist(i) < tol); stk.forEach(i => m[i] = 1);
        while (stk.length) { const i = stk.pop(), px = i % w;
          for (const j of [px > 0 ? i - 1 : -1, px < w - 1 ? i + 1 : -1, i - w, i + w]) if (j >= 0 && j < N && !m[j] && dist(j) < tol) { m[j] = 1; stk.push(j); } }
        if (st.uniform) bottleShape(m, w, h);   // 흰 병이 같이 지워진 곳 메우기
        for (let i = 0; i < N; i++) if (m[i]) a[i * 4 + 3] = 0;
        // 지운 곳과 맞닿은 테두리는 반쯤 투명하게(배경색에 아주 가까운 것만 — 흰 병 가장자리는 살린다)
        for (let i = 0; i < N; i++) if (a[i * 4 + 3] && dist(i) < tol * 2) { const px = i % w; if ((px > 0 && !a[(i - 1) * 4 + 3]) || (px < w - 1 && !a[(i + 1) * 4 + 3]) || (i >= w && !a[(i - w) * 4 + 3]) || (i < N - w && !a[(i + w) * 4 + 3])) a[i * 4 + 3] = 150; } } }
    let x0 = w, y0 = h, x1 = -1, y1 = -1; for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (a[(j * w + i) * 4 + 3] > 24) { if (i < x0) x0 = i; if (i > x1) x1 = i; if (j < y0) y0 = j; if (j > y1) y1 = j; }
    if (x1 < 0) return file; x.putImageData(im, 0, 0); const pd = Math.round(Math.max(x1 - x0, y1 - y0) * .03), ow = x1 - x0 + 1 + pd * 2, oh = y1 - y0 + 1 + pd * 2;
    const o = document.createElement("canvas"); o.width = ow; o.height = oh; o.getContext("2d").drawImage(cv, x0 - pd, y0 - pd, ow, oh, 0, 0, ow, oh);
    return await new Promise(r => o.toBlob(b => r(b || file), "image/png")); } catch { return file; } }
// ▲ 배경 지우기 공통
const GTABS = c => [["base", "기본"], ["make", "만드는 법"], ["kind", `${c.name} 구분`], ...(c.terms || c.label ? [["label", "표기 읽는 법"]] : [])];
function rGuide() {
  const g = S.guide; if (!g) return;
  $("#gnav").innerHTML = g.cats.map(c => `<button class="chip" data-g="${c.id}" aria-pressed="${S.f.g === c.id}"><span class="dot" style="background:${c.color}"></span>${esc(c.name)}</button>`).join("") + `<button class="chip" data-g="cmp" aria-pressed="${S.f.g === "cmp"}">한눈에 비교</button><button class="chip" data-g="gloss" aria-pressed="${S.f.g === "gloss"}">용어 사전</button>`;
  const m = model();
  if (S.f.g === "gloss") { $("#gbody").innerHTML = `<div class="gsec"><h3>헷갈리는 용어</h3><div class="gloss">${g.glossary.map(([k, v]) => `<div><b>${esc(k)}</b>${esc(v)}</div>`).join("")}</div></div>`; return; }
  if (S.f.g === "cmp") {
    $("#gbody").innerHTML = `<div class="gsec"><h3>술 종류 한눈에 비교</h3><div class="scroll"><table class="stack"><thead><tr><th>종류</th><th>한 줄 정의</th>${g.cats[0].facts.map(f => `<th>${esc(f[0])}</th>`).join("")}<th>내 술장</th></tr></thead><tbody>${g.cats.map(c => {
      const mine = m.bottles.filter(b => b.owned !== false && guideCat(b) === c.id).length;
      return `<tr><td><b>${esc(c.name)}</b></td><td>${esc(c.line)}</td>${c.facts.map(f => `<td>${esc(f[1])}</td>`).join("")}<td>${mine ? mine + "병" : "-"}</td></tr>`; }).join("")}</tbody></table></div><p class="muted" style="font-size:14px">세 번째 열 이후는 술마다 기준이 조금 다르다(원료·도수·숙성 또는 산지).</p></div>`;
    return;
  }
  const c = g.cats.find(x => x.id === S.f.g) || g.cats[0], tabs = GTABS(c), tab = tabs.some(t => t[0] === S.f.gt) ? S.f.gt : "base";
  const mine = m.bottles.filter(b => b.owned !== false && guideCat(b) === c.id);
  const mineFor = pats => { if (!pats || !pats.length) return []; const rs = pats.map(p => new RegExp(p)); return mine.filter(b => rs.some(r => r.test(b.type || "") || r.test(b.ko || ""))); };
  const chipsOf = list => list.length ? `<div class="mine"><span class="muted">내 술장:</span>${list.map(b => `<button data-ob="${esc(b.id)}">${esc(b.ko)}</button>`).join("")}</div>` : "";
  const ph = (S.meta && S.meta.gphotos) || {};
  const exTile = e => { const [ko, en, own] = e, key = exKey(c.id, en), ob = own && m.byB[own], has = ob && ob.owned !== false;
    const src = ph[key] ? blob(ph[key]) : ob ? (ob.cut ? blob(ob.cut) : ob.photo ? blob(ob.photo) : shelfImg(ob)) : "";
    return `<figure class="gex"><div class="im">${src ? `<img src="${esc(src)}" alt="${esc(ko)}" loading="lazy">` : GART.icon(esc(en), "#3a2a1a", "tall")}${S.admin ? `<button class="adm" data-gph="${key}" data-ttl="${esc(ko)}" data-en="${esc(en)}" data-cut="1">${ph[key] ? "바꾸기" : "사진"}</button>` : ""}</div>
      <figcaption>${has ? `<button data-ob="${esc(ob.id)}">${esc(ko)}</button><i>내 술장</i>` : esc(ko)}</figcaption></figure>`; };
  const sty = st => `<div class="sty" style="--c:${c.color}">${st.ex && st.ex.length ? `<div class="gexs n${Math.min(3, st.ex.length)}">${st.ex.slice(0, 3).map(exTile).join("")}</div>` : ""}<h4>${esc(st.name)}</h4><div class="en">${esc(st.en)}</div><p>${esc(st.desc)}</p><p class="vs">${esc(st.vs)}</p>${chipsOf(mineFor(st.match))}</div>`;
  const head = `<div class="ghead" style="--c:${c.color}"><div><h2>${esc(c.name)}</h2><div class="en">${esc(c.en)}</div><div class="ln">${esc(c.line)}</div></div><div class="facts">${c.facts.map(f => `<div><b>${esc(f[0])}</b><span>${esc(f[1])}</span></div>`).join("")}</div></div>
    <div class="gtabs" role="tablist">${tabs.map(([k, n]) => `<button role="tab" data-gt="${k}" aria-selected="${k === tab}">${esc(n)}</button>`).join("")}</div>`;
  const next = (k, label) => `<div class="gnext"><button class="btn" data-gt="${k}">${esc(label)} →</button></div>`;
  let body = "";
  if (tab === "base") {
    const counts = c.styles.map(st => [st, mineFor(st.match).length]).filter(x => x[1]);
    body = `<div class="gintro">${(c.intro || []).map(p => `<p>${esc(p)}</p>`).join("")}</div>
      ${c.keys ? `<div class="gsec"><h3>맛을 정하는 네 가지</h3><div class="gkeys">${c.keys.map(([k, v]) => `<div><b>${esc(k)}</b><p>${esc(v)}</p></div>`).join("")}</div></div>` : `<div class="gsec"><h3>맛의 열쇠</h3><div class="taste">${esc(c.taste)}</div></div>`}
      ${c.serve ? `<div class="gsec"><h3>이렇게 마신다</h3><div class="gserve">${c.serve.map(([k, v]) => `<div><b>${esc(k)}</b><span>${esc(v)}</span></div>`).join("")}</div></div>` : ""}
      <div class="gsec"><h3>내 술장의 ${esc(c.name)}</h3>${mine.length ? `<p class="muted" style="margin:0 0 10px">${mine.length}병 · ${counts.length ? counts.map(([st, n]) => `${esc(st.name)} ${n}`).join(" · ") : "구분별 분류 전"}</p>${chipsOf(mine)}` : `<p class="muted">아직 없다.</p>`}</div>
      ${next("make", "만드는 법 보기")}`;
  } else if (tab === "make") {
    if (c.make) { const ph = (S.meta && S.meta.gphotos) || {};
      body = `<ol class="gflow">${c.make.map((st, i) => `<li><button data-mkgo="${st.k}"><span>${i + 1}</span>${esc(st.t)}</button></li>`).join("")}</ol>
      ${c.make.map((st, i) => { const key = `${c.id}.${st.k}`, pid = ph[key];
        return `<section class="gmk" id="mk-${st.k}"><div class="gfw"><figure class="gfig">${pid ? `<img src="${esc(blob(pid))}" alt="${esc(st.t)} 사진" loading="lazy">` : GART[st.k] ? GART[st.k]() : ""}</figure>
          ${S.admin ? `<div class="gph adm"><button class="btn sm" data-gph="${key}">${pid ? "사진 바꾸기" : "실제 사진 넣기"}</button>${pid ? `<button class="btn sm" data-gphdel="${key}">그림으로 되돌리기</button>` : ""}</div>` : ""}</div>
          <div class="gmkt"><div class="step">${i + 1}단계 · ${esc(st.en)}</div><h3>${esc(st.t)}</h3><p class="lead">${esc(st.lead)}</p>
          <div class="gnums">${st.nums.map(([k, v]) => `<div><span>${esc(k)}</span><b>${esc(v)}</b></div>`).join("")}</div>
          <ul>${st.pts.map(p => `<li>${esc(p)}</li>`).join("")}</ul></div></section>`; }).join("")}
      <div class="gsec"><h3>맛의 열쇠</h3><div class="taste">${esc(c.taste)}</div></div>${next("kind", `${c.name} 구분 보기`)}`; }
    else body = `<div class="gsec"><ol class="steps">${c.how.map(s => `<li>${esc(s)}</li>`).join("")}</ol></div><div class="gsec"><h3>맛의 열쇠</h3><div class="taste">${esc(c.taste)}</div></div>${next("kind", `${c.name} 구분 보기`)}`;
  } else if (tab === "kind") {
    const empty = exSlots(c).filter(x => !ph[x.key]);
    if (S.admin && empty.length) body += `<div class="gfill adm"><span>사진이 없는 대표 병 <b>${empty.length}</b>개</span><button class="btn sm pri" data-gfill="${c.id}">한 번에 채우기</button></div>`;
    const byName = Object.fromEntries(c.styles.map(st => [st.name, st]));
    const ex = c.extra ? `<div class="scroll"><table class="stack"><thead><tr><th>구분</th><th>특징</th>${c.extra.rows.some(r => r[2]) ? "<th>예시</th>" : ""}</tr></thead><tbody>${c.extra.rows.map(r => `<tr><td><b>${esc(r[0])}</b></td><td>${esc(r[1])}</td>${c.extra.rows.some(x => x[2]) ? `<td>${esc(r[2])}</td>` : ""}</tr>`).join("")}</tbody></table></div>` : "";
    body += c.groups ? c.groups.map(gr => `<div class="gsec"><h3>${esc(gr.t)}</h3><p class="gdesc">${esc(gr.d)}</p>
        ${gr.fig === "matrix" ? `<div class="gart">${GART.matrix()}</div>` : gr.fig === "flavor" ? `<div class="gart">${GART.flavor(c.flavor || [])}<p class="muted">대략적인 경향. 같은 산지 안에서도 증류소마다 크게 다르다.</p></div>` : ""}
        ${gr.s ? `<div class="sgrid">${gr.s.map(n => byName[n]).filter(Boolean).map(sty).join("")}</div>` : ""}${gr.regions ? ex : ""}</div>`).join("")
      : `<div class="gsec"><div class="sgrid">${c.styles.map(sty).join("")}</div></div>${c.extra ? `<div class="gsec"><h3>${esc(c.extra.title)}</h3>${ex}</div>` : ""}`;
    if (tabs.some(t => t[0] === "label")) body += next("label", "표기 읽는 법 보기");
  } else {
    body = `${c.label ? `<div class="gsec"><h3>${esc(c.label.title)}</h3><div class="glbl"><div class="gart">${GART.label()}</div><ol>${c.label.marks.map(([k, v]) => `<li><b>${esc(k)}</b><span>${esc(v)}</span></li>`).join("")}</ol></div></div>` : ""}
      ${(c.terms || []).map(t => `<div class="gsec"><h3>${esc(t.t)}</h3><div class="gterms">${t.rows.map(([k, en, v, mt]) => `<div><div class="k"><b>${esc(k)}</b><span>${esc(en)}</span></div><p>${esc(v)}</p>${chipsOf(mt ? mineFor(mt.split("|")) : [])}</div>`).join("")}</div></div>`).join("")}`;
  }
  $("#gbody").innerHTML = head + `<div class="gtab">${body}</div>`;
}
function guideCat(b) {
  if (b.cat === "whisky") return /리큐르/.test(b.type || "") ? "liqueur" : "whisky";
  if (b.cat === "spirit") { const t = (b.type || "") + b.ko; return /진/.test(t) ? "gin" : /보드카/.test(t) ? "vodka" : /데킬라|메스칼/.test(t) ? "tequila" : /럼/.test(t) ? "rum" : /브랜디|코냑/.test(t) ? "brandy" : "vodka"; }
  if (b.cat === "liqueur") return /코코넛 럼/.test(b.type || "") ? "rum" : "liqueur";
  return b.cat;
}

// ───────── 2. 보유 주류 ─────────
function rBottles() {
  const m = model(), q = $("#bq").value.trim().toLowerCase();
  const hits = q ? m.bottles.filter(b => [b.ko, b.en, b.type].join(" ").toLowerCase().includes(q) && (S.admin || b.owned !== false)).slice(0, 8) : [];
  $("#bres").innerHTML = q ? (hits.length ? hits.map(b => `<button data-bfind="${esc(b.id)}"><img src="${esc(shelfImg(b))}" alt=""><span>${esc(b.ko)}<small>${esc((CABS[b.cat] || {}).name || "")}${b.owned === false ? " · 다 마심" : ""}</small></span></button>`).join("") : '<p class="muted" style="font-size:13px;margin:6px 8px">찾는 술이 없다.</p>') : "";
  const gone = m.bottles.filter(b => b.owned === false);
  $("#bgone").innerHTML = S.admin && gone.length ? `<details class="bgone"><summary>다 마신 병 ${gone.length}</summary><div class="bres">${gone.map(b => `<button data-ob="${esc(b.id)}"><img src="${esc(shelfImg(b))}" alt=""><span>${esc(b.ko)}</span></button>`).join("")}</div></details>` : "";
  rHall(m);
}

// ───────── 술장 홀: 종류별 술장을 한 줄로 늘어놓고, 누르면 그 술장으로 카메라가 다가간다 ─────────
const T = (re) => b => re.test((b.type || "") + " " + b.ko);
const CABS = {
  whisky: { name: "위스키", style: "modern", rows: [["sp", "스페이사이드 싱글몰트", "스페이사이드", b => shelfOf(b) === "sp"], ["hw", "하이랜드 · 아일랜드 · 월드 몰트", "하이랜드·월드", b => shelfOf(b) === "hw"], ["bl", "블렌디드 스카치", "블렌디드", b => shelfOf(b) === "bl"], ["am", "아메리칸 위스키", "아메리칸", b => shelfOf(b) === "am"], ["lq", "위스키 리큐르", "리큐르", b => shelfOf(b) === "lq"]] },
  spirit: { name: "진 · 보드카 · 데킬라 · 럼", short: "진·보드카·럼", sign: ["스피릿", "진 · 보드카 · 데킬라 · 럼"], style: "modern", split: 8, rows: [["gin", "진", "진", T(/진\b|진$| 진|런던/)], ["vod", "보드카", "보드카", T(/보드카/)], ["teq", "데킬라 · 메스칼", "데킬라", T(/데킬라|메스칼/)], ["rum", "럼", "럼", T(/럼/)], ["etc", "그 밖의 증류주", "기타", () => true]] },
  korean: { name: "우리술 (전통주)", short: "우리술", sign: ["우리술", "전통주"], style: "korean", rows: [["dist", "증류주 · 소주", "증류주", T(/소주|증류/)], ["brew", "탁주 · 약주 · 과실주", "발효주", T(/탁주|약주|청주|과실주|막걸리/)], ["lq", "우리 리큐르", "리큐르", T(/리큐르/)], ["etc", "그 밖의 우리술", "기타", () => true]] },
  liqueur: { name: "리큐르", style: "modern", rows: [["cc", "커피 · 크림 · 초콜릿", "커피·크림", T(/커피|크림|초콜릿/)], ["fr", "과일 · 꽃 · 코코넛", "과일·꽃", T(/멜론|복숭아|슈냅스|과일|엘더|코코넛|오렌지|큐라소/)], ["bt", "비터 · 허브 · 견과 · 차", "비터·허브", () => true]] },
  wine: { name: "와인", style: "modern", rows: [["w", "와인", "와인", () => true]] },
};
// 네온 간판 색: 술 종류마다 (진·보드카 등이 따로 술장을 가지면 그 색)
const NEON = { whisky: "#ffb14a", spirit: "#5ce1ff", "spirit:gin": "#7dffb8", "spirit:vod": "#b4dcff", "spirit:teq": "#d6ff5a", "spirit:rum": "#ff8f40", "spirit:etc": "#5ce1ff", korean: "#ff6f5e", liqueur: "#ff62d4", wine: "#c38bff" };
// 진·보드카처럼 한 술장에 같이 두다가, 한 종류가 split병 이상이 되면 그 종류만 따로 술장을 준다
const VDEF = {};
const defOf = k => CABS[k] || VDEF[k];
function catGroups(m) { const out = [];
  for (const [k, def] of Object.entries(CABS)) { const list = m.bottles.filter(b => b.cat === k && b.owned !== false);
    if (!def.split) { out.push([k, list]); continue; }
    const by = {}; list.forEach(b => { const g = groupOf(def, b)[0]; (by[g] = by[g] || []).push(b); });
    const own = def.rows.filter(r => (by[r[0]] || []).length >= def.split), rest = def.rows.filter(r => !own.includes(r));
    if (own.length) { const restList = list.filter(b => !own.some(r => r[0] === groupOf(def, b)[0])), present = rest.filter(r => (by[r[0]] || []).length);
      own.forEach(r => { const vk = `${k}:${r[0]}`; VDEF[vk] = { name: r[1], short: r[2], style: def.style, rows: [r], base: k }; out.push([vk, by[r[0]]]); });
      if (restList.length) { VDEF[k + ":rest"] = { ...def, split: 0, rows: rest, sign: def.sign && [def.sign[0], present.map(r => r[2]).join(" · ")], name: present.map(r => r[2]).join(" · ") || def.name, short: present.map(r => r[2]).join("·") || def.short, base: k };
        out.push([k + ":rest", restList]); } }
    else out.push([k, list]); }
  return out; }
function shelfOf(b) { const t = b.type || "", o = b.origin || ""; if (/리큐르/.test(t)) return "lq"; if (/블렌디드/.test(t)) return "bl"; if (/버번|테네시|라이/.test(t) || /미국/.test(o)) return "am"; if (/스페이사이드/.test(o)) return "sp"; return "hw"; }
const MOB = () => innerWidth < 700;
const RM = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
// cat: 지금 다가가 있는 술장(null이면 홀 전체), focus: 확대한 선반, pan/panY: 술장 안에서 끈 거리(화면 px), walk: 홀에서 걸어간 위치(월드 x)
// act: 지금 문이 열린 술장, view: front(정면) · close(가까이) · wide(전체), focus: 가까이서 본 선반
// pan: 끌어서 옮긴 거리(월드 m) [x, y], walk: 전체 보기에서 걸어간 x
const CB = { act: null, view: "front", cat: null, focus: -1, pan: [0, 0], walk: null, drag: null, moved: false, rows: [], order: [], sig: "", mob: null, intro: true, doorT: 0, vel: 0 };
const HL = { cabs: {}, keys: [] };
let H3OK = null;
function shelfImg(b) { return b.cut ? blob(b.cut) : b.shelf || bottleSVG(CATC[b.cat] || CATC.whisky, true); }
const SHELF_MAX = 12;
const groupOf = (def, b) => def.rows.find(r => r[3](b)) || def.rows[def.rows.length - 1];
// 선반(맨 위부터)마다 병 id 목록. 관리자가 정해 둔 순서가 있으면 그대로 쓰고, 새로 들어온 병은 같은 종류가 있는 선반 끝에 놓는다
function shelvesFor(key, list) {
  const def = defOf(key), by = Object.fromEntries(list.map(b => [b.id, b])), saved = ((S.meta || {}).shelves || {})[key];
  if (!Array.isArray(saved)) { const used = new Set(), out = [];
    for (const r of def.rows) { const l = list.filter(b => !used.has(b.id) && r[3](b)); l.forEach(b => used.add(b.id)); for (let i = 0; i < l.length; i += SHELF_MAX) out.push(l.slice(i, i + SHELF_MAX).map(b => b.id)); }
    return out; }
  const seen = new Set(), out = saved.map(row => (Array.isArray(row) ? row : []).filter(id => by[id] && !seen.has(id) && seen.add(id)));
  for (const b of list) { if (seen.has(b.id)) continue; const g = groupOf(def, b)[0]; let at = -1;
    out.forEach((row, i) => { if (row.length < SHELF_MAX && row.some(id => groupOf(def, by[id])[0] === g)) at = i; });
    if (at < 0) at = out.findIndex(r => r.length < SHELF_MAX && !r.length); if (at < 0) { out.push([]); at = out.length - 1; }
    out[at].push(b.id); seen.add(b.id); }
  while (out.length && !out[out.length - 1].length) out.pop();
  return out;
}
// 술장 한 개 = 선반 5단. 선반이 5단을 넘으면 같은 종류의 술장을 옆에 하나 더 놓는다 (위스키, 위스키 2 …)
const SHELF_ROWS = 5;
const unitKey = (cat, i) => i ? `${cat}~${i + 1}` : cat;
// 한 종류의 선반 목록을 술장 단위로 나눈 화면 계획. 선반 하나 = 한 줄(7병 이상이면 두 칸으로 나눔)
function catPlans(cat, list, mob, shelves) {
  const def = defOf(cat), by = Object.fromEntries(list.map(b => [b.id, b])), sh = shelves || shelvesFor(cat, list);
  const units = Math.max(1, Math.ceil(sh.length / SHELF_ROWS)), out = [];
  for (let u = 0; u < units; u++) {
    const off = u * SHELF_ROWS, rows = [], meta = [];
    for (let s = off; s < Math.min(sh.length, off + SHELF_ROWS); s++) { const bs = sh[s].map(id => by[id]).filter(Boolean), cnt = {};
      bs.forEach(b => { const g = groupOf(def, b)[0]; cnt[g] = (cnt[g] || 0) + 1; });
      const top = def.rows.find(r => r[0] === Object.keys(cnt).sort((p, q) => cnt[q] - cnt[p])[0]), lab = top ? [top[0], top[1], top[2]] : ["_e", "빈 선반", "빈 선반"];
      rows.push([lab[0], lab[1], bs, lab[2]]); meta.push({ s, off: 0 }); }
    const maxN = Math.max(0, ...rows.map(r => r[2].length)), twoBay = def.style === "modern" && maxN > 6;
    const halves = rows.map(r => { const l = r[2]; if (!twoBay) return [l, []]; const c = Math.ceil(l.length / 2); return [l.slice(0, c), l.slice(c)]; });
    const n = rows.reduce((a, r) => a + r[2].length, 0), sfx = units > 1 ? ` ${u + 1}` : "";
    out.push({ key: unitKey(cat, u), cat, sign: def.sign ? [def.sign[0] + sfx, def.sign[1]] : null, base: def.base || cat, neon: NEON[cat] || NEON[def.base || cat] || "#ffd08a", idx: u, off, units, def, name: def.name + sfx, short: (def.short || def.name) + sfx, rows, meta, shelves: sh, list, halves, twoBay, n, order: halves.flatMap(h => [...h[0], ...h[1]]).map(b => b.id) });
  }
  return out;
}
const hallPlans = (m, mob) => catGroups(m).flatMap(([k, list]) => catPlans(k, list, mob));
const hallSig = (plans, mob) => mob + JSON.stringify(plans.map(p => [p.key, p.twoBay, p.rows.map(r => [r[0], r[2].map(x => x.id + (x.cut || x.shelf || "") + (x.ml ? "@" + x.ml : ""))])]));
const descRows = (p, R) => Array.from({ length: R }, (_, i) => p.halves[i] ? { a: p.halves[i][0].map(b => b.id), b: p.halves[i][1].map(b => b.id) } : { a: [], b: [] });
function setHL(p) { HL.cabs[p.key] = { cat: p.cat, base: p.base, idx: p.idx, units: p.units, rows: p.rows, order: p.order, n: p.n, name: p.name, short: p.short, meta: p.meta, shelves: p.shelves, list: p.list, twoBay: p.twoBay }; }
// 병이 들어 있는 술장(없으면 그 종류의 첫 술장)
const cabOf = b => HL.keys.find(k => HL.cabs[k].order.includes(b.id)) || HL.keys.find(k => HL.cabs[k].base === b.cat) || HL.keys[0];
async function rHall(m) {
  const slot = $("#cabslot"), mob = MOB(); CB.mob = mob;
  if (H3OK === null) {
    slot.innerHTML = `<div class="stage" id="stage"><canvas id="h3" aria-label="술장 3D 화면"></canvas><div class="h3load" id="h3load">술장 불을 켜는 중…</div></div>`;
    try { H3OK = H3.init($("#h3")); } catch (e) { console.error(e); H3OK = false; }
    if (!H3OK) { slot.innerHTML = `<div class="empty" style="margin:120px auto;max-width:420px">이 기기·브라우저에서는 3D 술장을 그릴 수 없다(WebGL2 필요). 검색으로 술을 찾아 설명을 볼 수 있다.</div>`; return; }
    bindStage();
  }
  if (!H3OK) return;
  const plans = hallPlans(m, mob), keys = plans.map(p => p.key);
  const sig = hallSig(plans, mob);
  if (sig === CB.sig) { hallUI(); return; }
  CB.sig = sig;
  const R = Math.max(3, ...plans.map(p => p.rows.length));
  HL.keys = keys; HL.cabs = {}; plans.forEach(setHL); if (CB.bd) { CB.bd = null; }
  if (!HL.cabs[CB.act]) CB.act = keys.find(k => HL.cabs[k].n) || keys[0];
  setAct(CB.act); if (CB.focus >= CB.rows.length) CB.focus = -1;
  hallUI();
  const src = b => b.cut ? trimSrc(blob(b.cut)) : shelfImg(b);
  const desc = { R, cabs: plans.map(p => ({ key: p.key, style: p.def.style, name: p.name, sign: p.sign, neon: p.neon, n: p.n, twoBay: p.twoBay,
    rows: Array.from({ length: R }, (_, i) => p.halves[i] ? { a: p.halves[i][0].map(b => ({ id: b.id, src: src(b), ml: +b.ml || 0 })), b: p.halves[i][1].map(b => ({ id: b.id, src: src(b), ml: +b.ml || 0 })) } : { a: [], b: [] }) })) };
  const first = CB.intro; CB.intro = false;
  if ((await H3.build(desc, "")) === false) return; // 더 새 데이터로 다시 짓는 중
  const ld = $("#h3load"); if (ld) ld.classList.add("off");
  if (first && !RM()) { // 처음: 어두운 곳에서 멀리서 다가오고, 술장 불이 켜진 뒤 문이 열린다
    const t = camPose(); H3.setOpen(null); H3.setCam(V3.add(t.p, [-1.6, -.25, 2.4]), V3.add(t.t, [-1.2, -.2, 0]), 0);
    requestAnimationFrame(() => { H3.setCam(t.p, t.t, 1900); setTimeout(doors, 1300); });
  } else { doors(); syncCam(false); }
}
const V3 = { add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]] };
function setAct(k) { CB.act = k; const c = HL.cabs[k]; CB.rows = c ? c.rows : []; CB.order = c ? c.order : []; CB.cat = CB.view === "close" ? k : null; S.f.bc = c ? c.cat : k; }
function doors() { H3.setOpen(CB.act); }
function hallUI() {
  const hall = $("#hall"); if (!hall || !HL.keys.length) return; hall.dataset.mode = CB.view;
  const hi = CB.view === "wide" ? nearestCab() : CB.act;
  $("#bnav").innerHTML = HL.keys.map(k => { const c = HL.cabs[k]; return `<button data-cabgo="${k}" aria-pressed="${k === hi}" style="--c:${CATC[c.base]}"><i></i>${esc(c.short || c.name)}<span class="n">${c.n}</span></button>`; }).join("");
  const pb = $("#bnav [aria-pressed=true]"); if (pb) { const nv = $("#bnav"); nv.scrollTo({ left: pb.offsetLeft - nv.clientWidth / 2 + pb.offsetWidth / 2, behavior: "smooth" }); }
  const total = HL.keys.reduce((a, k) => a + HL.cabs[k].n, 0), c = HL.cabs[CB.act];
  $("#hview").innerHTML = `<button data-hview="front" aria-pressed="${CB.view !== "wide"}">정면</button><button data-hview="wide" aria-pressed="${CB.view === "wide"}">전체</button>`;
  if (CB.view === "close") { $("#hudtl").innerHTML = `<button class="back" data-hview="front">← 술장 앞으로</button><div class="ttl"><h1>${esc(c.name)}</h1></div><div class="chips cabchips" id="cabchips"></div>`; drawChips(); }
  else $("#hudtl").innerHTML = `<div class="ttl"><h1>우리들의 술장</h1><p><span class="mono">${total}</span>병 · 술장 ${HL.keys.length}개</p></div>`;
  const groups = []; (c ? c.rows : []).forEach(r => { if (!r[2].length) return; const g = groups.find(x => x[0] === r[3]); if (g) g[1] += r[2].length; else groups.push([r[3], r[2].length]); });
  $("#hinfo").innerHTML = CB.view === "wide" ? "" : `<b><span class="mono">${HL.keys.indexOf(CB.act) + 1}</span>${esc(MOB() && c.short ? c.short : c.name)}</b><span>${c.n ? `${c.n}병 · ${groups.map(g => esc(g[0]) + " " + g[1]).join(" · ")}` : "아직 비어 있다"}</span>`;
  $("#cabctl").innerHTML = CB.view === "close" && CB.rows.length > 1 ? `<button data-cabnav="-1" aria-label="위 선반">↑</button><button data-cabnav="1" aria-label="아래 선반">↓</button><button data-cabnav="0" aria-label="술장 전체 보기">⤢</button>` : "";
  const arr = CB.arr && S.admin; hall.classList.toggle("arranging", !!arr);
  $("#hhint").textContent = arr ? "병을 끌어 다른 선반이나 자리로 옮긴다 · 놓으면 바로 저장된다" : CB.view === "wide" ? "끌어서 둘러보고, 술장을 누르면 그 앞으로 간다" : CB.view === "front" ? "병을 누르면 꺼내 보고, 선반을 누르면 가까이 간다 · 끌거나 ‹ ›로 옆 술장" : "끌어서 둘러보기 · 술장 바깥을 누르거나 Esc로 물러난다";
  const ac = $("#arrctl"); if (ac) { const saved = ((S.meta || {}).shelves || {})[(HL.cabs[CB.act] || {}).cat];
    ac.innerHTML = `<button class="btn sm${arr ? " pri" : ""}" data-arr="toggle" aria-pressed="${!!arr}">${arr ? "정리 끝" : "병 정리"}</button>${arr && Array.isArray(saved) ? (CB.rsT && CB.rsK === CB.act ? `<button class="btn sm pri" data-arr="reset">한 번 더 누르면 되돌린다</button>` : `<button class="btn sm" data-arr="reset">기본 순서로</button>`) : ""}`; }
}
// ── 병 정리(관리자): 병을 끌어 선반·순서를 바꾸고 db(meta/shelves)에 저장 ──
function setArr(on) { CB.arr = !!on && S.admin; if (CB.arr) { closeSpot && SP.id && closeSpot(); if (CB.view === "wide") goFront(CB.act); } hallUI(); }
const built = key => H3.S && H3.S.cabs[key];
// 지금 지은 술장 모양(술장 수·줄 수·칸 수·칸 너비)으로는 못 담는 배치인가
function structural(plans, cat) { const ps = plans.filter(p => p.cat === cat), have = HL.keys.filter(k => HL.cabs[k].cat === cat);
  if (ps.length !== have.length) return true;
  return ps.some(p => { const c = built(p.key); return !c || p.rows.length > c.R || p.twoBay !== !!c.inner[1] || p.halves.some(h => h[0].length > c.per || h[1].length > c.per); }); }
const catOfKey = k => (HL.cabs[k] || {}).cat;
function bottleDown(id, e) {
  const c = HL.cabs[CB.act]; if (!c) return false; let s0 = -1, i0 = -1;
  c.shelves.forEach((r, s) => { const i = r.indexOf(id); if (i >= 0) { s0 = s; i0 = i; } }); if (s0 < 0) return false;
  CB.bd = { id, cat: c.cat, list: c.list, from: [s0, i0], base: c.shelves.map(r => r.filter(x => x !== id)), x: e.clientX, y: e.clientY, moved: false, cur: null };
  return true; }
// 손가락이 가리키는 선반(전체 선반 번호)과 그 선반 안 순서(칸 → 왼쪽부터)
function dropAt(bd, uk, sl, x) {
  const s = HL.cabs[uk].idx * SHELF_ROWS + sl.ri, B = H3.S.bottles, cur = bd.shelves || bd.base;
  const ids = (cur[s] || []).filter(id => id !== bd.id && B[id]);
  const idx = ids.filter(id => B[id].bi < sl.bi || (B[id].bi === sl.bi && B[id].tgt[0] < x)).length;
  return { s, idx: Math.min(idx, (bd.base[s] || []).length), full: (bd.base[s] || []).length >= SHELF_MAX }; }
const withAt = (base, at, id) => { const o = base.map(r => r.slice()); while (o.length <= at.s) o.push([]); o[at.s].splice(at.idx, 0, id); return o; };
function previewArr(bd, shelves, settle) {
  const ps = catPlans(bd.cat, bd.list, CB.mob, shelves); bd.shelves = shelves;
  ps.forEach(p => { const c = built(p.key); if (c) H3.arrange(p.key, descRows(p, c.R), settle ? null : bd.id); }); }
function bottleMove(e) {
  const bd = CB.bd; if (!bd.moved && Math.hypot(e.clientX - bd.x, e.clientY - bd.y) < 6) return; bd.moved = true; CB.moved = true;
  const pt = H3.planeAt(e.clientX, e.clientY, -H3.CFG.D * .45 + .1); if (!pt) return; H3.dragTo(bd.id, pt[0], pt[1]);
  // 같은 종류의 술장(위스키 · 위스키 2 …) 어디로든 옮길 수 있다
  let uk = null, sl = null; for (const k of HL.keys) { if (catOfKey(k) !== bd.cat) continue; const r = H3.slotAt(k, pt[0], pt[1]); if (r && r.inside) { uk = k; sl = r; break; } }
  if (!sl) { if (bd.cur) { bd.cur = null; previewArr(bd, withAt(bd.base, { s: bd.from[0], idx: bd.from[1] }, bd.id)); } return; }
  const at = dropAt(bd, uk, sl, pt[0]); if (bd.cur && at.s === bd.cur.s && at.idx === bd.cur.idx) return; bd.cur = at;
  if (!at.full) previewArr(bd, withAt(bd.base, at, bd.id)); }
function bottleUp() {
  const bd = CB.bd; CB.bd = null; H3.endDrag(); if (!bd) return;
  const back = withAt(bd.base, { s: bd.from[0], idx: bd.from[1] }, bd.id);
  if (!bd.moved || !bd.cur || bd.cur.full) { if (bd.cur && bd.cur.full) toast(`한 선반에는 ${SHELF_MAX}병까지 놓을 수 있다`); previewArr(bd, back, true); return; }
  const next = withAt(bd.base, bd.cur, bd.id);
  if (JSON.stringify(next) === JSON.stringify(back)) { previewArr(bd, back, true); return; }
  commitShelves(bd.cat, next); }
async function commitShelves(cat, shelves) {
  const all = { ...((S.meta || {}).shelves || {}) };
  if (shelves) { const cl = shelves.map(r => r.slice()); while (cl.length && !cl[cl.length - 1].length) cl.pop(); all[cat] = cl; } else delete all[cat];
  S.meta = { ...(S.meta || {}), shelves: all };
  const plans = hallPlans(model(), CB.mob), ps = plans.filter(p => p.cat === cat), c3 = built(ps[0].key);
  if (!c3 || structural(plans, cat) || Math.max(3, ...plans.map(x => x.rows.length)) !== c3.R) { CB.sig = ""; render(); }
  else { ps.forEach(p => { H3.arrange(p.key, descRows(p, built(p.key).R)); H3.label(p.key, p.n); setHL(p); });
    if (catOfKey(CB.act) === cat) { setAct(CB.act); if (CB.focus >= CB.rows.length) CB.focus = -1; } CB.sig = hallSig(plans, CB.mob); hallUI(); drawChips(); }
  if (!(await put("meta/shelves", { shelves: all }))) return;
  toast(shelves ? "병 자리를 저장했다" : "기본 순서로 되돌렸다"); }
function nearestCab() { const S3 = H3.S; if (!S3) return CB.act || HL.keys[0]; const x = H3.cam.t[0]; let best = HL.keys[0], d = 1e9; for (const k of HL.keys) { const c = S3.cabs[k]; if (!c) continue; const dd = Math.abs((c.x0 + c.x1) / 2 - x); if (dd < d) { d = dd; best = k; } } return best; }
function drawChips() {
  const el = $("#cabchips"); if (!el) return;
  const gs = []; CB.rows.forEach(([k, n, l, sh], i) => { if (!l.length) return; const g = gs[gs.length - 1]; if (g && g.k === k && g.to === i - 1) { g.n += l.length; g.to = i; } else gs.push({ k, sh, i, to: i, n: l.length }); });
  el.innerHTML = CB.rows.length > 1 ? `<button class="chip" data-shelf="-1" aria-pressed="${CB.focus === -1}">전체</button>` + gs.map(g => `<button class="chip" data-shelf="${g.i}" aria-pressed="${CB.focus >= g.i && CB.focus <= g.to}">${esc(g.sh)} <span class="n">${g.n}</span></button>`).join("") : "";
}
// 화면 위 제목·아래 목록을 피한 영역
function hudArea() { const st = $("#stage"), mob = st && st.clientWidth < 700, hud = document.querySelector(".hud.top");
  const top = Math.max(mob ? 110 : 90, hud ? hud.offsetHeight - (mob ? 26 : 44) : 0);
  if (CB.view === "close") { const W = st ? st.clientWidth : 1000, left = W >= 1100 ? Math.min(420, Math.max(340, (W - 1280) / 2 + 360)) : 0;
    return { top: mob ? 150 : left ? 96 : 150, bot: mob ? 80 : 84, left, right: left ? 24 : 0 }; }
  return { top, bot: mob ? 110 : 150, left: 0, right: 0 }; }
// 카메라 자세(위치 p, 바라보는 점 t)
function camPose() {
  const S3 = H3.S; if (!S3 || !S3.cabs[CB.act]) return null; const c = S3.cabs[CB.act], a = hudArea(), [Wv] = H3.size, mob = Wv < 700, D = H3.CFG.D;
  if (CB.view === "wide") { const f = H3.fit([S3.x0 + .7, 0, S3.x1 - .7, S3.Hm + .55], 0, a);
    const t = Math.tan(H3.CFG.fov / 2), d = f.p[2], halfW = d * t * Wv / H3.size[1], lo = S3.x0 + halfW, hi = S3.x1 - halfW;
    let x = CB.walk == null ? f.t[0] : CB.walk; x = lo > hi ? f.t[0] : Math.max(lo, Math.min(hi, x)); CB.walk = x; return { p: [x, f.p[1], f.p[2]], t: [x, f.t[1], f.t[2]] }; }
  if (CB.view === "front") { const w = c.x1 - c.x0, cx = (c.x0 + c.x1) / 2, ww = w / (mob ? .94 : .6);
    const f = H3.fit([cx - ww / 2, 0, cx + ww / 2, c.h + .62], 0, a); const dx = CB.pan[0]; return { p: [f.p[0] + dx, f.p[1], f.p[2]], t: [f.t[0] + dx, f.t[1], f.t[2]] }; }
  // 가까이: 선반 한 칸 또는 술장 전체
  let rect, zf;
  if (CB.focus < 0 || CB.rows.length < 2) { rect = [c.x0 - .02, .05, c.x1 + .02, c.h + .02]; zf = 0; }
  else { const r = c.rows[c.R - 1 - CB.focus]; const [ix0, ix1] = [c.inner[0][0], c.inner[c.inner.length - 1][1]]; rect = [ix0 - .02, r.y0 - .03, ix1 + .02, r.y1 + .05]; zf = -D * .3; }
  const f = H3.fit(rect, zf, a, CB.focus < 0 ? 1 : 1.08);
  // 끌기 범위: 술장 안에서만
  const t = Math.tan(H3.CFG.fov / 2), d = f.p[2] - zf, hw = d * t * Wv / H3.size[1], hh = d * t;
  const mx = Math.max(0, (c.x1 - c.x0) / 2 - hw + .25), my = Math.max(.15, c.h / 2 - hh + .2);
  CB.pan[0] = Math.max(-mx, Math.min(mx, CB.pan[0])); CB.pan[1] = Math.max(-my, Math.min(my, CB.pan[1]));
  return { p: [f.p[0] + CB.pan[0], f.p[1] + CB.pan[1], f.p[2]], t: [f.t[0] + CB.pan[0], f.t[1] + CB.pan[1], f.t[2]] };
}
function syncCam(anim, dur) { const t = camPose(); if (!t) return 0; const d = anim && !RM() ? (dur || 950) : 0; H3.setCam(t.p, t.t, d, hallUI); return d; }
function layoutCab() { syncCam(false); }
function goFront(k) {
  if (!HL.cabs[k]) return; const moved = k !== CB.act; CB.view = "front"; setAct(k); CB.focus = -1; CB.pan = [0, 0]; CB.walk = null;
  if (moved) H3.setOpen(null); hallUI(); const D = syncCam(true, moved ? 1000 : 800);
  clearTimeout(CB.doorT); CB.doorT = setTimeout(doors, moved ? D * .55 : 0);
}
function goClose(ri) { const c = HL.cabs[CB.act]; if (!c || !c.n) return; CB.view = "close"; setAct(CB.act); CB.focus = ri != null && ri >= 0 && ri < CB.rows.length ? ri : (MOB() && CB.rows.length > 1 ? 0 : -1); CB.pan = [0, 0]; doors(); hallUI(); syncCam(true, 900); }
function goWide() { CB.view = "wide"; setAct(CB.act); CB.walk = null; CB.pan = [0, 0]; hallUI(); syncCam(true, 1000); }
function enterCab(k) { if (!k) return goFront(CB.act); if (k === CB.act && CB.view === "front") return goClose(); goFront(k); }
function leaveCab() { if (CB.view === "close") goFront(CB.act); }
function stepCab(n) {
  if (CB.view === "wide") { const S3 = H3.S, i0 = HL.keys.indexOf(nearestCab()), i = Math.max(0, Math.min(HL.keys.length - 1, i0 + n)), c = S3.cabs[HL.keys[i]]; CB.walk = (c.x0 + c.x1) / 2; syncCam(true, 800); return; }
  const i = HL.keys.indexOf(CB.act) + n; if (i < 0 || i >= HL.keys.length) return; goFront(HL.keys[i]);
}
function focusShelf(i) { if (CB.view !== "close") return goClose(i); CB.focus = i; CB.pan = [0, 0]; drawChips(); syncCam(true, 800); }
function bindStage() {
  const st = $("#stage"); if (!st || st.dataset.b) return; st.dataset.b = 1;
  const wpp = () => { const [Wv, Hv] = H3.size, c = H3.cam, d = Math.hypot(c.p[0] - c.t[0], c.p[1] - c.t[1], c.p[2] - c.t[2]); return 2 * d * Math.tan(H3.CFG.fov / 2) / Hv; };
  st.addEventListener("pointerdown", e => { if (e.button > 0 || e.target.closest(".ctl")) return; cancelAnimationFrame(CB.glide);
    if (CB.arr && S.admin && CB.view !== "wide") { const h = H3.pick(e.clientX, e.clientY);
      if (h && h.type === "bottle" && h.cab === CB.act && bottleDown(h.id, e)) { CB.moved = false; try { st.setPointerCapture(e.pointerId); } catch {} return; } }
    CB.drag = { x: e.clientX, y: e.clientY, p: CB.pan.slice(), w: CB.walk, k: wpp(), lx: e.clientX, lt: performance.now() }; CB.vel = 0; CB.moved = false; });
  st.addEventListener("pointermove", e => {
    if (CB.bd) { bottleMove(e); st.style.cursor = "grabbing"; return; }
    const d = CB.drag;
    if (!d) { if (e.pointerType === "mouse" && H3.S) { const now = performance.now(); if (now - (CB.hv || 0) > 70) { CB.hv = now; const h = H3.pick(e.clientX, e.clientY); st.style.cursor = CB.arr && h && h.type === "bottle" && h.cab === CB.act ? "grab" : h ? (h.type === "bottle" || h.cab !== CB.act || CB.view === "wide" ? "pointer" : CB.view === "front" ? "zoom-in" : "grab") : (CB.view === "close" ? "zoom-out" : "grab"); } } return; }
    const dx = e.clientX - d.x, dy = e.clientY - d.y; if (Math.hypot(dx, dy) > 8) CB.moved = true; if (!CB.moved) return;
    const now = performance.now(); CB.vel = (e.clientX - d.lx) / Math.max(1, now - d.lt); d.lx = e.clientX; d.lt = now;
    if (CB.view === "close") { CB.pan = [d.p[0] - dx * d.k, d.p[1] + dy * d.k]; }
    else if (CB.view === "front") { CB.pan = [d.p[0] - dx * d.k, 0]; }
    else { CB.walk = d.w - dx * d.k; }
    const t = camPose(); if (t) H3.setCam(t.p, t.t, 0);
  });
  const up = () => { if (CB.bd) { bottleUp(); setTimeout(() => (CB.moved = false), 0); return; } const d = CB.drag; if (!d) return; CB.drag = null; const moved = CB.moved; setTimeout(() => (CB.moved = false), 0);
    if (!moved || CB.view === "close") return;
    if (CB.view === "front") { // 손을 뗀 곳에서 가장 가까운 술장(빠르게 밀었으면 그 방향 다음 술장)으로 붙는다
      let k = nearestCab(); const i = HL.keys.indexOf(k), v = CB.vel;
      if (k === CB.act && Math.abs(v) > .45) { const j = i + (v < 0 ? 1 : -1); if (j >= 0 && j < HL.keys.length) k = HL.keys[j]; }
      return goFront(k);
    }
    if (!RM()) { let v = CB.vel * 16 * d.k; const glide = () => { v *= .92; CB.walk -= v; const t = camPose(); if (!t) return; H3.setCam(t.p, t.t, 0); if (Math.abs(v) > .002) CB.glide = requestAnimationFrame(glide); else hallUI(); }; CB.glide = requestAnimationFrame(glide); } };
  addEventListener("pointerup", up); addEventListener("pointercancel", up);
  st.addEventListener("click", e => { if (CB.moved || e.target.closest("button")) return; const h = H3.pick(e.clientX, e.clientY);
    if (!h) { if (CB.view === "close") goFront(CB.act); return; }
    if (h.cab !== CB.act || CB.view === "wide") return goFront(h.cab);
    if (h.type === "bottle") return CB.arr ? null : openSpot(h.id);
    if (CB.view === "front") return goClose(h.ri);
    if (h.ri >= 0) focusShelf(h.ri); });
  st.addEventListener("wheel", e => { if (!H3.S) return; e.preventDefault();
    const dd = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
    if (CB.view === "front") { const now = performance.now(); if (Math.abs(dd) < 8 || now - (CB.wl || 0) < 650) return; CB.wl = now; return stepCab(dd > 0 ? 1 : -1); }
    const k = wpp();
    if (CB.view === "close") { if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) CB.pan[0] += e.deltaX * k; else CB.pan[1] -= e.deltaY * k; }
    else CB.walk = (CB.walk || 0) + dd * k;
    const t = camPose(); if (t) H3.setCam(t.p, t.t, 0); clearTimeout(CB.wt); CB.wt = setTimeout(hallUI, 160); }, { passive: false });
}

// ── 병 확대 보기 (스포트라이트) ──
const SP = { id: null, from: null };
const ease = "cubic-bezier(.2,.8,.2,1)";
function spotHTML(id) {
  const m = model(), b = m.byB[id]; if (!b) return "";
  const t = b.taste || [], a = m.avg("b", id), row = CB.rows.find(r => r[2].some(x => x.id === id));
  const cs = [...(m.usedBy[id] || [])].map(x => m.byC[x]).filter(Boolean).slice(0, 10);
  const i = CB.order.indexOf(id);
  return `<div class="nav"><button data-spnav="-1" aria-label="이전 병" ${i <= 0 ? "disabled" : ""}>‹</button><button data-spnav="1" aria-label="다음 병" ${i >= CB.order.length - 1 ? "disabled" : ""}>›</button><button data-spclose aria-label="닫기">✕</button></div>
  <div class="stg"><img class="big" id="spbig" src="${esc(shelfImg(b))}"${b.cut ? ` data-trim="${esc(blob(b.cut))}"` : ""} alt="${esc(b.ko)}">${!b.cut && S.admin && !b.shelf ? `<div class="ph-empty">실제 병 사진을 넣으면 여기에 크게 보인다</div>` : ""}</div>
  <div class="pane"><div class="pin"><div class="kick">${esc(row ? row[1] : (CABS[b.cat] || {}).name || "")}${i >= 0 ? ` · ${i + 1} / ${CB.order.length}` : ""}</div><h2>${esc(b.ko)}</h2><div class="en">${esc(b.en || "")}</div>
    <div class="tg">${[b.type, b.abv, b.origin, S.admin && b.level ? "남은 양 " + b.level : ""].filter(x => x && x !== "-").map(x => `<span>${esc(x)}</span>`).join("")}${a != null ? `<span class="stars">${stars(a)}</span>` : ""}</div>
    <p>${esc(b.desc || "")}</p>
    ${t.some(Boolean) || b.serve ? `<dl>${[["향", t[0]], ["맛", t[1]], ["여운", t[2]], ["즐기는 법", b.serve]].filter(x => x[1]).map(([k, v]) => `<dt>${k}</dt><dd>${esc(v)}</dd>`).join("")}</dl>` : ""}
    ${cs.length ? `<h4>이 술로 만드는 칵테일</h4><div class="cks">${cs.map(c => `<button data-oc="${esc(c.id)}"><img src="${esc(cImg(c))}" alt=""><span>${esc(c.ko)}</span><span class="dot ${ST[sv(c.id)][2]}"></span></button>`).join("")}</div>` : ""}
    <div class="act"><button class="btn pri" data-ob="${esc(id)}">자세히 · 시음 후기</button>${S.admin ? `<button class="btn" data-bcut="${esc(id)}">${b.cut ? "병 사진 바꾸기" : "실제 병 사진 넣기"}</button>${b.cut ? `<button class="btn" data-bcutdel="${esc(id)}">사진 빼기</button>` : ""}` : ""}<button class="btn" data-spclose>술장으로</button></div></div></div>`;
}
async function openSpot(id, fromBtn) {
  const sp = $("#spot"); SP.id = id; SP.from = fromBtn || null;
  sp.classList.remove("ready", "show"); sp.innerHTML = spotHTML(id); sp.classList.add("on"); document.body.style.overflow = "hidden";
  const big = $("#spbig"); big.style.visibility = "hidden";
  // 다듬은 사진을 먼저 준비해 두어 날아가는 도중에 그림이 바뀌지 않게 한다
  const tu = big.dataset.trim; if (tu) { big.removeAttribute("data-trim"); big.src = await trimSrc(tu); }
  try { await big.decode(); } catch {}
  void sp.offsetWidth;
  const a = H3.ok && H3.S ? H3.rect(id) : (fromBtn && fromBtn.getBoundingClientRect());
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (a && !reduce) {
    const z = big.getBoundingClientRect();
    const fly = document.createElement("img"); fly.className = "fly"; fly.src = big.src; Object.assign(fly.style, { left: a.left + "px", top: a.top + "px", width: a.width + "px", height: a.height + "px" });
    sp.appendChild(fly); if (H3.ok) H3.hide(id, true); sp.classList.add("show");
    const an = fly.animate([{ left: a.left + "px", top: a.top + "px", width: a.width + "px", height: a.height + "px" }, { left: z.left + "px", top: z.top + "px", width: z.width + "px", height: z.height + "px" }], { duration: 700, easing: ease, fill: "forwards" });
    await an.finished.catch(() => {}); big.style.visibility = ""; fly.remove();
  }
  big.style.visibility = ""; sp.classList.add("show", "ready"); sp.querySelector("[data-spclose]").focus({ preventScroll: true });
}
async function closeSpot() {
  const sp = $("#spot"); if (!sp.classList.contains("on")) return;
  const big = $("#spbig"), a = SP.id && H3.ok && H3.S ? H3.rect(SP.id) : null;
  sp.classList.remove("ready", "show");
  if (big && a && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
    const z = big.getBoundingClientRect();
    const fly = document.createElement("img"); fly.className = "fly"; fly.src = big.src; sp.appendChild(fly); big.style.visibility = "hidden";
    await fly.animate([{ left: z.left + "px", top: z.top + "px", width: z.width + "px", height: z.height + "px" }, { left: a.left + "px", top: a.top + "px", width: a.width + "px", height: a.height + "px" }], { duration: 480, easing: ease, fill: "forwards" }).finished.catch(() => {});
  } else await new Promise(r => setTimeout(r, 300));
  if (H3.ok) H3.hideAll();
  sp.classList.remove("on"); sp.innerHTML = ""; SP.id = null; if (!S.modal.length) document.body.style.overflow = "";
}
function stepSpot(n) {
  const i = CB.order.indexOf(SP.id) + n; if (i < 0 || i >= CB.order.length) return;
  const id = CB.order[i]; if (H3.ok) { H3.hideAll(); H3.hide(id, true); }
  const sp = $("#spot"); SP.id = id; sp.innerHTML = spotHTML(id); trimImgs(sp); sp.classList.add("show", "ready");
  const big = $("#spbig"), pin = sp.querySelector(".pin"), kf = d => [{ opacity: 0, transform: `translateX(${n * d}px)` }, { opacity: 1, transform: "none" }];
  if (big && big.animate) big.animate(kf(40), { duration: 450, easing: ease });
  if (pin && pin.animate) pin.animate(kf(24), { duration: 450, easing: ease });
}
function refreshSpot() { if (SP.id && $("#spot").classList.contains("ready") && model().byB[SP.id]) { const sp = $("#spot"); sp.innerHTML = spotHTML(SP.id); trimImgs(sp); sp.classList.add("ready"); } }

// ── 사진 배경 자동 제거 ──
function pickFile() { const f = $("#file"); return new Promise(res => { f.value = ""; f.onchange = () => res(f.files[0] || null); f.click(); }); }
// ───────── 병 사진 배경 지우기 편집기 ─────────
// 배경 클릭(비슷한 색 영역 채우기, 경계선은 넘지 않음) + 지우기/살리기 붓 + 병 영역 상자
const CE = { st: null };
async function startCut(id) {
  if (!S.assets) { toast("사진 올리기는 관리자(편집 권한)만 할 수 있다"); return; }
  const file = await pickFile(); if (!file) return;
  if (file.size > 20 * 1024 * 1024) return toast("20MB 이하 사진만 올릴 수 있다");
  let bmp; try { bmp = await createImageBitmap(file); } catch { return toast("사진을 읽지 못했다"); }
  const s = Math.min(1, 1100 / Math.max(bmp.width, bmp.height)), w = Math.round(bmp.width * s), h = Math.round(bmp.height * s), N = w * h;
  const cv = document.createElement("canvas"); cv.width = w; cv.height = h; const x = cv.getContext("2d", { willReadFrequently: true });
  x.imageSmoothingQuality = "high"; x.drawImage(bmp, 0, 0, w, h);
  const src = x.getImageData(0, 0, w, h).data;
  // 잡티를 줄인 판단용 사본과 경계 세기
  const bl = new Float32Array(N * 3), tmp = new Float32Array(N * 3);
  for (let y = 0; y < h; y++) for (let X = 0; X < w; X++) { const p = y * w + X; for (let c = 0; c < 3; c++) { let v = 0, k = 0; for (let o = -1; o <= 1; o++) { const xx = X + o; if (xx < 0 || xx >= w) continue; v += src[(y * w + xx) * 4 + c]; k++; } tmp[p * 3 + c] = v / k; } }
  for (let y = 0; y < h; y++) for (let X = 0; X < w; X++) { const p = y * w + X; for (let c = 0; c < 3; c++) { let v = 0, k = 0; for (let o = -1; o <= 1; o++) { const yy = y + o; if (yy < 0 || yy >= h) continue; v += tmp[(yy * w + X) * 3 + c]; k++; } bl[p * 3 + c] = v / k; } }
  const gr = new Float32Array(N);
  for (let y = 1; y < h - 1; y++) for (let X = 1; X < w - 1; X++) { const p = y * w + X; let gx = 0, gy = 0; for (let c = 0; c < 3; c++) { gx += Math.abs(bl[(p + 1) * 3 + c] - bl[(p - 1) * 3 + c]); gy += Math.abs(bl[(p + w) * 3 + c] - bl[(p - w) * 3 + c]); } gr[p] = Math.max(gx, gy) / 2; }
  const bs = bgStats(src, w, h);   // 단색(흰) 배경이면 허용 범위를 좁히고 색 따라가기를 끈다 → 흰 병이 같이 지워지지 않게
  CE.st = { id, file, w, h, N, src, bl, gr, tol: bs.tol, drift: !bs.uniform, shape: bs.uniform, edge: true, auto: true, tool: "fill", brush: 18, ops: [], box: null, ghost: true, A: null };
  S.modal.push({ kind: "cut", id }); modalDirty = false; drawModal(); $("#ov").classList.add("on"); document.body.style.overflow = "hidden";
}
function mCut() {
  const st = CE.st; if (!st) return null;
  const tb = (k, n, tip) => `<button type="button" class="seg${st.tool === k ? " on" : ""}" data-cetool="${k}" title="${tip}">${n}</button>`;
  return `<h2 style="font-family:var(--serif);font-size:26px;margin-bottom:6px">병 사진 배경 지우기</h2>
  <p class="muted" style="margin:0 0 12px;font-size:14px">지울 배경을 눌러 고른다. 비슷한 색이 이어진 곳까지만 지워지고 병의 윤곽선은 넘지 않는다. 덜 지워진 곳은 <b>지우기 붓</b>으로, 잘못 지워진 병 안쪽은 <b>살리기 붓</b>으로 고친다. 배경이 복잡하면 먼저 <b>병 영역</b>으로 병만 상자로 감싸자.</p>
  <div class="ced">
    <div class="cecv chk"><canvas id="cecv" width="${st.w}" height="${st.h}"></canvas></div>
    <div class="cepan">
      <div class="segs">${tb("fill", "배경 클릭", "누른 곳과 비슷한 색의 배경을 지운다")}${tb("erase", "지우기 붓", "문질러 지운다")}${tb("keep", "살리기 붓", "문질러 되살린다")}${tb("box", "병 영역", "병을 상자로 감싸면 바깥은 모두 지운다")}</div>
      <label class="rng">색 허용 범위 <b id="cetolv">${st.tol}</b><input type="range" min="6" max="90" value="${st.tol}" id="cetol"></label>
      <label class="rng">붓 크기 <b id="cebrv">${st.brush}</b><input type="range" min="4" max="70" value="${st.brush}" id="cebr"></label>
      <label class="ck"><input type="checkbox" id="ceauto" ${st.auto ? "checked" : ""}> 사진 가장자리 배경 자동으로 지우기</label>
      <label class="ck"><input type="checkbox" id="ceedge" ${st.edge ? "checked" : ""}> 병 윤곽선 넘지 않기</label>
      <label class="ck"><input type="checkbox" id="ceshape" ${st.shape ? "checked" : ""}> 병 모양대로 메우기 <span class="muted" style="font-size:12px">(흰 병이 같이 지워질 때)</span></label>
      <label class="ck"><input type="checkbox" id="ceghost" ${st.ghost ? "checked" : ""}> 지운 부분 흐리게 보기</label>
      <div class="chips"><button type="button" class="btn sm" data-ceundo>되돌리기</button><button type="button" class="btn sm ghost" data-ceclear>처음부터</button></div>
      <div class="chips" style="margin-top:auto"><button class="btn pri" data-cutsave="cut">이대로 저장</button><button class="btn" data-cutsave="orig">배경 그대로 저장</button><button class="btn ghost" data-cancel>취소</button></div>
    </div>
  </div>`;
}
function ceMount() {
  const st = CE.st, cv = $("#cecv"); if (!st || !cv || cv.dataset.on) return; cv.dataset.on = 1; modalDirty = true;
  const pos = e => { const r = cv.getBoundingClientRect(); return [Math.round((e.clientX - r.left) / r.width * st.w), Math.round((e.clientY - r.top) / r.height * st.h)]; };
  const scale = () => st.w / cv.getBoundingClientRect().width;
  let cur = null;
  cv.addEventListener("pointerdown", e => {
    e.preventDefault(); cv.setPointerCapture(e.pointerId); const [x, y] = pos(e);
    if (st.tool === "fill") { st.ops.push({ t: "fill", x, y }); ceRun(); return; }
    if (st.tool === "box") { cur = { t: "box", x0: x, y0: y, x1: x, y1: y }; return; }
    cur = { t: st.tool, r: Math.max(2, st.brush * scale() / 2), pts: [[x, y]] }; ceDraw(cur);
  });
  cv.addEventListener("pointermove", e => {
    if (!cur) return; const [x, y] = pos(e);
    if (cur.t === "box") { cur.x1 = x; cur.y1 = y; } else cur.pts.push([x, y]); ceDraw(cur);
  });
  const up = () => { if (!cur) return; const c = cur; cur = null;
    if (c.t === "box") { const b = { x0: Math.max(0, Math.min(c.x0, c.x1)), y0: Math.max(0, Math.min(c.y0, c.y1)), x1: Math.min(st.w, Math.max(c.x0, c.x1)), y1: Math.min(st.h, Math.max(c.y0, c.y1)) }; if (b.x1 - b.x0 > 12 && b.y1 - b.y0 > 12) st.ops.push({ t: "box", ...b }); }
    else st.ops.push(c);
    ceRun(); };
  cv.addEventListener("pointerup", up); cv.addEventListener("pointercancel", up);
  const deb = (() => { let t; return () => { clearTimeout(t); t = setTimeout(ceRun, 120); }; })();
  $("#cetol").oninput = e => { st.tol = +e.target.value; $("#cetolv").textContent = st.tol; deb(); };
  $("#cebr").oninput = e => { st.brush = +e.target.value; $("#cebrv").textContent = st.brush; };
  $("#ceauto").onchange = e => { st.auto = e.target.checked; ceRun(); };
  $("#ceedge").onchange = e => { st.edge = e.target.checked; ceRun(); };
  $("#ceshape").onchange = e => { st.shape = e.target.checked; ceRun(); };
  $("#ceghost").onchange = e => { st.ghost = e.target.checked; ceDraw(); };
  ceRun();
}
function ceRun() {
  const st = CE.st; if (!st) return; const { w, h, N, bl, gr, src } = st, tol = st.tol;
  const bg = new Uint8Array(N), keep = new Uint8Array(N), ref = new Int32Array(N).fill(-1);
  const stamp = (o, arr, v) => { const r = o.r, r2 = r * r; let prev = null; for (const pt of o.pts) { const seg = prev ? Math.ceil(Math.hypot(pt[0] - prev[0], pt[1] - prev[1]) / (r / 2)) : 1; for (let s = 1; s <= seg; s++) { const cx = prev ? prev[0] + (pt[0] - prev[0]) * s / seg : pt[0], cy = prev ? prev[1] + (pt[1] - prev[1]) * s / seg : pt[1];
      for (let y = Math.max(0, Math.floor(cy - r)); y <= Math.min(h - 1, Math.ceil(cy + r)); y++) for (let x = Math.max(0, Math.floor(cx - r)); x <= Math.min(w - 1, Math.ceil(cx + r)); x++) if ((x - cx) ** 2 + (y - cy) ** 2 <= r2) arr[y * w + x] = v; } prev = pt; } };
  // 살리기 붓은 채우기도 막는다
  st.ops.forEach(o => { if (o.t === "keep") stamp(o, keep, 1); });
  const box = [...st.ops].reverse().find(o => o.t === "box");
  if (box) for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (x < box.x0 || x >= box.x1 || y < box.y0 || y >= box.y1) bg[y * w + x] = 1;
  const G = st.edge ? 16 + tol * 0.9 : 1e9;
  const Q = new Int32Array(N); let qh = 0, qt = 0;
  const cd = (p, r) => Math.abs(bl[p * 3] - bl[r * 3]) + Math.abs(bl[p * 3 + 1] - bl[r * 3 + 1]) + Math.abs(bl[p * 3 + 2] - bl[r * 3 + 2]);
  const seed = (p, r) => { if (p < 0 || p >= N || keep[p] || ref[p] >= 0) return; if (cd(p, r) > tol * 1.5) return; ref[p] = r; bg[p] = 1; Q[qt++] = p; };
  if (st.auto) { const bx = box || { x0: 0, y0: 0, x1: w, y1: h }; const X0 = bx.x0, Y0 = bx.y0, X1 = bx.x1 - 1, Y1 = bx.y1 - 1;
    for (let x = X0; x <= X1; x += 2) { seed(Y0 * w + x, Y0 * w + x); seed(Y1 * w + x, Y1 * w + x); }
    for (let y = Y0; y <= Y1; y += 2) { seed(y * w + X0, y * w + X0); seed(y * w + X1, y * w + X1); } }
  st.ops.forEach(o => { if (o.t === "fill") { const p = Math.min(h - 1, Math.max(0, o.y)) * w + Math.min(w - 1, Math.max(0, o.x)); keep[p] = 0; ref[p] = -1; seed(p, p); } });
  while (qh < qt) { const p = Q[qh++], px = p % w, r = ref[p];
    for (let k = 0; k < 4; k++) { const q = k === 0 ? (px > 0 ? p - 1 : -1) : k === 1 ? (px < w - 1 ? p + 1 : -1) : k === 2 ? p - w : p + w;
      if (q < 0 || q >= N || ref[q] >= 0 || keep[q]) continue;
      if (gr[q] > G) continue;
      if (cd(q, r) > tol * 1.5) continue;
      // 배경이 서서히 변하면 기준색도 따라간다(경계선 안쪽에서만)
      ref[q] = !st.drift || cd(q, r) < tol * 0.5 ? r : q; bg[q] = 1; Q[qt++] = q; } }
  if (st.shape) { const b0 = bg.slice(); bottleShape(bg, w, h, box); for (let p = 0; p < N; p++) if (b0[p] && !bg[p]) keep[p] = 1; }   // 메운 곳은 가장자리 투명 처리에서도 살린다
  // 붓은 순서대로 덮어쓴다
  st.ops.forEach(o => { if (o.t === "erase") stamp(o, bg, 1); else if (o.t === "keep") stamp(o, bg, 0); });
  // 작은 부스러기(남은 배경 점) 없애기
  const lab = new Int32Array(N), sizes = [0]; let L = 0;
  for (let p = 0; p < N; p++) if (!bg[p] && !lab[p]) { L++; let n = 0; qh = qt = 0; Q[qt++] = p; lab[p] = L;
    while (qh < qt) { const a = Q[qh++], ax = a % w; n++; for (const q of [ax > 0 ? a - 1 : -1, ax < w - 1 ? a + 1 : -1, a - w, a + w]) if (q >= 0 && q < N && !bg[q] && !lab[q]) { lab[q] = L; Q[qt++] = q; } } sizes.push(n); }
  const big = Math.max(0, ...sizes), minKeep = Math.max(40, big * 0.02);
  for (let p = 0; p < N; p++) if (!bg[p] && sizes[lab[p]] < minKeep && !keep[p]) bg[p] = 1;
  // 부드러운 가장자리: 경계 근처 2px 안에서 배경색과의 거리로 투명도, 이어서 살짝 흐림
  const A = new Float32Array(N); for (let p = 0; p < N; p++) A[p] = bg[p] ? 0 : 1;
  const nearBg = new Uint8Array(N);
  for (let p = 0; p < N; p++) if (!bg[p]) { const px = p % w; for (let dy = -2; dy <= 2 && !nearBg[p]; dy++) for (let dx = -2; dx <= 2; dx++) { const x = px + dx, q = p + dy * w + dx; if (x < 0 || x >= w || q < 0 || q >= N) continue; if (bg[q]) { nearBg[p] = 1; break; } } }
  const bgc = new Float32Array(N * 3);
  for (let p = 0; p < N; p++) if (nearBg[p]) { const px = p % w; let r = 0, g = 0, b = 0, n = 0;
    for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) { const x = px + dx, q = p + dy * w + dx; if (x < 0 || x >= w || q < 0 || q >= N || !bg[q]) continue; const s = ref[q] >= 0 ? ref[q] : q; r += bl[s * 3]; g += bl[s * 3 + 1]; b += bl[s * 3 + 2]; n++; }
    if (n) { bgc[p * 3] = r / n; bgc[p * 3 + 1] = g / n; bgc[p * 3 + 2] = b / n; const dist = Math.abs(bl[p * 3] - bgc[p * 3]) + Math.abs(bl[p * 3 + 1] - bgc[p * 3 + 1]) + Math.abs(bl[p * 3 + 2] - bgc[p * 3 + 2]);
      const t = Math.min(1, Math.max(0, (dist - tol * 0.6) / (tol * 1.6 + 10))); A[p] = keep[p] ? 1 : Math.max(0.25, t * t * (3 - 2 * t)); } }
  const K = [1, 2, 1], T2 = new Float32Array(N), A2 = new Float32Array(N);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let v = 0, k = 0; for (let i = -1; i <= 1; i++) { const xx = x + i; if (xx < 0 || xx >= w) continue; v += A[y * w + xx] * K[i + 1]; k += K[i + 1]; } T2[y * w + x] = v / k; }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let v = 0, k = 0; for (let i = -1; i <= 1; i++) { const yy = y + i; if (yy < 0 || yy >= h) continue; v += T2[yy * w + x] * K[i + 1]; k += K[i + 1]; } A2[y * w + x] = v / k; }
  const out = new ImageData(w, h), d = out.data;
  for (let p = 0; p < N; p++) { let a = bg[p] && !nearBg[p] ? Math.min(A2[p], 0.5) * 0.6 : A2[p]; if (!bg[p] && !nearBg[p]) a = 1; a = Math.min(1, Math.max(0, (a - 0.08) / 0.84));
    if (a < 0.01) { d[p * 4 + 3] = 0; continue; }
    for (let c = 0; c < 3; c++) { let v = src[p * 4 + c]; if (a < 0.999 && nearBg[p] | bg[p]) { const B = bgc[p * 3 + c] || bl[p * 3 + c]; v = (v - (1 - a) * B) / a; } d[p * 4 + c] = Math.max(0, Math.min(255, v)); }
    d[p * 4 + 3] = Math.round(a * 255); }
  st.out = out; st.bg = bg; ceDraw();
}
function ceDraw(live) {
  const st = CE.st, cv = $("#cecv"); if (!st || !cv || !st.out) return; const x = cv.getContext("2d");
  x.clearRect(0, 0, st.w, st.h);
  if (st.ghost) { if (!st.ghostC) { const g = document.createElement("canvas"); g.width = st.w; g.height = st.h; const im = new ImageData(new Uint8ClampedArray(st.src), st.w, st.h); g.getContext("2d").putImageData(im, 0, 0); st.ghostC = g; } x.globalAlpha = 0.22; x.drawImage(st.ghostC, 0, 0); x.globalAlpha = 1; }
  if (!st.outC) st.outC = document.createElement("canvas"); st.outC.width = st.w; st.outC.height = st.h; st.outC.getContext("2d").putImageData(st.out, 0, 0); x.drawImage(st.outC, 0, 0);
  if (live) { x.save(); x.lineWidth = Math.max(2, st.w / 300);
    if (live.t === "box") { x.strokeStyle = "#E7B95A"; x.setLineDash([10, 8]); x.strokeRect(live.x0, live.y0, live.x1 - live.x0, live.y1 - live.y0); }
    else { x.strokeStyle = live.t === "erase" ? "rgba(220,60,60,.75)" : "rgba(60,170,110,.75)"; x.lineCap = x.lineJoin = "round"; x.lineWidth = live.r * 2; x.beginPath(); live.pts.forEach(([a, b], i) => i ? x.lineTo(a, b) : x.moveTo(a, b)); if (live.pts.length === 1) x.lineTo(live.pts[0][0] + .1, live.pts[0][1]); x.stroke(); }
    x.restore(); }
}
// 투명 PNG를 병 크기에 꼭 맞게 잘라 높이를 1000px로 맞춘다 → 술장에서 병 크기가 일정해진다
function trimCanvas(cv) {
  const w = cv.width, h = cv.height, d = cv.getContext("2d", { willReadFrequently: true }).getImageData(0, 0, w, h).data;
  const rows = new Uint32Array(h), cols = new Uint32Array(w);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (d[(y * w + x) * 4 + 3] > 100) { rows[y]++; cols[x]++; }
  const rt = Math.max(2, w * 0.01), ct = Math.max(2, h * 0.01);
  let y0 = 0, y1 = h - 1, x0 = 0, x1 = w - 1;
  while (y0 < h && rows[y0] < rt) y0++; while (y1 > y0 && rows[y1] < rt) y1--;
  while (x0 < w && cols[x0] < ct) x0++; while (x1 > x0 && cols[x1] < ct) x1--;
  if (y1 - y0 < 10 || x1 - x0 < 4) { x0 = 0; y0 = 0; x1 = w - 1; y1 = h - 1; }
  const pad = Math.round((y1 - y0) * 0.01), cx = Math.max(0, x0 - pad), cy = Math.max(0, y0 - pad), cw = Math.min(w, x1 + pad + 1) - cx, ch = Math.min(h, y1 + pad + 1) - cy;
  // 위쪽 5%는 비워 두어 기본 병 그림과 키를 맞춘다
  const k = 950 / ch, out = document.createElement("canvas"); out.width = Math.max(1, Math.round(cw * k)); out.height = 1000;
  const o = out.getContext("2d"); o.imageSmoothingQuality = "high"; o.drawImage(cv, cx, cy, cw, ch, 0, 50, out.width, 950); return out;
}
// 예전에 올린(여백이 남은) 사진도 화면에서는 잘라서 보여 준다
const TRIM = new Map();
function trimSrc(url) {
  if (TRIM.has(url)) return TRIM.get(url);
  const pr = new Promise(res => { const im = new Image(); im.crossOrigin = "anonymous"; im.onload = () => { try { const c = document.createElement("canvas"); c.width = im.naturalWidth; c.height = im.naturalHeight; c.getContext("2d").drawImage(im, 0, 0); trimCanvas(c).toBlob(b => res(b ? URL.createObjectURL(b) : url), "image/png"); } catch { res(url); } }; im.onerror = () => res(url); im.src = (window.HB && HB.cors ? HB.cors(url) : url); });
  TRIM.set(url, pr); return pr;
}
function trimImgs(root) { (root || document).querySelectorAll("img[data-trim]").forEach(img => { const u = img.dataset.trim; img.removeAttribute("data-trim"); trimSrc(u).then(t => { if (t !== u) img.src = t; }); }); }
async function saveCut(which) {
  const st = CE.st; if (!st) return; toast("사진 올리는 중…");
  try {
    const c = document.createElement("canvas"); c.width = st.w; c.height = st.h; const x = c.getContext("2d");
    if (which === "cut") x.putImageData(st.out, 0, 0); else x.putImageData(new ImageData(new Uint8ClampedArray(st.src), st.w, st.h), 0, 0);
    const fin = which === "cut" ? trimCanvas(c) : c;
    const blobv = await new Promise(res => fin.toBlob(res, which === "cut" ? "image/png" : "image/jpeg", 0.9));
    const r = await S.assets.upload(blobv, { type: which === "cut" ? "image/png" : "image/jpeg" });
    const b = model().byB[st.id]; if (await saveItem("bottles", { ...b, cut: r.id })) toast("술장에 실제 사진을 넣었다");
  } catch (e) { toast("업로드 실패: " + (e && e.message || "")); }
  CE.st = null; backM();
}
// ───────── 3. 칵테일 ─────────
// 칵테일 북에 넘길 자료: 분류(장)마다 칵테일. 맛은 재료와 양으로 어림한다(0~5)
const TW = { sweetsour: [1.2, 1.3, 0, 0, 0], limecordial: [1.5, 1.2, 0, 0, 0], grenadine: [3, 0, 0, 0, 0], canesyrup: [3, 0, 0, 0, 0], bluesyrup: [3, 0, 0, 0, 0], gingerale: [.6, 0, 0, 1, 0], tonic: [.4, 0, .7, 1, 0], singha: [0, 0, 0, 1, 0], cola: [.7, 0, 0, 1, 0], cider: [.7, .1, 0, 1, 0], lime: [0, 2.6, 0, 0, 0], lemon: [0, 2.6, 0, 0, 0], grapes: [.4, .2, 0, 0, 0], ginger: [0, 0, .3, 0, 0], egg: [0, 0, 0, 0, 1.6], milk: [.2, 0, 0, 0, 1.5], cream: [.2, 0, 0, 0, 2], butter: [0, 0, 0, 0, 1.5], condensed: [2.5, 0, 0, 0, 1.5], oj: [.6, .35, 0, 0, 0], pineapple: [.7, .35, 0, 0, .2], cranberry: [.5, .5, .1, 0, 0], grapefruit: [.3, .5, .6, 0, 0], tomato: [0, .3, 0, 0, 0], coconutmilk: [.5, 0, 0, 0, 1.5], coffee: [0, 0, 1.2, 0, 0], tea: [.1, 0, .3, 0, 0], honey: [2.5, 0, 0, 0, 0], sugar: [3, 0, 0, 0, 0], choco: [1.5, 0, .3, 0, .5], jam: [2.5, .3, 0, 0, 0], vermouth: [.8, 0, .5, 0, 0], bitters: [0, 0, 6, 0, 0], prosecco: [.2, .3, 0, 1, 0], triplesec: [2, .1, .1, 0, 0], darkrum: [.2, 0, 0, 0, 0], gingerbeer: [.6, 0, .2, 1, 0], orgeat: [2.5, 0, 0, 0, .3], orangecuracao: [2, .1, .1, 0, 0],
  campari: [.8, 0, 2.5, 0, 0], campneg: [.8, 0, 1.6, 0, 0], baileys: [1.5, 0, 0, 0, 1.6], kahlua: [2, 0, .5, 0, 0], kahluasc: [2.2, 0, .3, 0, .3], mozart: [2, 0, .2, 0, .8], malibu: [1.6, 0, 0, 0, .3], malibulime: [1.6, .3, 0, 0, .2], ihwa: [.5, .3, 0, 0, .6], esriesling: [.5, .4, 0, 0, 0], esrose: [.4, .3, 0, 0, 0], bluewhale: [.2, .4, 0, 0, 0], bokbunja: [1.2, .2, 0, 0, 0] };
const TCUT = [[.15, .35, .6, .9, 1.3], [.05, .15, .3, .45, .6], [.05, .15, .35, .6, 1], [.2, .4, .55, .65, .75], [.05, .2, .4, .7, 1]];
const AROMA = { sweetsour: "레몬·라임", limecordial: "라임", lime: "라임", lemon: "레몬", mint: "민트", basil: "바질", cucumber: "오이", ginger: "생강", gingerale: "생강", gingerbeer: "생강", coffee: "커피", kahlua: "커피", kahluasc: "커피·캐러멜", choco: "초콜릿", mozart: "초콜릿", cream: "크림", milk: "우유", baileys: "크림·위스키", coconutmilk: "코코넛", malibu: "코코넛", malibulime: "코코넛·라임", pineapple: "파인애플", oj: "오렌지", triplesec: "오렌지 껍질", orangecuracao: "오렌지 껍질", curacao: "오렌지 껍질", bluesyrup: "오렌지", grapefruit: "자몽", cranberry: "베리", jam: "베리", grenadine: "석류", honey: "꿀", nghoney: "꿀", jdhoney: "꿀·바닐라", jdapple: "사과", spice: "시나몬", campari: "쌉쌀한 오렌지 껍질", campneg: "쌉쌀한 허브", bitters: "향신료", vermouth: "허브·와인", orgeat: "아몬드", disaronno: "아몬드", midori: "멜론", peach: "복숭아", stg: "엘더플라워", hermes: "녹차", nocturne: "녹차", takara: "청포도", grapes: "청포도", tomato: "토마토", sauce: "후추·스파이스", tea: "홍차", prosecco: "청사과", bokbunja: "복분자", ngrose: "장미", damsol: "솔잎", hwayo: "쌀", egg: "부드러운 거품" };
const ABV_I = { triplesec: 30, orangecuracao: 30, darkrum: 40, vermouth: 16, prosecco: 11, bitters: 44 };
function tasteOf(c, m) { let tot = 0, alc = 0; const acc = [0, 0, 0, 0, 0], aro = [];
  for (const l of c.ing || []) { const id = l.req && l.req[0] && l.req[0][0]; if (!id) continue;
    const a = String(l.a || "").toLowerCase(), mm = a.match(/([\d.]+)\s*ml/), oz = a.match(/([\d.]+)\s*oz/), da = a.match(/([\d.]+)\s*(dash|대시)/);
    const v = mm ? +mm[1] : oz ? +oz[1] * 30 : da ? +da[1] : /대시|dash/.test(a) ? 1 : /tsp|티스푼|작은술/.test(a) ? 5 : /tbsp|큰술|테이블/.test(a) ? 15 : /가득|채우|업|up/.test(a) ? (["singha", "tonic", "cola", "cider", "gingerale", "gingerbeer", "prosecco"].includes(id) ? 120 : 60) : /조각|개|잎|웨지|슬라이스|장|줌|알|꼬집|약간/.test(a) ? 4 : 15;
    const b = m.byB[id], w = TW[id] || (b && (b.cat === "liqueur" || /리큐르/.test(b.type || "")) ? [2, 0, 0, 0, 0] : [0, 0, 0, 0, 0]);
    tot += v; w.forEach((x, k) => acc[k] += v * x);
    // 예상 도수: 병의 도수(없으면 종류별 대략값) × 양
    let ab = ABV_I[id] || 0; if (b) { const n = parseFloat(String(b.abv || "").replace(/[^\d.~]/g, "").split("~")[0]); ab = n > 0 ? n : b.cat === "whisky" ? 42 : b.cat === "spirit" ? 40 : b.cat === "wine" ? 12 : b.cat === "liqueur" ? 22 : /탁주|약주|막걸리|과실주/.test(b.type || "") ? 12 : 25; }
    alc += v * ab;
    let ar = AROMA[id]; if (!ar && b) { const t = (b.type || "") + " " + (b.origin || ""); ar = /버번|테네시|미국/.test(t) ? "바닐라·캐러멜" : b.cat === "whisky" ? "몰트·오크" : /진/.test(t) ? "주니퍼" : /데킬라|메스칼/.test(t) ? "아가베" : /럼/.test(t) ? "사탕수수" : /와인/.test(t) ? "포도" : ""; }
    if (ar) ar.split("·").forEach(x => { if (!aro.includes(x)) aro.push(x); }); }
  const r = acc.map(x => tot ? x / tot : 0), lv = r.map((x, k) => TCUT[k].filter(t => x >= t).length);
  const abv = { "0%": 0, "낮음": 2, "중간": 3, "높음": 5 }[c.abv]; if (lv[4] >= 2) aro.push("크리미한 질감");
  // 섞을 때 녹는 얼음물까지 쳐서 잔 속 도수를 어림한다
  const tech = c.tech || "", dil = /셰이크/.test(tech) ? 1.28 : /스터/.test(tech) ? 1.22 : /뜨겁게|레이어|샷/.test(tech) ? 1 : 1.1, pct = c.abv === "0%" ? 0 : tot ? Math.round(alc / (tot * dil)) : null;
  const [sw, so, bi, fz, cr] = lv, st = abv == null ? 2 : abv, words = [];
  if (sw >= 4) words.push("달콤한"); else if (sw >= 2) words.push("은은히 단"); if (so >= 3) words.push("상큼한"); if (bi >= 3) words.push("쌉쌀한"); if (fz >= 3) words.push("톡 쏘는"); if (cr >= 2) words.push("부드러운");
  words.push(st >= 4 ? "묵직한" : st <= 1 ? "술기운이 거의 없는" : st <= 2 ? "가벼운" : "적당히 센");
  const occ = /뜨겁게/.test(tech) || c.sec === "winter" ? "추운 날 몸을 데우고 싶을 때" : st === 0 ? "술 없이 분위기만 내고 싶을 때" : bi >= 3 ? "식사 전, 입맛을 돋우고 싶을 때" : cr >= 2 || (sw >= 4 && /커피|초콜릿/.test(aro.join())) ? "식후에 디저트 대신" : /레이어|샷/.test(tech) ? "여럿이 모여 건배할 때" : st >= 4 || /스터/.test(tech) ? "늦은 밤, 천천히 한 잔" : fz >= 3 && st <= 2 ? "더운 날 가볍게, 식사와 함께" : so >= 3 ? "상큼하게 기분 전환하고 싶을 때" : "부담 없이 언제든";
  return { taste: [["단맛", lv[0]], ["신맛", lv[1]], ["쓴맛", lv[2]], ["탄산", lv[3]], ["도수", st]], aroma: aro.slice(0, 6), mood: words.slice(0, 3).join(" · "), occ, pct }; }
function bookData() { const m = model(), secs = S.base.sections || {};
  const keys = [...Object.keys(secs), ...new Set(m.cocktails.map(c => c.sec).filter(k => !secs[k]))];
  const chapters = keys.map(k => { const items = m.cocktails.filter(c => c.sec === k).map(c => { const st = sv(c.id), tz = tasteOf(c, m);
      return { id: c.id, ko: c.ko, en: c.en, base: c.base, glass: c.glass, food: c.food, desc: c.desc, mood: tz.mood, occ: tz.occ, pct: tz.pct, img: cImg(c), photo: !!c.photo, dot: ST[st][2], stl: ST[st][0], ok: st === "ok", taste: tz.taste, aroma: tz.aroma, ingN: (c.ing || []).map(l => l.n) }; });
    return { key: k, name: secs[k] ? secs[k].name : (k === "mine" ? "내 레시피" : k), color: "#" + ((secs[k] && secs[k].color) || "77706A"), items, ok: items.filter(x => x.ok).length }; }).filter(ch => ch.items.length);
  const total = m.cocktails.length, ok = chapters.reduce((a, c) => a + c.ok, 0), KS = S.admin ? ["ok", "ez", "no"] : ["ok", "x"];
  return { chapters, total, stat: `${total}가지 · 지금 바로 만들 수 있는 것 ${ok}가지`, legend: KS.map(k => [ST[k][2], ST[k][0]]),
    sig: JSON.stringify(chapters.map(c => [c.key, c.name, c.items.map(i => [i.id, i.dot, i.img, i.ko, i.desc && i.desc.length, i.taste.map(x => x[1]).join("")].join("|"))])) }; }
function rCocktails() {
  const bm = S.f.cv !== "list"; $("#v-cocktails").classList.toggle("bookm", bm);
  if (bm) { if (!BOOK.ready) BOOK.mount($("#cbook"), { data: bookData, open: id => { if (!S.modal.length) S.mt = "book"; openOrPush("c", id); }, adminBar: () => S.admin ? `<button class="btn sm pri" data-act="newCocktail">+ 레시피</button>` : "" });
    if (!BOOK.entered) BOOK.intro(); else BOOK.update(); return; }
  const m = model(), secs = S.base.sections;
  const cnt = { ok: 0, ez: 0, no: 0, x: 0 }; m.cocktails.forEach(c => cnt[sv(c.id)]++);
  const tot = m.cocktails.length || 1, KS = S.admin ? ["ok", "ez", "no"] : ["ok", "x"];
  if (!S.admin && !["all", "ok", "x", "fav"].includes(S.f.c)) S.f.c = "all";
  if (S.admin && S.f.c === "x") S.f.c = "all";
  const prevN = $("#meter strong") ? Number($("#meter strong").dataset.v || 0) : 0;
  $("#meter").innerHTML = `<div class="big"><strong data-v="${prevN}">${prevN}</strong><span>가지를 지금 바로 만들 수 있다 <span class="muted">· 전체 ${m.cocktails.length}가지</span></span></div>
    <div class="stack" aria-hidden="true">${KS.map(k => `<span data-w="${cnt[k] / tot * 100}" style="width:${document.body.dataset.anim === "1" ? 0 : cnt[k] / tot * 100}%;background:${ST[k][3]}"></span>`).join("")}</div>
    <div class="leg">${KS.map(k => `<span><span class="dot ${ST[k][2]}"></span> ${ST[k][0]} <b>${cnt[k]}</b></span>`).join("")}</div>`;
  $("#cf").innerHTML = [["all", "전체", m.cocktails.length], ...KS.map(k => [k, ST[k][0], cnt[k]]), ["fav", "★ 4점 이상", m.cocktails.filter(c => (m.avg("c", c.id) || 0) >= 4).length], ...(S.admin ? [["made", "만들어 본 것", m.cocktails.filter(c => S.made[c.id]?.n).length]] : [])]
    .map(([k, n, c]) => `<button class="chip" data-cf="${k}" aria-pressed="${S.f.c === k}">${ST[k] ? `<span class="dot ${ST[k][2]}"></span>` : ""}${esc(n)} <span class="n">${c}</span></button>`).join("");
  const sel = $("#csec"), used = [...new Set(m.cocktails.map(c => c.sec))];
  const opts = `<option value="all">모든 분류</option>` + used.map(k => `<option value="${esc(k)}">${esc(secs[k]?.name || (k === "mine" ? "내 레시피" : k))}</option>`).join("");
  countTo($("#meter strong"), cnt.ok);
  requestAnimationFrame(() => requestAnimationFrame(() => document.querySelectorAll("#meter .stack span").forEach(sp => (sp.style.width = sp.dataset.w + "%"))));
  if (sel.dataset.o !== opts) { sel.innerHTML = opts; sel.dataset.o = opts; } sel.value = used.includes(S.f.csec) ? S.f.csec : "all";
  const q = $("#cq").value.trim().toLowerCase();
  let list = m.cocktails.filter(c => {
    const st = sv(c.id);
    if (S.f.c === "fav" ? (m.avg("c", c.id) || 0) < 4 : S.f.c === "made" ? !S.made[c.id]?.n : S.f.c !== "all" && st !== S.f.c) return false;
    if (sel.value !== "all" && c.sec !== sel.value) return false;
    return !q || [c.ko, c.en, c.base, ...(c.ing || []).map(l => l.n)].join(" ").toLowerCase().includes(q);
  });
  $("#csort").querySelector('[value="made"]').hidden = !S.admin;
  const so = $("#csort").value, rank = { ok: 0, ez: 1, no: 2 };
  if (so === "name") list.sort((a, b) => a.ko.localeCompare(b.ko, "ko"));
  else if (so === "ready") list.sort((a, b) => rank[m.status[a.id].s] - rank[m.status[b.id].s]);
  else if (so === "made" && !S.admin) list.sort((a, b) => a.ko.localeCompare(b.ko, "ko"));
  else if (so === "made" && S.admin) list.sort((a, b) => (S.made[b.id]?.n || 0) - (S.made[a.id]?.n || 0));
  else if (so === "score") list.sort((a, b) => (m.avg("c", b.id) || 0) - (m.avg("c", a.id) || 0));
  $("#clist").innerHTML = list.length ? list.map(c => ccard(c, m)).join("") : `<div class="empty" style="grid-column:1/-1">조건에 맞는 칵테일이 없다.</div>`;
}
function ccard(c, m) {
  const st = m.status[c.id], k = sv(c.id), a = m.avg("c", c.id), n = S.admin ? S.made[c.id]?.n || 0 : 0;
  const miss = k === "ok" ? "" : `<div class="miss"><span class="pill ${ST[k][1]}">${ST[k][0]}</span> ${S.admin ? `<span class="muted">${esc([...st.mN, ...st.mE].slice(0, 3).join(", "))}${st.mN.length + st.mE.length > 3 ? " 외" : ""}</span>` : ""}</div>`;
  return `<button class="card ccard" style="--sc:${ST[k][3]};--i:${CI++}" data-oc="${esc(c.id)}"><div class="ph">${imgTag(cImg(c), c.ko, !!c.photo)}${n ? `<span class="badge">${n}번 만듦</span>` : ""}</div><div class="tx"><h3>${esc(c.ko)}</h3><div class="en">${esc(c.en)}</div><div class="ds">${esc(c.desc)}</div>${miss}<div class="ft"><span class="tag">${esc(c.base || "")}</span><span class="stars">${a != null ? stars(a) : ""}</span></div></div></button>`;
}

// ───────── 4. 재료 ─────────
function unlockCount(id, m) {
  // 이 재료를 가지면 '바로 가능'이 되는 칵테일 수
  let n = 0; const set = m.usedBy[id]; if (!set) return 0;
  for (const cid of set) { const s = m.status[cid]; if (!s || s.s === "ok") continue;
    const c = m.byC[cid]; let ok = true;
    for (const l of c.ing || []) { if (l.opt) continue; for (const g of l.req || []) { const ids = g.filter(x => m.byB[x] || m.byI[x]); if (!ids.length) continue; if (!ids.some(x => x === id || m.owned(x))) ok = false; } }
    if (ok) n++; }
  return n;
}
function rPantry() {
  const m = model(), q = $("#pq").value.trim().toLowerCase();
  const have = m.ingredients.filter(i => i.owned).length;
  $("#pf").innerHTML = [["all", "전체", m.ingredients.length], ["have", "있음", have], ["need", "없음", m.ingredients.length - have]].map(([k, n, c]) => `<button class="chip" data-pf="${k}" aria-pressed="${S.f.p === k}">${k === "have" ? '<span class="dot d-ok"></span>' : k === "need" ? '<span class="dot d-no"></span>' : ""}${n} <span class="n">${c}</span></button>`).join("");
  const unl = m.ingredients.filter(i => !i.owned).map(i => [i, unlockCount(i.id, m)]).filter(x => x[1] > 0).sort((a, b) => b[1] - a[1]).slice(0, 6);
  $("#shop").innerHTML = unl.length ? unl.map(([i, n]) => `<div><strong>+${n}</strong><b>${esc(i.name)}</b><span class="muted" style="display:block;font-size:13px">${i.easy ? "마트·편의점에서 쉽게" : "주류 매장에서"}</span></div>`).join("") : `<div class="muted">지금 재료로 더 열 수 있는 칵테일이 없다.</div>`;
  let list = m.ingredients.filter(i => !q || [i.name, ...(i.keys || [])].join(" ").toLowerCase().includes(q));
  if (S.f.p === "have") list = list.filter(i => i.owned); if (S.f.p === "need") list = list.filter(i => !i.owned);
  const cats = Object.keys(ICAT);
  const bottlesOwned = m.bottles.filter(b => b.owned !== false);
  let html = cats.map(k => { const l = list.filter(i => (i.cat || "pantry") === k); if (!l.length) return "";
    return `<div class="pgroup"><h2>${esc(ICAT[k])} <span class="muted" style="font-size:14px;font-weight:400">${l.filter(i => i.owned).length}/${l.length} 있음</span></h2><div class="plist">${l.map(i => {
      const used = m.usedBy[i.id] ? m.usedBy[i.id].size : 0, un = i.owned ? 0 : unlockCount(i.id, m);
      return `<div class="ing${i.owned ? " have" : ""}"><button class="sw" role="switch" aria-checked="${!!i.owned}" aria-label="${esc(i.name)} 보유" data-tog="${esc(i.id)}"></button><div class="nm"><b>${esc(i.name)}</b><span>${used ? `칵테일 ${used}가지에 쓰임` : "아직 쓰는 레시피 없음"}${un ? ` · <span class="up">있으면 +${un}</span>` : ""}${!i.easy && !i.owned ? " · 주요 재료" : ""}</span></div><button class="iconbtn" data-oi="${esc(i.id)}" aria-label="${esc(i.name)} 수정">✎</button></div>`; }).join("")}</div></div>`; }).join("");
  if (S.f.p !== "need" && !q) html += `<div class="pgroup"><h2>술 (우리들의 술장 탭에서 관리) <span class="muted" style="font-size:14px;font-weight:400">${bottlesOwned.length}병</span></h2><div class="chips">${bottlesOwned.map(b => `<button class="chip" data-ob="${esc(b.id)}"><span class="dot d-ok"></span>${esc(b.ko)}</button>`).join("")}</div></div>`;
  $("#plist").innerHTML = html || `<div class="empty">조건에 맞는 재료가 없다.</div>`;
}

// ───────── 5. 마셔 봅시다 ─────────
// 계획은 두 종류: 관리자가 연 '이리 오시오!'(host), 손님이 조르는 '술 가져와!'(ask)
const KIND = { host: "이리 오시오!", ask: "술 가져와!" }, MAXREQ = 3;
const kindOf = s => s.kind || (s.by && memOf(s.by) && memOf(s.by).role !== "admin" ? "ask" : "host");
// 비공개 계획: 관리자와 올린 사람에게만 보인다
const seeSess = s => !s.priv || S.admin || (!!S.me && s.by === S.me);
const rsvpOf = (sid, uid) => S.rsvps.find(r => r.sid === sid && r.by === uid);
const inMenu = (s, id) => (s.items || []).some(i => i.t === "c" && i.id === id);
function replyBox(s, past) { const r = s.reply, sid = esc(s.id);
  const st = r ? (r.st === "ok" ? `<b>예! 갑니다요!</b>` : `<b>이 날은 안되겄슈...</b>${r.why ? `<p>${esc(r.why)}</p>` : ""}`) : `<b>답을 기다리는 중</b><p>관리자가 보고 답해 준다.</p>`;
  return `<div class="reply ${r ? "r-" + r.st : "r-wait"}"><div class="rt">${st}</div>${S.admin && !past ? `<div class="chips"><button class="btn sm ${r && r.st === "ok" ? "pri" : ""}" type="button" data-sreply="${sid}|ok">예! 갑니다요!</button><button class="btn sm ${r && r.st === "no" ? "pri" : ""}" type="button" data-sreply="${sid}|no">이 날은 안되겄슈...</button></div>
    <div class="why" id="why-${sid}" hidden><textarea placeholder="안 되는 이유를 적어 주자 (예: 그날은 출장이라…)" maxlength="200">${esc(r && r.why || "")}</textarea><div class="chips"><button class="btn sm pri" type="button" data-swhy="${sid}">이유 보내기</button><button class="btn sm" type="button" data-swhyx="${sid}">취소</button></div></div>` : ""}</div>`; }
function rsvpBox(s, m, past) { const sid = esc(s.id), rs = S.rsvps.filter(r => r.sid === s.id);
  const yes = rs.filter(r => r.go === "yes"), no = rs.filter(r => r.go === "no");
  const req = {}; rs.filter(r => r.go !== "no").forEach(r => (r.picks || []).forEach(id => { if (m.byC[id]) (req[id] = req[id] || []).push(r.by); }));
  const rows = Object.entries(req).sort((a, b) => inMenu(s, a[0]) - inMenu(s, b[0]) || b[1].length - a[1].length).map(([id, bys]) => { const c = m.byC[id], st = m.status[id], ok = inMenu(s, id);
    const need = S.admin && !ok && st && st.s !== "ok" ? [...st.mN, ...st.mE].join(", ") : "";
    return `<div class="sitem ask${ok ? " done" : ""}"><img src="${esc(cImg(c))}" alt=""><div class="nm"><b data-oc="${esc(id)}">${esc(c.ko)}</b><span class="rv">${bys.map(who).join(", ")}${ok ? " · <b class=\"gr\">그럽시다! 메뉴에 들어갔다</b>" : S.admin ? (need ? " · 필요: " + esc(need) : " · 지금 만들 수 있다") : " · 요청함"}</span></div>${S.admin && !ok && !past ? `<button class="btn sm pri" type="button" data-sgo="${sid}|${esc(id)}">그럽시다!</button>` : ""}</div>`; }).join("");
  const my = S.me ? rsvpOf(s.id, S.me) : null, mp = (my && my.picks || []).filter(id => m.byC[id]);
  const ctl = !S.admin && S.canWrite && S.me && !past ? `<div class="chips rsv"><button class="btn sm ${my && my.go === "yes" ? "pri" : ""}" type="button" data-rsvp="${sid}|yes" aria-pressed="${!!(my && my.go === "yes")}">갈게요!</button><button class="btn sm ${my && my.go === "no" ? "pri" : ""}" type="button" data-rsvp="${sid}|no" aria-pressed="${!!(my && my.go === "no")}">이번엔 못 가요</button>${!my || my.go !== "no" ? `<button class="btn sm" type="button" data-rreq="${sid}">이거 해줘! <span class="muted">${mp.length}/${MAXREQ}</span></button>` : ""}</div>` : "";
  return `<div class="rsvp"><div class="who-go"><b>함께해요</b> ${yes.length ? yes.map(r => who(r.by)).join(", ") : '<span class="muted">아직 없다</span>'}${no.length ? ` <span class="muted">· 못 와요: </span>${no.map(r => who(r.by)).join(", ")}` : ""}</div>${ctl}${rows ? `<div class="askbox"><h4>이거 해줘!</h4>${rows}</div>` : ""}</div>`; }
function fReq({ id }) { const m = model(), s = S.sessions.find(x => x.id === id); if (!s) return null;
  const my = rsvpOf(id, S.me), picked = new Set((my && my.picks) || []);
  const byName = (a, b) => a.ko.localeCompare(b.ko, "ko");
  const list = m.cocktails.filter(c => !inMenu(s, c.id)).sort((a, b) => (m.status[a.id].s === "ok" ? 0 : 1) - (m.status[b.id].s === "ok" ? 0 : 1) || byName(a, b));
  const menu = (s.items || []).map(i => i.t === "c" ? m.byC[i.id] : m.byB[i.id]).filter(Boolean);
  return `<h2 style="font-size:26px;margin-bottom:4px">이거 해줘!</h2><p class="muted" style="margin:0 0 12px">${esc(s.date)} · ${esc(s.title || KIND.host)}<br>칵테일을 <b>${MAXREQ}개까지</b> 고를 수 있다. 술(위스키 등)은 관리자가 고른 것만 마신다.</p>
    ${menu.length ? `<div class="menu"><b>이미 준비된 메뉴</b> ${menu.map(o => esc(o.ko)).join(", ")}</div>` : ""}
    <form class="form" id="qform" data-id="${esc(id)}"><input class="search" style="margin:6px 0;width:100%" placeholder="칵테일 검색" data-filt="pr" aria-label="칵테일 검색">${okChips("pr", list, list.filter(c => picked.has(c.id)).length, MAXREQ)}<div class="pick" id="pr">${list.map(c => pickRow("c", c, picked.has(c.id), "pr")).join("")}</div>
    <div class="chips"><button class="btn pri" type="submit">이거 해줘!</button><button class="btn" type="button" data-cancel>취소</button></div></form>`; }
// '술 가져와!'(조르기) 계획에 '나도 갈래!'로 끼기 — 올린 사람이 승인한다
// rsvps.go: want(승인 대기) · yes(함께 감) · deny(이번엔 어려움)
function joinBox(s, past) { if (!s.by) return ""; if (s.priv) return `<div class="rsvp"><div class="who-go muted" style="font-size:13px">🔒 비공개 계획이라 관리자와 올린 사람에게만 보인다.</div></div>`; const sid = esc(s.id), rs = S.rsvps.filter(r => r.sid === s.id && r.by !== s.by);
  const yes = rs.filter(r => r.go === "yes"), want = rs.filter(r => r.go === "want"), owner = !!S.me && s.by === S.me, my = S.me && !owner ? rsvpOf(s.id, S.me) : null;
  const list = `<div class="who-go"><b>함께 가요</b> ${[s.by, ...yes.map(r => r.by)].map(who).join(", ")}${want.length ? ` <span class="muted">· 승인 기다리는 중: </span>${want.map(r => who(r.by)).join(", ")}` : ""}</div>`;
  const reqs = owner && !past && want.length ? `<div class="askbox"><h4>나도 갈래! 요청 ${want.length}</h4>${want.map(r => `<div class="jrow" style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;padding:9px 0;border-top:1px solid var(--hairline)"><span style="flex:1;min-width:120px">${who(r.by)} <span class="muted" style="font-size:13px">님이 같이 가고 싶대요</span></span><div class="chips"><button class="btn sm pri" type="button" data-jok="${sid}|${esc(r.by)}">같이 가요!</button><button class="btn sm" type="button" data-jno="${sid}|${esc(r.by)}">이번엔 어려워요</button></div></div>`).join("")}</div>` : "";
  let ctl = "";
  if (!owner && !S.admin && S.canWrite && S.me && !past) {
    const g = my && my.go;
    ctl = g === "want" ? `<div class="chips rsv"><span class="muted" style="font-size:14px;align-self:center">'나도 갈래!' 보냄 · 승인 기다리는 중</span><button class="btn sm" type="button" data-jx="${sid}">요청 취소</button></div>`
      : g === "yes" ? `<div class="chips rsv"><span style="font-size:14px;align-self:center;color:var(--ok);font-weight:600">함께 가요! 승인됐다</span><button class="btn sm" type="button" data-jx="${sid}|out">빠질게요</button></div>`
      : g === "deny" ? `<div class="chips rsv"><span class="muted" style="font-size:14px;align-self:center">이번엔 어렵대요</span></div>`
      : `<div class="chips rsv"><button class="btn sm pri" type="button" data-jreq="${sid}">나도 갈래!</button></div>`; }
  return `<div class="rsvp">${list}${ctl}${reqs}</div>`; }
function mSess({ id }) { const x = S.sessions.find(s => s.id === id); return x ? `<div class="sessm">${sessCardOf(x, model(), today())}</div>` : null; }
// 계획 카드 한 장(목록·상세 창에서 함께 쓴다)
function sessCardOf(s, m, td) { const kd = kindOf(s), past = s.date < td;
  const items = (s.items || []).map(it => { const o = it.t === "c" ? m.byC[it.id] : m.byB[it.id]; if (!o) return "";
    const r = (S.reviews.find(r => r.session === s.id && r.type === it.t && r.target === it.id));
    const st = it.t === "c" ? m.status[it.id] : null;
    return `<div class="sitem"><img src="${esc(it.t === "c" ? cImg(o) : bImg(o))}" alt=""><div class="nm"><b data-${it.t === "c" ? "oc" : "ob"}="${esc(it.id)}">${esc(o.ko)} ${st ? `<span class="dot ${ST[st.s][2]}" title="${ST[st.s][0]}"></span>` : ""}</b><span class="rv">${r ? `<span class="stars">${stars(r.score)}</span> ${esc(r.text || [...(r.notes?.taste || []), ...(r.notes?.aroma || [])].slice(0, 4).join(" · "))}` : it.t === "c" ? "칵테일" : "술"}</span></div>${!r || mine(r) ? `<button class="btn sm" data-srev="${esc(s.id)}|${it.t}|${esc(it.id)}">${r ? "후기 수정" : "후기 남기기"}</button>` : ""}</div>`; }).join("");
  const asks = (s.asks || []).map((a, i) => { const isB = a.t === "b", b = isB ? m.byB[a.id] : null, c = !isB && a.id ? m.byC[a.id] : null, st = c ? m.status[a.id] : null, key = `${esc(s.id)}|${i}`;
    const need = S.admin && st && st.s !== "ok" ? [...st.mN, ...st.mE].join(", ") : "";
    const nm = b ? `<b data-ob="${esc(a.id)}">${esc(b.ko)}</b>` : c ? `<b data-oc="${esc(a.id)}">${esc(c.ko)}</b>` : `<b>${esc(a.name)}</b>`;
    const stx = a.no ? `<b class="nogo">이건 안되겄슈...</b>${a.why ? " " + esc(a.why) : ""}` : a.done ? "준비 완료!" : b ? (S.admin ? (b.owned === false ? "술장에 없다" : "술장에 있다") : "요청함") : c ? (S.admin ? (need ? "필요: " + esc(need) : "지금 만들 수 있다") : "요청함") : "목록에 없는 칵테일" + (S.admin ? " · 레시피 등록 필요" : " · 요청함");
    const btns = !S.admin || past ? "" : a.no ? `<button class="btn sm" data-askundo="${key}">다시 보기</button>` : `${!b && !c ? `<button class="btn sm" data-askreg="${esc(a.name)}">레시피 등록</button>` : `<button class="btn sm pri" data-askok="${key}">그럽시다!</button>`}<button class="btn sm" data-askno="${key}">이건 안되겄슈...</button>`;
    return `<div class="sitem ask${a.done ? " done" : ""}${a.no ? " no" : ""}"><img src="${esc(b ? bImg(b) : c ? cImg(c) : glassSVG())}" alt=""><div class="nm">${nm}<span class="rv">${stx}${a.note ? " · " + esc(a.note) : ""}</span></div>${btns ? `<div class="chips">${btns}</div>` : ""}</div>${S.admin && !past && !a.no ? `<div class="why askwhy" id="askwhy-${esc(s.id)}-${i}" hidden><textarea placeholder="이유 (선택, 예: 그 술은 다 마셨어요)" maxlength="120"></textarea><div class="chips"><button class="btn sm pri" type="button" data-asknogo="${key}">이건 안되겄슈... 등록</button><button class="btn sm" type="button" data-asknox="${key}">취소</button></div></div>` : ""}`; }).join("");
  return `<div class="sess k-${kd}"><div class="kind">${KIND[kd]}${s.priv ? ` <span title="관리자와 올린 사람에게만 보인다" style="margin-left:6px;padding:1px 8px;border-radius:9px;background:rgba(255,255,255,.12);font-size:12px;font-weight:600">🔒 비공개</span>` : ""}</div><div class="sh"><div class="tm">${s.time ? `<b>${esc(s.time)}</b><span>${esc(partOf(s.time))}</span>` : `<b class="muted">--:--</b><span>시간 미정</span>`}</div><div style="flex:1"><h3>${esc(s.title || (kd === "ask" ? "한잔 하고 싶어요" : "한잔 합시다"))}</h3>${s.place || s.by ? `<div class="muted" style="font-size:13px">${s.place ? `<span class="splace">${PIN} ${esc(s.place)}</span>` : ""}${s.place && s.by ? " · " : ""}${s.by ? `${who(s.by)}${kd === "ask" ? "의 조르기" : "의 초대"}` : ""}</div>` : ""}${s.memo ? `<p class="memo">${esc(s.memo)}</p>` : ""}</div>${mine(s) ? `<div class="chips"><button class="btn sm" data-sedit="${esc(s.id)}">수정</button><button class="btn sm dan" data-sdel="${esc(s.id)}">삭제</button></div>` : ""}</div>${kd === "ask" ? replyBox(s, past) : ""}<div style="margin-top:10px">${items ? `<div class="mlabel">${kd === "host" ? "준비할 메뉴" : "메뉴"}</div>` + items : (asks || kd === "ask" ? "" : '<p class="muted">담은 술·칵테일이 없다.</p>')}</div>${asks ? `<div class="askbox"><h4>이거 해줘!</h4>${asks}</div>` : ""}${kd === "host" ? rsvpBox(s, m, past) : joinBox(s, past)}</div>`;
}
function rTasting() { if (S.f.tv !== "list") return rBar();
  $("#v-tasting").classList.remove("barm");
  const now = new Date(); if (!S.cal) S.cal = { y: now.getFullYear(), m: now.getMonth(), sel: null };
  const { y, m: mo } = S.cal, first = new Date(y, mo, 1), start = first.getDay(), days = new Date(y, mo + 1, 0).getDate(), td = today();
  const byDate = {}; S.sessions.forEach(s => (byDate[s.date] = (byDate[s.date] || 0) + 1));
  let cells = ""; const prevDays = new Date(y, mo, 0).getDate();
  for (let i = 0; i < 42; i++) {
    const dn = i - start + 1; let dy = y, dm = mo, d = dn, out = false;
    if (dn < 1) { dm = mo - 1; d = prevDays + dn; out = true; } else if (dn > days) { dm = mo + 1; d = dn - days; out = true; }
    const dt = new Date(dy, dm, d), ds = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}-${String(dt.getDate()).padStart(2, "0")}`;
    if (i >= 35 && dn > days && i % 7 === 0) break;
    cells += `<button class="${[out ? "out" : "", ds === td ? "td" : "", byDate[ds] ? "has" : ""].join(" ")}" data-day="${ds}" aria-label="${ds}${byDate[ds] ? " 계획 있음" : ""}" ${S.cal.sel === ds ? 'aria-pressed="true"' : ""}>${d}</button>`;
  }
  $("#cal").innerHTML = `<div class="hd"><button class="iconbtn" data-calm="-1" aria-label="이전 달">‹</button><b>${y}년 ${mo + 1}월</b><button class="iconbtn" data-calm="1" aria-label="다음 달">›</button></div><div class="g">${"일월화수목금토".split("").map(x => `<span>${x}</span>`).join("")}${cells}</div>
    <p class="muted" style="font-size:13px;margin:10px 0 0">날짜를 누르면 그날 계획만 보이고, 계획이 없으면 새로 만든다. ${S.cal.sel ? `<button class="btn sm ghost" data-day="">전체 보기</button>` : ""}</p>`;
  const m = model();
  const ord = S.f.t || "up";
  const tkey = x => (x.time ? x.time : "99:99");
  let list = [...S.sessions];
  if (S.cal.sel) list = list.filter(s => s.date === S.cal.sel);
  const dates = [...new Set(list.map(s => s.date))];
  if (ord === "up") { const fut = dates.filter(d => d >= td).sort(), past = dates.filter(d => d < td).sort().reverse(); dates.splice(0, dates.length, ...fut, ...past); }
  else dates.sort((a, b) => (ord === "asc" ? a.localeCompare(b) : b.localeCompare(a)));
  const sessCard = s => sessCardOf(s, m, td);
  const head = `<div class="chips" style="margin-bottom:12px">${[["up", "다가오는 순"], ["desc", "최근 날짜 순"], ["asc", "오래된 날짜 순"]].map(([k, n]) => `<button class="chip" data-tord="${k}" aria-pressed="${ord === k}">${n}</button>`).join("")}<span class="muted" style="font-size:13px;align-self:center">같은 날은 시간 순</span></div>`;
  let summary = "";
  if (S.admin) { const open = []; S.sessions.filter(s => s.date >= td).forEach(s => { (s.asks || []).forEach(a => { if (!a.done && !a.no) open.push({ s, a, by: s.by }); });
      if (kindOf(s) === "host") S.rsvps.filter(r => r.sid === s.id && r.go !== "no").forEach(r => (r.picks || []).forEach(id => { if (!inMenu(s, id) && m.byC[id] && !open.some(o => o.s === s && o.a.id === id)) open.push({ s, a: { id, name: m.byC[id].ko }, by: r.by }); })); });
    const waiting = S.sessions.filter(s => s.date >= td && kindOf(s) === "ask" && !s.reply);
    if (open.length) { const need = {}; open.forEach(({ a }) => { const st = a.id && m.status[a.id]; if (st) [...st.mN, ...st.mE].forEach(n => (need[n] = (need[n] || 0) + 1)); });
      const nl = Object.entries(need).sort((a, b) => b[1] - a[1]);
      summary = `<div class="reqsum"><b>이거 해줘! 요청 ${open.length}건</b><ul>${open.map(({ s, a, by }) => `<li>${esc(s.date)}${s.time ? " " + esc(s.time) : ""} · ${esc(a.id ? (a.t === "b" ? m.byB[a.id]?.ko : m.byC[a.id]?.ko) || a.name : a.name)} ${who(by)}</li>`).join("")}</ul>${nl.length ? `<div style="font-size:14px"><b>사야 할 재료:</b> ${nl.map(([n, c]) => esc(n) + (c > 1 ? " ×" + c : "")).join(", ")}</div>` : ""}</div>`; }
    if (waiting.length) summary = `<div class="reqsum wait"><b>술 가져와! 답을 기다리는 계획 ${waiting.length}건</b><ul>${waiting.map(s => `<li>${esc(s.date)}${s.time ? " " + esc(s.time) : ""} · ${esc(s.title || KIND.ask)} ${who(s.by)}</li>`).join("")}</ul></div>` + summary; }
  const nb = $("#v-tasting [data-act=newSession]"); if (nb) nb.textContent = S.admin ? "+ 이리 오시오!" : "+ 술 가져와!";
  $("#slist").innerHTML = summary + (list.length ? head + dates.map(d => {
    const day = list.filter(s => s.date === d).sort((a, b) => tkey(a).localeCompare(tkey(b)) || (a.ts || 0) - (b.ts || 0));
    const wd = "일월화수목금토"[new Date(d + "T00:00:00").getDay()];
    return `<div class="dgroup"><h2>${esc(d)} (${wd}) <span class="pill ${d === td ? "p-ok" : d > td ? "p-ez" : ""}">${d === td ? "오늘" : d > td ? "예정" : "지난 계획"}</span> <span class="muted" style="font-size:14px;font-weight:400">${day.length}개</span></h2>${day.map(sessCard).join("")}</div>`; }).join("")
    : `<div class="empty">${S.cal.sel ? esc(S.cal.sel) + "에는 계획이 없다." : (S.admin ? "아직 계획이 없다. '이리 오시오!'로 날짜를 잡고 메뉴를 담아 보자." : "아직 계획이 없다. 마시고 싶은 날이 있으면 '술 가져와!'로 졸라 보자.")}<br><br><button class="btn pri" data-act="newSession">${S.admin ? "+ 이리 오시오!" : "+ 술 가져와!"}</button></div>`);
}
// ───────── 5-1. 마셔 봅시다: 바 (3D) ─────────
const DOW = "일월화수목금토";
const ymd = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const dOf = s => new Date(s + "T00:00:00");
// 그 날이 든 주(일~토)
function weekOf(day) { const d = dOf(day), a = new Date(d); a.setDate(d.getDate() - d.getDay()); const b = new Date(a); b.setDate(a.getDate() + 6); return [ymd(a), ymd(b)]; }
const BAR = { ok: null, sig: {}, drag: null, dj: false, yt: null, ytReady: false, ytVid: "", built: false };
// ── 음악은 '오늘 계획'에 붙고, 오늘 계획이 없으면 언제나 쓸 수 있는 '자유 턴테이블'(sessions/s_jukebox)에 붙는다 ──
const JB = "s_jukebox";
const isJB = s => !!s && s.id === JB;
function musicSess(td) { const s = barPlan(td || today()); return s && s.date === (td || today()) ? s : S.jukebox || { id: JB, kind: "jukebox", music: {} }; }
const sessOf = id => (id === JB ? S.jukebox || { id: JB, kind: "jukebox", music: {} } : S.sessions.find(z => z.id === id));
function barPlan(td) { if (!S.bar) S.bar = { sid: null, day: null, music: false };
  const has = id => S.sessions.some(s => s.id === id);
  if (S.bar.sid && has(S.bar.sid)) return S.sessions.find(s => s.id === S.bar.sid);
  const tk = s => s.date + (s.time || "99:99");
  const up = S.sessions.filter(s => s.date >= td).sort((a, b) => tk(a).localeCompare(tk(b)));
  const ref = S.bar.day || td, [w0, w1] = weekOf(ref);
  return up.find(s => s.date === td) || S.sessions.filter(s => s.date >= w0 && s.date <= w1).sort((a, b) => tk(a).localeCompare(tk(b)))[0] || up[0] || null; }
// 참석하는 사람(의자 수)
function barGuests(s) { if (!s) return [];
  const ids = kindOf(s) === "host" ? S.rsvps.filter(r => r.sid === s.id && r.go === "yes").map(r => r.by) : [s.by, ...S.rsvps.filter(r => r.sid === s.id && r.go === "yes" && r.by !== s.by).map(r => r.by)];
  return [...new Set(ids.filter(id => id && !(memOf(id) && memOf(id).role === "admin")))]; }   // 주인장은 의자가 아니라 카운터 안쪽
const hostName = () => { const a = S.members.find(m => m.role === "admin"); return a ? a.name : ""; };
// 그 주에 요청·메뉴에 오른 술
function barBottles(m, w0, w1) { const out = [];
  S.sessions.filter(s => s.date >= w0 && s.date <= w1).forEach(s => {
    (s.items || []).forEach(i => { if (i.t === "b" && m.byB[i.id]) out.push(i.id); });
    (s.asks || []).forEach(a => { if (a.t === "b" && !a.no && m.byB[a.id]) out.push(a.id); }); });
  return [...new Set(out)]; }
// 그 계획의 칵테일(메뉴 + 요청)
function barCocktails(m, s) { if (!s) return []; const ids = [];
  (s.items || []).forEach(i => { if (i.t === "c") ids.push(i.id); });
  (s.asks || []).forEach(a => { if ((a.t || "c") === "c" && a.id && !a.no) ids.push(a.id); });
  S.rsvps.filter(r => r.sid === s.id && r.go !== "no").forEach(r => (r.picks || []).forEach(id => ids.push(id)));
  return [...new Set(ids)].filter(id => m.byC[id]); }
const LIQ = {};
// 칵테일 그림에서 액체 색을 뽑는다(어두운 배경·흰 유리는 뺀다)
function liqOf(c) { if (LIQ[c.id]) return LIQ[c.id]; const sec = S.base && S.base.sections && S.base.sections[c.sec];
  const hex = (sec && sec.color) || "c88a3a"; LIQ[c.id] = [parseInt(hex.slice(0, 2), 16) / 255, parseInt(hex.slice(2, 4), 16) / 255, parseInt(hex.slice(4, 6), 16) / 255];
  const im = new Image(); im.crossOrigin = "anonymous"; im.onload = () => { try { const cv = document.createElement("canvas"); cv.width = 40; cv.height = 48; const x = cv.getContext("2d", { willReadFrequently: true }); x.drawImage(im, 0, 0, 40, 48);
      const d = x.getImageData(8, 14, 24, 28).data; let r = 0, g = 0, b = 0, n = 0;
      for (let i = 0; i < d.length; i += 4) { const R = d[i], G = d[i + 1], B = d[i + 2], mx = Math.max(R, G, B), mn = Math.min(R, G, B); if (d[i + 3] < 200 || mx < 60 || (mx - mn) / (mx || 1) < .25) continue; r += R; g += G; b += B; n++; }
      if (n > 12) { LIQ[c.id] = [r / n / 255, g / n / 255, b / n / 255]; BAR.sig.glass = ""; render(); } } catch {} }; im.src = (window.HB && HB.cors ? HB.cors(cImg(c)) : cImg(c));
  return LIQ[c.id]; }
function rBar() {
  const sec = $("#v-tasting"); sec.classList.add("barm");
  const m = model(), td = today(); if (!S.bar) S.bar = { sid: null, day: null, music: false };
  const now = new Date(); if (!S.cal) S.cal = { y: now.getFullYear(), m: now.getMonth(), sel: null };
  const s = barPlan(td), ref = S.bar.day || (s && s.date) || td, [w0, w1] = weekOf(ref);
  // ── 왼쪽: 네온 달력 + 그 주 일정 ──
  const { y, m: mo } = S.cal, start = new Date(y, mo, 1).getDay(), days = new Date(y, mo + 1, 0).getDate();
  const kinds = {}; S.sessions.forEach(x => { (kinds[x.date] = kinds[x.date] || new Set()).add(kindOf(x)); });
  let cells = "";
  for (let i = 0; i < 42; i++) { const dn = i - start + 1; if (i >= 35 && dn > days && i % 7 === 0) break;
    const dt = new Date(y, mo, dn), ds = ymd(dt), out = dn < 1 || dn > days, k = kinds[ds];
    cells += `<button class="${[out ? "out" : "", ds === td ? "td" : "", k && k.has("host") ? "host" : "", k && k.has("ask") ? "ask" : ""].join(" ")}" data-bday="${ds}" aria-pressed="${ds === S.bar.day}" aria-label="${ds}${k ? " 계획 있음" : ""}">${dt.getDate()}</button>`; }
  const wk = S.sessions.filter(x => x.date >= w0 && x.date <= w1).sort((a, b) => (a.date + (a.time || "99")).localeCompare(b.date + (b.time || "99")));
  const thisWeek = td >= w0 && td <= w1;
  const items = wk.map(x => { const kd = kindOf(x), d = dOf(x.date), g = barGuests(x).length;
    const st = kd === "ask" ? (x.reply ? (x.reply.st === "ok" ? "예! 갑니다요!" : "안되겄슈...") : "답 기다리는 중") : `${g}명 참가`;
    return `<button class="it k-${kd}${s && s.id === x.id ? " on" : ""}" data-sopen="${esc(x.id)}"><span class="d"><b>${d.getDate()}</b><span>${DOW[d.getDay()]}${x.date === td ? " · 오늘" : ""}</span></span><span class="t"><b>${esc(x.title || (kd === "ask" ? "한잔 하고 싶어요" : "한잔 합시다"))}</b><span>${x.time ? esc(x.time) + " · " : ""}${x.place ? esc(x.place) + " · " : ""}${st}</span></span><span class="k">${KIND[kd]}</span></button>`; }).join("");
  const selNone = S.bar.day && !S.sessions.some(x => x.date === S.bar.day);
  $("#tpanel").innerHTML = `<div class="ph"><h2>한번 마셔 봅시다!</h2><button class="btn pri" data-act="newSession">${S.admin ? "+ 이리 오시오!" : "+ 술 가져와!"}</button></div>
    <div class="ncal"><div class="nh"><button data-calm="-1" aria-label="이전 달">‹</button><b>${y}. ${String(mo + 1).padStart(2, "0")}</b><button data-calm="1" aria-label="다음 달">›</button></div>
      <div class="g">${[...DOW].map(x => `<span>${x}</span>`).join("")}${cells}</div>
      <div class="lg"><span><i style="background:#ff8cc6;box-shadow:0 0 6px #ff6fb6"></i>이리 오시오!</span><span><i style="background:#8fe3ff;box-shadow:0 0 6px #5fd0ff"></i>술 가져와!</span></div></div>
    <div class="wk"><h3>${thisWeek ? "이번 주" : `${+w0.slice(5, 7)}월 ${+w0.slice(8)}일 주`} <small>${+w0.slice(5, 7)}/${+w0.slice(8)} ~ ${+w1.slice(5, 7)}/${+w1.slice(8)}</small></h3>
      ${items || '<p class="none">이 주에는 계획이 없다.</p>'}${selNone ? `<button class="btn sm" data-newday="${esc(S.bar.day)}">+ ${+S.bar.day.slice(5, 7)}/${+S.bar.day.slice(8)} 계획 만들기</button>` : ""}</div>
    <div class="foot">${thisWeek ? "" : '<button class="btn" data-bweek="today">이번 주로</button>'}<button class="btn" data-tv="list">전체 목록 보기</button></div>`;
  barHud(s, td);
  barSync(m, s, td, w0, w1);
}
// 벽에 붙일 네온 달력(첨부 그림처럼: 하늘색 관 테두리 + 고리, 분홍 글씨)
const CALG = { x0: 92, x1: 932, top: 470, bot: 960, hy: 300 };
// 모던 바: 액자 속 종이 달력(아이보리 종이 · 먹색 글자 · 놋쇠 점). 칸 위치(CALG)는 네온과 같아서 누르는 자리도 같다.
function calCanvasModern(y, mo, kinds, td, sel) { const W = 1024, c = document.createElement("canvas"); c.width = W; c.height = W; const x = c.getContext("2d");
  const F = '"Pretendard Variable", Pretendard, "Noto Sans KR", sans-serif', INK = "#2b2621", GOLD = "#a8782e", SAGE = "#3f6a55", RED = "#a3472f";
  const g = { x0: 96, x1: 928, top: 352, bot: 880 }, ay = [150, 260];   // 위·아래 여백을 같게(머리 90 ~ 범례 940)
  x.fillStyle = "#f2ece0"; x.fillRect(0, 0, W, W);
  for (let i = 0; i < 9000; i++) { x.fillStyle = `rgba(${Math.random() < .5 ? "90,70,40" : "255,255,255"},${Math.random() * .05})`; x.fillRect(Math.random() * W, Math.random() * W, 1.5, 1.5); }
  x.textAlign = "center"; x.textBaseline = "middle";
  x.fillStyle = GOLD; x.font = `600 28px ${F}`; x.letterSpacing = "12px"; x.fillText("술 가져와!", 518, 104);
  x.fillStyle = INK; x.font = `300 108px ${F}`; x.letterSpacing = "6px"; x.fillText(`${y}. ${String(mo + 1).padStart(2, "0")}`, 515, 200); x.letterSpacing = "0px";
  x.strokeStyle = INK; x.lineWidth = 5; x.lineCap = x.lineJoin = "round";
  for (const [ax, d] of [[150, -1], [874, 1]]) { x.beginPath(); x.moveTo(ax - d * 13, 172); x.lineTo(ax + d * 13, 200); x.lineTo(ax - d * 13, 228); x.stroke(); }
  x.strokeStyle = "rgba(43,38,33,.28)"; x.lineWidth = 2; x.beginPath(); x.moveTo(96, 262); x.lineTo(928, 262); x.stroke();
  const cw = (g.x1 - g.x0) / 7; x.font = `600 32px ${F}`;
  [...DOW].forEach((d, i) => { x.fillStyle = i === 0 ? RED : "rgba(43,38,33,.6)"; x.fillText(d, g.x0 + cw * (i + .5), 308); });
  const start = new Date(y, mo, 1).getDay(), days = new Date(y, mo + 1, 0).getDate(), rows = Math.ceil((start + days) / 7), ch = (g.bot - g.top) / rows;
  for (let dn = 1; dn <= days; dn++) { const i = start + dn - 1, cx = g.x0 + cw * (i % 7 + .5), cy = g.top + ch * (Math.floor(i / 7) + .5), ds = ymd(new Date(y, mo, dn)), k = kinds[ds];
    const host = k && k.has("host"), ask = k && k.has("ask"), today = ds === td, R = Math.min(40, ch * .42);
    if (ds === sel) { x.fillStyle = "rgba(168,120,46,.16)"; x.beginPath(); x.roundRect(cx - cw / 2 + 6, cy - ch / 2 + 4, cw - 12, ch - 8, 14); x.fill(); }
    if (host || ask) { x.fillStyle = host ? GOLD : SAGE; x.beginPath(); x.arc(cx, cy, R, 0, 7); x.fill(); if (host && ask) { x.strokeStyle = SAGE; x.lineWidth = 6; x.beginPath(); x.arc(cx, cy, R + 7, 0, 7); x.stroke(); } }
    if (today) { if (host || ask) { x.strokeStyle = INK; x.lineWidth = 4; x.beginPath(); x.arc(cx, cy, R + (host && ask ? 15 : 8), 0, 7); x.stroke(); } else { x.fillStyle = INK; x.beginPath(); x.arc(cx, cy, R, 0, 7); x.fill(); } }
    x.font = `${host || ask || today ? 700 : 400} 46px ${F}`; x.fillStyle = host || ask || today ? "#fbf6ec" : i % 7 === 0 ? RED : INK; x.fillText(dn, cx, cy + 2); }
  x.font = `600 26px ${F}`; x.textAlign = "left"; const ly = 940, item = (X, col, t, ring) => { x.fillStyle = col; x.beginPath(); x.arc(X, ly, 13, 0, 7); x.fill(); if (ring) { x.strokeStyle = INK; x.lineWidth = 3; x.beginPath(); x.arc(X, ly, 19, 0, 7); x.stroke(); } x.fillStyle = INK; x.fillText(t, X + 26, ly + 1); };
  item(230, GOLD, "이리 오시오!"); item(470, SAGE, "술 가져와!"); item(690, INK, "오늘");
  c.layout = { start, days, rows, cw, ch, g, ay }; return c; }
function calCanvas(y, mo, kinds, td, sel) { if (typeof barStyle === "function" && barStyle() === "modern") return calCanvasModern(y, mo, kinds, td, sel);
  const W = 1024, c = document.createElement("canvas"); c.width = W; c.height = W; const x = c.getContext("2d");
  const F = '"Pretendard Variable", Pretendard, "Noto Sans KR", sans-serif', CY = "#57e4ff", PK = "#ff5fb4";
  const glow = (col, fn, w) => { x.save(); x.strokeStyle = col; x.fillStyle = col; x.shadowColor = col; for (const [b, a] of [[34, .45], [14, .8], [4, 1]]) { x.shadowBlur = b; x.globalAlpha = a; fn(); } x.shadowBlur = 0; x.globalAlpha = .9; x.strokeStyle = x.fillStyle = "rgba(255,255,255,.85)"; x.lineWidth = Math.max(1.5, (w || 8) * .3); fn(true); x.restore(); };
  const rr = (X, Y, w, h, r) => { x.beginPath(); x.moveTo(X + r, Y); x.arcTo(X + w, Y, X + w, Y + h, r); x.arcTo(X + w, Y + h, X, Y + h, r); x.arcTo(X, Y + h, X, Y, r); x.arcTo(X, Y, X + w, Y, r); x.closePath(); };
  x.lineCap = x.lineJoin = "round";
  // 테두리 + 머리띠 선 + 고리 4개
  glow(CY, core => { x.lineWidth = core ? 3 : 11; rr(70, 150, 884, 840, 46); x.stroke(); }, 11);
  glow("#bdf3ff", core => { x.lineWidth = core ? 2.5 : 8; x.beginPath(); x.moveTo(100, CALG.hy + 40); x.lineTo(924, CALG.hy + 40); x.stroke(); }, 8);
  for (const rx of [250, 420, 604, 774]) glow("#dff8ff", core => { x.lineWidth = core ? 2.5 : 8; rr(rx - 16, 92, 32, 104, 16); x.stroke(); }, 8);
  // 달 + 넘기기 화살표
  glow(PK, core => { x.font = `600 92px ${F}`; x.textAlign = "center"; x.textBaseline = "middle"; core ? (x.lineWidth = 2, x.strokeText(`${y}. ${String(mo + 1).padStart(2, "0")}`, 512, 268)) : x.fillText(`${y}. ${String(mo + 1).padStart(2, "0")}`, 512, 268); }, 6);
  for (const [ax, d] of [[150, -1], [874, 1]]) glow(CY, core => { x.lineWidth = core ? 2.5 : 8; x.beginPath(); x.moveTo(ax - d * 14, 240); x.lineTo(ax + d * 14, 268); x.lineTo(ax - d * 14, 296); x.stroke(); }, 8);
  // 요일
  const cw = (CALG.x1 - CALG.x0) / 7; x.font = `600 34px ${F}`; x.textAlign = "center"; x.textBaseline = "middle";
  [...DOW].forEach((d, i) => { x.save(); x.fillStyle = i === 0 ? "rgba(255,150,170,.8)" : "rgba(150,225,255,.7)"; x.shadowColor = x.fillStyle; x.shadowBlur = 10; x.fillText(d, CALG.x0 + cw * (i + .5), 415); x.restore(); });
  // 날짜
  const start = new Date(y, mo, 1).getDay(), days = new Date(y, mo + 1, 0).getDate(), rows = Math.ceil((start + days) / 7), ch = (CALG.bot - CALG.top) / rows;
  for (let dn = 1; dn <= days; dn++) { const i = start + dn - 1, cx = CALG.x0 + cw * (i % 7 + .5), cy = CALG.top + ch * (Math.floor(i / 7) + .5), ds = ymd(new Date(y, mo, dn)), k = kinds[ds];
    const col = k && k.has("host") ? PK : k && k.has("ask") ? CY : null;
    if (ds === td) glow("#ffc46b", core => { x.lineWidth = core ? 2 : 6; x.beginPath(); x.arc(cx, cy, 36, 0, 7); x.stroke(); }, 6);
    if (ds === sel) { x.save(); x.fillStyle = "rgba(255,255,255,.10)"; rr(cx - cw / 2 + 6, cy - ch / 2 + 4, cw - 12, ch - 8, 14); x.fill(); x.restore(); }
    x.font = `${col ? 700 : 500} 54px ${F}`;
    if (col) { glow(col, core => { if (core) { x.lineWidth = 1.6; x.strokeText(dn, cx, cy); } else x.fillText(dn, cx, cy); }, 5);
      if (k.has("host") && k.has("ask")) glow(CY, core => { x.lineWidth = core ? 2 : 5; x.beginPath(); x.moveTo(cx - 14, cy + 30); x.lineTo(cx + 14, cy + 30); x.stroke(); }, 5); }
    else { x.save(); x.fillStyle = "rgba(225,225,245,.62)"; x.shadowColor = "rgba(180,200,255,.5)"; x.shadowBlur = 8; x.fillText(dn, cx, cy); x.restore(); } }
  c.layout = { start, days, rows, cw, ch }; return c; }
// 벽 달력을 누른 자리 → 날짜/달 넘기기
function calHit(u, v) { const X = u * 1024, Y = v * 1024, L = BAR.cal && BAR.cal.layout; if (!L) return; const G = L.g || CALG, A = L.ay || [200, 340];
  if (Y > A[0] && Y < A[1]) { if (X < 260) return calMove(-1); if (X > 764) return calMove(1); return; }
  if (Y < G.top || Y > G.bot || X < G.x0 || X > G.x1) return;
  const i = Math.floor((Y - G.top) / L.ch) * 7 + Math.floor((X - G.x0) / L.cw), dn = i - L.start + 1; if (dn < 1 || dn > L.days) return;
  barDay(ymd(new Date(S.cal.y, S.cal.m, dn))); }
function calMove(n) { const c = S.cal; c.m += n; if (c.m < 0) { c.m = 11; c.y--; } if (c.m > 11) { c.m = 0; c.y++; } render(); }
function barDay(ds) { if (!S.bar) S.bar = {}; const same = S.bar.day === ds, day = S.sessions.filter(x => x.date === ds).sort((a, b) => (a.time || "99").localeCompare(b.time || "99"));
  S.bar.day = ds; if (day.length) S.bar.sid = day[0].id; else S.bar.sid = null; if (!day.length && same) { S.modal = [{ kind: "sform", id: null, date: ds }]; drawModal(); $("#ov").classList.add("on"); return; } render(); }
function openSess(td) { const t = S.sessions.find(x => x.date === td); return t || S.jukebox || { id: JB, kind: "jukebox", music: {} }; }
function barIsOpen(td) { const t = S.sessions.find(x => x.date === td && x.barOpen); if (t) return true; const j = S.jukebox; return !!(j && j.barOpen && j.openDay === td && !S.sessions.some(x => x.date === td)); }
function barHud(s, td) {
  const kd = s && kindOf(s), canOpen = S.admin, open = barIsOpen(td), ob = canOpen ? `<button class="btn sm ${open ? "closeb" : "openb"}" data-bopen="${esc(openSess(td).id)}">${open ? "CLOSE · 불 끄기" : "OPEN · 불 켜기"}</button>` : "";
  $("#bhud").innerHTML = s ? `<span class="now" data-sopen="${esc(s.id)}" title="자세히 보기">지금 바 · <span class="${kd === "host" ? "kh" : "ka"}">${KIND[kd]}</span> <b>${esc(s.title || (kd === "ask" ? "한잔 하고 싶어요" : "한잔 합시다"))}</b> · ${+s.date.slice(5, 7)}/${+s.date.slice(8)}(${DOW[dOf(s.date).getDay()]})${s.time ? " " + esc(s.time) : ""}</span>
    ${ob}<button class="btn sm" data-bmusic>🎵 음악</button>`
    : `<span class="now">다가오는 계획이 없다</span>${ob}<button class="btn sm" data-bmusic>🎵 음악</button>`;
  const ms = musicSess(td), mp = $("#mpanel"); mp.hidden = !S.bar.music;
  if (!mp.hidden) { const a = document.activeElement, fid = a && mp.contains(a) && a.id, sel = fid && a.selectionStart != null ? [a.selectionStart, a.selectionEnd] : null, st = mp.scrollTop;
    const u = $("#songu"), tt = $("#songt"); if (u) S.ytQ = u.value; if (tt) S.ytT = tt.value;
    mp.innerHTML = musicHTML(ms); mp.scrollTop = st;
    if (fid) { const n = document.getElementById(fid); if (n) { n.focus({ preventScroll: true }); if (sel && n.setSelectionRange) try { n.setSelectionRange(...sel); } catch {} } } }
  dockSoon();
}
// ── 음악: 1인 1곡 신청 + 관리자 기기에서 재생 ──
const vidOf = u => { u = String(u || "").trim(); const mm = u.match(/(?:[?&]v=|youtu\.be\/|\/shorts\/|\/embed\/|\/live\/)([A-Za-z0-9_-]{11})/); return mm ? mm[1] : /^[A-Za-z0-9_-]{11}$/.test(u) ? u : null; };
const songKey = r => `${r.by}:${r.song.ts}`;
function songQueue(s) { const mu = s.music || {}, played = new Set(mu.played || []), cur = mu.cur && mu.cur.key;
  return S.rsvps.filter(r => r.sid === s.id && r.song && r.song.vid && !played.has(songKey(r)) && songKey(r) !== cur).sort((a, b) => a.song.ts - b.song.ts); }
function canSong(s) { if (!S.me || !S.canWrite) return false; if (S.admin || isJB(s)) return true; const my = rsvpOf(s.id, S.me); return kindOf(s) === "ask" ? s.by === S.me || !!(my && my.go === "yes") : !!(my && my.go === "yes"); }
const ytThumb = v => `https://i.ytimg.com/vi/${v}/hqdefault.jpg`;
const songItem = r => ({ key: songKey(r), uid: r.by, vid: r.song.vid, title: r.song.title || "", ch: r.song.ch || "" });
// 다음 곡: '다시 듣기' 신청이 먼저, 그다음 아직 안 튼 신청곡
function upNext(s) { const mu = s.music || {}; return [...(mu.re || []).map(x => ({ ...x, re: true })), ...songQueue(s).map(songItem)]; }
// 지난 곡: 틀었던 곡은 지우지 않고 남긴다(예전 기록은 신청 내역에서 되살림)
function histOf(s) { const mu = s.music || {}, h = [...(mu.hist || [])], have = new Set(h.map(x => x.key));
  for (const k of mu.played || []) if (!have.has(k)) { const r = S.rsvps.find(r => r.sid === s.id && r.song && r.song.vid && songKey(r) === k); if (r) { h.push({ ...songItem(r), at: r.song.ts }); have.add(k); } }
  return h.filter(x => !(mu.cur && mu.cur.key === x.key)); }
const histAdd = (mu, it) => { const h = (mu.hist || []).filter(x => !it || x.key !== it.key); return it ? [{ key: it.key, uid: it.uid, vid: it.vid, title: it.title || "", ch: it.ch || "", at: Date.now() }, ...h].slice(0, 80) : h; };
// 노래 찾기: 유튜브 검색(키가 있으면) 또는 링크 붙여 넣기
const ytKey = () => (window.HB_FIREBASE && HB_FIREBASE.ytKey) || "";
const unHtml = t => { const x = document.createElement("textarea"); x.innerHTML = t; return x.value; };
function songForm(s) { const r = S.ytRes && S.ytRes.sid === s.id ? S.ytRes : null, link = !!vidOf(S.ytQ || "");
  return `<form id="songf" data-sid="${esc(s.id)}" onsubmit="return false"><div class="sbox"><input id="songu" value="${esc(S.ytQ || "")}" placeholder="${ytKey() ? "노래 제목·가수로 검색, 또는 유튜브 링크" : "유튜브 뮤직·유튜브 노래 링크 붙여 넣기"}" enterkeyhint="${ytKey() ? "search" : "done"}" autocomplete="off"><button class="btn pri sm" type="button" data-msearch>${link || !ytKey() ? "신청" : "검색"}</button></div>
    ${link ? `<input id="songt" placeholder="곡 제목 (선택 · 비우면 자동)" maxlength="60" value="${esc(S.ytT || "")}"><div class="chips"><button class="btn pri sm" type="button" data-msong>이 곡 신청</button></div>` : ""}
    ${r ? (r.busy ? '<p class="muted" style="font-size:13px;margin:8px 0">찾는 중…</p>' : r.err ? `<p class="muted" style="font-size:13px;margin:8px 0">${esc(r.err)}</p>` : `<ul class="q yres">${r.items.map((it, i) => `<li><button type="button" class="hre" data-mpick="${i}"><img src="${ytThumb(it.vid)}" alt="" loading="lazy"><div class="sm"><b>${esc(it.title)}</b><span>${esc(it.ch)}</span></div><span class="go">신청</span></button></li>`).join("") || '<li class="muted">검색 결과가 없다</li>'}</ul>`) : ""}
    ${ytKey() ? "" : `<p class="muted" style="font-size:12px;margin:6px 0 0">제목으로 찾으려면 <a href="https://music.youtube.com/search?q=${encodeURIComponent(S.ytQ || "")}" target="_blank" rel="noopener" style="color:#ffd9b0">유튜브 뮤직에서 검색</a> → 공유 → 링크 복사 후 붙여 넣기.</p>`}</form>`; }
async function ytSearch(sid, q) { const key = ytKey(); S.ytRes = { sid, q, busy: true, items: [] }; render();
  try { const u = "https://www.googleapis.com/youtube/v3/search?part=snippet&type=video&videoEmbeddable=true&maxResults=8&regionCode=KR&relevanceLanguage=ko&q=" + encodeURIComponent(q) + "&key=" + encodeURIComponent(key);
    const r = await fetch(u), j = await r.json();
    if (!r.ok) { const why = (j && j.error && j.error.errors && j.error.errors[0] && j.error.errors[0].reason) || r.status; S.ytRes = { sid, q, err: why === "quotaExceeded" || why === "dailyLimitExceeded" ? "오늘 검색 한도를 다 썼다. 내일 다시 되거나, 링크를 붙여 넣자." : "검색하지 못했다 (" + why + "). 링크를 붙여 넣어도 된다.", items: [] }; }
    else S.ytRes = { sid, q, items: (j.items || []).filter(x => x.id && x.id.videoId).map(x => ({ vid: x.id.videoId, title: unHtml(x.snippet.title || "").slice(0, 80), ch: unHtml(x.snippet.channelTitle || "").replace(/ - Topic$/, "").slice(0, 40) })) };
  } catch { S.ytRes = { sid, q, err: "인터넷 연결을 확인하자. 링크를 붙여 넣어도 된다.", items: [] }; }
  render(); }
async function songPut(sid, vid, title, ch) { const my = rsvpOf(sid, S.me);
  if (await put(`rsvps/${sid}__${S.me}`, { sid, by: S.me, go: sid === JB ? "jb" : (my && my.go) || "yes", picks: (my && my.picks) || [], ts: my ? my.ts : Date.now(), upd: Date.now(), ...(my && my.goAt ? { goAt: my.goAt } : {}), song: { vid, title, ch, ts: Date.now() } })) { S.ytQ = S.ytT = ""; S.ytRes = null; toast("신청했다! 차례가 오면 바에서 흘러나온다"); render(); } }
function musicHTML(s) { const mu = s.music || {}, cur = mu.cur, up = upNext(s), hist = histOf(s), on = !!(mu.on && cur), sid = esc(s.id);
  const my = S.me && rsvpOf(s.id, S.me), mine = my && my.song && my.song.vid && !(mu.played || []).includes(songKey(my)) && !(cur && cur.key === songKey(my)) ? my.song : null;
  const yurl = v => "https://music.youtube.com/watch?v=" + v, bg = v => v ? ` style="background-image:url('${ytThumb(v)}')"` : "";
  const ago = t => { const m = Math.round((Date.now() - t) / 6e4); return m < 1 ? "방금" : m < 60 ? m + "분 전" : m < 1440 ? Math.round(m / 60) + "시간 전" : Math.round(m / 1440) + "일 전"; };
  const canRe = S.admin || canSong(s);
  const ctl = S.admin ? `<div class="chips dctl">${mu.on ? '<button class="btn sm" data-mstop>■ 멈춤</button>' : `<button class="btn pri sm" data-mplay${!cur && !up.length ? " disabled" : ""}>▶ 틀기</button>`}<button class="btn sm" data-mnext${!up.length && !cur ? " disabled" : ""}>⏭ 다음 곡</button></div>
    <p class="muted" style="font-size:12px;margin:6px 0 0">소리는 이 기기에서 난다(바 스피커에 연결한 기기에서 틀자).</p>` : "";
  const qRow = (x, i) => `<li><span class="no">${i + 1}</span><img src="${ytThumb(x.vid)}" alt="" loading="lazy"><div class="sm"><b>${esc(x.title || "신청곡")}</b><span>${esc(nameOf(x.uid) || "")} 님 신청${x.re ? ` · ↺ ${esc(nameOf(x.by) || "")} 님이 다시 듣기` : ""}</span></div><a class="yt" href="${yurl(x.vid)}" target="_blank" rel="noopener" aria-label="유튜브 뮤직에서 열기">↗</a></li>`;
  const hRow = x => `<li>${canRe ? `<button type="button" class="hre" data-mre="${sid}|${esc(x.key)}" title="${S.admin ? "다시 틀기" : "다시 듣기 신청"}">` : `<a class="hre" href="${yurl(x.vid)}" target="_blank" rel="noopener">`}<img src="${ytThumb(x.vid)}" alt="" loading="lazy"><div class="sm"><b>${esc(x.title || "신청곡")}</b><span>${esc(nameOf(x.uid) || "")} 님 신청${x.at ? " · " + ago(x.at) : ""}</span></div><span class="go">${canRe ? (S.admin ? "▶" : "↺") : "↗"}</span>${canRe ? "</button>" : "</a>"}</li>`;
  const form = canSong(s) ? (mine ? `<p style="font-size:13px;margin:0 0 6px">내 신청곡: <a href="${yurl(mine.vid)}" target="_blank" rel="noopener">${esc(mine.title || "신청곡")}</a></p><div class="chips"><button class="btn sm" data-msongdel="${sid}">신청 취소</button></div>`
      : songForm(s))
    : `<p class="muted" style="font-size:13px">${kindOf(s) === "host" ? "'갈게요!'로 참가하면 한 곡을 신청할 수 있다." : "이 계획을 올린 사람과 함께 가는 사람이 한 곡씩 신청할 수 있다."}</p>`;
  const vslot = !!(cur && mu.on && BAR.dj && S.local);
  return `<div class="dhead"><b>🎵 바의 턴테이블</b><button class="btn sm" data-bmusic aria-label="닫기">닫기</button></div>
    <p class="muted" style="font-size:12.5px;margin:-4px 0 10px">${isJB(s) ? "오늘 계획이 없어 <b>자유 턴테이블</b>로 돌아간다. 누구나 한 곡씩 신청할 수 있다." : `오늘 계획 <b>${esc(s.title || "")}</b>의 턴테이블이다.`}</p>
    <div class="nowp${on ? " on" : ""}${cur ? "" : " none"}${vslot ? " vid" : ""}">
      ${vslot ? '<div class="vslot" id="vslot"><span>유튜브 재생 화면</span></div>' : ""}<div class="sleeve"><div class="lp"><i${bg(cur && cur.vid)}></i></div><div class="cover"${bg(cur && cur.vid)}>${cur ? "" : "<span>♪</span>"}</div></div>
      <div class="ni"><small>${on ? '<span class="eq"><i></i><i></i><i></i></span>NOW PLAYING' : cur ? "잠시 멈춤" : "조용한 바"}</small>
        ${cur ? `<b>${esc(cur.title || "신청곡")}</b>${cur.ch ? `<span>${esc(cur.ch)}</span>` : ""}<span>${esc(nameOf(cur.uid) || "")} 님 신청</span><a href="${yurl(cur.vid)}" target="_blank" rel="noopener">유튜브 뮤직에서 열기 ↗</a>`
          : `<b>${up.length ? "신청곡이 기다리고 있다" : "아직 신청곡이 없다"}</b><span>${S.admin ? "▶ 틀기를 누르면 바늘이 내려간다" : "아래에서 한 곡 신청해 보자"}</span>`}</div></div>
    ${ctl}
    <h4>다음 곡 <span>${up.length}</span></h4><ul class="q">${up.map(qRow).join("") || '<li class="muted">비어 있다</li>'}</ul>
    <h4>지난 곡 <span>${hist.length}</span>${hist.length && canRe ? `<em>${S.admin ? "누르면 다시 튼다" : "누르면 다시 듣기 신청"}</em>` : ""}</h4><ul class="q hist">${hist.map(hRow).join("") || '<li class="muted">아직 틀었던 곡이 없다</li>'}</ul>
    <h4>한 곡 신청하기 <span class="muted" style="font-weight:400">(1인 1곡, 틀고 나면 다시 신청)</span></h4>${form}`; }
async function musicSet(s, mu) { const { id: _, ...rest } = s; return put(`sessions/${s.id}`, { ...rest, ...(isJB(s) ? { kind: "jukebox", jukebox: true } : {}), music: mu }); }
async function musicNext(s, startOn) { const mu = { ...(s.music || {}) }, played = new Set(mu.played || []); if (mu.cur) played.add(mu.cur.key);
  const re = [...(mu.re || [])]; let next = null;
  if (re.length) { const { re: _r, by: _b, ...it } = re.shift(); next = it; }
  else { const r = songQueue({ ...s, music: { ...mu, played: [...played], cur: null } })[0]; if (r) next = songItem(r); }
  return musicSet(s, { ...mu, on: !!next && (startOn ?? mu.on), cur: next ? { ...next, at: Date.now() } : null, played: [...played], re, hist: histAdd(mu, next) }); }
// 유튜브 재생 화면은 유튜브 규칙상 숨길 수 없어서, 음악 창이 열려 있으면 '지금 재생' 표지 자리에 겹쳐 둔다
// (iframe은 옮기면 다시 불러오므로 그대로 두고 위치만 맞춘다)
// 음악 창 안에서 스크롤할 때 끝에 닿아도 바깥 화면이 따라 움직이지 않게
{ let y0 = 0; const box = e => e.target && e.target.closest && e.target.closest("#mpanel");
  const stop = (p, down) => { const max = p.scrollHeight - p.clientHeight; return max <= 1 || (down ? p.scrollTop >= max - 1 : p.scrollTop <= 0); };
  document.addEventListener("touchstart", e => { if (box(e)) y0 = e.touches[0].clientY; }, { passive: true });
  document.addEventListener("touchmove", e => { const p = box(e); if (!p || e.touches.length > 1) return; const y = e.touches[0].clientY; if (Math.abs(y - y0) < 1) return; const down = y < y0; y0 = y; if (stop(p, down) && e.cancelable) e.preventDefault(); }, { passive: false });
  document.addEventListener("wheel", e => { const p = box(e); if (p && stop(p, e.deltaY > 0)) e.preventDefault(); }, { passive: false }); }
let dockRaf = 0; function dockSoon() { if (!dockRaf) dockRaf = requestAnimationFrame(() => { dockRaf = 0; dockPlace(); }); }
function dockPlace() { const d = $("#ytdock"); if (!d) return; const mp = $("#mpanel"), slot = !d.hidden && mp && !mp.hidden && $("#vslot");
  if (!slot) { if (d.classList.contains("inslot")) { d.classList.remove("inslot"); d.removeAttribute("style"); } return; }
  const r = slot.getBoundingClientRect(), pr = mp.getBoundingClientRect(), top = Math.max(0, pr.top - r.top), bot = Math.max(0, r.bottom - pr.bottom);
  d.classList.add("inslot"); Object.assign(d.style, { position: "fixed", left: r.left + "px", top: r.top + "px", width: r.width + "px", height: r.height + "px", right: "auto", bottom: "auto", clipPath: `inset(${top}px 0 ${bot}px 0 round 10px)` }); }
addEventListener("resize", dockSoon); addEventListener("scroll", dockSoon, { passive: true });
document.addEventListener("scroll", e => { if (e.target && e.target.id === "mpanel") dockSoon(); }, { capture: true, passive: true });
// 유튜브 재생기(설치형·관리자 기기)
function ytEnsure() { if (BAR.yt || !S.local) return; BAR.yt = "loading";
  window.onYouTubeIframeAPIReady = () => { BAR.yt = new YT.Player("ytp", { width: "100%", height: "100%", playerVars: { autoplay: 1, playsinline: 1, rel: 0 },
    events: { onReady: () => { BAR.ytReady = true; render(); }, onStateChange: e => { if (e.data === 0 && BAR.dj) musicNext(musicSess(), true); },
      onError: () => { if (BAR.dj) { toast("이 곡은 재생할 수 없어 다음 곡으로 넘긴다"); musicNext(musicSess(), true); } } } }); };
  const sc = document.createElement("script"); sc.src = "https://www.youtube.com/iframe_api"; sc.onerror = () => { BAR.yt = null; toast("유튜브 재생기를 불러오지 못했다(인터넷 연결 확인)"); }; document.head.appendChild(sc); }
function ytSync(s) { const mu = (s && s.music) || {}, want = BAR.dj && S.local && mu.on && mu.cur ? mu.cur.vid : "";
  $("#ytdock").hidden = !(BAR.dj && S.local && mu.cur && mu.on); dockSoon();   // 멈추면 재생 화면도 숨긴다
  if (!BAR.dj || !S.local) return; ytEnsure(); if (!BAR.ytReady) return;
  try { if (want) { if (BAR.ytVid !== want) { BAR.yt.loadVideoById(want); BAR.ytVid = want; } else if (BAR.yt.getPlayerState() !== 1) BAR.yt.playVideo(); }
    else if (BAR.ytVid && BAR.yt.getPlayerState() === 1) BAR.yt.pauseVideo(); } catch {} }
// ── 3D 장면 맞추기 ──
async function barSync(m, s, td, w0, w1) {
  if (BAR.ok === null) { try { BAR.ok = B3.init($("#b3")); } catch (e) { console.error(e); BAR.ok = false; }
    if (!BAR.ok) { $("#b3load").textContent = "이 기기·브라우저에서는 3D 바를 그릴 수 없다(WebGL2 필요). 왼쪽 달력과 일정은 그대로 쓸 수 있다."; return; }
    bindBar(); B3.onFrame = barTags; BAR.building = B3.build("").then(ok => { BAR.built = ok; $("#b3load").classList.add("off"); BAR.sig = {}; render(); }); }
  if (!BAR.ok) return;
  barShift(); ytSync(musicSess(td));
  if (!BAR.built) return;
  const kinds = {}; S.sessions.forEach(x => { (kinds[x.date] = kinds[x.date] || new Set()).add(kindOf(x)); });
  const sc = [S.cal.y, S.cal.m, td, S.bar.day, JSON.stringify(Object.entries(kinds).map(([k, v]) => k + [...v].join("")))].join("|");
  if (BAR.sig.cal !== sc) { BAR.sig.cal = sc; BAR.cal = calCanvas(S.cal.y, S.cal.m, kinds, td, S.bar.day); B3.setCalendar(BAR.cal); }
  const src = b => b.cut ? trimSrc(blob(b.cut)) : shelfImg(b);
  // 진열장: 보유 위스키 전부 + 이번 주 계획에 오른 다른 술. 계획에 오른 병은 강조(hi)
  const pb = barBottles(m, w0, w1), wh = m.bottles.filter(b => b.owned !== false && b.cat === "whisky").map(b => b.id);
  const bl = [...wh, ...pb.filter(id => !wh.includes(id))].slice(0, 42), pk = b => (b.cut || b.shelf || "") + "@" + (+b.ml || 0), sb = bl.map(id => id + ":" + pk(m.byB[id])).join(",") + "|" + pb.join(","); // 사진(cut)이 늦게 들어와도 다시 그린다
  if (BAR.sig.b !== sb) { BAR.sig.b = sb; B3.setBottles(bl.map(id => ({ id, src: src(m.byB[id]), name: m.byB[id].ko, hi: pb.includes(id), ml: +m.byB[id].ml || 0, key: pk(m.byB[id]) }))); }
  const gl = barCocktails(m, S.bar.day && !(s && s.date === S.bar.day) ? null : s).map(id => { const c = m.byC[id]; return { id, kind: B3.glassType(c.glass), liq: liqOf(c) }; }), sg = JSON.stringify(gl);
  if (BAR.sig.glass !== sg) { BAR.sig.glass = sg; B3.setGlasses(gl); }
  const sd = S.bar.day && !(s && s.date === S.bar.day) ? null : s;   // 고른 날짜에 계획이 없으면 손님도 없다
  const gs = barGuests(sd).map(id => nameOf(id) || "손님"), ss = (sd ? sd.id : "") + gs.join(",");
  BAR.host = sd ? hostName() : "";
  if (BAR.sig.st !== ss) { BAR.sig.st = ss; B3.setStools(gs); }
  const open = barIsOpen(td), so = String(open);
  if (BAR.sig.open !== so) { const first = BAR.sig.open === undefined; BAR.sig.open = so; B3.setOpen(open, first); }
  const mz = musicSess(td).music || {}, spin = !!(mz.on && mz.cur); if (BAR.sig.spin !== spin) { BAR.sig.spin = spin; B3.setSpin(spin); }
  const cv = mz.cur && mz.cur.vid ? ytThumb(mz.cur.vid) : ""; if (BAR.sig.cover !== cv) { BAR.sig.cover = cv; B3.setCover(cv); }
}
function barShift() { const w = $("#barwrap").clientWidth, desk = w >= 900, foc = !!(S.bar && S.bar.music && B3.ready);
  B3.shift = desk ? (foc ? .3 : -.06) : 0;   // 큰 화면: 음악 창이 오른쪽에 있으니 턴테이블은 왼쪽으로
  const v = foc ? B3.ttView(!desk) : desk ? { t: [-.62, 1.5, -.4], d: 6.3, yaw: -.06, pitch: .06 } : { t: [-.4, 1.5, -.4], d: 7.6, yaw: -.05, pitch: .06 };
  const k = JSON.stringify(v); if (BAR.sig.view === k) return; const glide = BAR.sig.view !== undefined && B3.ready; BAR.sig.view = k; B3.setView(v, glide ? 900 : 0); }
function barTags() { const box = $("#btags"); if (!box) return; const tags = [...B3.stoolTags(), ...(BAR.host ? [{ name: "🍸 " + BAR.host + " · 주인장", at: B3.hostAt(), host: true }] : [])];
  if (box.dataset.k !== tags.map(t => t.name).join("|")) { box.dataset.k = tags.map(t => t.name).join("|"); box.innerHTML = tags.map(t => `<span${t.host ? ' class="host"' : ""}>${esc(t.name)}</span>`).join(""); }
  tags.forEach((t, i) => { const el = box.children[i]; if (!el) return; if (!t.at) { el.style.display = "none"; return; } el.style.display = ""; el.style.left = t.at[0] + "px"; el.style.top = t.at[1] + "px"; }); }
function bindBar() { const st = $("#barstage");
  try { const g = document.createElement("canvas"); g.width = g.height = 160; const x = g.getContext("2d"), d = x.createImageData(160, 160);
    for (let i = 0; i < d.data.length; i += 4) { const v = Math.random() * 255; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255; } x.putImageData(d, 0, 0); st.style.setProperty("--grain", `url(${g.toDataURL()})`); } catch {}
  st.addEventListener("pointerdown", e => { BAR.drag = { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, moved: false }; st.setPointerCapture(e.pointerId); });
  st.addEventListener("pointermove", e => { const d = BAR.drag; if (!d) return; const dx = e.clientX - d.x, dy = e.clientY - d.y; d.x = e.clientX; d.y = e.clientY;
    if (Math.hypot(e.clientX - d.x0, e.clientY - d.y0) > 5) d.moved = true; if (d.moved) B3.nudge(-dx * .004, dy * .003); });
  st.addEventListener("pointerup", e => { const d = BAR.drag; BAR.drag = null; if (!d || d.moved) return; const h = B3.pick(e.clientX, e.clientY); if (!h) return;
    if (h.kind === "tt") { S.bar.music = true; render(); }
    else if (h.kind === "cal") calHit(h.u, h.v);
    else if (h.kind === "bottle") openM("b", h.id); else if (h.kind === "glass") openM("c", h.id); });
  st.addEventListener("dblclick", () => B3.home());
  st.addEventListener("wheel", e => { e.preventDefault(); B3.nudge(0, 0, e.deltaY * .0012); }, { passive: false });
  new ResizeObserver(() => { if (S.view === "tasting" && BAR.ok) barShift(); }).observe($("#barwrap")); }

function partOf(t) { const h = +String(t).slice(0, 2); return h >= 5 && h < 11 ? "아침" : h < 14 && h >= 11 ? "점심" : h >= 14 && h < 18 ? "오후" : h >= 18 && h < 22 ? "저녁" : "심야"; }

// ───────── 6. 뉴스 ─────────
function rNews() {
  const fn = (S.fnews && S.fnews.items) || [], has = new Set(S.news.map(n => n.url || n.title));
  const list = [...S.news, ...fn.filter(n => !has.has(n.url || n.title))].sort((a, b) => (b.date || "").localeCompare(a.date || ""));
  const upd = [S.meta.newsUpdated, S.fnews && S.fnews.updated].filter(Boolean).sort().pop();
  const cnt = k => list.filter(n => n.cat === k).length;
  $("#nf").innerHTML = [["all", "전체", list.length], ...Object.entries(NEWSCAT).map(([k, v]) => [k, v[0], cnt(k)])].filter(x => x[2] || x[0] === "all")
    .map(([k, n, c]) => `<button class="chip" data-nf="${k}" aria-pressed="${S.f.n === k}">${NEWSCAT[k] ? `<span class="dot" style="background:${NEWSCAT[k][1]}"></span>` : ""}${esc(n)} <span class="n">${c}</span></button>`).join("");
  $("#nupd").textContent = upd ? `마지막 업데이트 ${upd} · 주류별로 골라 보고, 할인은 기간을 확인하자.` : "주류별 최신 소식과 할인 정보.";
  const td = today();
  const l = list.filter(n => S.f.n === "all" || n.cat === S.f.n);
  $("#nlist").innerHTML = l.length ? l.map(n => { const c = NEWSCAT[n.cat] || ["기타", "#777"]; const ended = n.until && n.until < td;
    const url = /^https:\/\//.test(n.url || "") ? n.url : "";
    return `<article class="ncard${ended ? " ended" : ""}" style="--c:${c[1]};--i:${CI++}"><div class="h"><span class="pill" style="background:${c[1]}22;color:${c[1]}">${esc(c[0])}</span><span>${esc(n.date)}</span><span>${esc(n.source || "")}</span>${n.until ? `<span class="tag">${ended ? "종료" : "~" + esc(n.until)}</span>` : ""}</div><h3>${esc(n.title)}</h3><p>${esc(n.summary)}</p>${url ? `<a href="${esc(url)}" target="_blank" rel="noopener">원문 보기 →</a>` : ""}</article>`; }).join("")
    : `<div class="empty">${S.db || fn.length ? "아직 뉴스가 없다." : "뉴스를 불러오려면 로그인 상태에서 열어야 한다."}</div>`;
}

// ───────── 모달 ─────────
let modalDirty = false, lastKey = "";
function openM(kind, id) { S.modal.push({ kind, id }); modalDirty = false; drawModal(); $("#ov").classList.add("on"); document.body.style.overflow = "hidden"; $("#mclose").focus(); }
function closeM() { S.modal = []; S.mt = null; $("#ov").classList.remove("on"); if (!SP.id) document.body.style.overflow = ""; modalDirty = false; }
function backM() { S.modal.pop(); modalDirty = false; S.modal.length ? drawModal() : closeM(); }
function drawModal() {
  const top = S.modal[S.modal.length - 1]; if (!top) return;
  $("#mback").hidden = S.modal.length < 2;
  const fn = { c: mCocktail, b: mBottle, cform: fCocktail, bform: fBottle, iform: fIng, sform: fSession, qform: fReq, rform: fReview, join: fJoin, invite: mInvite, trash: mTrash, confirm: mConfirm, cut: mCut, sess: mSess, notes: mNotes }[top.kind];
  let html = fn(top);
  if (html == null) { if (top.kind === "c" || top.kind === "b") html = '<p class="muted" style="padding:30px 0">불러오는 중…</p>'; else { backM(); return; } }
  const key = top.kind + ":" + (top.id || top.rid || top.target || "") + ":" + S.modal.length;
  const keep = key === lastKey ? $("#ov").scrollTop : 0; lastKey = key;
  $("#mbody").innerHTML = html;
  // 칵테일 북에서 연 창은 책과 같은 종이·바다색 테마로
  const bk = S.mt === "book"; $("#ov").classList.toggle("bookx", bk);
  if (bk && typeof BOOK !== "undefined" && BOOK.tint) $("#mbody").querySelectorAll(".dhead .ph img:not(.photo)").forEach(im => { const u = BOOK.tint(im.getAttribute("src")); if (u) im.src = u; });
  $("#ov").scrollTop = keep;
  if (top.kind === "cut") ceMount();
  if (top.kind === "invite") { if (S.local) { ivLoad(); const f = $("#imfile"); if (f) f.addEventListener("change", async () => { const x = f.files[0]; if (x) imSend(await x.text()); f.value = ""; }); } ivSync(); ["#ivto", "#ivnote", "#ivurl"].forEach(q => $(q) && $(q).addEventListener("input", ivSync)); }
}
function revBlock(type, id) {
  const m = model(), l = m.rv[type][id] || [], a = m.avg(type, id);
  const cnt = {}; l.forEach(r => ["taste", "aroma", "feel"].forEach(g => (r.notes?.[g] || []).forEach(t => (cnt[t] = (cnt[t] || 0) + 1))));
  const top = Object.entries(cnt).sort((x, y) => y[1] - x[1]).slice(0, 6);
  return `<div class="blk"><h3>시음 후기 ${a != null ? `<span class="stars">${stars(a)}</span> <span class="muted" style="font-size:14px">${a.toFixed(1)} · ${l.length}개</span>` : ""}</h3>${top.length ? `<div class="chips rtop">${top.map(([t, n]) => `<span class="tag">${esc(t)}${n > 1 ? ` <b>${n}</b>` : ""}</span>`).join("")}</div>` : ""}<div class="rev">${l.map(r => `<div class="r"><div class="h"><span class="stars">${stars(r.score)}</span><span>${esc(r.date)}</span>${who(r.by)}${r.session ? '<span class="tag">마셔 봅시다</span>' : ""}<span style="margin-inline-start:auto"></span>${mine(r) ? `<button class="iconbtn" data-redit="${esc(r.id)}" aria-label="후기 수정">✎</button>` : ""}</div>${notesLine(r)}${r.text ? `<p>${esc(r.text)}</p>` : ""}</div>`).join("") || '<p class="muted">아직 후기가 없다.</p>'}</div><button class="btn" style="margin-top:10px" data-rnew="${type}|${esc(id)}">+ 후기 남기기</button></div>`;
}
function mCocktail({ id }) {
  const m = model(), c = m.byC[id]; if (!c) return null;
  const st = m.status[id], k = sv(id), secs = S.base.sections, n = S.made[id]?.n || 0;
  const line = l => { if (!S.admin) { const bid0 = (l.req || []).flat().find(x => m.byB[x] && m.byB[x].owned !== false); return `<li><span class="dot" style="background:var(--line)"></span>${bid0 ? `<button data-ob="${esc(bid0)}">${esc(l.n)}</button>` : `<span>${esc(l.n)}</span>`}<span class="a">${esc(l.a || "")}</span></li>`; } const ids = (l.req || []).flat(); const ok = !(l.req || []).some(g => { const v = g.filter(x => m.byB[x] || m.byI[x]); return v.length && !v.some(m.owned); });
    // '없어도 됨' 재료도 있는지 없는지는 보여 준다(만들 수 있는지 판단에서만 빠진다)
    const dot = (l.req || []).length ? `<span class="dot ${ok ? "d-ok" : (l.req || []).some(g => g.some(m.easy) && !g.some(m.owned)) ? "d-ez" : "d-no"}"${l.opt ? ' style="opacity:.55"' : ""}></span>` : '<span class="dot" style="background:var(--line)"></span>';
    const bid = ids.find(x => m.byB[x]);
    return `<li>${dot}${bid ? `<button data-ob="${esc(bid)}">${esc(l.n)}</button>` : `<span>${esc(l.n)}</span>`}${l.opt ? '<span class="otag">없어도 됨</span>' : ""}<span class="a">${esc(l.a || "")}</span></li>`; };
  return `<div class="dhead"><div class="ph">${imgTag(cImg(c), c.ko, !!c.photo)}</div><div><h2>${esc(c.ko)}</h2><div class="en">${esc(c.en)}</div>
    <div class="chips"><span class="pill ${ST[k][1]}"><span class="dot ${ST[k][2]}"></span>${ST[k][0]}</span>${c.base ? `<span class="tag">${esc(c.base)}</span>` : ""}${c.tech ? `<span class="tag">${esc(c.tech)}</span>` : ""}${c.abv ? `<span class="tag">도수 ${esc(c.abv)}</span>` : ""}${S.admin || c.sec !== "buy" ? `<span class="tag">${esc(secs[c.sec]?.name || "내 레시피")}</span>` : ""}</div>
    ${S.admin && st.s !== "ok" ? `<p class="muted" style="margin:10px 0 0;font-size:14px">${st.mN.length ? `<b style="color:var(--no)">필요한 주요 재료:</b> ${esc(st.mN.join(", "))}<br>` : ""}${st.mE.length ? `<b style="color:var(--ez)">있으면 되는 간단 재료:</b> ${esc(st.mE.join(", "))}` : ""}</p>` : ""}
    <p class="desc">${esc(c.desc)}</p></div></div>
    <div class="blk"><h3>재료</h3><ul class="ingl">${(c.ing || []).map(line).join("")}</ul></div>
    <div class="blk"><h3>만드는 법</h3><ol class="steps">${(c.steps || []).map(s => `<li>${esc(s)}</li>`).join("")}</ol></div>
    <div class="blk kv">${[["잔", c.glass], ["가니시", c.garnish], ["추가로 필요", S.admin ? c.extra : ""], ["대체 재료 · 변형", c.sub], ["어울리는 안주", c.food]].filter(x => x[1]).map(([k, v]) => `<div><b>${k}</b>${esc(v)}</div>`).join("")}</div>
    ${!S.admin && k !== "ok" ? `<p class="muted" style="margin-top:14px">지금은 바로 만들 수 없는 칵테일이다. '마셔 봅시다'에서 계획을 만들 때 '해주세요!'로 요청할 수 있다.</p>` : ""}
    ${S.admin ? `<div class="blk"><h3>만든 횟수</h3><div class="made"><strong>${n}</strong><span class="muted">${n ? `번 · 마지막 ${esc(S.made[id].last || "")}` : "아직 안 만들어 봤다"}</span><span style="margin-inline-start:auto"></span><button class="btn sm" data-made="${esc(id)}|-1" ${n ? "" : "disabled"}>−1</button><button class="btn pri" data-made="${esc(id)}|1">만들었다 +1</button></div></div>` : ""}
    ${revBlock("c", id)}
    <div class="blk chips adm"><button class="btn" data-cedit="${esc(id)}">레시피 수정</button><button class="btn" data-cphoto="${esc(id)}">사진 ${c.photo ? "바꾸기" : "올리기"}</button>${c.photo ? `<button class="btn ghost" data-cphotodel="${esc(id)}">사진 빼기</button>` : ""}<button class="btn dan" data-cdel="${esc(id)}">삭제</button></div>`;
}
function mBottle({ id }) {
  const m = model(), b = m.byB[id]; if (!b) return null;
  const cs = [...(m.usedBy[id] || [])].map(x => m.byC[x]).filter(Boolean);
  const rank = { ok: 0, ez: 1, no: 2, x: 1 }; cs.sort((a, c) => rank[sv(a.id)] - rank[sv(c.id)]);
  const t = b.taste || [];
  return `<div class="dhead"><div class="ph">${imgTag(bImg(b), b.ko, !!b.photo)}</div><div><h2>${esc(b.ko)}</h2><div class="en">${esc(b.en)}</div>
    <div class="chips"><span class="tag">${esc(CATN[b.cat] || b.cat)}</span>${b.type ? `<span class="tag">${esc(b.type)}</span>` : ""}${b.origin ? `<span class="tag">${esc(b.origin)}</span>` : ""}${b.abv && b.abv !== "-" ? `<span class="tag">${esc(b.abv)}</span>` : ""}${b.owned === false ? '<span class="pill p-no">다 마심</span>' : '<span class="pill p-ok">보유 중</span>'}${b.level ? `<span class="tag adm">남은 양 ${esc(b.level)}</span>` : ""}</div>
    <p class="desc">${esc(b.desc || "")}</p></div></div>
    ${t.some(Boolean) || b.serve ? `<div class="blk kv">${[["향", t[0]], ["맛", t[1]], ["여운", t[2]], ["즐기는 법", b.serve]].filter(x => x[1]).map(([k, v]) => `<div><b>${k}</b>${esc(v)}</div>`).join("")}</div>` : ""}
    <div class="blk"><h3>이 술로 만드는 칵테일 <span class="muted" style="font-size:14px">${cs.length}가지</span></h3>${cs.length ? `<div class="mlist">${cs.map(c => { const k = sv(c.id); return `<button data-oc="${esc(c.id)}"><img src="${esc(cImg(c))}" alt=""><span class="dot ${ST[k][2]}"></span><b>${esc(c.ko)}</b><span class="muted" style="font-size:13px">${esc(c.en)}</span><span style="margin-inline-start:auto" class="pill ${ST[k][1]}">${ST[k][0]}</span></button>`; }).join("")}</div>` : '<p class="muted">이 술을 쓰는 레시피가 아직 없다. 칵테일 탭에서 레시피를 추가하면 여기에 연결된다.</p>'}</div>
    ${revBlock("b", id)}
    <div class="blk chips adm"><button class="btn" data-bedit="${esc(id)}">정보 수정</button><button class="btn" data-bcut="${esc(id)}">술장 병 사진 ${b.cut ? "바꾸기" : "넣기"}</button>${b.cut ? `<button class="btn ghost" data-bcutdel="${esc(id)}">술장 사진 빼기</button>` : ""}<button class="btn" data-bphoto="${esc(id)}">사진 ${b.photo ? "바꾸기" : "올리기"}</button>${b.photo ? `<button class="btn ghost" data-bphotodel="${esc(id)}">사진 빼기</button>` : ""}<button class="btn" data-bown="${esc(id)}">${b.owned === false ? "다시 보유로" : "다 마셨다"}</button><button class="btn dan" data-bdel="${esc(id)}">삭제</button></div>`;
}

// ── 폼 ──
function fCocktail({ id, preset }) {
  const m = model(), c = id ? m.byC[id] : { ko: preset || "", en: "", sec: "mine", base: "", tech: "", abv: "", desc: "", ing: [{ n: "", a: "" }, { n: "", a: "" }], steps: [""], glass: "", garnish: "", extra: "", sub: "", food: "" };
  if (!c) return null;
  const secs = { ...S.base.sections, mine: { name: "내 레시피" } };
  const names = [...m.bottles.map(b => b.ko), ...m.ingredients.map(i => i.name)];
  return `<h2 style="font-size:26px;margin-bottom:14px">${id ? "레시피 수정" : "새 레시피"}</h2><form class="form" id="cform" data-id="${esc(id || "")}">
    <div class="f2"><label>이름<input name="ko" required value="${esc(c.ko)}"></label><label>영문 이름<input name="en" value="${esc(c.en)}"></label></div>
    <div class="f2"><label>분류<select name="sec">${Object.entries(secs).map(([k, v]) => `<option value="${esc(k)}" ${k === c.sec ? "selected" : ""}>${esc(v.name)}</option>`).join("")}</select></label><label>베이스<input name="base" value="${esc(c.base)}" placeholder="예: 버번"></label><label>기법<input name="tech" value="${esc(c.tech)}" placeholder="빌드 / 셰이크 / 스터"></label><label>도수<input name="abv" value="${esc(c.abv)}" placeholder="낮음 / 중간 / 높음"></label></div>
    <label>설명 (맛·유래·이야기)<textarea name="desc">${esc(c.desc)}</textarea></label>
    <div><b style="font-size:14px">재료</b> <span class="muted" style="font-size:13px">목록에 있는 이름을 고르면 보유 재료와 연결된다. 없는 이름은 재료 탭에 새로 추가된다. '없어도 됨'은 장식처럼 빠져도 되는 재료에만 체크한다(체크한 재료는 만들 수 있는지 따질 때 빠진다).</span><datalist id="inames">${names.map(n => `<option value="${esc(n)}">`).join("")}</datalist>
      <div id="irows" style="display:grid;gap:6px;margin-top:6px">${(c.ing || []).map(l => irow(l)).join("")}</div><button type="button" class="btn sm" style="margin-top:6px" data-addrow="i">+ 재료 줄</button></div>
    <div><b style="font-size:14px">만드는 법</b><div id="srows" style="display:grid;gap:6px;margin-top:6px">${(c.steps || [""]).map(s => srow(s)).join("")}</div><button type="button" class="btn sm" style="margin-top:6px" data-addrow="s">+ 단계</button></div>
    <div class="f2"><label>잔<input name="glass" value="${esc(c.glass)}"></label><label>가니시<input name="garnish" value="${esc(c.garnish)}"></label></div>
    <div class="f2"><label>추가로 필요<input name="extra" value="${esc(c.extra)}"></label><label>대체 재료 · 변형<input name="sub" value="${esc(c.sub)}"></label><label>어울리는 안주<input name="food" value="${esc(c.food)}"></label></div>
    <div class="chips"><button class="btn pri" type="submit">저장</button><button class="btn" type="button" data-cancel>취소</button></div></form>`;
}
const irow = l => `<div class="irow"><input name="in" list="inames" value="${esc(l.n)}" placeholder="재료 (예: 비피터 진)" aria-label="재료 이름"><input name="ia" value="${esc(l.a)}" placeholder="양" aria-label="양"><label class="iopt" title="장식처럼 빠져도 만들 수 있는 재료만 체크"><input type="checkbox" name="io" ${l.opt ? "checked" : ""}> 없어도 됨</label><button type="button" class="iconbtn" data-rmrow aria-label="줄 삭제">✕</button></div>`;
const srow = s => `<div class="irow" style="grid-template-columns:minmax(0,1fr) auto"><input name="st" value="${esc(s)}" aria-label="단계"><button type="button" class="iconbtn" data-rmrow aria-label="단계 삭제">✕</button></div>`;

// ── 술 정보 자동 채우기 ──
const HB_AI = () => !!(window.HB && HB.ai && HB.ai.ready());
const normN = t => String(t || "").toLowerCase().replace(/[\s·'’\-_.()]/g, "");
// 1) 이미 있는 술 / 주류 설명의 예시 병에서 찾기(무료·즉시)
function bottleHints(q) { const n = normN(q); if (n.length < 2) return { have: [], ex: [] }; const m = model();
  const have = m.bottles.filter(b => [b.ko, b.en, ...(b.keys || [])].some(k => normN(k).includes(n) || (normN(k).length > 2 && n.includes(normN(k))))).slice(0, 3);
  const ex = []; for (const c of (S.guide && S.guide.cats) || []) for (const st of c.styles || []) for (const [ko, en, own] of st.ex || []) { if (own && m.byB[own]) continue; if ([ko, en].some(k => normN(k).includes(n))) ex.push({ cid: c.id, ko, en, st: st.name, key: exKey(c.id, en) }); }
  return { have, ex: ex.slice(0, 3) }; }
const G2C = { whisky: "whisky", vodka: "spirit", gin: "spirit", tequila: "spirit", rum: "spirit", brandy: "spirit", liqueur: "liqueur", wine: "wine", korean: "korean" };
function bhelpDraw() { const f = $("#bform"), box = $("#bhelp"); if (!f || !box) return; const q = f.elements.ko.value.trim(), h = bottleHints(q), st = S.bfind || {};
  const parts = [];
  if (!f.dataset.id && h.have.length) parts.push(`<div class="bh"><b>이미 술장에 있다</b>${h.have.map(b => `<button type="button" class="chip" data-ob="${esc(b.id)}">${esc(b.ko)} 열기 →</button>`).join("")}</div>`);
  if (h.ex.length) parts.push(`<div class="bh"><b>주류 설명의 예시 병</b>${h.ex.map((x, i) => `<button type="button" class="chip" data-bex="${i}">${esc(x.ko)} <span class="muted">${esc(x.en)}</span> · 이걸로 채우기</button>`).join("")}</div>`);
  if (st.busy) parts.push('<div class="bh"><span class="spin"></span> 구글 검색으로 찾는 중… (보통 20~30초)</div>');
  else if (st.err) parts.push(`<div class="bh err">${esc(st.err)}${st.detail ? `<div class="srcs" style="user-select:text;-webkit-user-select:text">자세히: ${esc(st.detail)}</div>` : ""}</div>`);
  else if (st.done) parts.push(`<div class="bh ok"><b>✨ 찾은 내용으로 채웠다</b> 저장 전에 한 번 확인해 주세요. AI가 틀릴 수 있다.${st.sources && st.sources.length ? `<div class="srcs">출처: ${st.sources.slice(0, 5).map(x => `<a href="${esc(x.uri)}" target="_blank" rel="noopener">${esc(x.title)}</a>`).join(" · ")}</div>` : ""}<div class="gse"></div></div>`);
  box.innerHTML = parts.join(""); S.bhints = h;
  const g = box.querySelector(".gse"); if (g && st.entry) { const r = g.attachShadow({ mode: "open" }); r.innerHTML = st.entry; } }
const setF = (f, n, v) => { const el = f.elements[n]; if (el && v != null && v !== "") { el.value = v; el.classList.add("filled"); setTimeout(() => el.classList.remove("filled"), 1600); } };
function bExt(f, add) { const ext = { ...(f.dataset.ext ? JSON.parse(f.dataset.ext) : {}), ...add }; f.dataset.ext = JSON.stringify(ext); }
// 2) AI로 찾기
async function bottleFind() { const f = $("#bform"); if (!f) return; const q = f.elements.ko.value.trim(); if (!q) return toast("술 이름을 먼저 적자");
  S.bfind = { busy: true }; modalDirty = true; bhelpDraw();
  const prompt = `너는 홈바 앱의 주류 정보 도우미다. 아래 술을 구글 검색으로 확인하고, 확인된 사실만으로 JSON 하나만 출력해라. 모르는 값은 빈 문자열("")로 둔다. 추측으로 숫자를 만들지 마라.
술 이름: "${q.replace(/"/g, "")}"${f.elements.en.value.trim() ? `
영문 참고: "${f.elements.en.value.trim().replace(/"/g, "")}"` : ""}
형식:
{"found": true 또는 false(어떤 술인지 특정하지 못하면 false),
 "ko": "한국에서 쓰는 이름(예: 글렌피딕 15년)", "en": "영문 정식 제품명",
 "cat": "whisky | spirit | korean | liqueur | wine 중 하나 (진·보드카·데킬라·럼·브랜디는 spirit, 한국 전통주·소주·증류주는 korean)",
 "type": "예: 싱글몰트, 블렌디드, 버번, 런던 드라이 진, 블랑코 데킬라, 리큐르, 약주",
 "origin": "산지(예: 스페이사이드, 미국 켄터키, 전남 나주)", "abv": "예: 40%",
 "desc": "한국어 2~4문장. 증류소·브랜드 이야기와 이 제품의 특징(숙성 방식, 캐스크 등). 광고 문구·과장 금지, 담백한 설명체(~다).",
 "taste": ["향: 짧은 노트 2~3개를 쉼표로", "맛: 짧은 노트 2~3개", "여운: 짧은 표현"],
 "serve": "추천 음용법(예: 니트, 온더록, 하이볼)",
 "keys": ["칵테일 레시피에서 이 술을 부를 만한 다른 이름들"],
 "look": {"s": "병 모양에 가장 가까운 것: round | square | tall | squat | tri | wine | mini | jar | ball | deco | korean", "liq": "술 색 hex 6자리(# 없이)", "lab": "라벨 바탕색 hex 6자리"}}`;
  try { const r = await HB.ai.ask(prompt), mt = String(r.text || "").match(/\{[\s\S]*\}/); if (!mt) throw new Error("형식이 맞지 않는 답");
    const j = JSON.parse(mt[0]); if (j.found === false) { S.bfind = { err: "이 이름으로는 어떤 술인지 찾지 못했다. 영문 이름이나 숙성 연수를 더 적어 보자." }; return bhelpDraw(); }
    const hex = v => (/^[0-9a-f]{6}$/i.test(String(v || "").replace("#", "")) ? String(v).replace("#", "").toUpperCase() : "");
    if (j.en) setF(f, "en", j.en); if (CATN[j.cat]) f.elements.cat.value = j.cat;
    ["type", "origin", "abv", "desc", "serve"].forEach(k => setF(f, k, j[k])); (j.taste || []).slice(0, 3).forEach((t, i) => setF(f, "t" + i, String(t).replace(/^(향|맛|여운)\s*[:：]\s*/, "")));
    const ks = (j.keys || []).filter(k => k && normN(k) !== normN(q)); if (ks.length) { const cur = f.elements.keys.value.split(",").map(x => x.trim()).filter(Boolean); setF(f, "keys", [...new Set([...cur, ...ks])].join(", ")); }
    const S6 = ["round", "square", "tall", "squat", "tri", "wine", "mini", "jar", "ball", "deco", "korean"];
    if (j.look) bExt(f, { look: { s: S6.includes(j.look.s) ? j.look.s : "round", ...(hex(j.look.liq) ? { liq: hex(j.look.liq) } : {}), ...(hex(j.look.lab) ? { lab: hex(j.look.lab) } : {}) } });
    modalDirty = true; S.bfind = { done: true, sources: r.sources, entry: r.entry }; setTimeout(bottleCocktails, 0);
  } catch (e) { const msg = String((e && e.message) || e), st = (msg.match(/\[(\d{3})[^\]]*\]/) || [])[1] || "", code = (msg.match(/\b([A-Z_]{8,})\b/) || [])[1] || "";
    const why = /aiplatform|Vertex AI/i.test(msg) && /SERVICE_DISABLED|has not been used|is disabled|PERMISSION_DENIED|403/i.test(msg) ? "Vertex AI 쪽이 아직 켜져 있지 않다. Firebase 콘솔 → AI Logic → 설정에서 Vertex AI Gemini API를 사용 설정해 주세요(켠 직후면 5~10분 기다리기)."
      : /SERVICE_DISABLED|has not been used|is disabled|API_DISABLED/i.test(msg) ? "AI 기능이 아직 켜지는 중이다. 켠 직후라면 5~10분 뒤 다시 해 보자."
      : /API_KEY_SERVICE_BLOCKED|API key not valid|blocked/i.test(msg) ? "사이트 키가 AI 기능을 쓰도록 허락되어 있지 않다(키 제한)."
      : /BILLING|billing/i.test(msg) ? "결제 계정 연결 문제다."
      : st === "404" ? "AI 모델 이름을 찾지 못했다."
      : st === "429" || /quota|RESOURCE_EXHAUSTED/i.test(msg) ? "잠시 너무 많이 찾았다. 1분 뒤 다시 해 보자."
      : st === "403" || /PERMISSION_DENIED/i.test(msg) ? "AI 기능 사용 권한이 없다."
      : "찾지 못했다.";
    S.bfind = { err: why, detail: (st ? st + " " : "") + (code ? code + " · " : "") + msg.replace(/https?:\/\/\S+/g, "").slice(0, 260) }; }
  bhelpDraw(); }
// ── 이 술로 만드는 칵테일: 기존 칵테일엔 재료로 넣고, 없는 건 새로 만든다 ──
function bckDraw() { const box = $("#bckbox"); if (!box) return; const st = S.bck || {}, m = model();
  if (st.busy) { box.innerHTML = '<div class="bh"><span class="spin"></span> 어울리는 칵테일을 찾는 중… (20~40초)</div>'; return; }
  if (st.err) { box.innerHTML = `<div class="bh err">${esc(st.err)}</div>`; return; }
  if (!st.ex && !st.nw) { box.innerHTML = `<p class="muted" style="font-size:13px;margin:4px 0 0">${HB_AI() ? "「칵테일 찾기」를 누르면 기존 칵테일 중 이 술을 쓸 수 있는 것과, 새로 넣을 만한 칵테일을 골라 준다. 정보 찾기를 하면 함께 찾는다." : ""}</p>`; return; }
  const ex = (st.ex || []).map((x, i) => { const c = m.byC[x.id], l = c && c.ing[x.line]; if (!c || !l) return ""; const has = (l.req || []).some(g => g.includes(st.bid));
    return `<label class="bcki"><input type="checkbox" data-bcke="${i}" ${x.on !== false ? "checked" : ""} ${has ? "disabled" : ""}><span><b>${esc(c.ko)}</b> <span class="muted">· '${esc(l.n)}' 자리에 ${has ? "이미 들어 있다" : "재료로 추가"}</span>${x.why ? `<small>${esc(x.why)}</small>` : ""}</span></label>`; }).join("");
  const nw = (st.nw || []).map((c, i) => `<label class="bcki"><input type="checkbox" data-bckn="${i}" ${c.on !== false ? "checked" : ""}><span><b>${esc(c.ko)}</b> <span class="muted">${esc(c.en || "")} · 새 칵테일</span><small>${esc((c.ing || []).map(l => l.n + (l.a ? " " + l.a : "")).join(" · "))}</small></span></label>`).join("");
  box.innerHTML = (ex ? `<div class="bckg"><div class="muted" style="font-size:12.5px">칵테일 북에 이미 있는 것 — 재료로 추가</div>${ex}</div>` : "") + (nw ? `<div class="bckg"><div class="muted" style="font-size:12.5px">칵테일 북에 없는 것 — 새로 추가</div>${nw}</div>` : "")
    + (!ex && !nw ? '<p class="muted" style="font-size:13px">어울리는 칵테일을 찾지 못했다.</p>' : '<p class="muted" style="font-size:12px;margin:6px 0 0">체크한 것만 저장할 때 반영된다.</p>'); }
async function bottleCocktails() { const f = $("#bform"); if (!f || !HB_AI()) return; const ko = f.elements.ko.value.trim(); if (!ko) return toast("술 이름을 먼저 적자");
  const m = model(), bid = f.dataset.id || f.dataset.newid || (f.dataset.newid = uid("b")); S.bck = { busy: true, bid }; bckDraw();
  // 기존 칵테일 목록(술이 들어가는 재료 줄만)
  const lines = m.cocktails.map(c => { const ls = (c.ing || []).map((l, i) => (l.req || []).flat().some(id => m.byB[id]) ? `${i}:${l.n}` : null).filter(Boolean); return ls.length ? `${c.id}|${c.ko}|${ls.join(" / ")}` : null; }).filter(Boolean).join("\n");
  const secs = Object.entries(S.base.sections || {}).map(([k, v]) => `${k}(${v.name})`).join(", ");
  const prompt = `홈바 앱이다. 새로 들어온 술: "${ko.replace(/"/g, "")}" (${[f.elements.en.value, f.elements.type.value, f.elements.abv.value].filter(Boolean).join(", ").replace(/"/g, "")}).
1) 아래 '기존 칵테일' 중에서 이 술을 그 재료 줄 대신(또는 같은 종류로) 넣어 만들 수 있는 것을 골라라. 이 술의 종류·맛이 그 자리의 술과 실제로 바꿔 쓸 수 있을 때만 고른다(예: 버번 자리에 다른 버번, 블렌디드 스카치 자리에 블렌디드 스카치). 억지로 고르지 마라. 최대 12개.
2) 기존 목록에 없는 칵테일 중 이 술로 만드는 잘 알려진 칵테일을 최대 3개 구글 검색으로 확인해 레시피를 적어라. 기존 목록과 이름이 같거나 같은 칵테일이면 넣지 마라.
JSON 하나만 출력:
{"existing":[{"id":"기존 id","line":재료 줄 번호(숫자),"why":"한 줄 이유"}],
 "new":[{"ko":"한국어 이름","en":"영문","sec":"${Object.keys(S.base.sections || {}).join(" | ")} 중 하나","base":"베이스 술 설명","tech":"빌드|셰이크|스터|블렌드 등","glass":"잔","garnish":"가니시","abv":"낮음|중간|높음","desc":"한국어 2~3문장, 유래와 맛, 담백한 설명체(~다)","ing":[{"n":"재료 이름(한국어, 이 술이면 술 이름 그대로)","a":"양(예: 45ml)","opt":false,"self":이 술이면 true}],"steps":["만드는 순서"]}]}
섹션 뜻: ${secs}
기존 칵테일(id|이름|줄번호:재료):
${lines}`;
  try { const r = await HB.ai.ask(prompt), mt = String(r.text || "").match(/\{[\s\S]*\}/); if (!mt) throw new Error("형식이 맞지 않는 답"); const j = JSON.parse(mt[0]);
    const ex = (j.existing || []).filter(x => m.byC[x.id] && m.byC[x.id].ing && m.byC[x.id].ing[+x.line]).map(x => ({ id: x.id, line: +x.line, why: String(x.why || "").slice(0, 80) }));
    const names = new Set(m.cocktails.flatMap(c => [normN(c.ko), normN(c.en)]).filter(Boolean));
    const nw = (j.new || []).filter(c => c && c.ko && !names.has(normN(c.ko)) && !names.has(normN(c.en)) && (c.ing || []).length).slice(0, 3);
    S.bck = { bid, ex: [...new Map(ex.map(x => [x.id, x])).values()], nw }; }
  catch (e) { S.bck = { bid, err: "칵테일을 찾지 못했다: " + String((e && e.message) || e).slice(0, 120) }; }
  modalDirty = true; bckDraw(); }
// 저장할 때 체크한 칵테일 반영
async function bckApply(bid, ko) { const st = S.bck; if (!st || st.bid !== bid) return; const m = model(); let nE = 0, nN = 0;
  for (const x of st.ex || []) { if (x.on === false) continue; const c = m.byC[x.id]; if (!c) continue; const ing = (c.ing || []).map(l => ({ ...l, req: (l.req || []).map(g => [...g]) })), l = ing[x.line]; if (!l) continue;
    if (l.req.some(g => g.includes(bid))) continue;
    if (!l.req.length) l.req = [[bid]]; else { const g = l.req.find(g => g.some(id => m.byB[id])) || l.req[0]; g.push(bid); }
    if (await saveItem("cocktails", { ...c, ing })) nE++; }
  for (const c of st.nw || []) { if (c.on === false) continue; const ing = [];
    for (const l of c.ing || []) { const n = String(l.n || "").trim(); if (!n) continue; let req = l.self || normN(n) === normN(ko) ? [[bid]] : parseLine(n).req;
      if (!req.length && !/^(얼음|뜨거운 물|물)$/.test(n)) { const nid = uid("i"); if (await put(`ingredients/${nid}`, { name: n, cat: "pantry", easy: true, owned: false, keys: [n], desc: "" })) req = [[nid]]; }
      ing.push({ n, a: String(l.a || ""), opt: !!l.opt || /선택/.test(n), req }); }
    const id = uid("u"), sec = (S.base.sections || {})[c.sec] ? c.sec : "simple";
    if (await saveItem("cocktails", { id, ko: c.ko, en: c.en || "", sec, base: c.base || ko, tech: c.tech || "", abv: c.abv || "", desc: c.desc || "", ing, steps: (c.steps || []).map(String), glass: c.glass || "", garnish: c.garnish || "", extra: "", sub: "", food: "", src: "mine" })) nN++; }
  S.bck = null; if (nE || nN) toast(`칵테일 반영: 재료 추가 ${nE}개 · 새 칵테일 ${nN}개`); }
function fBottle({ id }) { setTimeout(() => { bhelpDraw(); bckDraw(); }, 0);
  const m = model(), b = id ? m.byB[id] : { ko: "", en: "", cat: "whisky", type: "", origin: "", abv: "", desc: "", taste: ["", "", ""], serve: "", owned: true, level: "" };
  if (!b) return null; const t = b.taste || ["", "", ""];
  return `<h2 style="font-size:26px;margin-bottom:14px">${id ? "술 정보 수정" : "새 술 추가"}</h2><form class="form" id="bform" data-id="${esc(id || "")}">
    <div class="f2"><label>이름<span class="bfind"><input name="ko" required value="${esc(b.ko)}" autocomplete="off" placeholder="예: 글렌피딕 15년"><button class="btn sm" type="button" data-bfind${HB_AI() ? "" : " hidden"}>🔍 정보 찾기</button></span></label><label>영문 이름<input name="en" value="${esc(b.en)}"></label></div>
    <div id="bhelp" class="bhelp"></div>
    <div class="f2"><label>분류<select name="cat">${Object.entries(CATN).map(([k, v]) => `<option value="${k}" ${k === b.cat ? "selected" : ""}>${esc(v)}</option>`).join("")}</select></label><label>종류<input name="type" value="${esc(b.type)}" placeholder="예: 싱글몰트, 버번, 리큐르"></label><label>산지<input name="origin" value="${esc(b.origin)}"></label><label>도수<input name="abv" value="${esc(b.abv)}" placeholder="예: 40%"></label><label>용량(ml)<input name="ml" inputmode="numeric" value="${esc(b.ml || "")}" placeholder="비우면 700"></label></div>
    <label>설명 · 역사 · 이야기<textarea name="desc">${esc(b.desc)}</textarea></label>
    <div class="f2"><label>향<input name="t0" value="${esc(t[0])}"></label><label>맛<input name="t1" value="${esc(t[1])}"></label><label>여운<input name="t2" value="${esc(t[2])}"></label></div>
    <div class="f2"><label>즐기는 법<input name="serve" value="${esc(b.serve)}"></label><label>남은 양<select name="level">${["", "가득", "많이", "반", "조금", "거의 없음"].map(v => `<option ${v === (b.level || "") ? "selected" : ""} value="${v}">${v || "기록 안 함"}</option>`).join("")}</select></label><label style="display:flex;align-items:center;gap:8px;margin-top:22px"><input type="checkbox" name="owned" ${b.owned !== false ? "checked" : ""} style="width:22px;min-height:0;height:22px"> 보유 중</label></div>
    <label>칵테일 재료 매칭 키워드 (쉼표로 구분)<input name="keys" value="${esc((b.keys || []).filter(k => k !== b.ko).join(", "))}" placeholder="예: 바카디, 화이트 럼"></label>
    <div class="bck"><div class="bckh"><b>🍸 이 술로 만드는 칵테일</b>${HB_AI() ? '<button class="btn sm" type="button" data-bckfind>칵테일 찾기</button>' : ""}</div><div id="bckbox"></div></div>
    <div class="chips"><button class="btn pri" type="submit">저장</button><button class="btn" type="button" data-cancel>취소</button></div></form>`;
}
function fIng({ id }) {
  const m = model(), i = id ? m.byI[id] : { name: "", cat: "pantry", easy: true, owned: false, keys: [], desc: "" };
  if (!i) return null;
  return `<h2 style="font-size:26px;margin-bottom:14px">${id ? "재료 수정" : "새 재료"}</h2><form class="form" id="iform" data-id="${esc(id || "")}">
    <label>이름<input name="name" required value="${esc(i.name)}"></label>
    <div class="f2"><label>분류<select name="cat">${Object.entries(ICAT).map(([k, v]) => `<option value="${k}" ${k === i.cat ? "selected" : ""}>${esc(v)}</option>`).join("")}</select></label>
    <label style="display:flex;align-items:center;gap:8px;margin-top:22px"><input type="checkbox" name="easy" ${i.easy ? "checked" : ""} style="width:22px;min-height:0;height:22px"> 쉽게 구하는 재료</label>
    <label style="display:flex;align-items:center;gap:8px;margin-top:22px"><input type="checkbox" name="owned" ${i.owned ? "checked" : ""} style="width:22px;min-height:0;height:22px"> 지금 있음</label></div>
    <label>레시피 매칭 키워드 (쉼표로 구분)<input name="keys" value="${esc((i.keys || []).join(", "))}" placeholder="예: 레몬즙, 레몬"></label>
    <label>메모<textarea name="desc">${esc(i.desc || "")}</textarea></label>
    ${id && m.usedBy[id] ? `<p class="muted" style="margin:0;font-size:14px">쓰는 칵테일: ${[...m.usedBy[id]].map(x => m.byC[x]?.ko).filter(Boolean).map(esc).join(", ")}</p>` : ""}
    <div class="chips"><button class="btn pri" type="submit">저장</button><button class="btn" type="button" data-cancel>취소</button>${id ? `<button class="btn dan" type="button" data-idel="${esc(id)}">삭제</button>` : ""}</div></form>`;
}
// 칵테일 고르기 목록 위의 '전체 · 바로 가능 · 지금은 불가' 칩
// 고른(체크한) 개수 표시
function pickN(box, n, max) { return `<span class="pickn" data-pickn="${box}" style="margin-left:auto;align-self:center;font-size:13px;color:rgba(255,255,255,.75)">고른 것 <b style="color:#fff;font-size:15px">${n}</b>${max ? ` / ${max}` : ""}</span>`; }
function pickNow(box) { const b = document.getElementById(box), el = document.querySelector(`[data-pickn="${box}"] b`); if (b && el) el.textContent = b.querySelectorAll("input[type=checkbox]:checked").length; }
function okChips(box, list, n = 0, max = 0) { const ok = list.filter(c => sv(c.id) === "ok").length;
  const b = (v, t, n) => `<button type="button" class="chip" data-okf="${box}|${v}" aria-pressed="${v === "all"}">${t} <span class="n">${n}</span></button>`;
  return `<div class="chips okf" style="margin:0 0 6px">${b("all", "전체", list.length)}${b("ok", "바로 가능", ok)}${b("no", "지금은 불가", list.length - ok)}${pickN(box, n, max)}</div>`; }
const cntRow = (box, n) => `<div class="chips okf" style="margin:0 0 6px">${pickN(box, n)}</div>`;
// 검색어와 '바로 가능' 필터를 함께 적용
function applyPick(id) { const box = document.getElementById(id); if (!box) return; const inp = document.querySelector(`[data-filt="${id}"]`), q = inp ? inp.value.trim().toLowerCase() : "", f = box.dataset.okf || "all"; let n = 0;
  box.querySelectorAll("label").forEach(l => { const hit = (!q || l.dataset.k.includes(q)) && (f === "all" || (f === "ok") === (l.dataset.ok === "1")); l.hidden = !hit; if (hit) n++; });
  let em = box.querySelector(".nohit"); if (!n) { if (!em) box.insertAdjacentHTML("beforeend", `<p class="nohit muted" style="padding:10px 12px;margin:0">${q ? "검색 결과가 없다" : f === "ok" ? "지금 바로 만들 수 있는 칵테일이 없다" : "해당하는 칵테일이 없다"}</p>`); } else if (em) em.remove(); }
function pickRow(kind, o, checked, name) {
  const src = kind === "c" ? cImg(o) : bImg(o);
  const k = kind === "c" ? sv(o.id) : null;
  return `<label data-k="${esc((o.ko + " " + (o.en || "") + " " + (o.type || "")).toLowerCase())}"${k ? ` data-ok="${k === "ok" ? 1 : 0}"` : ""}><input type="checkbox" name="${name}" value="${esc(o.id)}" ${checked ? "checked" : ""}><button type="button" class="thumb" data-peek="${kind}|${esc(o.id)}" aria-label="${esc(o.ko)} 설명 보기"><img src="${esc(src)}" alt=""></button><span class="pn">${esc(o.ko)}${kind === "b" ? ` <span class="muted" style="font-size:12px">${esc(o.type || "")}</span>` : ""}</span>${k && k !== "ok" && S.admin ? `<span class="dot ${ST[k][2]}"></span>` : ""}</label>`;
}
function peekHTML(kind, id) {
  const m = model(), o = kind === "c" ? m.byC[id] : m.byB[id]; if (!o) return "";
  const first = String(o.desc || "").split(/(?<=[.!?다])\s/)[0].slice(0, 140);
  const k = kind === "c" ? sv(id) : null;
  const meta = kind === "c" ? [o.base, o.glass].filter(Boolean).join(" · ") : [o.type, o.abv, o.origin].filter(x => x && x !== "-").join(" · ");
  return `<div class="peek"><img src="${esc(kind === "c" ? cImg(o) : bImg(o))}" alt=""><div><b>${esc(o.ko)}</b> <span class="muted" style="font-size:13px">${esc(o.en || "")}</span><div style="font-size:13px;margin:2px 0" class="muted">${esc(meta)}${k ? ` · <span style="color:${ST[k][3]};font-weight:600">${ST[k][0]}</span>` : ""}</div><p>${esc(first)}</p><button type="button" class="linkbtn" data-${kind === "c" ? "oc" : "ob"}="${esc(id)}">자세히 보기 →</button></div></div>`;
}
function fSession({ id, date }) {
  const m = model(), s = id ? S.sessions.find(x => x.id === id) : { date: date || today(), title: "", items: [], memo: "", asks: [], kind: S.admin ? "host" : "ask" };
  if (!s) return null; const kd = kindOf(s);
  const has = (t, x) => (s.items || []).some(i => i.t === t && i.id === x);
  const asked = (x, t = "c") => (s.asks || []).some(a => a.id === x && (a.t || "c") === t);
  const byName = (a, b) => a.ko.localeCompare(b.ko, "ko");
  const okF = c => m.status[c.id].s === "ok" ? 0 : 1;
  const allC = [...m.cocktails].sort((a, b) => okF(a) - okF(b) || byName(a, b));
  const askC = m.cocktails.filter(c => !has("c", c.id)).sort((a, b) => okF(a) - okF(b) || byName(a, b));
  const custom = (s.asks || []).filter(a => !a.id);
  const lead = kd === "host" ? "날짜를 잡고 준비할 술과 칵테일을 담아 두면, 오고 싶은 사람이 참가 여부를 고르고 칵테일을 요청한다." : "마시고 싶은 날을 올리면 관리자가 '예! 갑니다요!' 또는 '이 날은 안되겄슈...'로 답해 준다.";
  return `<h2 style="font-size:26px;margin-bottom:4px">${KIND[kd]}${id ? " 수정" : ""}</h2><p class="muted" style="margin:0 0 14px">${lead}</p><form class="form" id="sform" data-id="${esc(id || "")}" data-kind="${kd}">
    <div class="f2"><label>날짜<input type="date" name="date" required value="${esc(s.date)}"></label><label>시간 (선택)<input type="time" name="time" step="600" value="${esc(s.time || "")}"></label></div>
    <div class="chips" style="margin-top:-4px">${[["12:00", "점심"], ["15:00", "오후"], ["19:00", "저녁"], ["21:00", "밤"], ["23:00", "심야"]].map(([t, n]) => `<button type="button" class="chip" data-settime="${t}">${n} ${t}</button>`).join("")}<button type="button" class="chip" data-settime="">시간 지우기</button></div>
    <div class="f2"><label>제목<input name="title" value="${esc(s.title)}" placeholder="예: 금요일 위스키 나잇"></label><label>장소<input name="place" list="placel" value="${esc(s.place || "")}" placeholder="예: 우리 집 홈바"></label></div>
    <datalist id="placel">${places().map(p => `<option value="${esc(p)}">`).join("")}</datalist>
    <div class="chips" style="margin-top:-4px">${places().slice(0, 9).map(p => `<button type="button" class="chip" data-setplace="${esc(p)}" aria-pressed="${(s.place || "") === p}">${esc(p)}</button>`).join("")}</div>
    <p class="muted" style="margin:0;font-size:13px">작은 사진을 누르면 간단한 설명이 펼쳐진다.</p>
    ${S.admin ? `<div class="f2"><div><b style="font-size:14px">술 고르기</b><input class="search" style="margin:6px 0;width:100%" placeholder="술 검색" data-filt="pb" aria-label="술 검색">${cntRow("pb", (s.items || []).filter(i => i.t === "b").length)}<div class="pick" id="pb">${m.bottles.filter(b => b.owned !== false || has("b", b.id)).map(b => pickRow("b", b, has("b", b.id), "pb")).join("")}</div></div>
    <div><b style="font-size:14px">칵테일 고르기 <span class="muted" style="font-weight:400">지금 만들 수 있는 것 먼저</span></b><input class="search" style="margin:6px 0;width:100%" placeholder="칵테일 검색" data-filt="pc" aria-label="칵테일 검색">${okChips("pc", allC, allC.filter(c => has("c", c.id)).length)}<div class="pick" id="pc">${allC.map(c => pickRow("c", c, has("c", c.id), "pc")).join("")}</div></div></div>` : ""}
    ${kd === "ask" ? `<div class="please"><h3>이거 해줘! <span class="muted" style="font-size:14px;font-weight:400">마시고 싶은 술·칵테일을 마음껏 골라 주세요. 관리자가 보고 답해 준다.</span></h3>
      <div class="f2"><div><b style="font-size:14px">술</b><input class="search" style="margin:6px 0;width:100%" placeholder="요청할 술 검색" data-filt="pab" aria-label="요청할 술 검색">${cntRow("pab", (s.asks || []).filter(a => a.t === "b").length)}<div class="pick" id="pab">${m.bottles.filter(b => !has("b", b.id) && (b.owned !== false || asked(b.id, "b"))).map(b => pickRow("b", b, asked(b.id, "b"), "pab")).join("")}</div></div>
      <div><b style="font-size:14px">칵테일</b><input class="search" style="margin:6px 0;width:100%" placeholder="요청할 칵테일 검색" data-filt="pa" aria-label="요청할 칵테일 검색">${okChips("pa", askC, askC.filter(c => asked(c.id)).length)}<div class="pick" id="pa">${askC.map(c => pickRow("c", c, asked(c.id), "pa")).join("")}</div></div></div>
      <div style="margin-top:12px"><b style="font-size:14px">목록에 없는 칵테일 요청</b>
        <div class="irow" style="grid-template-columns:minmax(0,1fr) minmax(0,1fr) auto;margin-top:6px"><input id="askName" placeholder="칵테일 이름 (예: 사제락)" aria-label="요청 칵테일 이름"><input id="askNote" placeholder="메모 (선택, 예: 유튜브에서 봤어요)" aria-label="요청 메모"><button type="button" class="btn sm" data-askadd>+ 추가</button></div>
        <div class="chips" id="askList" style="margin-top:8px">${custom.map(a => askChip(a)).join("")}</div></div></div>` : ""}
    <label>메모<textarea name="memo" placeholder="함께 마실 사람, 안주, 준비물 등">${esc(s.memo || "")}</textarea></label>
    ${kd === "ask" ? `<label style="display:flex;align-items:center;gap:10px;flex-direction:row;cursor:pointer"><input type="checkbox" name="priv" ${s.priv ? "checked" : ""} style="width:20px;height:20px;flex:none"><span><b>🔒 비공개</b> <span class="muted" style="font-size:13px">관리자에게만 보인다 (다른 친구들은 이 일정을 볼 수 없고 '나도 갈래!'도 못 한다)</span></span></label>` : ""}
    <div class="chips"><button class="btn pri" type="submit">저장</button><button class="btn" type="button" data-cancel>취소</button></div></form>`;
}
// 장소: 자주 쓰는 곳 + 지금까지 적은 곳(많이 쓴 순)
const PLACES = ["우리 집 홈바", "거실", "베란다 · 테라스", "친구 집", "캠핑", "바 · 펍", "여행지"];
function places() { const n = {}; S.sessions.forEach(x => { if (x.place) n[x.place] = (n[x.place] || 0) + 1; });
  const used = Object.keys(n).sort((a, b) => n[b] - n[a]); return [...new Set([...used.filter(p => PLACES.includes(p)), ...PLACES, ...used])]; }
const PIN = '<svg viewBox="0 0 24 24" width="13" height="13" aria-hidden="true" style="vertical-align:-2px"><path d="M12 22s7-6.2 7-12a7 7 0 1 0-14 0c0 5.8 7 12 7 12z" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="10" r="2.6" fill="currentColor"/></svg>';
const askChip = a => `<span class="chip askc" data-name="${esc(a.name)}" data-note="${esc(a.note || "")}" data-done="${a.done ? 1 : ""}">${esc(a.name)}${a.note ? ` <span class="n">· ${esc(a.note)}</span>` : ""}<button type="button" class="iconbtn" style="width:26px;height:26px;font-size:14px" data-askrm aria-label="${esc(a.name)} 요청 빼기">✕</button></span>`;
// 후기 세부 항목: 미리 있는 표현을 고르거나 직접 적는다(직접 적은 말은 다음부터 고를 수 있게 남는다)
const RTAG = { taste: ["맛", ["달콤함", "새콤함", "쌉쌀함", "드라이함", "과일맛", "고소함", "짭짤함", "감칠맛", "매콤함"]],
  aroma: ["향", ["시트러스", "허브 · 민트", "꽃", "열대과일", "베리", "바닐라", "캐러멜", "커피 · 초콜릿", "오크 · 나무", "스모키", "스파이스", "견과"]],
  feel: ["질감 · 목넘김", ["부드러움", "깔끔함", "가벼움", "묵직함", "크리미함", "톡 쏨", "여운 길다"]] };
const RABV = ["약하다", "적당하다", "세다"], RAGAIN = ["또 마실래", "가끔 생각날 듯", "한 번이면 충분"];
function tagOpts(g) { const n = {}; S.reviews.forEach(r => (r.notes?.[g] || []).forEach(t => (n[t] = (n[t] || 0) + 1))); return [...new Set([...RTAG[g][1], ...Object.keys(n).sort((a, b) => n[b] - n[a])])]; }
function addTag(grp) { if (!grp) return; const inp = grp.querySelector("[data-tadd]"), v = inp.value.trim(); if (!v) return; inp.value = "";
  let b = [...grp.querySelectorAll("[data-tg]")].find(x => x.dataset.tg === v);
  if (!b) { grp.querySelector(".tadd").insertAdjacentHTML("beforebegin", `<button type="button" class="chip tg" data-tg="${esc(v)}" aria-pressed="true">${esc(v)}</button>`); } else b.setAttribute("aria-pressed", "true");
  modalDirty = true; inp.focus(); }
const pickedTags = (f, g) => [...f.querySelectorAll(`.tgrp[data-g="${g}"] [data-tg][aria-pressed="true"]`)].map(b => b.dataset.tg);
// 후기 한 개의 세부 항목을 짧게
function notesLine(r) { const n = r.notes || {}; const parts = Object.keys(RTAG).filter(g => (n[g] || []).length).map(g => `<span class="nl"><b>${RTAG[g][0]}</b>${n[g].map(esc).join(" · ")}</span>`);
  if (n.abv) parts.push(`<span class="nl"><b>도수감</b>${esc(n.abv)}</span>`); if (n.again) parts.push(`<span class="nl"><b>다시?</b>${esc(n.again)}</span>`);
  return parts.length ? `<div class="rnotes">${parts.join("")}</div>` : ""; }
function fReview({ type, target, rid, session }) {
  const m = model(), r = rid ? S.reviews.find(x => x.id === rid) : { score: 4, text: "", date: today() };
  if (!r) return null;
  const o = (r.type || type) === "c" ? m.byC[r.target || target] : m.byB[r.target || target];
  return `<h2 style="font-size:26px;margin-bottom:4px">${rid ? "후기 수정" : "시음 후기"}</h2><p class="muted" style="margin:0 0 14px">${esc(o ? o.ko : "")}</p><form class="form" id="rform" data-rid="${esc(rid || "")}" data-type="${esc(type || r.type)}" data-target="${esc(target || r.target)}" data-session="${esc(session || r.session || "")}">
    <label>점수<div class="starin"><input type="range" name="score" min="0.5" max="5" step="0.5" value="${esc(r.score)}" aria-label="점수"><span class="stars" id="sv">${stars(r.score)}</span><b id="sn">${Number(r.score).toFixed(1)}</b></div></label>
    <label>날짜<input type="date" name="date" value="${esc(r.date)}"></label>
    ${Object.keys(RTAG).map(g => { const sel = (r.notes && r.notes[g]) || []; const opts = [...new Set([...tagOpts(g), ...sel])];
      return `<div class="tgrp" data-g="${g}"><b>${RTAG[g][0]}</b> <span class="muted" style="font-size:12px">여러 개 골라도 된다</span><div class="chips">${opts.map(t => `<button type="button" class="chip tg" data-tg="${esc(t)}" aria-pressed="${sel.includes(t)}">${esc(t)}</button>`).join("")}<span class="tadd"><input data-tadd="${g}" placeholder="직접 적기" aria-label="${RTAG[g][0]} 직접 적기"><button type="button" class="btn sm" data-taddb="${g}" aria-label="추가">+</button></span></div></div>`; }).join("")}
    <div class="f2">${[["abv", "도수감", RABV], ["again", "다시 마신다면?", RAGAIN]].map(([g, nm, opts]) => `<div class="tgrp" data-g="${g}" data-one="1"><b>${nm}</b><div class="chips">${opts.map(t => `<button type="button" class="chip tg" data-tg="${esc(t)}" aria-pressed="${(r.notes || {})[g] === t}">${esc(t)}</button>`).join("")}</div></div>`).join("")}</div>
    <label>한 줄 후기<textarea name="text" placeholder="다음엔 이렇게 바꿔 보자, 누구랑 마셨는지…">${esc(r.text)}</textarea></label>
    <div class="chips"><button class="btn pri" type="submit">저장</button><button class="btn" type="button" data-cancel>취소</button>${rid ? `<button class="btn dan" type="button" data-rdel="${esc(rid)}">삭제</button>` : ""}</div></form>`;
}
function mTrash({ k }) {
  const base = S.base[k], ov = S.ov[k]; const del = base.filter(b => ov[b.id] && ov[b.id].deleted);
  const nm = x => x.ko || x.name;
  return `<h2 style="font-size:26px;margin-bottom:14px">휴지통 · ${{ cocktails: "칵테일", bottles: "술", ingredients: "재료" }[k]}</h2>${del.length ? `<div class="mlist">${del.map(x => `<button data-restore="${k}|${esc(x.id)}"><b>${esc(nm(x))}</b><span style="margin-inline-start:auto" class="pill p-ok">복원</span></button>`).join("")}</div>` : '<p class="muted">삭제한 기본 항목이 없다. 직접 추가했다가 지운 항목은 복원되지 않는다.</p>'}`;
}
let confirmFn = null;
function mConfirm({ msg }) { return `<h2 style="font-size:24px;margin-bottom:12px">확인</h2><p>${esc(msg)}</p><div class="chips"><button class="btn dan" data-yes>삭제</button><button class="btn" data-cancel>취소</button></div>`; }
function ask(msg, fn) { confirmFn = fn; S.modal.push({ kind: "confirm", msg }); drawModal(); $("#ov").classList.add("on"); }

// ── 폼 제출 ──
async function onSubmit(e) {
  const f = e.target; if (!f.matches("form")) return; e.preventDefault();
  const v = n => (f.elements[n] ? f.elements[n].value.trim() : "");
  const m = model();
  if (f.id === "jform") {
    const name = v("name").replace(/\s+/g, " ").slice(0, 20); if (!name) return toast("이름을 적어 주세요");
    if (S.members.some(x => x.id !== S.me && (x.name || "").toLowerCase() === name.toLowerCase())) return toast("이미 다른 사람이 쓰는 이름이다");
    const old = memOf(S.me); if (await put(`members/${S.me}`, { name, ts: old ? old.ts || Date.now() : Date.now(), upd: Date.now() })) { toast(old ? "이름을 바꿨다" : `반가워요, ${name}님!`); S.modal.pop(); S.modal.length ? drawModal() : closeM(); render(); }
    return;
  }
  if (f.id === "cform") {
    const id = f.dataset.id || uid("u"); const old = f.dataset.id ? m.byC[id] : null;
    const rows = [...f.querySelectorAll("#irows .irow")].map(r => ({ n: r.querySelector("[name=in]").value.trim(), a: r.querySelector("[name=ia]").value.trim(), opt: r.querySelector("[name=io]").checked })).filter(r => r.n);
    const ing = [];
    for (const r of rows) {
      const prev = old && (old.ing || []).find(l => l.n === r.n);
      let req = prev ? prev.req : parseLine(r.n).req;
      if (!req.length && !/^(얼음|뜨거운 물)/.test(r.n)) { // 새 재료 자동 추가
        const nid = uid("i"); if (!(await put(`ingredients/${nid}`, { name: r.n, cat: "pantry", easy: true, owned: false, keys: [r.n], desc: "" }))) return;
        req = [[nid]]; toast(`재료 탭에 '${r.n}' 추가`);
      }
      ing.push({ n: r.n, a: r.a, opt: r.opt || /선택/.test(r.n), req });
    }
    const steps = [...f.querySelectorAll("[name=st]")].map(x => x.value.trim()).filter(Boolean);
    const item = { ...(old || {}), id, ko: v("ko"), en: v("en"), sec: v("sec"), base: v("base"), tech: v("tech"), abv: v("abv"), desc: v("desc"), ing, steps, glass: v("glass"), garnish: v("garnish"), extra: v("extra"), sub: v("sub"), food: v("food"), src: old ? old.src : "mine" };
    if (!item.ko) return toast("이름을 입력하자");
    if (await saveItem("cocktails", item)) { toast("저장했다"); S.modal.pop(); if (!f.dataset.id) S.modal.push({ kind: "c", id }); modalDirty = false; drawModal(); }
  } else if (f.id === "bform") {
    const id = f.dataset.id || f.dataset.newid || uid("b"); const old = f.dataset.id ? m.byB[id] : null;
    const ko = v("ko"); if (!ko) return toast("이름을 입력하자");
    const keys = [...new Set([ko, ...v("keys").split(",").map(s => s.trim()).filter(Boolean)])];
    const ext = f.dataset.ext ? JSON.parse(f.dataset.ext) : {};   // 정보 찾기로 얻은 병 모양·색, 예시 병 사진
    const item = { ...(old || { img: "" }), id, ko, en: v("en"), cat: v("cat"), type: v("type"), origin: v("origin"), abv: v("abv"), desc: v("desc"), taste: [v("t0"), v("t1"), v("t2")], serve: v("serve"), level: v("level"), owned: f.elements.owned.checked, keys, ml: parseFloat(v("ml").replace(/[^\d.]/g, "")) || 0,
      ...(ext.look ? { look: { ...((old && old.look) || {}), ...ext.look } } : {}), ...(ext.cut && !(old && old.cut) ? { cut: ext.cut } : {}) };
    if (await saveItem("bottles", item)) { toast("저장했다"); await bckApply(id, ko); S.modal.pop(); if (!f.dataset.id) S.modal.push({ kind: "b", id }); modalDirty = false; drawModal(); }
  } else if (f.id === "iform") {
    const id = f.dataset.id || uid("i"); const old = f.dataset.id ? m.byI[id] : null;
    const name = v("name"); if (!name) return toast("이름을 입력하자");
    const item = { ...(old || {}), id, name, cat: v("cat"), easy: f.elements.easy.checked, owned: f.elements.owned.checked, keys: [...new Set([name, ...v("keys").split(",").map(s => s.trim()).filter(Boolean)])], desc: v("desc") };
    if (await saveItem("ingredients", item)) { toast("저장했다"); closeM(); }
  } else if (f.id === "sform") {
    const id = f.dataset.id || uid("s"); const old = f.dataset.id ? S.sessions.find(x => x.id === id) : null;
    const kd = f.dataset.kind || (S.admin ? "host" : "ask");
    const items = S.admin ? [...f.querySelectorAll("[name=pb]:checked")].map(x => ({ t: "b", id: x.value })).concat([...f.querySelectorAll("[name=pc]:checked")].map(x => ({ t: "c", id: x.value }))) : (old && old.items) || [];
    const prevAsk = (id, t) => (old && old.asks || []).find(a => a.id === id && (a.t || "c") === t) || {};
    const keep = p => ({ done: !!p.done, ...(p.no ? { no: true, why: p.why || "" } : {}) });
    const asks = [...f.querySelectorAll("[name=pab]:checked")].map(x => ({ t: "b", id: x.value, name: m.byB[x.value]?.ko || "", ...keep(prevAsk(x.value, "b")) }))
      .concat([...f.querySelectorAll("[name=pa]:checked")].map(x => ({ t: "c", id: x.value, name: m.byC[x.value]?.ko || "", ...keep(prevAsk(x.value, "c")) })))
      .concat([...f.querySelectorAll("#askList .askc")].map(c => { const p = (old && old.asks || []).find(a => !a.id && a.name === c.dataset.name) || {}; return { name: c.dataset.name, note: c.dataset.note, ...keep(p) }; }));
    const an = f.querySelector("#askName"); if (an && an.value.trim()) asks.push({ name: an.value.trim(), note: f.querySelector("#askNote").value.trim(), done: false });
    if (!v("date")) return toast("날짜를 고르자");
    const item = { date: v("date"), time: v("time"), title: v("title"), place: v("place"), memo: v("memo"), items, asks: kd === "ask" ? asks : (old && old.asks) || [], kind: kd, ts: old ? old.ts : Date.now(), by: old ? old.by || S.me : S.me, ...(old && old.barOpen ? { barOpen: old.barOpen } : {}), ...(old && old.music ? { music: old.music } : {}), priv: kd === "ask" ? !!(f.elements.priv && f.elements.priv.checked) : !!(old && old.priv) };
    if (old && old.reply && old.date === item.date && (old.time || "") === (item.time || "")) item.reply = old.reply;
    if (!item.by) delete item.by;
    if (await put(`sessions/${id}`, item)) { toast("계획을 저장했다"); S.cal = { y: +item.date.slice(0, 4), m: +item.date.slice(5, 7) - 1, sel: null }; closeM(); if (S.view !== "tasting") location.hash = "tasting"; else render(); }
  } else if (f.id === "qform") {
    const sid = f.dataset.id, picks = [...f.querySelectorAll("[name=pr]:checked")].map(x => x.value);
    if (picks.length > MAXREQ) return toast(`칵테일은 ${MAXREQ}개까지만 요청할 수 있다`);
    const my = rsvpOf(sid, S.me);
    if (await put(`rsvps/${sid}__${S.me}`, { sid, by: S.me, go: "yes", picks, ts: my ? my.ts : Date.now(), upd: Date.now(), ...(my && my.song ? { song: my.song } : {}) })) { toast(picks.length ? "요청했다! 관리자가 '그럽시다!' 하면 메뉴에 들어간다" : "요청을 비웠다"); closeM(); }
  } else if (f.id === "rform") {
    const rid = f.dataset.rid || uid("r"); const old = f.dataset.rid ? S.reviews.find(x => x.id === rid) : null;
    const notes = {}; Object.keys(RTAG).forEach(g => { const l = pickedTags(f, g); if (l.length) notes[g] = l; }); ["abv", "again"].forEach(g => { const l = pickedTags(f, g); if (l.length) notes[g] = l[0]; });
    const item = { type: f.dataset.type, target: f.dataset.target, score: Number(f.elements.score.value), text: v("text"), notes, date: v("date") || today(), ts: old ? old.ts : Date.now(), by: old ? old.by || S.me : S.me };
    if (!item.by) delete item.by;
    if (f.dataset.session) item.session = f.dataset.session;
    if (await put(`reviews/${rid}`, item)) { toast("후기를 남겼다"); backM(); render(); }
  }
}

// ───────── 이벤트 ─────────
document.addEventListener("submit", onSubmit);
document.addEventListener("input", e => {
  if (e.target.closest("#mbody form")) modalDirty = true;
  if (e.target.name === "score") { $("#sv").textContent = stars(e.target.value); $("#sn").textContent = Number(e.target.value).toFixed(1); }
  if (e.target.dataset.filt) applyPick(e.target.dataset.filt);
  if (e.target.name === "ko" && e.target.form && e.target.form.id === "bform") { if (S.bfind && (S.bfind.err)) S.bfind = null; bhelpDraw(); }
  if (e.target.id === "songu") { S.ytQ = e.target.value; const b = document.querySelector("[data-msearch]"); if (b) b.textContent = vidOf(e.target.value) || !ytKey() ? "신청" : "검색"; }
  if (["bq", "cq", "pq"].includes(e.target.id)) render();
});
document.addEventListener("change", e => {
  const t = e.target; if (t.checked && t.name === "pr") { const f = t.form, n = f.querySelectorAll("[name=pr]:checked").length;
    if (n > MAXREQ) { t.checked = false; toast(`칵테일은 ${MAXREQ}개까지만 요청할 수 있다`); return; } }
  if (t.type === "checkbox" && t.closest(".pick")) pickNow(t.closest(".pick").id);
  if (S.bck && (t.dataset.bcke !== undefined || t.dataset.bckn !== undefined)) { const it = t.dataset.bcke !== undefined ? S.bck.ex[+t.dataset.bcke] : S.bck.nw[+t.dataset.bckn]; if (it) it.on = t.checked; }
  if (["csec", "csort"].includes(e.target.id)) { if (e.target.id === "csec") S.f.csec = e.target.value; render(); } });
$("#mclose").onclick = closeM; $("#mback").onclick = backM;
$("#ov").addEventListener("click", e => { if (e.target.id === "ov") closeM(); });
document.addEventListener("keydown", e => { if (e.key === "Enter" && !e.isComposing && (e.target.id === "songu" || e.target.id === "songt")) { e.preventDefault(); const b = document.querySelector(e.target.id === "songt" ? "[data-msong]" : "[data-msearch]"); if (b) b.click(); return; } });
document.addEventListener("keydown", e => { if (e.key === "Enter" && e.target.dataset && e.target.dataset.tadd !== undefined && !e.isComposing) { e.preventDefault(); addTag(e.target.closest(".tgrp")); } }, true);
document.addEventListener("keydown", e => {
  if (S.modal.length) { if (e.key === "Escape") closeM(); return; }
  if (SP.id) { if (e.key === "Escape") closeSpot(); else if (e.key === "ArrowRight") stepSpot(1); else if (e.key === "ArrowLeft") stepSpot(-1); return; }
  if (S.view === "bottles" && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) {
    if (e.key === "Escape" && CB.cat) leaveCab(); else if (e.key === "ArrowRight") stepCab(1); else if (e.key === "ArrowLeft") stepCab(-1);
    else if (CB.cat && (e.key === "ArrowDown" || e.key === "ArrowUp") && CB.rows.length > 1) { e.preventDefault(); const L = CB.rows.length, n = e.key === "ArrowDown" ? 1 : -1; focusShelf(CB.focus < 0 ? (n > 0 ? 0 : L - 1) : Math.max(0, Math.min(L - 1, CB.focus + n))); }
  }
});
// 카드 3D 기울기 + 빛 반사 (마우스 환경에서만)
if (matchMedia("(hover:hover) and (pointer:fine)").matches && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
  let tc = null;
  document.addEventListener("pointermove", e => { const c = e.target.closest && e.target.closest(".card"); if (tc && tc !== c) { tc.style.removeProperty("--tx"); tc.style.removeProperty("--ty"); } tc = c; if (!c) return;
    const r = c.getBoundingClientRect(), px = (e.clientX - r.left) / r.width, py = (e.clientY - r.top) / r.height;
    c.style.setProperty("--ty", (px - 0.5) * 7 + "deg"); c.style.setProperty("--tx", -(py - 0.5) * 5 + "deg"); c.style.setProperty("--mx", px * 100 + "%"); c.style.setProperty("--my", py * 100 + "%"); }, { passive: true });
}
window.addEventListener("hashchange", route);
// ── 뒤로 가기: 팝업·상세 보기·술장 확대·음악 창이 열려 있으면 화면 이동 대신 그것부터 닫는다 ──
// 무언가 열리면 같은 주소로 기록을 하나 끼워 두고(guard), 뒤로 가기가 그 기록을 지우면 맨 위의 것을 닫는다
const NAV = { guard: false, skip: 0 };
const ppOn = () => { const p = $("#pp"); return !!(p && p.classList.contains("on")); };
const layersOpen = () => !!(ppOn() || S.modal.length || SP.id || (S.view === "bottles" && CB.view === "close") || (S.view === "tasting" && S.bar && S.bar.music));
function navSync() { const open = layersOpen();
  if (open && !NAV.guard) { history.pushState({ hbLayer: 1 }, "", location.href); NAV.guard = true; }
  else if (!open && NAV.guard) { NAV.guard = false; if (history.state && history.state.hbLayer) { NAV.skip++; history.back(); } } }   // 버튼으로 닫았으면 끼워 둔 기록도 치운다
setInterval(navSync, 250);
window.addEventListener("popstate", () => { if (NAV.skip) { NAV.skip--; return; } if (!NAV.guard) return; NAV.guard = false;
  if (ppOn()) { const b = $("#pp").querySelector('[data-pp="x"]') || $("#pp").querySelector('[data-pp="stop"]'); if (b) b.click(); }
  else if (S.modal.length) { S.modal.length > 1 ? backM() : closeM(); }
  else if (SP.id) closeSpot();
  else if (S.view === "bottles" && CB.view === "close") leaveCab();
  else if (S.view === "tasting" && S.bar && S.bar.music) { S.bar.music = false; render(); } });

document.addEventListener("click", async e => {
  if (e.target.id === "spot" && SP.id) { closeSpot(); return; } // 창 바깥(어두운 배경)을 누르면 닫는다
  const t = e.target.closest("button,[data-oc],[data-ob]"); if (!t) return;
  const d = t.dataset;
  if (d.cb) { if (CB.moved) return; const bb = model().byB[d.cb]; if (bb && (CB.view === "wide" || CB.act !== cabOf(bb))) { goFront(cabOf(bb)); return; } openSpot(d.cb, t); return; }
  if (d.cabgo !== undefined) { if (CB.moved) return; enterCab(d.cabgo); return; }
  if (d.hview) { if (d.hview === "wide") goWide(); else goFront(CB.act); return; }
  if (d.cabstep) { stepCab(+d.cabstep); return; }
  if (d.arr) { if (d.arr === "toggle") setArr(!CB.arr); else if (d.arr === "reset") { const btn = e.target.closest("[data-arr]");
    if (CB.rsT && CB.rsK === CB.act) { clearTimeout(CB.rsT); CB.rsT = 0; commitShelves(catOfKey(CB.act), null); }
    else { CB.rsK = CB.act; btn.textContent = "한 번 더 누르면 되돌린다"; btn.classList.add("pri"); CB.rsT = setTimeout(() => { CB.rsT = 0; hallUI(); }, 3200); } } return; }
  if (d.spnav) { stepSpot(+d.spnav); return; }
  if (d.spclose !== undefined) { closeSpot(); return; }
  if (d.bcut) { startCut(d.bcut); return; }
  if (d.bcutdel) { const b = { ...model().byB[d.bcutdel] }; delete b.cut; if (await saveItem("bottles", b)) toast("사진을 뺐다"); return; }
  if (d.cutsave) { saveCut(d.cutsave); return; }
  if (d.cetool && CE.st) { CE.st.tool = d.cetool; document.querySelectorAll("[data-cetool]").forEach(b => b.classList.toggle("on", b.dataset.cetool === d.cetool)); $("#cecv").dataset.tool = d.cetool; return; }
  if (d.ceundo !== undefined && CE.st) { CE.st.ops.pop(); ceRun(); return; }
  if (d.ceclear !== undefined && CE.st) { CE.st.ops = []; ceRun(); return; }
  if (d.shelf !== undefined && !t.closest("form")) { if (CB.moved) return; const bay = t.closest(".bay3"); if (bay && (bay.dataset.cabk !== CB.act || CB.view === "wide")) { goFront(bay.dataset.cabk); return; } focusShelf(+d.shelf); return; }
  if (d.cabnav !== undefined) { const n = +d.cabnav; if (!n) return focusShelf(-1); const L = CB.rows.length; focusShelf(CB.focus < 0 ? (n > 0 ? 0 : L - 1) : (CB.focus + n + L) % L); return; }
  if (d.peek) { e.preventDefault(); const lab = t.closest("label"); const nx = lab.nextElementSibling; if (nx && nx.classList.contains("peek")) { nx.remove(); return; } lab.parentElement.querySelectorAll(".peek").forEach(p => p.remove()); const [k, id] = d.peek.split("|"); lab.insertAdjacentHTML("afterend", peekHTML(k, id)); return; }
  if (d.askadd !== undefined) { const n = $("#askName").value.trim(); if (!n) { toast("요청할 칵테일 이름을 적자"); return; }
 $("#askList").insertAdjacentHTML("beforeend", askChip({ name: n, note: $("#askNote").value.trim() })); $("#askName").value = ""; $("#askNote").value = ""; modalDirty = true; return; }
  if (d.askrm !== undefined) { t.closest(".askc").remove(); modalDirty = true; return; }
  if (d.askok) { const [sid, i] = d.askok.split("|"); const s = S.sessions.find(x => x.id === sid); if (!s) return; const a = (s.asks || [])[+i]; if (!a || !a.id) return; const tt = a.t || "c";
    const { id: _, ...rest } = s; const items = (s.items || []).some(x => x.t === tt && x.id === a.id) ? s.items : [...(s.items || []), { t: tt, id: a.id }];
    if (await put(`sessions/${sid}`, { ...rest, items, asks: s.asks.filter((_, j) => j !== +i) })) toast("그럽시다! 메뉴에 넣었다"); return; }
  if (d.sgo) { const [sid, cid] = d.sgo.split("|"); const s = S.sessions.find(x => x.id === sid); if (!s || inMenu(s, cid)) return; const { id: _, ...rest } = s;
    if (await put(`sessions/${sid}`, { ...rest, items: [...(s.items || []), { t: "c", id: cid }] })) toast("그럽시다! 메뉴에 넣었다"); return; }
  if (d.sreply) { const [sid, st] = d.sreply.split("|"); const s = S.sessions.find(x => x.id === sid); if (!s) return;
    if (st === "no") { const w = document.getElementById("why-" + sid); if (w) { w.hidden = false; w.querySelector("textarea").focus(); } return; }
    const { id: _, ...rest } = s; if (await put(`sessions/${sid}`, { ...rest, reply: { st: "ok", ts: Date.now() } })) toast("예! 갑니다요!"); return; }
  if (d.askno) { const [sid, i] = d.askno.split("|"); const w = document.getElementById(`askwhy-${sid}-${i}`); if (w) { w.hidden = false; w.querySelector("textarea").focus(); } return; }
  if (d.asknox) { const [sid, i] = d.asknox.split("|"); const w = document.getElementById(`askwhy-${sid}-${i}`); if (w) w.hidden = true; return; }
  if (d.asknogo || d.askundo) { const [sid, i] = (d.asknogo || d.askundo).split("|"); const s = S.sessions.find(x => x.id === sid); if (!s || !(s.asks || [])[+i]) return;
    const w = document.getElementById(`askwhy-${sid}-${i}`), why = d.asknogo && w ? w.querySelector("textarea").value.trim() : "";
    const asks = s.asks.map((a, j) => { if (j !== +i) return a; const { no, why: _w, ...r } = a; return d.asknogo ? { ...r, no: true, why } : r; });
    const { id: _, ...rest } = s; if (await put(`sessions/${sid}`, { ...rest, asks })) toast(d.asknogo ? "이건 안되겄슈... 라고 답했다" : "다시 고민해 보자"); return; }
  if (d.swhyx) { const w = document.getElementById("why-" + d.swhyx); if (w) w.hidden = true; return; }
  if (d.swhy) { const s = S.sessions.find(x => x.id === d.swhy); const w = document.getElementById("why-" + d.swhy); if (!s || !w) return; const why = w.querySelector("textarea").value.trim();
    if (!why) { toast("안 되는 이유를 한 줄이라도 적어 주자"); w.querySelector("textarea").focus(); return; }
    const { id: _, ...rest } = s; if (await put(`sessions/${s.id}`, { ...rest, reply: { st: "no", why, ts: Date.now() } })) toast("이 날은 안되겄슈... 라고 답했다"); return; }
  if (d.jreq) { if (!S.me) return; const sid = d.jreq, my = rsvpOf(sid, S.me); const { id: _i, ...rest } = my || {};
    if (await put(`rsvps/${sid}__${S.me}`, { ...rest, sid, by: S.me, go: "want", picks: (my && my.picks) || [], ts: my ? my.ts : Date.now(), upd: Date.now(), goAt: Date.now() })) toast("'나도 갈래!'를 보냈다. 올린 사람이 승인하면 함께 간다"); return; }
  if (d.jx) { if (!S.me) return; const [sid, out] = d.jx.split("|"); const go = async () => { if (await del(`rsvps/${sid}__${S.me}`)) toast(out ? "이번엔 빠졌다" : "요청을 취소했다"); };
    if (out) return ask("이번 모임에서 빠질까? 신청곡도 함께 지워진다.", go); return go(); }
  if (d.jok || d.jno) { const [sid, uid] = (d.jok || d.jno).split("|"), s = S.sessions.find(x => x.id === sid), r = rsvpOf(sid, uid);
    if (!s || !r || s.by !== S.me) return toast("올린 사람만 승인할 수 있다"); const { id: _i, ...rest } = r;
    if (await put(`rsvps/${sid}__${uid}`, { ...rest, go: d.jok ? "yes" : "deny", upd: Date.now(), dec: S.me, decAt: Date.now() })) toast(d.jok ? `${nameOf(uid)} 님과 함께 간다!` : `${nameOf(uid)} 님에게 이번엔 어렵다고 알렸다`); return; }
  if (d.rsvp) { const [sid, go] = d.rsvp.split("|"); if (!S.me) return; const my = rsvpOf(sid, S.me);
    if (await put(`rsvps/${sid}__${S.me}`, { sid, by: S.me, go, picks: (my && my.picks) || [], ts: my ? my.ts : Date.now(), upd: Date.now(), goAt: my && my.go === go ? my.goAt || my.ts : Date.now(), ...(my && my.song ? { song: my.song } : {}) })) toast(go === "yes" ? "갈게요! 라고 알렸다" : "이번엔 못 간다고 알렸다"); return; }
  if (d.rreq) { if (!S.me) return; return openM("qform", d.rreq); }
  if (d.askdone) { const [sid, i] = d.askdone.split("|"); const s = S.sessions.find(x => x.id === sid); if (!s) return; const asks = (s.asks || []).map((a, j) => j === +i ? { ...a, done: !a.done } : a); const { id: _, ...rest } = s; if (await put(`sessions/${sid}`, { ...rest, asks })) toast(asks[+i].done ? "준비 완료로 표시" : "준비 취소"); return; }
  if (d.askreg) { S.modal = [{ kind: "cform", id: null, preset: d.askreg }]; modalDirty = false; drawModal(); $("#ov").classList.add("on"); return; }
  if (d.oc) return openOrPush("c", d.oc);
  if (d.bfind !== undefined) return bottleFind();
  if (d.bckfind !== undefined) return bottleCocktails();
  if (d.bex !== undefined) { const f = $("#bform"), x = S.bhints && S.bhints.ex[+d.bex]; if (!f || !x) return; setF(f, "ko", x.ko); setF(f, "en", x.en); f.elements.cat.value = G2C[x.cid] || f.elements.cat.value; if (!f.elements.type.value) setF(f, "type", x.st);
    const ph = ((S.meta || {}).gphotos || {})[x.key]; if (ph) bExt(f, { cut: ph }); modalDirty = true; toast(ph ? "이름·종류와 사진을 채웠다" : "이름과 종류를 채웠다"); bhelpDraw(); if (HB_AI()) bottleFind(); return; }
  if (d.ob) return openOrPush("b", d.ob);
  if (d.oi) return openM("iform", d.oi);
  if (d.cview) { S.f.cv = d.cview; try { localStorage.setItem("hb.cview", d.cview); } catch {} if (d.cview === "book") BOOK.leave(); scrollTo(0, 0); return render(); }
  if (d.g) { if (S.f.g !== d.g) S.f.gt = "base"; S.f.g = d.g; return render(); }
  if (d.gt) { S.f.gt = d.gt; render(); requestAnimationFrame(() => { const el = $(".gtabs"); if (el && el.getBoundingClientRect().top < 0) el.scrollIntoView({ block: "start", behavior: "smooth" }); }); return; }
  if (d.mkgo) { const el = $("#mk-" + d.mkgo); if (el) el.scrollIntoView({ block: "start", behavior: "smooth" }); return; }
  if (d.gfill) { fillPhotos(d.gfill); return; }
  if (d.gph) { const id = await pickPhoto(d.ttl || "사진 넣기", { search: d.en, cut: !!d.cut }); if (!id) return; const gp = { ...((S.meta || {}).gphotos || {}), [d.gph]: id }; if (await put("meta/gphotos", { gphotos: gp })) toast("사진을 넣었다"); return; }
  if (d.gphdel) { const gp = { ...((S.meta || {}).gphotos || {}) }; delete gp[d.gphdel]; if (await put("meta/gphotos", { gphotos: gp })) toast("그림으로 되돌렸다"); return; }
  if (d.bf) { S.f.b = d.bf; return render(); }
    if (d.bfind) { const b = model().byB[d.bfind]; if (!b) return; if (b.owned === false) return openOrPush("b", b.id); $("#bq").value = ""; $("#bres").innerHTML = ""; const was = CB.act === cabOf(b) && CB.view !== "wide"; if (!was) goFront(cabOf(b)); setTimeout(() => openSpot(b.id), was ? 50 : 1150); return; }
  if (d.cf) { S.f.c = d.cf; return render(); }
  if (d.pf) { S.f.p = d.pf; return render(); }
  if (d.nf) { S.f.n = d.nf; return render(); }
  if (d.act === "bell") { S.noteSeen = seenAt(); return openM("notes", null); }
  if (d.note) { S.modal.push({ kind: "sess", id: d.note }); drawModal(); return; }
  if (d.pushon !== undefined) { const r = await HB.push.enable(); toast(r === "on" ? "이 기기에서 휴대폰 알림을 켰다!" : r === "denied" ? "알림이 차단됐다. 브라우저 설정에서 허용해 주세요." : "알림을 켜지 못했다: " + r); drawModal(); return; }
  if (d.pushoff !== undefined) { await HB.push.disable(); toast("이 기기의 휴대폰 알림을 껐다"); drawModal(); return; }
  if (!S.admin && (d.act && d.act !== "newSession" && d.act !== "me" || d.tog || d.made || d.cedit || d.bedit || d.cphoto || d.bphoto || d.cdel || d.bdel || d.bcut || d.bcutdel || d.bown || d.idel || d.oi || d.restore)) return toast("관리자만 할 수 있다");
  if (d.act === "newBottle") { S.bfind = null; S.bck = null; return openM("bform", null); }
  if (d.act === "newCocktail") return openM("cform", null);
  if (d.act === "me") return openM("join", "edit");
  if (d.act === "invite") { S.ivurl = S.ivtok = null; return openM("invite", null); }
  if (d.ivcopy !== undefined) { if (S.local && !S.ivurl) return toast("먼저 '초대 링크 만들기'를 누르자"); return ivCopy(); }
  if (d.ivmake !== undefined) { try { const to = $("#ivto").value.trim(); const r = await HB.api("/api/invites", { method: "POST", body: JSON.stringify({ note: to, msg: $("#ivnote").value.trim(), days: +$("#ivdays").value }) }); S.ivurl = r.url; S.ivtok = r.token; ivSync(); ivLoad(); toast("초대 링크를 만들었다. 문구를 복사해 보내자"); } catch (e) { toast("만들지 못했다: " + e.message); } return; }
  if (d.jyes !== undefined) { $("#jask").hidden = true; const f = $("#jform"); f.hidden = false; const i = $("#jname");
    if (!i.value && S.user) { try { const ps = await S.user.profiles([S.me]); const n = ps[S.me] && ps[S.me].name; if (n) i.value = n.slice(0, 20); } catch {} } i.focus(); return; }
  if (d.jno !== undefined) { closeM(); banner("초대를 사양했어요. 둘러보기는 그대로 할 수 있고, 마음이 바뀌면 오른쪽 위 '이름 등록'을 눌러 주세요."); return; }
  if (d.ivimg !== undefined) { if (S.local && !S.ivurl) return toast("먼저 '초대 링크 만들기'를 누르자"); t.disabled = true; try { await ivImage(); } finally { t.disabled = false; } return; }
  if (d.imgcopy !== undefined) { try { await navigator.clipboard.write([new ClipboardItem({ "image/png": S.ivblob })]); toast("초대장 이미지를 복사했다. 카톡 대화창에 붙여 넣자"); } catch { toast("이미지 복사가 막혔다. 이미지를 오른쪽 클릭해 복사하거나 저장하자"); } return; }
  if (d.imgshare !== undefined) { try { await navigator.share({ files: [new File([S.ivblob], "술가져와-초대장.png", { type: "image/png" })], text: $("#ivtext").value }); } catch (e) { if (!e || e.name !== "AbortError") toast("공유 창을 열 수 없다. 이미지를 길게 눌러 저장한 뒤 보내자"); } return; }
  if (d.ivlink) return copyText(d.ivlink, "초대 링크를 복사했다");
  if (d.devlink !== undefined) { try { const r = await HB.api("/api/devlink", { method: "POST" }); const o = $("#devout");
      if (o) o.innerHTML = `<input class="devurl" readonly value="${esc(r.url)}" aria-label="내 기기 추가 링크"><div class="chips"><button class="btn pri sm" type="button" data-ivlink="${esc(r.url)}">링크 복사</button></div>`;
      copyText(r.url, "내 기기 추가 링크를 복사했다. 다른 기기에서 열자"); } catch (e) { toast("만들지 못했다: " + e.message); } return; }
  if (d.devshare) { try { await navigator.share({ text: "술 가져와! 내 기기 추가 링크 (하루 동안 한 번)\n" + d.devshare }); } catch (e) { if (!e || e.name !== "AbortError") copyText(d.devshare, "공유 창을 열 수 없어 링크를 복사했다"); } return; }
  if (d.ivdel) { try { await HB.api("/api/invites/" + d.ivdel, { method: "DELETE" }); ivLoad(); toast("초대 링크를 취소했다"); } catch (e) { toast(e.message); } return; }
  if (d.relogin) { try { const r = await HB.api("/api/invites", { method: "POST", body: JSON.stringify({ uid: d.relogin, days: 7 }) }); await copyText(`🍸 술 가져와! 다시 들어오는 링크 (7일 동안 한 번 쓸 수 있어요)\n${r.url}`, "다시 들어오는 링크를 복사했다. 그 사람에게 보내자"); ivLoad(); } catch (e) { toast(e.message); } return; }
  if (d.imgo !== undefined) return imSend(($("#imtext") || {}).value);
  if (d.imclip !== undefined) { try { imSend(await navigator.clipboard.readText()); } catch { toast("클립보드를 읽지 못했다. 아래 칸에 붙여 넣자"); } return; }
  if (d.exmake !== undefined) { t.disabled = true; try { await exMake(); } finally { t.disabled = false; } return; }
  if (d.excopy !== undefined) { const k = +d.excopy; if (await copyText(S.export[k], `묶음 ${k + 1}/${S.export.length}을 복사했다. 설치형에 붙여 넣자`)) t.classList.add("done"); return; }
  if (d.ivshare !== undefined) { if (S.local && !S.ivurl) return toast("먼저 '초대 링크 만들기'를 누르자"); return shareText($("#ivtext").value, () => ivCopy(true)); }
  if (d.msave) { const inp = document.querySelector(`[data-mname="${CSS.escape(d.msave)}"]`), name = (inp.value || "").trim().slice(0, 20); if (!name) return toast("이름을 적자"); const old = memOf(d.msave) || {};
    if (await put(`members/${d.msave}`, { ...old, id: undefined, name, upd: Date.now() })) toast("이름을 바꿨다"); return; }
  if (d.mdel) return ask(S.local ? "이 사람을 내보낼까? 더 이상 들어올 수 없다 (남긴 기록은 그대로 둔다)" : "이 사람의 이름 등록을 지울까? (다음에 들어오면 다시 이름을 묻는다)", async () => { if (await del(`members/${d.mdel}`)) { toast("지웠다"); S.modal.pop(); drawModal(); } });
  if (d.act === "newIng") return openM("iform", null);
  if (d.act === "newSession") return openM("sform", null);
  if (d.act === "trash") return S.modal.push({ kind: "trash", k: d.k }), drawModal(), $("#ov").classList.add("on");
  if (d.tog) { const m = model(), i = m.byI[d.tog]; if (!i) return; const cur = S.ov.ingredients[d.tog]; const ok = await put(`ingredients/${d.tog}`, { ...(cur || {}), owned: !i.owned }); if (ok) toast(`${i.name}: ${!i.owned ? "있음" : "없음"}`); return; }
  if (d.tv) { S.f.tv = d.tv; if (d.tv === "list") scrollTo(0, 0); return render(); }
  if (d.bday) return barDay(d.bday);
  if (d.bweek) { S.bar.day = null; S.bar.sid = null; const n = new Date(); S.cal.y = n.getFullYear(); S.cal.m = n.getMonth(); return render(); }
  if (d.newday) { S.modal = [{ kind: "sform", id: null, date: d.newday }]; drawModal(); $("#ov").classList.add("on"); return; }
  if (d.sopen) { if (S.bar) { S.bar.sid = d.sopen; const x = S.sessions.find(s => s.id === d.sopen); if (x) S.bar.day = x.date; } render(); return openM("sess", d.sopen); }
  if (d.bmusic !== undefined) { S.bar.music = !S.bar.music; return render(); }
  if (d.bopen) { const x = sessOf(d.bopen); if (!x || !S.admin) return; const td = today(), on = !(isJB(x) ? x.barOpen && x.openDay === td : x.barOpen), { id: _, ...rest } = x;
    if (await put(`sessions/${x.id}`, { ...rest, ...(isJB(x) ? { kind: "jukebox", jukebox: true, openDay: td } : {}), barOpen: on, music: on ? rest.music || {} : { ...(rest.music || {}), on: false } })) toast(on ? "바 불을 켰다. 어서 오세요!" : "바 불을 껐다. 오늘도 수고했다!"); return; }
  if (d.mplay !== undefined || d.mnext !== undefined || d.mstop !== undefined) { const x = musicSess(); if (!x || !S.admin) return;
    if (d.mstop !== undefined) { await musicSet(x, { ...(x.music || {}), on: false }); return; }
    BAR.dj = true; if (S.local) ytEnsure();
    if (d.mplay !== undefined && x.music && x.music.cur) { await musicSet(x, { ...x.music, on: true }); return; }
    await musicNext(x, true); return; }
  if (d.msearch !== undefined || d.msong !== undefined) { const f = $("#songf"); if (!f) return; const sid = f.dataset.sid, q = ($("#songu").value || "").trim(), vid = vidOf(q); S.ytQ = q;
    if (!q) return toast(ytKey() ? "노래 제목이나 가수를 적어 보자" : "유튜브 뮤직이나 유튜브의 노래 링크를 붙여 넣자");
    if (!vid) { if (ytKey()) return ytSearch(sid, q); return toast("유튜브 뮤직이나 유튜브의 노래 링크를 붙여 넣자"); }
    let title = (($("#songt") || {}).value || "").trim(), ch = "";
    try { const r = await fetch("https://www.youtube.com/oembed?format=json&url=" + encodeURIComponent("https://www.youtube.com/watch?v=" + vid)); if (r.ok) { const j = await r.json(); if (!title) title = (j.title || "").slice(0, 60); ch = (j.author_name || "").replace(/ - Topic$/, "").slice(0, 40); } } catch {}
    return songPut(sid, vid, title, ch); }
  if (d.mpick !== undefined) { const f = $("#songf"), it = S.ytRes && S.ytRes.items[+d.mpick]; if (!f || !it) return; return songPut(f.dataset.sid, it.vid, it.title, it.ch); }
  if (d.mre) { const [sid, key] = d.mre.split("|"), x = sessOf(sid); if (!x) return; const it = histOf(x).find(h => h.key === key); if (!it) return;
    const mu = { ...(x.music || {}) }, item = { key: it.key, uid: it.uid, vid: it.vid, title: it.title || "", ch: it.ch || "" };
    if (S.admin) { const played = new Set(mu.played || []); if (mu.cur) played.add(mu.cur.key); BAR.dj = true; if (S.local) ytEnsure();
      if (await musicSet(x, { ...mu, on: true, cur: { ...item, at: Date.now() }, played: [...played], re: (mu.re || []).filter(r => r.key !== item.key), hist: histAdd(mu, item) })) toast(`다시 튼다 · ${item.title || "신청곡"}`); return; }
    if (!canSong(x)) return toast("이 모임에 함께해야 다시 듣기를 신청할 수 있다");
    if ((mu.re || []).some(r => r.key === item.key)) return toast("이미 다시 듣기를 신청한 곡이다");
    if (await musicSet(x, { ...mu, re: [...(mu.re || []), { ...item, by: S.me }] })) toast("다시 듣기 신청! 다음 곡으로 흘러나온다"); return; }
  if (d.msongdel) { const my = rsvpOf(d.msongdel, S.me); if (!my) return; const { song, id: _i, ...rest } = my; if (await put(`rsvps/${d.msongdel}__${S.me}`, { ...rest, upd: Date.now() })) toast("신청을 취소했다"); return; }
  if (d.calm) { const c = S.cal; c.m += Number(d.calm); if (c.m < 0) { c.m = 11; c.y--; } if (c.m > 11) { c.m = 0; c.y++; } return render(); }
  if (d.day !== undefined) { if (!d.day) { S.cal.sel = null; return render(); } if (S.sessions.some(s => s.date === d.day)) { S.cal.sel = S.cal.sel === d.day ? null : d.day; return render(); } S.modal = [{ kind: "sform", id: null, date: d.day }]; drawModal(); $("#ov").classList.add("on"); return; }
  if (d.sedit) return openM("sform", d.sedit);
  if (d.tord) { S.f.t = d.tord; return render(); }
  if (d.setplace !== undefined) { const f = t.closest("form"); if (f) { const on = t.getAttribute("aria-pressed") !== "true"; f.elements.place.value = on ? d.setplace : ""; f.querySelectorAll("[data-setplace]").forEach(b => b.setAttribute("aria-pressed", String(on && b === t))); modalDirty = true; } return; }
  if (d.tg !== undefined) { t.setAttribute("aria-pressed", String(t.getAttribute("aria-pressed") !== "true")); if (t.closest(".tgrp")?.dataset.one) t.closest(".tgrp").querySelectorAll("[data-tg]").forEach(b => b !== t && b.setAttribute("aria-pressed", "false")); modalDirty = true; return; }
  if (d.taddb) { addTag(t.closest(".tgrp")); return; }
  if (d.okf) { const [bx, v] = d.okf.split("|"), box = document.getElementById(bx); if (box) { box.dataset.okf = v; t.parentNode.querySelectorAll("[data-okf]").forEach(c => c.setAttribute("aria-pressed", String(c === t))); applyPick(bx); } return; }
  if (d.settime !== undefined) { const f = t.closest("form"); if (f) { f.elements.time.value = d.settime; modalDirty = true; } return; }
  if (d.sdel) return ask("이 계획을 삭제할까? 남긴 후기는 술·칵테일 상세에 그대로 남는다.", async () => { if (await del(`sessions/${d.sdel}`)) toast("삭제했다"); });
  if (d.srev) { const [sid, ty, tid] = d.srev.split("|"); const r = S.reviews.find(x => x.session === sid && x.type === ty && x.target === tid); S.modal = [{ kind: "rform", type: ty, target: tid, rid: r ? r.id : null, session: sid }]; drawModal(); $("#ov").classList.add("on"); return; }
  if (d.rnew) { const [ty, tid] = d.rnew.split("|"); S.modal.push({ kind: "rform", type: ty, target: tid }); modalDirty = false; return drawModal(); }
  if (d.redit) { S.modal.push({ kind: "rform", rid: d.redit }); modalDirty = false; return drawModal(); }
  if (d.rdel) return ask("이 후기를 삭제할까?", async () => { if (await del(`reviews/${d.rdel}`)) { toast("삭제했다"); S.modal.pop(); } });
  if (d.made) { const [id, k] = d.made.split("|"); const n = Math.max(0, (S.made[id]?.n || 0) + Number(k)); if (await put(`made/${id}`, { n, last: k > 0 ? today() : S.made[id]?.last || "" })) toast(k > 0 ? `${n}번째 한 잔!` : "한 번 뺐다"); return; }
  if (d.cedit) { S.modal.push({ kind: "cform", id: d.cedit }); modalDirty = false; return drawModal(); }
  if (d.bedit) { S.bfind = null; S.bck = null; S.modal.push({ kind: "bform", id: d.bedit }); modalDirty = false; return drawModal(); }
  if (d.cphoto || d.bphoto) { const k = d.cphoto ? "cocktails" : "bottles", id = d.cphoto || d.bphoto; const m = model(), o = (k === "cocktails" ? m.byC : m.byB)[id]; const aid = await uploadPhoto(); if (aid && (await saveItem(k, { ...o, photo: aid }))) toast("사진을 저장했다"); return; }
  if (d.cphotodel || d.bphotodel) { const k = d.cphotodel ? "cocktails" : "bottles", id = d.cphotodel || d.bphotodel; const m = model(), o = { ...(k === "cocktails" ? m.byC : m.byB)[id] }; delete o.photo; if (await saveItem(k, o)) toast("사진을 뺐다"); return; }
  if (d.bown) { const b = model().byB[d.bown]; if (await saveItem("bottles", { ...b, owned: b.owned === false })) toast(b.owned === false ? "다시 보유로 표시" : "다 마신 병으로 표시 — 칵테일 가능 여부에 반영된다"); return; }
  if (d.cdel) return ask("이 칵테일을 삭제할까? 기본 레시피는 휴지통에서 복원할 수 있다.", async () => { const c = model().byC[d.cdel]; if (await removeItem("cocktails", c)) { toast("삭제했다"); closeM(); } });
  if (d.bdel) return ask("이 술을 목록에서 삭제할까? 다 마신 거라면 '다 마셨다'를 누르는 게 기록에 좋다.", async () => { const b = model().byB[d.bdel]; if (await removeItem("bottles", b)) { toast("삭제했다"); closeM(); } });
  if (d.idel) return ask("이 재료를 삭제할까?", async () => { const i = model().byI[d.idel]; if (await removeItem("ingredients", i)) { toast("삭제했다"); closeM(); } });
  if (d.restore) { const [k, id] = d.restore.split("|"); if (await del(`${k}/${id}`)) toast("복원했다"); return; }
  if (d.addrow) { const box = $(d.addrow === "i" ? "#irows" : "#srows"); box.insertAdjacentHTML("beforeend", d.addrow === "i" ? irow({ n: "", a: "" }) : srow("")); modalDirty = true; box.lastElementChild.querySelector("input").focus(); return; }
  if (d.rmrow !== undefined) { t.closest(".irow").remove(); modalDirty = true; return; }
  if (d.yes !== undefined) { const fn = confirmFn; confirmFn = null; S.modal.pop(); if (S.modal.length) drawModal(); else closeM(); if (fn) await fn(); return; }
  if (d.cancel !== undefined) return backM();
});
function openOrPush(kind, id) { if (S.modal.length) { S.modal.push({ kind, id }); modalDirty = false; drawModal(); } else openM(kind, id); }

// ───────── 시작 ─────────
async function load() {
  try {
    const [cat, guide] = await Promise.all([fetch("data/catalog.json").then(r => r.json()), fetch("data/guide.json").then(r => r.json())]);
    S.base = cat; S.guide = guide;
  } catch (e) { $("#sync").textContent = "데이터를 불러오지 못했다"; return; }
  // 주간 자동 뉴스(저장소 data/news.json): 매주 예약 작업이 갱신한다. 없거나 실패해도 기존 뉴스만으로 돈다
  fetch("data/news.json", { cache: "no-cache" }).then(r => r.ok ? r.json() : null).then(j => { if (j && Array.isArray(j.items)) { S.fnews = j; if (S.view === "news") route(); } }).catch(() => {});
  route();
  connect();
}
async function connect() {
  const use = window.claude && typeof window.claude.use === "function" ? window.claude.use.bind(window.claude) : null;
  if (!use) { offline(); return; }
  let db = null;
  try { db = await use("db"); } catch { db = null; }
  if (!db) { offline(); return; }
  S.db = db;
  try { const user = await use("user"); S.user = user; const w = user ? await user.can("data.write") : null; S.canWrite = w === null || w === undefined ? true : !!w;
    S.admin = user ? !!(await user.canEdit()) : false; S.me = user ? await user.id() : null; } catch { S.canWrite = true; }
  route();
  try { S.assets = await use("assets"); } catch { S.assets = null; }
  if (S.local && !S.user) { S.canWrite = false; banner("둘러보기 모드다. 초대 링크로 들어오면 계획과 후기를 남길 수 있다."); }
  else if (!S.canWrite) banner("보기 권한으로 열었다. 계획과 후기를 남기려면 공유할 때 '참여자(Contributor)' 이상 권한이 필요하다.");
  const cols = ["cocktails", "bottles", "ingredients", "reviews", "made", "sessions", "rsvps", "news", "meta", "members"];
  const got = new Set();
  const timer = setTimeout(() => { if (got.size < cols.length) $("#sync").textContent = "저장소 연결이 늦어진다 · 기본 데이터로 보는 중"; }, 10000);
  for (const col of cols) {
    db.collection(col).onSnapshot(snap => {
      const rows = snap.docs.map(d => ({ id: d.id, ...d.data() })); S.raw[col] = snap.docs.map(d => ({ id: d.id, data: d.data() }));
      if (col in S.ov) S.ov[col] = Object.fromEntries(rows.map(r => [r.id, r]));
      else if (col === "made") S.made = Object.fromEntries(rows.map(r => [r.id, r]));
      else if (col === "meta") S.meta = Object.assign({}, ...rows.map(r => r));
      else if (col === "sessions") { S.allSessions = rows; S.jukebox = rows.find(r => r.id === JB) || null; S.sessions = rows.filter(r => r.id !== JB && seeSess(r)); }
      else S[col] = rows;
      if (!snap.metadata.fromCache) got.add(col);
      if (got.size === cols.length) { clearTimeout(timer); $("#sync").textContent = "저장됨 · 자동 동기화"; }
      if (col === "members" && !snap.metadata.fromCache) { askJoin();
        const mm = memOf(S.me); if (S.admin && mm && mm.role !== "admin" && !S.roleSet) { S.roleSet = 1; const { id: _i, ...rest } = mm; put(`members/${S.me}`, { ...rest, role: "admin" }); } }   // 주인장 표시(손님 의자에서 빼고 카운터 안쪽에 세운다)
      render(); meChip();
    }, err => { got.add(col); console.warn(col, err && err.code); if (err && err.code === "revoked") { S.db = null; banner("저장소 연결이 끊겼다. 새로고침해 주세요."); } render(); });
  }
}
// ── 초대받은 사람: 첫 방문 때 이름(닉네임) 등록 ──
function askJoin() { if (S.joinAsked || !S.me || (S.admin && !S.local) || memOf(S.me)) return; S.joinAsked = true;
  if (!S.canWrite && !S.local) { banner("초대 권한이 '보기'로 되어 있어 이름을 등록할 수 없다. 초대한 사람에게 '댓글 작성자(Commenter)' 이상으로 바꿔 달라고 하자."); return; }
  if (S.modal.length) return; openM("join", null); }
// ── 알림(🔔): 계획·참석 기록에서 '나에게 온 소식'을 뽑는다 ──
const jo = (w, a, b) => { const m = String(w).match(/[가-힣](?=[^가-힣]*$)/); return m && (m[0].charCodeAt(0) - 0xac00) % 28 ? a : b; };   // 받침 따라 을/를, 은/는
function notesOf() { if (!S.me) return []; const me = S.me, out = [], min = Date.now() - 30 * 864e5;
  const nm = id => nameOf(id) || "누군가", dt = s => (s.date || "").slice(5).replace("-", "/");
  const tl = s => s.title ? `'${s.title}'` : kindOf(s) === "ask" ? "'술 가져와!'" : "'이리 오시오!'";
  const add = (ts, s, icon, t) => { if (ts && ts >= min) out.push({ ts, sid: s.id, icon, t }); };
  for (const s of S.sessions) { const kd = kindOf(s);
    if (s.by && s.by !== me) {
      if (kd === "ask" && S.admin) add(s.ts, s, "🍸", `${nm(s.by)} 님이 ${dt(s)} ${tl(s)} 계획을 올렸어요${s.priv ? " (비공개)" : ""}`);
      if (kd === "host" && !s.priv) add(s.ts, s, "📣", `${nm(s.by)} 님이 ${dt(s)} ${tl(s)}${jo(tl(s), "을", "를")} 열었어요`); }
    if (kd === "ask" && s.by === me && s.reply && s.reply.ts) add(s.reply.ts, s, s.reply.st === "ok" ? "🙆" : "🙅", s.reply.st === "ok" ? `${dt(s)} ${tl(s)}에 '예! 갑니다요!' 답이 왔어요` : `${dt(s)} ${tl(s)}${jo(tl(s), "은", "는")} '이 날은 안되겄슈...'래요${s.reply.why ? " — " + s.reply.why : ""}`); }
  for (const r of S.rsvps) { const s = S.sessions.find(x => x.id === r.sid); if (!s) continue; const kd = kindOf(s);
    if (r.by !== me) {
      if (kd === "ask" && s.by === me && r.go === "want") add(r.goAt || r.upd, s, "🙋", `${nm(r.by)} 님이 ${dt(s)} ${tl(s)}에 '나도 갈래!'를 보냈어요`);
      if (kd === "host" && S.admin && (r.go === "yes" || r.go === "no")) add(r.goAt || r.ts, s, r.go === "yes" ? "🙌" : "😢", `${nm(r.by)} 님: ${dt(s)} ${tl(s)} ${r.go === "yes" ? "갈게요!" : "이번엔 못 가요"}`); }
    else if (r.dec && r.dec !== me && (r.go === "yes" || r.go === "deny")) add(r.decAt || r.upd, s, r.go === "yes" ? "🎉" : "🙇", r.go === "yes" ? `${nm(s.by)} 님이 ${dt(s)} ${tl(s)}에 함께 가재요!` : `${nm(s.by)} 님: ${dt(s)} ${tl(s)}${jo(tl(s), "은", "는")} 이번엔 어렵대요`); }
  return out.sort((a, b) => b.ts - a.ts).slice(0, 40); }
function seenAt() { let l = 0; try { l = +localStorage.getItem("hbSeen:" + S.me) || 0; } catch {} const m = memOf(S.me); return Math.max(l, (m && m.seen) || 0); }
function bellUpd() { const b = $("#bellbtn"); if (!b) return; if (!(S.me && S.db)) { b.hidden = true; return; } b.hidden = false;
  const n = notesOf().filter(x => x.ts > seenAt()).length, c = $("#belln"); c.textContent = n > 9 ? "9+" : n || ""; c.hidden = !n;
  b.setAttribute("aria-label", n ? `알림 ${n}개` : "알림"); document.title = (n ? `(${n}) ` : "") + "술 가져와!"; }
function mNotes() { const ns = notesOf(), seen = S.noteSeen != null ? S.noteSeen : seenAt(), now = Date.now();
  const ago = t => { const m = Math.round((now - t) / 6e4); return m < 1 ? "방금" : m < 60 ? m + "분 전" : m < 1440 ? Math.round(m / 60) + "시간 전" : Math.round(m / 1440) + "일 전"; };
  // 열면 읽음 처리(이 기기 + 내 이름 기록)
  try { localStorage.setItem("hbSeen:" + S.me, String(now)); } catch {}
  const mm = memOf(S.me); if (mm && ns.length && (mm.seen || 0) < ns[0].ts) { const { id: _i, ...rest } = mm; put(`members/${S.me}`, { ...rest, seen: now }); }   // 한 번만 기록(다시 그려질 때 또 쓰지 않게)
  setTimeout(bellUpd, 0);
  return `<h2 style="font-size:26px;margin-bottom:10px">알림</h2>${ns.length ? `<div class="notes">${ns.map(x => `<button type="button" class="note${x.ts > seen ? " new" : ""}" data-note="${esc(x.sid)}"><span class="ni">${x.icon}</span><span class="nt">${esc(x.t)}<small>${ago(x.ts)}</small></span></button>`).join("")}</div>` : '<p class="muted">최근 30일 동안 새 소식이 없다.</p>'}${pushRow()}`; }
// 휴대폰 알림(푸시) 켜기 줄 — 2단계
function pushRow() { const P = window.HB && HB.push; if (!P || !P.ready()) return "";
  const st = P.state();
  const msg = st === "on" ? "이 기기에서 휴대폰 알림을 받는 중이다." : st === "denied" ? "이 기기에서 알림이 차단돼 있다. 브라우저 사이트 설정에서 알림을 허용해 주세요." : st === "ios" ? "아이폰은 사파리에서 '공유 → 홈 화면에 추가'로 설치한 뒤, 홈 화면 아이콘으로 열어야 알림을 켤 수 있다." : st === "no" ? "이 브라우저는 휴대폰 알림을 지원하지 않는다." : "사이트를 닫아도 휴대폰 알림창으로 소식을 받는다.";
  return `<div class="pushrow"><div><b>📲 휴대폰 알림</b><p class="muted">${msg}</p></div>${st === "off" ? '<button class="btn sm pri" type="button" data-pushon>알림 켜기</button>' : st === "on" ? '<button class="btn sm" type="button" data-pushoff>끄기</button>' : ""}</div>`; }
function meChip() { bellUpd(); const b = $("#mebtn"), iv = $("#invbtn"); if (!b) return;
  if (S.me && S.db) { const n = memOf(S.me) && memOf(S.me).name; b.hidden = false; b.textContent = n || "이름 등록"; b.classList.toggle("unset", !n); } else b.hidden = true;
  if (iv) iv.hidden = !S.admin; }
function fJoin({ id }) { const mm = memOf(S.me), edit = !!mm;
  if (!edit) { const iv = invInfo(), pre = esc(String(iv.to || "").slice(0, 20));
    const form = `<form class="form" id="jform"${S.local ? "" : " hidden"}><label>이름 또는 닉네임<input id="jname" name="name" maxlength="20" required autocomplete="nickname" value="${pre}" placeholder="예: 민수, 칵테일요정"></label>
      <p class="muted" style="font-size:13px;margin:0">'마셔 봅시다' 계획과 후기에 이 이름으로 표시돼요.</p><div class="chips jbtn"><button class="btn pri" type="submit">시작하기</button></div></form>`;
    if (S.local) return `<div class="join invj">${invCardHTML(iv.to, iv.m)}<div class="jq">반가워요! 이름을 정해 주세요</div>${form}</div>`;
    return `<div class="join invj">${invCardHTML(iv.to, iv.m)}<div id="jask"><div class="jq">초대에 응하시겠습니까?</div><div class="chips jbtn"><button class="btn pri" type="button" data-jyes>그럽시다!</button><button class="btn" type="button" data-jno>됐습니다!</button></div></div>${form}</div>`; }
  setTimeout(async () => { const inp = $("#jname"); if (!inp || inp.value || !S.user) return; try { const ps = await S.user.profiles([S.me]); const n = ps[S.me] && ps[S.me].name; if (n && !inp.value) inp.value = n.slice(0, 20); } catch {} }, 0);
  return `<div class="join"><div class="jt">${edit ? "내 이름 바꾸기" : "술 가져와!에 오신 걸 환영해요"}</div>
    <p class="muted">${edit ? "바꾼 이름은 지금까지 남긴 계획과 후기에도 함께 바뀌어 보인다." : "처음 한 번만 이름이나 닉네임을 정해 주세요. '마셔 봅시다' 계획과 후기에 이 이름으로 표시돼요."}</p>
    <form class="form" id="jform"><label>이름 또는 닉네임<input id="jname" name="name" maxlength="20" required autocomplete="nickname" value="${esc(mm ? mm.name : "")}" placeholder="예: 민수, 칵테일요정"></label>
    <div class="chips"><button class="btn pri" type="submit">${edit ? "저장" : "시작하기"}</button>${edit ? '<button class="btn" type="button" data-cancel>취소</button>' : ""}</div></form>
    ${edit ? (S.local ? `<div class="devl"><b>다른 기기에서 내 이름으로 들어오기</b><p class="muted">휴대폰·다른 컴퓨터에서 이 링크를 열면 지금 이름과 기록 그대로 들어온다. 링크는 하루 동안 한 번만 쓸 수 있다. 카톡 '나와의 채팅'으로 보내 두면 편하다.</p>
      <div class="chips"><button class="btn" type="button" data-devlink>내 기기 추가 링크 만들기</button></div><div id="devout"></div></div>`
      : `<div class="devl"><b>다른 기기에서 내 이름으로 들어오기</b><p class="muted">이 앱은 Claude 계정으로 사람을 알아본다. 다른 기기에서도 <b>같은 Claude 계정</b>으로 로그인해 이 앱을 열면 지금 이름 그대로 들어온다.</p></div>`) : ""}</div>`; }
// ── 초대장 (관리자) ──
const APP_URL = "https://claude.ai/artifact/6EPGbWA1DANWA6wps9TboY";
function inviteText(to, note, url) { if (S.local) return `🍸 술 가져와! 초대장\n— 예! 들고 갑니다요!\n\n${to ? to + "님, " : ""}우리 집 홈바에 초대합니다.\n'이리 오시오!' 자리에 참가해 칵테일을 요청하거나, 마시고 싶은 날을 '술 가져와!'로 졸라 주세요.${note ? "\n\n" + note : ""}\n\n▶ 아래 링크를 눌러 '그럽시다!' 하고, 처음 한 번 이름(닉네임)만 정하면 끝\n\n${url}`; return `🍸 술 가져와! 초대장\n— 예! 들고 갑니다요!\n\n${to ? to + "님, " : ""}우리 집 홈바에 초대합니다.\n'이리 오시오!' 자리에 참가해 칵테일을 요청하거나, 마시고 싶은 날을 '술 가져와!'로 졸라 주세요.${note ? "\n\n" + note : ""}\n\n▶ 들어오는 방법\n1. Claude가 보낸 초대 메일의 'View invitation'을 눌러, 그 메일 주소로 Claude에 로그인\n2. 아래 링크로 들어와 '그럽시다!' 하고, 처음 한 번 이름(닉네임)만 정하면 끝\n\n${url}`; }
function mInvite() { return S.local ? mInviteLocal() : mInviteClaude(); }
function mInviteClaude() { const ms = [...S.members].sort((a, b) => (b.ts || 0) - (a.ts || 0));
  return `<h2 style="font-size:26px;margin-bottom:6px">초대장 보내기</h2><p class="muted" style="margin:0 0 16px">카카오톡이나 문자로 보낼 초대 문구를 만든다.</p>
    <ol class="invsteps"><li><b>먼저 Claude에서 접근 권한 주기</b> — 이 앱 위쪽의 '공유(Share)'에서 받는 사람의 <b>이메일</b>을 초대하고 권한을 <b>댓글 작성자(Commenter)</b>로 고른다. 이 단계가 있어야 들어올 수 있다.</li><li><b>아래 초대장을 카톡으로 보내기</b> — 받는 사람은 Claude 계정(초대한 이메일)으로 로그인해 들어오고, 처음 한 번 이름을 정한다.</li></ol>
    <form class="form" id="iform2" onsubmit="return false"><div class="f2"><label>받는 사람 (선택)<input id="ivto" placeholder="예: 민수" maxlength="20"></label><label>링크<input id="ivurl" value="${esc(APP_URL)}"></label></div>
    <label>한마디 (선택)<input id="ivnote" placeholder="예: 이번 주 금요일 저녁 어때요?" maxlength="80"></label></form>
    ${invCardHTML("", "", true)}
    <label class="muted" style="font-size:13px;display:block;margin-top:14px">보낼 문구</label><textarea id="ivtext" class="ivtext" readonly></textarea>
    <div class="chips" style="margin-top:8px"><button class="btn pri" type="button" data-ivcopy>문구 복사</button>${MOBILE ? '<button class="btn" type="button" data-ivshare>카톡으로 보내기</button>' : ""}<button class="btn" type="button" data-ivimg>초대장 이미지</button></div>${shareHint()}<div id="ivimgbox"></div>
    <div class="blk"><h3>함께하는 사람 <span class="muted" style="font-size:14px">${ms.length}명</span></h3>${ms.length ? `<div class="mems">${ms.map(m => `<div class="mem"><input value="${esc(m.name || "")}" maxlength="20" aria-label="이름" data-mname="${esc(m.id)}"><span class="muted">${m.ts ? esc(new Date(m.ts).toLocaleDateString("ko-KR")) + " 등록" : ""}${m.id === S.me ? " · 나" : ""}</span><button class="btn sm" type="button" data-msave="${esc(m.id)}">이름 저장</button>${m.id !== S.me ? `<button class="btn sm dan" type="button" data-mdel="${esc(m.id)}">빼기</button>` : ""}</div>`).join("")}</div><p class="muted" style="font-size:13px">'빼기'는 이 목록의 이름만 지운다. 들어오지 못하게 하려면 Claude '공유' 메뉴에서 그 사람을 지워야 한다.</p>` : '<p class="muted">아직 이름을 등록한 사람이 없다.</p>'}</div>
    <div class="blk"><h3>설치형으로 옮기기</h3><p class="muted" style="font-size:14px">집 컴퓨터나 서버에 설치한 설치형 버전으로 술·레시피·후기·계획·사진을 옮긴다. Claude 화면에서는 파일을 내려받을 수 없어서, 데이터를 몇 개의 '묶음'으로 나눠 복사한다. 묶음을 하나씩 복사해 새 홈바 노트의 <b>초대장 → 백업 · 옮기기 → 데이터 가져오기</b>에 붙여 넣으면 된다.</p>
    <div class="chips"><button class="btn pri" type="button" data-exmake>내보내기 준비</button></div><div id="exout" class="exout"></div></div>`; }
// ── 설치형: 초대 링크 · 함께하는 사람 · 백업 ──
function mInviteLocal() { const ms = [...S.members].sort((a, b) => (b.ts || 0) - (a.ts || 0));
  return `<h2 style="font-size:26px;margin-bottom:6px">초대장 보내기</h2><p class="muted" style="margin:0 0 16px">초대 링크를 만들어 카카오톡이나 문자로 보내면, 받은 사람은 링크를 눌러 들어와 처음 한 번 이름만 정하면 된다. 링크는 한 사람이 한 번만 쓸 수 있다.</p>
    <form class="form" id="iform2" onsubmit="return false"><div class="f2"><label>받는 사람 (선택)<input id="ivto" placeholder="예: 민수" maxlength="20"></label><label>링크 유효 기간<select id="ivdays"><option value="3">3일</option><option value="7" selected>7일</option><option value="30">30일</option><option value="0">기한 없음</option></select></label></div>
    <label>한마디 (선택)<input id="ivnote" placeholder="예: 이번 주 금요일 저녁 어때요?" maxlength="80"></label></form>
    <div class="chips"><button class="btn pri" type="button" data-ivmake>초대 링크 만들기</button></div>
    ${invCardHTML("", "", true)}
    <label class="muted" style="font-size:13px;display:block;margin-top:14px">보낼 문구</label><textarea id="ivtext" class="ivtext" readonly></textarea>
    <div class="chips" style="margin-top:8px"><button class="btn pri" type="button" data-ivcopy>문구 복사</button>${MOBILE ? '<button class="btn" type="button" data-ivshare>카톡으로 보내기</button>' : ""}<button class="btn" type="button" data-ivimg>초대장 이미지</button></div>${shareHint()}<div id="ivimgbox"></div>
    <div class="blk"><h3>아직 쓰지 않은 초대 링크</h3><div id="ivlist" class="mems"><p class="muted">불러오는 중…</p></div></div>
    <div class="blk"><h3>함께하는 사람 <span class="muted" style="font-size:14px">${ms.length}명</span></h3>${ms.length ? `<div class="mems">${ms.map(m => `<div class="mem"><input value="${esc(m.name || "")}" maxlength="20" aria-label="이름" data-mname="${esc(m.id)}"><span class="muted">${m.role === "admin" ? "관리자 · " : ""}${m.ts ? esc(new Date(m.ts).toLocaleDateString("ko-KR")) : ""}${m.id === S.me ? " · 나" : ""}</span><button class="btn sm" type="button" data-msave="${esc(m.id)}">이름 저장</button>${m.id !== S.me ? `<button class="btn sm" type="button" data-relogin="${esc(m.id)}">다시 들어오는 링크</button><button class="btn sm dan" type="button" data-mdel="${esc(m.id)}">내보내기</button>` : ""}</div>`).join("")}</div>
      <p class="muted" style="font-size:13px">'다시 들어오는 링크'는 휴대폰을 바꾸거나 브라우저 기록을 지운 사람에게 보낸다. 그 사람의 이름과 기록이 그대로 이어진다. '내보내기'를 누르면 그 사람은 더 이상 들어올 수 없다.</p>` : '<p class="muted">아직 이름을 등록한 사람이 없다.</p>'}</div>
    <div class="blk"><h3>백업 · 옮기기</h3><p class="muted" style="font-size:14px">백업 파일에는 술·레시피·후기·계획·사진이 모두 들어 있다. 다른 서버로 옮길 때는 새 서버의 '데이터 가져오기'에 이 파일을 넣으면 된다.</p>
      <div class="chips"><a class="btn" href="/api/export" download>백업 파일 받기</a></div>
      <h4 style="margin:18px 0 6px">데이터 가져오기</h4><p class="muted" style="font-size:13px;margin:0 0 8px">Claude판의 '설치형으로 옮기기'에서 복사한 묶음을 붙여 넣거나, 백업 파일을 고른다. 같은 이름의 기록은 가져온 내용으로 바뀐다.</p>
      <textarea id="imtext" class="ivtext" placeholder="복사한 묶음을 여기에 붙여 넣기 (Ctrl+V)"></textarea>
      <div class="chips" style="margin-top:8px"><button class="btn pri" type="button" data-imgo>붙여 넣은 묶음 가져오기</button>${navigator.clipboard && navigator.clipboard.readText ? '<button class="btn" type="button" data-imclip>클립보드에서 바로 가져오기</button>' : ""}<label class="btn" style="cursor:pointer">백업 파일 고르기<input type="file" id="imfile" accept=".json,application/json" hidden></label></div>
      <div id="imout" class="muted" style="font-size:13px;margin-top:8px"></div></div>`; }
async function ivLoad() { const box = $("#ivlist"); if (!box) return;
  try { const r = await HB.api("/api/invites"); const l = r.invites.filter(v => v.role !== "admin" || v.uid);
    box.innerHTML = l.length ? l.map(v => `<div class="mem"><span style="flex:1">${v.uid ? `${esc(v.uname || "손님")} · 다시 들어오는 링크` : esc(v.note || "받는 사람 미정")}</span><span class="muted">${v.exp ? "~" + esc(new Date(v.exp).toLocaleDateString("ko-KR")) : "기한 없음"}</span><button class="btn sm" type="button" data-ivlink="${esc(v.url)}">링크 복사</button><button class="btn sm dan" type="button" data-ivdel="${esc(v.token)}">취소</button></div>`).join("") : '<p class="muted">없다.</p>';
  } catch (e) { box.innerHTML = `<p class="muted">불러오지 못했다: ${esc(e.message)}</p>`; } }
async function copyText(t, msg) { let ok = false; try { await navigator.clipboard.writeText(t); ok = true; } catch {}
  if (!ok) { const a = document.createElement("textarea"); a.value = t; a.style.cssText = "position:fixed;opacity:0"; document.body.appendChild(a); a.select(); try { ok = document.execCommand("copy"); } catch {} a.remove(); }
  toast(ok ? msg : "복사가 막혔다. 직접 선택해 복사하자"); return ok; }
async function imSend(text) { const out = $("#imout"); text = (text || "").trim(); if (!text) return toast("붙여 넣은 내용이 없다");
  let o; try { o = JSON.parse(text); } catch { return toast("옮기기 묶음이 아니다 (앞뒤가 잘렸는지 확인)"); }
  if (o.hb !== "homebar-export") return toast("옮기기 묶음이 아니다");
  out.textContent = `묶음 ${o.part || 1}/${o.parts || 1} 가져오는 중…`;
  try { const r = await fetch("/api/import", { method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" }, body: text }); const b = await r.json(); if (!r.ok) throw new Error(b.error || r.statusText);
    out.textContent = `묶음 ${b.part}/${b.parts} 가져옴 · 기록 ${b.docs}개, 사진 ${b.assets}장${b.members ? `, 사람 ${b.members}명` : ""}. ${b.failed ? ` ⚠ 사진 ${b.failed}장 실패 — ${b.why || "이유 모름"}. 고친 뒤 같은 파일을 다시 고르면 빠진 사진만 채운다.` : b.part < b.parts ? "다음 묶음을 붙여 넣자." : "다 옮겼다! 곧 새로 고침된다."}`;
    const ta = $("#imtext"); if (ta) ta.value = "";
  } catch (e) { out.textContent = "가져오지 못했다: " + e.message; } }
// ── Claude판: 설치형으로 옮길 묶음 만들기 ──
async function exMake() { const out = $("#exout"); if (!out) return;
  const cols = ["cocktails", "bottles", "ingredients", "reviews", "made", "sessions", "rsvps", "news", "meta"], docs = {};
  for (const c of cols) docs[c] = (S.raw[c] || []).map(r => ({ id: r.id, data: r.data }));
  const members = {}; S.members.forEach(m => { if (m.name) members[m.id] = m.name; });
  ["sessions", "reviews", "rsvps"].forEach(c => (S.raw[c] || []).forEach(r => { const b = r.data && r.data.by; if (b && !members[b] && S.names[b] && S.names[b] !== "나") members[b] = S.names[b]; }));
  if (S.me && !members[S.me]) { try { const ps = await S.user.profiles([S.me]); if (ps[S.me] && ps[S.me].name) members[S.me] = ps[S.me].name; } catch {} }
  const ids = [...new Set((JSON.stringify(docs).match(/\b[0-9a-f]{32}\b/g) || []))];
  const assets = {}; let i = 0;
  for (const id of ids) { i++; out.textContent = `사진 모으는 중… ${i}/${ids.length}`;
    try { const r = await fetch(blob(id)); if (!r.ok) continue; const bl = await r.blob(); if (!/^image\//.test(bl.type)) continue;
      assets[id] = await packImg(bl); } catch {} }
  // 묶음 나누기: 한 묶음은 약 6MB
  const LIM = 6e6, parts = [{ docs, members, assets: {} }]; let cur = parts[0], size = JSON.stringify(docs).length;
  for (const [id, a] of Object.entries(assets)) { const n = a.d.length + 80; if (size + n > LIM && Object.keys(cur.assets).length) { cur = { assets: {} }; parts.push(cur); size = 0; } cur.assets[id] = a; size += n; }
  S.export = parts.map((p, k) => JSON.stringify({ hb: "homebar-export", v: 1, part: k + 1, parts: parts.length, me: S.me, ...p }));
  const mb = S.export.reduce((a, t) => a + t.length, 0) / 1e6;
  out.innerHTML = `<p>기록 ${cols.reduce((a, c) => a + docs[c].length, 0)}개, 사진 ${Object.keys(assets).length}장을 ${parts.length}개 묶음(${mb.toFixed(1)}MB)으로 만들었다. 차례로 복사해 설치형에 붙여 넣자.</p><div class="chips">${S.export.map((t, k) => `<button class="btn" type="button" data-excopy="${k}">묶음 ${k + 1}/${parts.length} 복사</button>`).join("")}</div>`; }
async function packImg(bl) { // 큰 사진은 WebP로 줄여서 옮긴다(투명 배경은 그대로)
  let b = bl;
  if (bl.size > 150000 && /png|jpeg/.test(bl.type)) {
    try { const bm = await createImageBitmap(bl), c = document.createElement("canvas"), sc = Math.min(1, 1600 / Math.max(bm.width, bm.height)); c.width = Math.round(bm.width * sc); c.height = Math.round(bm.height * sc); c.getContext("2d").drawImage(bm, 0, 0, c.width, c.height);
      const w = await new Promise(r => c.toBlob(r, "image/webp", .9)); if (w && w.type === "image/webp" && w.size < bl.size) b = w; } catch {} }
  const d = await new Promise((r, j) => { const f = new FileReader(); f.onload = () => r(String(f.result).split(",")[1]); f.onerror = j; f.readAsDataURL(b); });
  return { t: b.type, d }; }
let ivT;
function ivSync() { const to = ($("#ivto") || {}).value || "", note = ($("#ivnote") || {}).value || "";
  const base = (($("#ivurl") || {}).value || APP_URL).trim().replace(/#.*$/, "");
  const url = S.local ? (S.ivurl || "(먼저 '초대 링크 만들기'를 누르세요)") : base + (to.trim() || note.trim() ? "#iv-" + b64e({ to: to.trim(), m: note.trim() }) : "");
  if (S.local && S.ivtok) { clearTimeout(ivT); const tok = S.ivtok; ivT = setTimeout(() => HB.api("/api/invites/" + tok, { method: "PUT", body: JSON.stringify({ note: to.trim(), msg: note.trim() }) }).catch(() => {}), 500); }
  const ib = $("#ivimgbox"); if (ib) ib.innerHTML = "";
  const t = $("#ivtext"); if (!t) return; t.value = inviteText(to.trim(), note.trim(), url); $("#ivcto").textContent = to.trim() ? `To. ${to.trim()}` : ""; $("#ivcnote").textContent = note.trim(); }
async function ivCopy(quiet) { const t = $("#ivtext"); if (!t) return false; let ok = false;
  try { await navigator.clipboard.writeText(t.value); ok = true; } catch {}
  if (!ok) { try { t.focus(); t.select(); t.setSelectionRange(0, t.value.length); ok = document.execCommand("copy"); t.blur(); } catch {} }
  if (!quiet) toast(ok ? "초대 문구를 복사했다. 카톡 대화창에 붙여 넣자" : "복사가 막혔다. 문구를 길게 눌러 직접 복사하자"); return ok; }
// ── 초대장 이미지: 화면의 초대장 카드를 그림 파일로 그린다 ──
function loadImg(src) { return new Promise((r, j) => { const i = new Image(); i.onload = () => r(i); i.onerror = j; i.src = src; }); }
async function cardBlob(to, msg) {
  const W = 1080, H = 1350, c = document.createElement("canvas"); c.width = W; c.height = H; const g = c.getContext("2d");
  try { await Promise.all(['700 120px "Noto Serif KR"', '500 40px Pretendard', 'italic 500 60px "Playfair Display"'].map(f => document.fonts.load(f, "술가져와 To."))); } catch {}
  try { const im = await loadImg("img/book/sky2.webp"), sc = Math.max(W / im.width, H / im.height); g.drawImage(im, (W - im.width * sc) / 2, (H - im.height * sc) * .7, im.width * sc, im.height * sc); } catch { g.fillStyle = "#4f9fd9"; g.fillRect(0, 0, W, H); }
  const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, "rgba(10,50,90,.18)"); gr.addColorStop(1, "rgba(10,50,90,.6)"); g.fillStyle = gr; g.fillRect(0, 0, W, H);
  g.strokeStyle = "rgba(255,255,255,.55)"; g.lineWidth = 3; g.strokeRect(48, 48, W - 96, H - 96); g.lineWidth = 1.5; g.strokeRect(64, 64, W - 128, H - 128);
  const sp = (t, x, y, ls) => { if ("letterSpacing" in g) { g.letterSpacing = ls + "px"; g.fillText(t, x + ls / 2, y); g.letterSpacing = "0px"; } else g.fillText(t, x, y); };
  g.textAlign = "center"; g.fillStyle = "#fff"; g.shadowColor = "rgba(0,30,60,.35)"; g.shadowBlur = 18;
  g.font = '600 30px Pretendard, "Noto Sans KR", sans-serif'; g.globalAlpha = .9; sp("INVITATION", W / 2, 300, 14); g.globalAlpha = 1;
  g.font = '700 132px "Noto Serif KR", serif'; g.fillText("술 가져와!", W / 2, 470);
  g.font = '500 46px Pretendard, "Noto Sans KR", sans-serif'; g.fillText("예! 들고 갑니다요!", W / 2, 550);
  let y = 700;
  if (to) { g.font = 'italic 500 64px "Playfair Display", Georgia, serif'; const w1 = (g.font = 'italic 500 64px "Playfair Display", Georgia, serif', g.measureText("To. ").width); g.font = '600 62px Pretendard, "Noto Sans KR", sans-serif'; const w2 = g.measureText(to).width;
    g.textAlign = "left"; const x0 = W / 2 - (w1 + w2) / 2; g.font = 'italic 500 64px "Playfair Display", Georgia, serif'; g.fillText("To. ", x0, y); g.font = '600 62px Pretendard, "Noto Sans KR", sans-serif'; g.fillText(to, x0 + w1, y); g.textAlign = "center"; y += 96; }
  if (msg) { g.font = '400 42px Pretendard, "Noto Sans KR", sans-serif'; const lines = []; let cur = "";
    for (const w of msg.split(/(\s+)/)) { if (cur && g.measureText(cur + w).width > 820) { lines.push(cur.trim()); cur = w.trimStart(); } else cur += w;
      while (g.measureText(cur).width > 820) { let k = cur.length; while (k > 1 && g.measureText(cur.slice(0, k)).width > 820) k--; lines.push(cur.slice(0, k)); cur = cur.slice(k); } } if (cur.trim()) lines.push(cur.trim());
    lines.slice(0, 4).forEach(l => { g.fillText(l, W / 2, y); y += 62; }); }
  g.font = '500 32px Pretendard, "Noto Sans KR", sans-serif'; g.globalAlpha = .9; sp("칵테일 북 · 우리들의 술장 · 마셔 봅시다", W / 2, H - 190, 4);
  g.font = '400 28px Pretendard, "Noto Sans KR", sans-serif'; g.globalAlpha = .75; g.fillText("초대 링크는 함께 보낸 메시지에 있어요", W / 2, H - 130); g.globalAlpha = 1;
  return new Promise(r => c.toBlob(r, "image/png")); }
async function ivImage() { const to = ($("#ivto") || {}).value || "", note = ($("#ivnote") || {}).value || "", box = $("#ivimgbox"); if (!box) return;
  box.innerHTML = '<p class="muted">초대장 이미지를 그리는 중…</p>';
  const b = await cardBlob(to.trim(), note.trim()); S.ivblob = b; if (S.ivimgurl) URL.revokeObjectURL(S.ivimgurl); S.ivimgurl = URL.createObjectURL(b);
  const canFile = MOBILE && window.isSecureContext && navigator.canShare && navigator.canShare({ files: [new File([b], "a.png", { type: "image/png" })] });
  box.innerHTML = `<div class="ivimg"><img src="${S.ivimgurl}" alt="초대장 이미지"><div><p>${MOBILE ? "이미지를 <b>길게 눌러 저장</b>한 뒤, 카톡에서 사진으로 보내고 위 문구도 함께 보내자." : "이미지를 <b>복사</b>해 카카오톡 PC 대화창에 붙여 넣고, 위 문구도 함께 보내자."} 링크는 문구 쪽에 들어 있다.</p>
    <div class="chips">${canFile ? '<button class="btn pri sm" type="button" data-imgshare>이미지+문구 보내기</button>' : ""}${!MOBILE && window.ClipboardItem ? '<button class="btn pri sm" type="button" data-imgcopy>이미지 복사</button>' : ""}${S.local ? `<a class="btn sm" href="${S.ivimgurl}" download="술가져와-초대장.png">이미지 저장</a>` : ""}</div></div></div>`; }
// 휴대폰: 공유 창(HTTPS에서만 열린다) → 안 되면 문구를 복사하고 카톡·문자를 바로 열 수 있게 한다
const MOBILE = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && /Mac/.test(navigator.platform || ""));
const IOS = /iPhone|iPad|iPod/i.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && /Mac/.test(navigator.platform || ""));
function shareHint() { return MOBILE ? '<div id="ivsend"></div>' : '<p class="muted" style="font-size:13px;margin:8px 0 0">PC에서는 <b>문구 복사</b>를 누른 뒤 카카오톡 PC의 대화창에 붙여 넣으면 된다.</p>'; }
async function shareText(text, copied) {
  if (navigator.share && window.isSecureContext) { try { await navigator.share({ text }); return; } catch (e) { if (e && e.name === "AbortError") return; } }
  const ok = await copied(); const box = $("#ivsend"); const kakao = /Android/i.test(navigator.userAgent) ? "intent://launch#Intent;scheme=kakaotalk;package=com.kakao.talk;end" : "kakaotalk://launch";
  const sms = (IOS ? "sms:&body=" : "sms:?body=") + encodeURIComponent(text);
  if (box) box.innerHTML = `<div class="sendbox"><p>${ok ? "문구를 복사했다. 카톡을 열어 보낼 대화방에 <b>붙여 넣기</b> 하자." : "위 문구를 길게 눌러 복사한 뒤 카톡 대화방에 붙여 넣자."}</p><div class="chips"><a class="btn pri sm" href="${kakao}">카카오톡 열기</a><a class="btn sm" href="${esc(sms)}">문자로 보내기</a></div></div>`;
  else toast(ok ? "복사했다. 카톡 대화방에 붙여 넣자" : "복사가 막혔다"); }
function offline() { $("#sync").textContent = "보기 전용"; banner("로그인한 상태로 열어야 술·재료·후기 기록이 저장된다. 지금은 기본 데이터만 볼 수 있다."); render(); }
function banner(t) { const b = $("#banner"); b.textContent = t; b.style.display = "block"; }
load();
}
