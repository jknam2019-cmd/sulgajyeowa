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
  useStorage: false,

  // 내 컴퓨터에서 에뮬레이터로 시험할 때만 true
  emulator: false
};
