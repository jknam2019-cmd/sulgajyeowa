// 술 가져와! · 휴대폰 알림 서버 (Firebase Cloud Functions, 2세대)
// 계획(sessions)과 참석(rsvps)이 바뀌면 받을 사람을 골라 FCM으로 알림을 보낸다.
// 사이트 안 🔔 알림(app.js notesOf)과 같은 기준이다.
const { onDocumentWritten } = require("firebase-functions/v2/firestore");
const { setGlobalOptions } = require("firebase-functions/v2");
const { initializeApp } = require("firebase-admin/app");
const { getFirestore, FieldValue } = require("firebase-admin/firestore");
const { getMessaging } = require("firebase-admin/messaging");

initializeApp();
const db = getFirestore(), fcm = getMessaging();
// Firestore가 서울(asia-northeast3)에 있으므로 같은 곳에서 돈다
setGlobalOptions({ region: "asia-northeast3", maxInstances: 2, memory: "256MiB" });

const SITE = "https://jknam2019-cmd.github.io/sulgajyeowa/";
const TITLE = "술 가져와!";
const todayKST = () => new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
const jo = (w, a, b) => { const m = String(w).match(/[가-힣](?=[^가-힣]*$)/); return m && (m[0].charCodeAt(0) - 0xac00) % 28 ? a : b; };   // 받침 따라 을/를, 은/는
const dt = s => (s.date || "").slice(5).replace("-", "/");

// 관리자 = _config/admins 의 로그인 계정 → _dev 로 묶인 사람(없으면 계정 그대로)
async function adminMids() {
  const a = await db.doc("_config/admins").get(), uids = (a.exists && a.data().uids) || [], out = new Set();
  for (const u of uids) { const d = await db.doc("_dev/" + u).get(); out.add(d.exists && d.data().mid ? d.data().mid : u); }
  return [...out];
}
async function nameOf(mid) { if (!mid) return "누군가"; const m = await db.doc("members/" + mid).get(); return (m.exists && m.data().name) || "누군가"; }
const kindOf = (s, admins) => s.kind || (admins.includes(s.by) ? "host" : "ask");
const titleOf = (s, kd) => (s.title ? `'${s.title}'` : kd === "ask" ? "'술 가져와!'" : "'이리 오시오!'");

// mids에게 보내기. 기기별 토큰은 members/{mid}.push.{기기}.t
async function send(mids, body, tag) {
  mids = [...new Set(mids)].filter(Boolean); if (!mids.length) return 0;
  const targets = [];
  for (const mid of mids) { const m = await db.doc("members/" + mid).get(); const p = (m.exists && m.data().push) || {};
    for (const [dev, v] of Object.entries(p)) if (v && v.t) targets.push({ mid, dev, t: v.t }); }
  if (!targets.length) return 0;
  const res = await fcm.sendEachForMulticast({
    tokens: targets.map(x => x.t),
    data: { title: TITLE, body, url: SITE + "#tasting", tag: tag || "" },
    webpush: { headers: { Urgency: "high", TTL: "86400" } }
  });
  // 더 이상 쓰지 않는 기기 토큰은 지운다
  const dead = res.responses.map((r, i) => (!r.success && /registration-token-not-registered|invalid-registration-token/.test((r.error && r.error.code) || "") ? targets[i] : null)).filter(Boolean);
  await Promise.all(dead.map(x => db.doc("members/" + x.mid).update({ ["push." + x.dev]: FieldValue.delete() }).catch(() => {})));
  return res.successCount;
}

// 계획: 새로 올라옴 / 관리자 답
exports.onSession = onDocumentWritten("sessions/{sid}", async ev => {
  const b = ev.data.before.exists ? ev.data.before.data() : null, s = ev.data.after.exists ? ev.data.after.data() : null;
  if (!s) return;
  const sid = ev.params.sid, admins = await adminMids(), kd = kindOf(s, admins), tl = titleOf(s, kd);
  if (!b && s.by && !(s.date && s.date < todayKST())) {
    const who = await nameOf(s.by);
    if (kd === "ask") await send(admins.filter(m => m !== s.by), `${who} 님이 ${dt(s)} ${tl} 계획을 올렸어요${s.priv ? " (비공개)" : ""}`, "s-" + sid);
    else if (!s.priv) { const all = (await db.collection("members").get()).docs.map(d => d.id);
      await send(all.filter(m => m !== s.by), `${who} 님이 ${dt(s)} ${tl}${jo(tl, "을", "를")} 열었어요`, "s-" + sid); }
  }
  const r = s.reply, br = b && b.reply;
  if (kd === "ask" && s.by && r && r.ts && (!br || br.ts !== r.ts))
    await send([s.by], r.st === "ok" ? `${dt(s)} ${tl}에 '예! 갑니다요!' 답이 왔어요` : `${dt(s)} ${tl}${jo(tl, "은", "는")} '이 날은 안되겄슈...'래요${r.why ? " — " + r.why : ""}`, "r-" + sid);
});

// 참석: 나도 갈래! 요청 / 승인·거절 / 이리 오시오! 참석 답
exports.onRsvp = onDocumentWritten("rsvps/{rid}", async ev => {
  const b = ev.data.before.exists ? ev.data.before.data() : null, r = ev.data.after.exists ? ev.data.after.data() : null;
  if (!r || !r.sid || (b && b.go === r.go)) return;            // 참석 상태가 바뀔 때만
  const sd = await db.doc("sessions/" + r.sid).get(); if (!sd.exists) return;
  const s = sd.data(), admins = await adminMids(), kd = kindOf(s, admins), tl = titleOf(s, kd), tag = "j-" + r.sid + "-" + r.by;
  if (kd === "ask") {
    if (r.go === "want" && s.by && s.by !== r.by) await send([s.by], `${await nameOf(r.by)} 님이 ${dt(s)} ${tl}에 '나도 갈래!'를 보냈어요`, tag);
    else if ((r.go === "yes" || r.go === "deny") && r.dec && r.dec !== r.by)
      await send([r.by], r.go === "yes" ? `${await nameOf(s.by)} 님이 ${dt(s)} ${tl}에 함께 가재요!` : `${await nameOf(s.by)} 님: ${dt(s)} ${tl}${jo(tl, "은", "는")} 이번엔 어렵대요`, tag);
  } else if (r.go === "yes" || r.go === "no") {
    await send(admins.filter(m => m !== r.by), `${await nameOf(r.by)} 님: ${dt(s)} ${tl} ${r.go === "yes" ? "갈게요!" : "이번엔 못 가요"}`, tag);
  }
});
