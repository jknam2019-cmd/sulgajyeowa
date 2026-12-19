// ───────── 술 가져와! · Firebase 설정 ─────────
// Firebase 콘솔 → 프로젝트 설정 → 내 앱(웹)의 firebaseConfig 값. 공개돼도 괜찮다(실제 보호는 보안 규칙이 한다).
window.HB_FIREBASE = {
  apiKey: "AIzaSyA6srzaI_slD__6wVeil3kH-9iR6Y2flXo",
  authDomain: "test-aa415.firebaseapp.com",
  projectId: "test-aa415",
  storageBucket: "test-aa415.firebasestorage.app",
  messagingSenderId: "757118074442",
  appId: "1:757118074442:web:ed90a60d89b9cf3cf870b3",

  // 사진 올리기: Blaze 요금제로 바꾸고 Storage를 만든 뒤 true로 바꾼다
  useStorage: true,

  // 노래 검색(YouTube Data API) 키: Cloud Shell로 만들고 사이트 주소에서만 쓰이게 묶어 둔다. 비우면 링크 붙여 넣기만 된다
  ytKey: "AIzaSyCdy-Ucy8CrQhepCHDi1Xiq0_I55BqLucE",

  // App Check용 reCAPTCHA Enterprise 사이트 키(공개돼도 되는 값). 비우면 App Check 없이 동작
  appCheckKey: "6LcvtEsuAAAAACDLuEmzoxT2BN1psi8dPdBr1R55",

  // 휴대폰 알림(웹 푸시) 공개 키: Firebase 콘솔 → 프로젝트 설정 → 클라우드 메시징 → 웹 푸시 인증서
  vapidKey: "BMCiGGRfhRy4GajpyfqIFIYf9YKRrIMK_E9a7PiaWgzJPCeEz8s0nev9uXyS4Qwwgja2yx6GvwrGP5OZnFPIzqE",

  // 내 컴퓨터에서 에뮬레이터로 시험할 때만 true
  emulator: false
};
