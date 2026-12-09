// ───────── 술 가져와! · Firebase 설정 ─────────
// Firebase 콘솔 → 톱니바퀴(프로젝트 설정) → '내 앱'의 웹 앱(</>) → 'SDK 설정 및 구성'에서
// firebaseConfig 값을 그대로 옮겨 적는다. (이 값들은 공개돼도 괜찮다. 실제 보호는 보안 규칙이 한다.)
window.HB_FIREBASE = {
  apiKey: "",
  authDomain: "",
  projectId: "",
  storageBucket: "",
  messagingSenderId: "",
  appId: "",

  // 사진 올리기: Blaze 요금제로 바꾸고 Storage를 만든 뒤 true로 바꾼다
  useStorage: false,

  // 내 컴퓨터에서 에뮬레이터로 시험할 때만 true
  emulator: false
};
