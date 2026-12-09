// ───────── 술 가져와! · Firebase 연결부 ─────────
// 앱(app.js)은 Claude 안에서 window.claude.use("db" | "user" | "assets")로 저장소·사용자·사진을 쓴다.
// 이 파일은 같은 모양의 창구를 Firebase(Firestore · 로그인 · Storage)로 만들어 주고,
// 설치형 기능(초대 링크, 다른 기기 추가 링크, 백업·가져오기)도 함께 채운다. app.js보다 먼저 불러야 한다.
//
// 사람 구분
//  · 손님: 처음 열면 익명 로그인(기기마다 하나). 초대 링크(#join-…)로 들어오면 그 기기를 '사람'에 묶는다(_dev/{기기} → mid).
//  · 관리자: 주소 끝에 #admin 을 붙여 열고 Google로 로그인. 처음 로그인한 Google 계정이 관리자가 된다(_config/admins).
import { initializeApp } from "firebase/app";
import { getAuth, signInAnonymously, signInWithPopup, GoogleAuthProvider, signOut, connectAuthEmulator } from "firebase/auth";
import { getFirestore, connectFirestoreEmulator, collection, doc, getDoc, getDocs, setDoc, updateDoc, deleteDoc, onSnapshot, writeBatch, query, where } from "firebase/firestore";
import { getStorage, connectStorageEmulator, ref, uploadBytes, getBlob } from "firebase/storage";

const CFG = window.HB_FIREBASE || null;
const HB = (window.HB = window.HB || {});
window.__HB_LOCAL = true;                                  // app.js가 '설치형'으로 동작하게 한다(유튜브 재생 포함)

// 주소 끝 표시는 app.js가 읽기 전에 떼어 둔다
let TOKEN = null, WANT_ADMIN = false;
{ const h = location.hash, m = h.match(/^#join-([A-Za-z0-9]{12,64})$/);
  if (m) TOKEN = m[1]; if (h === "#admin") WANT_ADMIN = true;
  if (TOKEN || WANT_ADMIN) history.replaceState(null, "", location.pathname + location.search); }

const PUBLIC_COLS = ["cocktails", "bottles", "ingredients", "made", "news", "meta"];
const PRIVATE_COLS = ["sessions", "rsvps", "reviews", "members"];
const ALL_COLS = [...PUBLIC_COLS, ...PRIVATE_COLS];

// Firestore는 배열 안의 배열을 저장하지 못한다 → {__a:[…]}로 감싸 두고 읽을 때 푼다
const enc = v => Array.isArray(v) ? v.map(x => (Array.isArray(x) ? { __a: enc(x) } : enc(x)))
  : v && typeof v === "object" ? Object.fromEntries(Object.entries(v).filter(([, x]) => x !== undefined).map(([k, x]) => [k, enc(x)])) : v;
const dec = v => Array.isArray(v) ? v.map(dec)
  : v && typeof v === "object" ? (Object.keys(v).length === 1 && Array.isArray(v.__a) ? dec(v.__a) : Object.fromEntries(Object.entries(v).map(([k, x]) => [k, dec(x)]))) : v;

const rid = (n, abc) => { const a = abc || "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789", r = crypto.getRandomValues(new Uint8Array(n)); return [...r].map(x => a[x % a.length]).join(""); };
const hex32 = () => [...crypto.getRandomValues(new Uint8Array(16))].map(b => b.toString(16).padStart(2, "0")).join("");
const fail = (msg, status = 400) => Object.assign(new Error(msg), { status });

// 화면 아래 알림(앱이 뜨기 전에도 쓸 수 있게 따로 만든다)
function note(msg, ms = 9000) {
  const show = () => { let el = document.getElementById("hbnote");
    if (!el) { el = document.createElement("div"); el.id = "hbnote"; el.setAttribute("role", "status");
      el.style.cssText = "position:fixed;left:50%;bottom:18px;transform:translateX(-50%);z-index:9999;max-width:min(92vw,560px);padding:12px 16px;border-radius:12px;background:#1d1a22;color:#fff;font:15px/1.45 system-ui,sans-serif;box-shadow:0 8px 30px rgba(0,0,0,.45);border:1px solid rgba(255,255,255,.12)";
      document.body.appendChild(el); }
    el.textContent = msg; el.hidden = false; clearTimeout(note.t); note.t = setTimeout(() => (el.hidden = true), ms); };
  document.body ? show() : addEventListener("DOMContentLoaded", show); }

let app, auth, db, storage = null, uid = null, mid = null, isAdmin = false, isMember = false, google = false, bucket = "";

const ready = (async () => {
  if (!CFG || !CFG.apiKey || !CFG.projectId) { note("firebase-config.js에 Firebase 설정값을 넣어야 저장·로그인이 된다. 지금은 기본 데이터로만 본다.", 20000); return false; }
  app = initializeApp(CFG); auth = getAuth(app); db = getFirestore(app);
  if (CFG.useStorage && CFG.storageBucket) { storage = getStorage(app); bucket = CFG.storageBucket; }
  if (CFG.emulator) { const h = CFG.emulatorHost || "127.0.0.1";
    connectAuthEmulator(auth, `http://${h}:9099`, { disableWarnings: true }); connectFirestoreEmulator(db, h, 8080); if (storage) connectStorageEmulator(storage, h, 9199); }
  await auth.authStateReady();
  if (!auth.currentUser) { try { await signInAnonymously(auth); } catch (e) { note("로그인하지 못했다. Firebase 콘솔에서 '익명' 로그인을 켰는지 확인하자. (" + (e.code || e.message) + ")", 20000); return false; } }
  uid = auth.currentUser.uid; google = auth.currentUser.providerData.some(p => p.providerId === "google.com");
  // 관리자 확인 · 처음 Google로 들어온 사람을 관리자로 등록
  try { const a = await getDoc(doc(db, "_config", "admins"));
    if (a.exists()) isAdmin = (a.data().uids || []).includes(uid);
    else if (google) { await setDoc(doc(db, "_config", "admins"), { uids: [uid], ts: Date.now() }); isAdmin = true; note("이 Google 계정을 관리자로 등록했다. 반가워요, 사장님!"); }
  } catch (e) { console.warn("admins", e.code); }
  if (TOKEN) await claim(TOKEN);
  try { const d = await getDoc(doc(db, "_dev", uid)); if (d.exists()) { isMember = true; mid = d.data().mid; } } catch (e) { console.warn("dev", e.code); }
  if (!mid && isAdmin) mid = uid;
  if (WANT_ADMIN) adminBox();
  return true;
})();

// 초대 링크로 들어온 기기를 사람에 묶는다(한 번만 쓸 수 있다)
async function claim(tok) {
  const r = doc(db, "_inv", tok); let s;
  try { s = await getDoc(r); } catch (e) { return note("초대 링크를 확인하지 못했다 (" + e.code + ")"); }
  if (!s.exists()) return note("없거나 취소된 초대 링크다. 초대한 사람에게 새 링크를 받아 주세요.", 15000);
  const v = s.data();
  if (v.used) { if (v.by !== uid) note("이미 쓴 초대 링크다. 한 링크는 한 번만 쓸 수 있다. 초대한 사람에게 새 링크를 받아 주세요.", 15000); return; }
  if (v.exp && v.exp < Date.now()) return note("기한이 지난 초대 링크다. 초대한 사람에게 새 링크를 받아 주세요.", 15000);
  const b = writeBatch(db);
  b.set(doc(db, "_dev", uid), { mid: v.uid || uid, tok, ts: Date.now() });
  b.update(r, { used: true, by: uid, usedAt: Date.now() });
  try { await b.commit(); HB.inv = { to: v.note || "", m: v.msg || "" }; if (v.kind === "dev" || v.kind === "relogin") note("이 기기에서도 내 이름으로 들어왔다!"); }
  catch (e) { note("초대 링크로 들어오지 못했다 (" + e.code + ")", 15000); }
}

// #admin: 관리자 로그인 상자
function adminBox() {
  const show = () => { const el = document.createElement("div");
    el.style.cssText = "position:fixed;right:16px;top:16px;z-index:9999;width:min(92vw,340px);padding:16px;border-radius:14px;background:#1d1a22;color:#fff;font:15px/1.5 system-ui,sans-serif;box-shadow:0 10px 40px rgba(0,0,0,.5);border:1px solid rgba(255,255,255,.14)";
    const btn = "display:inline-block;margin:10px 8px 0 0;padding:10px 14px;border-radius:10px;border:0;font:600 15px system-ui,sans-serif;cursor:pointer";
    el.innerHTML = google
      ? `<b>${isAdmin ? "관리자로 들어와 있다" : "이 Google 계정은 관리자가 아니다"}</b><div style="opacity:.75;font-size:13px;margin-top:4px">${auth.currentUser.email || ""}</div><button data-x="out" style="${btn};background:#3a3442;color:#fff">로그아웃</button><button data-x="close" style="${btn};background:transparent;color:#bbb">닫기</button>`
      : `<b>관리자 로그인</b><div style="opacity:.75;font-size:13px;margin-top:4px">사장님 Google 계정으로 들어온다. 처음 들어온 Google 계정이 관리자가 된다.</div><button data-x="in" style="${btn};background:#7b6cff;color:#fff">Google로 로그인</button><button data-x="close" style="${btn};background:transparent;color:#bbb">닫기</button>`;
    el.onclick = async e => { const x = e.target.closest("[data-x]"); if (!x) return;
      if (x.dataset.x === "close") return el.remove();
      try { if (x.dataset.x === "in") await signInWithPopup(auth, new GoogleAuthProvider()); else await signOut(auth); location.reload(); }
      catch (err) { note("로그인하지 못했다 (" + (err.code || err.message) + "). 카카오톡 안 브라우저라면 크롬·사파리에서 열자.", 15000); } };
    document.body.appendChild(el); };
  document.body ? show() : addEventListener("DOMContentLoaded", show); }

// ── app.js가 쓰는 창구 ──
const dbApi = {
  collection: name => ({
    onSnapshot: (next, error) => onSnapshot(collection(db, name),
      s => next({ docs: s.docs.map(d => ({ id: d.id, data: () => dec(d.data()) })), metadata: s.metadata }),
      e => { if (e.code === "permission-denied" && PRIVATE_COLS.includes(name)) next({ docs: [], metadata: { fromCache: false } }); else if (error) error({ code: e.code, message: e.message }); }) }),
  doc: path => ({
    set: data => setDoc(doc(db, path), enc(data)),
    delete: async () => { await deleteDoc(doc(db, path)); const m = path.match(/^members\/(.+)$/); if (m && isAdmin) await kick(m[1]); },
    get: async () => { const s = await getDoc(doc(db, path)); return { exists: s.exists(), id: s.id, data: () => (s.exists() ? dec(s.data()) : undefined) }; } }),
};
const userApi = { id: async () => mid, canEdit: async () => isAdmin, can: async () => isMember || isAdmin, profiles: async () => ({}) };
const assetsApi = {
  upload: async (file, o) => { if (!storage) throw fail("사진 저장소(Storage)가 꺼져 있다");
    const id = hex32(), type = (o && o.type) || file.type || "image/png";
    await uploadBytes(ref(storage, "b/" + id), file, { contentType: type, cacheControl: "public, max-age=31536000, immutable" }); return { id }; } };
window.claude = { use: async cap => { const ok = await ready; if (!ok) return null;
  if (cap === "db") return dbApi;
  if (cap === "user") return isMember || isAdmin ? userApi : null;
  if (cap === "assets") return storage && (isMember || isAdmin) ? assetsApi : null;
  return null; } };

// 올린 사진 주소(app.js의 blob()이 부른다)
HB.blobUrl = id => storage ? (CFG.emulator ? `http://${CFG.emulatorHost || "127.0.0.1"}:9199` : "https://firebasestorage.googleapis.com") + `/v0/b/${bucket}/o/${encodeURIComponent("b/" + id)}?alt=media` : "/_blob/" + encodeURIComponent(id);

// ── 설치형 API: /api/invites · /api/devlink · /api/import · /api/export ──
const link = t => location.origin + location.pathname + "#join-" + t;
const needAdmin = () => { if (!isAdmin) throw fail("관리자만 할 수 있다", 403); };
async function api(path, o = {}) {
  if (!(await ready)) throw fail("Firebase에 연결되지 않았다", 503);
  const method = (o.method || "GET").toUpperCase(), body = o.body ? (typeof o.body === "string" ? JSON.parse(o.body) : o.body) : {};
  const p = path.replace(/^https?:\/\/[^/]+/, "").replace(/\?.*$/, "");
  if (p === "/api/invites" && method === "GET") { needAdmin();
    const s = await getDocs(query(collection(db, "_inv"), where("used", "==", false))), names = {};
    const list = s.docs.map(d => ({ token: d.id, ...d.data() })).filter(v => !v.exp || v.exp > Date.now()).sort((a, b) => (b.ts || 0) - (a.ts || 0));
    for (const v of list) if (v.uid && !(v.uid in names)) { try { const m = await getDoc(doc(db, "members", v.uid)); names[v.uid] = m.exists() ? m.data().name : ""; } catch { names[v.uid] = ""; } }
    return { invites: list.map(v => ({ token: v.token, url: link(v.token), note: v.note || "", msg: v.msg || "", exp: v.exp || 0, role: "guest", uid: v.uid || null, uname: v.uid ? names[v.uid] : "" })) }; }
  if (p === "/api/invites" && method === "POST") { needAdmin();
    const t = rid(24), days = Number(body.days) || 0, v = { note: String(body.note || "").slice(0, 40), msg: String(body.msg || "").slice(0, 120), exp: days ? Date.now() + days * 864e5 : 0,
      kind: body.uid ? "relogin" : "guest", uid: body.uid || null, used: false, by: null, ts: Date.now() };
    await setDoc(doc(db, "_inv", t), v); return { token: t, url: link(t) }; }
  let m = p.match(/^\/api\/invites\/([A-Za-z0-9]+)$/);
  if (m && method === "PUT") { needAdmin(); await updateDoc(doc(db, "_inv", m[1]), { note: String(body.note || "").slice(0, 40), msg: String(body.msg || "").slice(0, 120) }); return { ok: true }; }
  if (m && method === "DELETE") { needAdmin(); await deleteDoc(doc(db, "_inv", m[1])); return { ok: true }; }
  if (p === "/api/devlink" && method === "POST") { if (!mid) throw fail("먼저 초대 링크로 들어와야 한다", 403);
    const t = rid(24); await setDoc(doc(db, "_inv", t), { note: "", msg: "", exp: Date.now() + 864e5, kind: "dev", uid: mid, used: false, by: null, ts: Date.now() }); return { url: link(t) }; }
  if (p === "/api/import" && method === "POST") return importBundle(body);
  if (p === "/api/export" && method === "GET") return exportAll();
  throw fail("없는 요청: " + method + " " + p, 404);
}
HB.api = (path, o) => api(path, o);

// 사람 내보내기: 그 사람에 묶인 기기와 아직 안 쓴 링크를 모두 끊는다
async function kick(who) {
  for (const [c, f] of [["_dev", "mid"], ["_inv", "uid"]]) { const s = await getDocs(query(collection(db, c), where(f, "==", who))); for (const d of s.docs) await deleteDoc(d.ref); } }

// 가져오기: Claude판 '설치형으로 옮기기' 묶음, 또는 이 사이트의 백업 파일
async function importBundle(o) { needAdmin();
  if (!o || o.hb !== "homebar-export") throw fail("옮기기 묶음이 아니다");
  const ops = []; let nd = 0, nm = 0, na = 0, skipped = 0;
  for (const [c, list] of Object.entries(o.docs || {})) { if (!ALL_COLS.includes(c)) continue; for (const r of list || []) { if (!r || r.id == null || !r.data) continue; ops.push({ ref: doc(db, c, String(r.id)), data: enc(r.data) }); nd++; } }
  for (const [id, name] of Object.entries(o.members || {})) { if (!name) continue; ops.push({ ref: doc(db, "members", id), data: { name: String(name).slice(0, 20), upd: Date.now() }, merge: true }); nm++; }
  if (o.me && (!o.part || o.part === 1)) ops.push({ ref: doc(db, "_dev", uid), data: { mid: String(o.me), tok: "import", ts: Date.now() } });   // 관리자가 예전 이름·기록을 그대로 잇는다
  for (let i = 0; i < ops.length; i += 400) { const b = writeBatch(db); for (const x of ops.slice(i, i + 400)) x.merge ? b.set(x.ref, x.data, { merge: true }) : b.set(x.ref, x.data); await b.commit(); }
  let why = "", have = 0;
  for (const [id, a] of Object.entries(o.assets || {})) { if (!storage) { skipped++; continue; }
    try { const bin = atob(a.d), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
      await uploadBytes(ref(storage, "b/" + id), new Blob([u], { type: a.t }), { contentType: a.t, cacheControl: "public, max-age=31536000, immutable" }); na++; }
    catch (e) { if (await blobThere(id)) { have++; continue; }   // 예전에 이미 올라간 사진(덮어쓰기 금지 규칙)
      console.warn("asset", id, e); skipped++; if (!why) why = storageWhy(e); } }
  if (o.me && (!o.part || o.part === 1)) { const old = mid; mid = String(o.me);
    if (old && old !== mid) { try { await deleteDoc(doc(db, "members", old)); } catch {} } }   // 가져오기 전에 만든 관리자 이름 칸은 지운다(같은 사람)
  if (skipped) note(`사진 ${skipped}장은 옮기지 못했다${storage ? " — " + why : " (Storage가 꺼져 있다)"}. 기록은 다 옮겼다.`, 60000);
  const part = o.part || 1, parts = o.parts || 1; if (part >= parts && !skipped) setTimeout(() => location.reload(), 2500);   // 실패가 있으면 이유를 읽을 수 있게 그대로 둔다
  return { part, parts, docs: nd, assets: na + have, members: nm, failed: skipped, why }; }
// 사진이 이미 저장소에 있는지(공개 읽기)
async function blobThere(id) { try { const r = await realFetch(HB.blobUrl(id), { method: "GET", cache: "no-store" }); return r.ok; } catch { return false; } }
// 업로드 실패 이유를 사람 말로
function storageWhy(e) { const c = (e && e.code) || "", st = e && e.customData && e.customData.serverResponse || "", m = String((e && e.message) || "");
  if (c === "storage/unauthorized") return "저장소 규칙이 막았다 [storage/unauthorized]. Storage → 규칙 탭에 setup/storage.rules 내용을 붙여 넣고 게시했는지, 게시할 때 뜬 'Firestore 접근 권한'을 허용했는지 확인";
  if (c === "storage/bucket-not-found" || c === "storage/project-not-found" || /404|not ?found|does not exist/i.test(st + m)) return "사진 저장 공간(버킷)이 아직 없다 [" + (c || "404") + "]. Storage 화면에서 '시작하기'를 끝까지 눌러 버킷을 만들어야 한다";
  if (c === "storage/retry-limit-exceeded" || c === "storage/canceled") return "인터넷이 끊겼다 [" + c + "]. 와이파이에서 다시 가져오자";
  if (c === "storage/quota-exceeded") return "무료 한도/요금제 문제 [storage/quota-exceeded]. Blaze 요금제가 적용됐는지 확인";
  return "알 수 없는 오류 [" + (c || "?") + "] " + (st || m).slice(0, 160); }

// 백업: 모든 기록 + (가능하면) 사진
async function exportAll() { needAdmin();
  const docs = {}, members = {};
  for (const c of ALL_COLS) { const s = await getDocs(collection(db, c)); docs[c] = s.docs.map(d => ({ id: d.id, data: dec(d.data()) })); }
  for (const r of docs.members) if (r.data.name) members[r.id] = r.data.name;
  const assets = {}; let miss = 0;
  if (storage) { const ids = [...new Set(JSON.stringify(docs).match(/\b[0-9a-f]{32}\b/g) || [])];
    for (const id of ids) { try { const b = await getBlob(ref(storage, "b/" + id)); const d = await new Promise((r, j) => { const f = new FileReader(); f.onload = () => r(String(f.result).split(",")[1]); f.onerror = j; f.readAsDataURL(b); }); assets[id] = { t: b.type, d }; } catch { miss++; } } }
  if (miss) note(`사진 ${miss}장은 백업에 넣지 못했다(Storage CORS 설정이 필요하다 · README 참고). 기록은 모두 들어 있다.`, 15000);
  return { hb: "homebar-export", v: 1, part: 1, parts: 1, me: mid, docs, members, assets }; }

// app.js의 fetch("/api/…")와 <a href="/api/export">를 가로챈다
const realFetch = window.fetch.bind(window);
window.fetch = async (input, init) => {
  const url = typeof input === "string" ? input : input && input.url;
  if (url) { const u = new URL(url, location.href);
    if (u.origin === location.origin && u.pathname.startsWith("/api/")) {
      try { const r = await api(u.pathname, { method: (init && init.method) || "GET", body: init && init.body }); return new Response(JSON.stringify(r), { status: 200, headers: { "Content-Type": "application/json" } }); }
      catch (e) { return new Response(JSON.stringify({ error: e.message }), { status: e.status || 500, headers: { "Content-Type": "application/json" } }); } } }
  return realFetch(input, init); };
document.addEventListener("click", async e => {
  const a = e.target.closest && e.target.closest('a[href="/api/export"]'); if (!a) return; e.preventDefault();
  note("백업 파일을 만드는 중…", 60000);
  try { const r = await exportAll(), b = new Blob([JSON.stringify(r)], { type: "application/json" }), u = URL.createObjectURL(b), d = new Date(), x = document.createElement("a");
    x.href = u; x.download = `술가져와-백업-${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}.json`; document.body.appendChild(x); x.click(); x.remove(); setTimeout(() => URL.revokeObjectURL(u), 5000);
    note("백업 파일을 받았다."); } catch (err) { note("백업하지 못했다: " + err.message, 15000); } }, true);
