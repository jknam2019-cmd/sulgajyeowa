// 술 가져와! · 휴대폰 알림 받는 일꾼(서비스 워커)
// 서버(setup/functions)가 FCM으로 data 메시지 {title, body, url, tag}를 보내면 알림창에 띄우고, 누르면 사이트를 연다.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", e => e.waitUntil(self.clients.claim()));
self.addEventListener("push", e => {
  let p = {}; try { p = e.data ? e.data.json() : {}; } catch { p = { body: e.data ? e.data.text() : "" }; }
  const d = p.data || p.notification || p || {};
  e.waitUntil(self.registration.showNotification(d.title || "술 가져와!", {
    body: d.body || "새 소식이 있어요", icon: "img/icon-192.png", badge: "img/badge-96.png",
    tag: d.tag || undefined, renotify: !!d.tag, data: { url: d.url || "./#tasting" }
  }));
});
self.addEventListener("notificationclick", e => {
  e.notification.close();
  const url = new URL((e.notification.data && e.notification.data.url) || "./", self.registration.scope).href;
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(ws => {
    for (const w of ws) if (w.url.startsWith(self.registration.scope)) { w.focus(); return "navigate" in w ? w.navigate(url) : undefined; }
    return self.clients.openWindow(url);
  }));
});
