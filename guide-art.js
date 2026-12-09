// ───────── 주류 설명 그림 (SVG) ─────────
// 위스키 만드는 단계, 라벨 읽기, 스카치 분류표, 맛 지도. 실사 사진이 없을 때 보이는 기술 일러스트
const GART = (() => {
  const T = (x, y, s, o = {}) => `<text x="${x}" y="${y}" font-size="${o.fs || 12}" fill="${o.c || "#b9bec7"}" text-anchor="${o.a || "start"}" font-weight="${o.w || 500}" font-family="inherit">${s}</text>`;
  const L = (x1, y1, x2, y2, c = "#62666d", d = "") => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${c}" stroke-width="1" ${d ? `stroke-dasharray="${d}"` : ""}/>`;
  const AR = (x1, y1, x2, y2, c = "#8a8f98") => `<path d="M${x1} ${y1} L${x2} ${y2}" stroke="${c}" stroke-width="1.6" fill="none" marker-end="url(#ah)"/>`;
  const DEF = `<defs>
    <marker id="ah" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0 L10 5 L0 10z" fill="#8a8f98"/></marker>
    <linearGradient id="cu" x1="0" x2="1"><stop offset="0" stop-color="#7a3f1c"/><stop offset=".35" stop-color="#e09a5f"/><stop offset=".55" stop-color="#c2703a"/><stop offset="1" stop-color="#5e2e12"/></linearGradient>
    <linearGradient id="oak" x1="0" x2="1"><stop offset="0" stop-color="#4a2c16"/><stop offset=".45" stop-color="#9a6a3d"/><stop offset="1" stop-color="#3f2412"/></linearGradient>
    <linearGradient id="steel" x1="0" x2="1"><stop offset="0" stop-color="#3a3d42"/><stop offset=".45" stop-color="#9aa1aa"/><stop offset="1" stop-color="#2f3236"/></linearGradient>
    <linearGradient id="liq" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e8b04f"/><stop offset="1" stop-color="#9c5a14"/></linearGradient>
    <linearGradient id="fire" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#ff6a1a"/><stop offset="1" stop-color="#ffd27a" stop-opacity=".2"/></linearGradient>
    <radialGradient id="glow" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#ffcf8a" stop-opacity=".35"/><stop offset="1" stop-color="#ffcf8a" stop-opacity="0"/></radialGradient>
  </defs>`;
  const wrap = (body, vb = "0 0 480 300", label = "") => `<svg viewBox="${vb}" role="img" aria-label="${label}" xmlns="http://www.w3.org/2000/svg">${DEF}<rect width="100%" height="100%" fill="#101113"/>${body}</svg>`;
  // 보리 낟알 (싹 길이 g: 0~1)
  const grain = (x, y, g, r = 0) => `<g transform="translate(${x} ${y}) rotate(${r})"><ellipse rx="9" ry="18" fill="#d9b45f" stroke="#8a6a26"/><path d="M0 -17 C3 -6 3 6 0 17" stroke="#a37f33" fill="none"/>
    ${g > 0 ? `<path d="M2 -16 C6 ${-16 - 18 * g} ${10 - 6 * g} ${-24 - 22 * g} ${4 + 8 * g} ${-28 - 26 * g}" stroke="#9fcf5a" stroke-width="2.4" fill="none" stroke-linecap="round"/>` : ""}
    ${g > .3 ? `<path d="M-2 16 c-6 8 -12 10 -16 18 M0 17 c0 8 2 14 -2 22 M2 16 c6 6 10 12 16 14" stroke="#efe3c4" stroke-width="1.4" fill="none" stroke-linecap="round"/>` : ""}</g>`;
  const A = {};
  A.malt = () => wrap(`
    <rect x="0" y="232" width="480" height="68" fill="#17181a"/>
    ${T(24, 34, "① 침맥 Steeping", { c: "#e6e8eb", w: 600 })}${T(24, 52, "물에 2~3일, 수분 약 45%", { fs: 11 })}
    <rect x="30" y="80" width="96" height="120" rx="6" fill="#16314a" opacity=".75"/><path d="M30 104 q24 -8 48 0 t48 0 v96 h-96z" fill="#1f4f78" opacity=".8"/>
    ${grain(58, 150, 0, -12)}${grain(84, 168, 0, 18)}${grain(102, 138, 0, -4)}
    ${AR(140, 150, 168, 150)}
    ${T(178, 34, "② 발아 Germination", { c: "#e6e8eb", w: 600 })}${T(178, 52, "몰팅 플로어에서 5~7일", { fs: 11 })}
    <rect x="170" y="196" width="130" height="10" fill="#3a3027"/>${grain(196, 172, .9, -18)}${grain(232, 176, .7, 12)}${grain(268, 170, 1, -6)}
    ${T(235, 230, "싹(어린잎)이 낟알 길이의 약 2/3", { fs: 10.5, a: "middle", c: "#8a8f98" })}
    ${AR(306, 150, 330, 150)}
    ${T(338, 34, "③ 건조 Kilning", { c: "#e6e8eb", w: 600 })}${T(338, 52, "수분 4~5%까지 말려", { fs: 11 })}${T(338, 67, "발아를 멈춘다", { fs: 11 })}
    <path d="M360 232 V140 H460 V232z" fill="#2a2420" stroke="#4a3d33"/><path d="M352 142 L380 96 H440 L468 142z" fill="#3b2f27"/><path d="M392 96 L398 70 H422 L428 96z" fill="#4a3a2f"/>
    <path d="M404 70 c-8 -14 10 -18 2 -32 M416 70 c10 -12 -6 -20 4 -36" stroke="#9aa1aa" stroke-opacity=".55" stroke-width="5" fill="none" stroke-linecap="round"/>
    <rect x="372" y="182" width="76" height="40" fill="#120d0a"/><path d="M380 222 q8 -26 16 0 q8 -20 16 0 q8 -28 16 0 q6 -16 12 0z" fill="url(#fire)"/>
    <rect x="378" y="214" width="16" height="8" fill="#3a2a1c"/><rect x="398" y="216" width="18" height="6" fill="#3a2a1c"/><rect x="420" y="214" width="16" height="8" fill="#3a2a1c"/>
    ${L(446, 218, 466, 258)}${T(472, 272, "피트(이탄)를 태우면", { fs: 10.5, a: "end", c: "#e2b23a" })}${T(472, 288, "훈연 향(페놀)이 밴다", { fs: 10.5, a: "end", c: "#e2b23a" })}`, "0 0 480 300", "몰팅: 침맥, 발아, 건조");
  A.mash = () => wrap(`
    ${T(24, 32, "분쇄 Milling → 당화 Mashing", { c: "#e6e8eb", w: 600 })}
    <path d="M60 50 h70 l-20 40 h-30z" fill="#2c2e33" stroke="#4a4d54"/>${T(95, 72, "그리스트", { fs: 10.5, a: "middle" })}
    ${T(30, 112, "껍질 20 : 거친 가루 70 : 고운 가루 10", { fs: 10.5, c: "#8a8f98" })}
    ${AR(95, 92, 150, 150)}
    <path d="M150 140 Q240 104 330 140 V236 Q240 250 150 236z" fill="url(#steel)" stroke="#5c6067"/>
    <path d="M150 140 Q240 104 330 140" fill="none" stroke="#c9cdd3" stroke-width="2"/>
    <rect x="158" y="176" width="164" height="52" fill="#6a4c22"/><rect x="158" y="160" width="164" height="18" fill="#9b7337" opacity=".85"/>
    ${[0, 1, 2, 3, 4, 5, 6, 7, 8].map(i => `<rect x="${164 + i * 18}" y="227" width="10" height="3" fill="#2a2a2a"/>`).join("")}
    <path d="M240 120 V200 M200 196 h80 M206 188 v16 M228 188 v16 M252 188 v16 M274 188 v16" stroke="#d8dce1" stroke-width="2.5"/>
    ${T(240, 270, "매시 툰: 갈퀴가 돌며 섞고, 거름판(가짜 바닥)으로 거른다", { fs: 10.5, a: "middle", c: "#8a8f98" })}
    ${AR(392, 92, 334, 150, "#5ea8ff")}${T(336, 46, "더운물 3번", { c: "#5ea8ff", w: 600 })}
    ${T(336, 64, "1차 약 64℃ · 2차 약 80℃", { fs: 11 })}${T(336, 80, "3차 90℃+ → 다음 당화로", { fs: 11 })}
    ${AR(330, 226, 410, 226, "#e2b23a")}<rect x="410" y="196" width="50" height="46" rx="4" fill="#3a2a12" stroke="#6a4f22"/><rect x="412" y="210" width="46" height="30" fill="url(#liq)" opacity=".85"/>
    ${T(435, 262, "워트(단물)", { fs: 11, a: "middle", c: "#e2b23a", w: 600 })}${T(435, 278, "맑을수록 과일향", { fs: 10, a: "middle", c: "#8a8f98" })}`, "0 0 480 300", "당화: 매시 툰");
  A.ferment = () => wrap(`
    ${T(24, 32, "발효 Fermentation", { c: "#e6e8eb", w: 600 })}${T(24, 50, "워시백에 워트와 효모를 넣는다", { fs: 11 })}
    <path d="M150 70 h180 l-10 190 h-160z" fill="url(#oak)" stroke="#2a1a0e"/>
    ${[0, 1, 2, 3, 4, 5, 6, 7].map(i => `<line x1="${170 + i * 20}" y1="72" x2="${172 + i * 18.4}" y2="258" stroke="#2a180c" stroke-opacity=".6"/>`).join("")}
    ${[92, 150, 210, 246].map(y => `<rect x="${146 + (y - 70) * .053}" y="${y}" width="${188 - (y - 70) * .106}" height="7" fill="url(#steel)"/>`).join("")}
    <ellipse cx="240" cy="70" rx="90" ry="12" fill="#efe3c4"/><ellipse cx="240" cy="70" rx="90" ry="12" fill="none" stroke="#c9b98f"/>
    ${[[200, 66, 5], [226, 72, 4], [250, 64, 6], [276, 70, 4], [292, 66, 3], [214, 60, 3]].map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#fff8e6" stroke="#c9b98f"/>`).join("")}
    <path d="M240 20 V58 M214 52 h52" stroke="#9aa1aa" stroke-width="3"/>${T(272, 24, "스위처: 거품을 깨는 날개", { fs: 10.5, c: "#8a8f98" })}
    ${T(342, 116, "오리건 소나무·낙엽송", { fs: 11 })}${T(342, 132, "또는 스테인리스", { fs: 11 })}
    ${T(342, 176, "48~100시간 이상", { fs: 11, c: "#e2b23a", w: 600 })}${T(342, 192, "길수록 과일·꽃 향", { fs: 10.5 })}
    ${T(24, 160, "효모가 당 → 알코올", { fs: 11 })}${T(24, 176, "+ 이산화탄소", { fs: 11 })}${AR(110, 168, 148, 168)}
    ${T(240, 288, "결과물 '워시' 도수 7~9% — 홉 없는 맥주", { fs: 11.5, a: "middle", c: "#e6e8eb", w: 600 })}`, "0 0 480 300", "발효: 워시백");
  const pot = (x, s, lab) => { const w = 70 * s, h = 92 * s;
    return `<ellipse cx="${x}" cy="${236 - h * .35}" rx="${w}" ry="${h * .42}" fill="url(#cu)"/><path d="M${x - w * .32} ${236 - h * .7} Q${x} ${236 - h * 1.05} ${x + w * .32} ${236 - h * .7}z" fill="url(#cu)"/>
      <path d="M${x - 9 * s} ${236 - h * .92} V${100 - 30 * (s - 1)} Q${x - 9 * s} ${84 - 30 * (s - 1)} ${x + 8} ${80 - 30 * (s - 1)}" stroke="url(#cu)" stroke-width="${13 * s}" fill="none"/>
      <rect x="${x - w}" y="234" width="${w * 2}" height="10" fill="#2a2a2a"/>${T(x, 272, lab, { fs: 11.5, a: "middle", c: "#e6e8eb", w: 600 })}`; };
  A.still = () => wrap(`
    <rect x="0" y="244" width="480" height="56" fill="#151618"/><rect x="0" y="0" width="480" height="300" fill="url(#glow)" opacity=".5"/>
    ${T(24, 30, "증류 Distillation — 구리 단식 증류기 2회", { c: "#e6e8eb", w: 600 })}
    ${pot(92, 1.15, "1차 워시 스틸")}
    <path d="M100 52 L200 66" stroke="url(#cu)" stroke-width="9" stroke-linecap="round"/>${T(150, 50, "라인 암", { fs: 10, a: "middle", c: "#8a8f98" })}
    <rect x="196" y="60" width="26" height="110" rx="5" fill="url(#steel)"/>${T(209, 186, "응축기", { fs: 10, a: "middle", c: "#8a8f98" })}
    ${pot(296, .95, "2차 스피릿 스틸")}
    <path d="M302 82 L380 92" stroke="url(#cu)" stroke-width="8" stroke-linecap="round"/><rect x="376" y="86" width="24" height="96" rx="5" fill="url(#steel)"/>
    <rect x="406" y="150" width="62" height="56" rx="4" fill="#c9a64a" stroke="#7a6326"/><rect x="414" y="160" width="46" height="30" fill="#e8f1f8" opacity=".85"/>${T(437, 222, "스피릿 세이프", { fs: 10.5, a: "middle" })}
    ${AR(222, 160, 240, 196)}${T(160, 210, "로 와인 약 20~25%", { fs: 11, c: "#e2b23a", w: 600 })}
    ${T(424, 112, "초류·본류·후류", { fs: 11, a: "middle", c: "#e2b23a", w: 600 })}${T(424, 128, "본류만 통으로", { fs: 10.5, a: "middle" })}${T(420, 290, "뉴메이크 약 68~72%", { fs: 11, a: "middle", c: "#e6e8eb", w: 600 })}`, "0 0 480 300", "증류: 워시 스틸과 스피릿 스틸");
  const cask = (x, y, r) => `<g transform="translate(${x} ${y})"><ellipse rx="${r}" ry="${r}" fill="url(#oak)" stroke="#24150a"/><ellipse rx="${r * .72}" ry="${r * .72}" fill="#5a3a1e" stroke="#2a1a0e"/>
    <circle r="${r}" fill="none" stroke="#2c2f33" stroke-width="${r * .09}"/><circle r="${r * .2}" fill="#3a2414"/></g>`;
  A.cask = () => wrap(`
    ${T(24, 30, "숙성 Maturation — 오크통에서 최소 3년", { c: "#e6e8eb", w: 600 })}
    <rect x="18" y="52" width="218" height="216" fill="#16130f" stroke="#2b241d"/>
    ${[0, 1, 2].map(row => [0, 1, 2, 3].map(i => cask(48 + i * 52 + (row % 2) * 0, 240 - row * 56, 25)).join("")).join("")}
    ${T(127, 288, "더니지 창고: 흙바닥에 3단으로", { fs: 10.5, a: "middle", c: "#8a8f98" })}
    <g transform="translate(360 162)"><path d="M-80 -70 Q0 -90 80 -70 Q96 0 80 70 Q0 90 -80 70 Q-96 0 -80 -70z" fill="url(#oak)" stroke="#24150a"/>
      <path d="M-70 -60 Q0 -78 70 -60 Q84 0 70 60 Q0 78 -70 60 Q-84 0 -70 -60z" fill="#120b06"/>
      <path d="M-62 -10 Q0 -24 62 -10 Q70 30 62 52 Q0 68 -62 52 Q-70 30 -62 -10z" fill="url(#liq)" opacity=".9"/>
      ${[-58, 58].map(x => `<rect x="${x - 4}" y="-78" width="8" height="156" fill="#2c2f33" transform="rotate(${x < 0 ? 4 : -4} ${x} 0)"/>`).join("")}
      <path d="M-20 -86 c-6 -16 8 -20 0 -36 M8 -88 c8 -14 -6 -22 4 -40" stroke="#c9d6e6" stroke-opacity=".45" stroke-width="4" fill="none" stroke-linecap="round"/></g>
    ${T(360, 48, "천사의 몫: 해마다 약 2% 증발", { fs: 11, a: "middle", c: "#e2b23a", w: 600 })}
    ${L(300, 120, 266, 102)}${T(262, 98, "통 안쪽을 그을린 숯층", { fs: 10.5, a: "end" })}
    ${T(360, 262, "배럴 200L · 혹스헤드 250L", { fs: 10.5, a: "middle" })}${T(360, 276, "벗·펀천 약 500L", { fs: 10.5, a: "middle" })}${T(360, 290, "작을수록 빨리 익는다", { fs: 10.5, a: "middle", c: "#8a8f98" })}`, "0 0 480 300", "숙성: 오크통과 창고");
  A.bottle = () => wrap(`
    ${T(24, 30, "섞기·병입 Vatting & Bottling", { c: "#e6e8eb", w: 600 })}
    ${[0, 1, 2].map(i => cask(56, 90 + i * 64, 26)).join("")}${T(56, 288, "고른 통들", { fs: 10.5, a: "middle", c: "#8a8f98" })}
    ${AR(90, 154, 140, 154)}
    <path d="M146 96 h110 v150 h-110z" fill="url(#steel)" stroke="#55595f"/><rect x="150" y="140" width="102" height="102" fill="url(#liq)" opacity=".85"/>${T(201, 120, "배팅 탱크", { fs: 11, a: "middle", c: "#101113", w: 600 })}
    ${T(201, 264, "몇 주~몇 달 함께 재운다(매링)", { fs: 10.5, a: "middle" })}
    <path d="M300 40 c0 12 -9 16 -9 24 a9 9 0 0 0 18 0 c0 -8 -9 -12 -9 -24z" fill="#5ea8ff"/>${T(318, 60, "물로 도수 맞추기", { fs: 11, c: "#5ea8ff", w: 600 })}
    ${AR(300, 78, 270, 120, "#5ea8ff")}${AR(260, 170, 330, 170)}
    <path d="M378 98 h22 v26 q24 10 24 40 v92 h-70 v-92 q0 -30 24 -40z" fill="#2a1d10" stroke="#8a6a3a"/><path d="M356 170 h66 v84 h-66z" fill="url(#liq)" opacity=".9"/>
    <rect x="374" y="86" width="30" height="16" rx="3" fill="#1a1a1a"/><rect x="360" y="190" width="58" height="40" fill="#efe6d2"/>${T(389, 214, "12", { fs: 16, a: "middle", c: "#2a1d10", w: 700 })}
    ${T(389, 278, "병입 도수 40~46%", { fs: 11, a: "middle", c: "#e6e8eb", w: 600 })}${T(389, 294, "46% 미만은 흔히 냉각 여과", { fs: 10.5, a: "middle" })}`, "0 0 480 300", "섞기와 병입");
  // 스카치 5가지 분류: 원료 × 증류소 수
  A.matrix = () => { const cell = (x, y, w, h, t, s, hi) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="10" fill="${hi ? "#2a2214" : "#17181a"}" stroke="${hi ? "#b8741a" : "#2c2e33"}"/>${T(x + w / 2, y + h / 2 - 2, t, { fs: 14, a: "middle", c: "#f2efe8", w: 700 })}${T(x + w / 2, y + h / 2 + 18, s, { fs: 10.5, a: "middle" })}`;
    return wrap(`${T(196, 36, "한 증류소", { fs: 12, a: "middle", c: "#e6e8eb", w: 600 })}${T(388, 36, "여러 증류소", { fs: 12, a: "middle", c: "#e6e8eb", w: 600 })}
      ${T(18, 88, "몰트만", { fs: 12, c: "#e6e8eb", w: 600 })}${T(18, 104, "보리 맥아", { fs: 10 })}${T(18, 178, "그레인만", { fs: 12, c: "#e6e8eb", w: 600 })}${T(18, 194, "옥수수·밀 등", { fs: 10 })}${T(18, 252, "둘 다", { fs: 12, c: "#e6e8eb", w: 600 })}${T(18, 268, "몰트+그레인", { fs: 10 })}
      ${cell(116, 54, 160, 72, "싱글 몰트", "증류소의 개성 그대로", true)}${cell(296, 54, 184, 72, "블렌디드 몰트", "여러 몰트만 섞음")}
      ${cell(116, 144, 160, 72, "싱글 그레인", "가볍고 달콤")}${cell(296, 144, 184, 72, "블렌디드 그레인", "드물다")}
      ${cell(116, 228, 364, 56, "블렌디드 스카치", "몰트 + 그레인 · 판매량 대부분", true)}`, "0 0 500 300", "스카치 위스키 5가지 분류"); };
  // 스카치 산지 맛 지도 (대략적인 위치)
  A.flavor = regs => { const X = v => 60 + v * 380, Y = v => 260 - v * 220;
    return wrap(`${L(60, 150, 440, 150, "#2c2e33")}${L(250, 40, 250, 260, "#2c2e33")}
      ${T(64, 168, "섬세함", { fs: 11, c: "#8a8f98" })}${T(436, 168, "스모키함", { fs: 11, a: "end", c: "#8a8f98" })}${T(256, 50, "묵직함", { fs: 11, c: "#8a8f98" })}${T(256, 254, "가벼움", { fs: 11, c: "#8a8f98" })}
      ${regs.map(([n, x, y, r, c]) => `<circle cx="${X(x)}" cy="${Y(y)}" r="${r}" fill="${c}" fill-opacity=".22" stroke="${c}" stroke-opacity=".8"/>${T(X(x), Y(y) + 4, n, { fs: 12, a: "middle", c: "#f2efe8", w: 700 })}`).join("")}`, "0 0 480 290", "스카치 산지 맛 지도"); };
  // 라벨 읽기: 가상의 증류소 라벨에 번호를 붙인다
  A.label = () => { const n = (x, y, k) => `<circle cx="${x}" cy="${y}" r="10" fill="#5e6ad2"/>${T(x, y + 4, k, { fs: 11, a: "middle", c: "#fff", w: 700 })}`;
    return wrap(`<rect width="480" height="340" fill="#101113"/>
      <path d="M150 20 h180 a8 8 0 0 1 8 8 v284 a8 8 0 0 1 -8 8 h-180 a8 8 0 0 1 -8 -8 v-284 a8 8 0 0 1 8 -8z" fill="#efe6d2"/>
      <rect x="156" y="26" width="168" height="288" fill="none" stroke="#b28a3a" stroke-width="1.5"/>
      ${T(240, 62, "GLEN NOTE", { fs: 24, a: "middle", c: "#2a1d10", w: 800 })}${T(240, 80, "SPEYSIDE", { fs: 10.5, a: "middle", c: "#7a5a26", w: 700 })}
      ${T(240, 108, "SINGLE MALT", { fs: 13, a: "middle", c: "#2a1d10", w: 700 })}${T(240, 124, "SCOTCH WHISKY", { fs: 11, a: "middle", c: "#2a1d10", w: 600 })}
      ${T(240, 168, "12", { fs: 40, a: "middle", c: "#7a1f1f", w: 800 })}${T(240, 186, "YEARS OLD", { fs: 11, a: "middle", c: "#7a1f1f", w: 700 })}
      ${T(240, 214, "Matured in Oloroso", { fs: 10.5, a: "middle", c: "#2a1d10" })}${T(240, 228, "Sherry Casks", { fs: 10.5, a: "middle", c: "#2a1d10" })}
      ${T(240, 254, "Non Chill-Filtered · Natural Colour", { fs: 9.5, a: "middle", c: "#5a4a2a" })}
      ${T(240, 276, "Cask No. 1234 · Bottle 211 of 600", { fs: 9, a: "middle", c: "#5a4a2a" })}${T(240, 292, "Distilled 2012 · Bottled 2024", { fs: 9, a: "middle", c: "#5a4a2a" })}
      ${T(176, 308, "700ml", { fs: 10, c: "#2a1d10", w: 700 })}${T(304, 308, "46% vol", { fs: 10, a: "end", c: "#2a1d10", w: 700 })}
      ${n(126, 56, 1)}${L(136, 56, 160, 56, "#5e6ad2")}${n(126, 80, 2)}${L(136, 80, 206, 80, "#5e6ad2")}${n(354, 114, 3)}${L(344, 114, 312, 114, "#5e6ad2")}
      ${n(354, 168, 4)}${L(344, 168, 268, 162, "#5e6ad2")}${n(126, 220, 5)}${L(136, 220, 176, 220, "#5e6ad2")}${n(354, 254, 6)}${L(344, 254, 330, 254, "#5e6ad2")}
      ${n(126, 284, 7)}${L(136, 284, 160, 284, "#5e6ad2")}${n(354, 308, 8)}${L(344, 308, 308, 306, "#5e6ad2")}
      ${T(470, 334, "가상의 라벨", { fs: 10, a: "end", c: "#62666d" })}`, "0 0 480 340", "위스키 라벨 읽는 법"); };
  // 대표 위스키: 사진이 없을 때 쓰는 병 그림 (이름이 적힌 라벨)
  A.icon = (name, col, shape) => { const glass = `<linearGradient id="gb${shape}" x1="0" x2="1"><stop offset="0" stop-color="#6a3a10"/><stop offset=".3" stop-color="#d89a4a"/><stop offset=".6" stop-color="#b8742a"/><stop offset="1" stop-color="#5a300c"/></linearGradient>`;
    const body = shape === "square" ? "M38 70 h44 v118 h-44z" : shape === "round" ? "M54 50 v18 q-26 14 -26 46 v74 h64 v-74 q0 -32 -26 -46 v-18z" : shape === "tri" ? "M54 44 v26 l-22 118 h56 l-22 -118 v-26z" : "M53 40 v34 q-17 8 -17 26 v88 h48 v-88 q0 -18 -17 -26 v-34z";
    const words = String(name).split(" "), l1 = words.slice(0, Math.ceil(words.length / 2)).join(" "), l2 = words.slice(Math.ceil(words.length / 2)).join(" ");
    return `<svg viewBox="0 0 120 200" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${name}"><defs>${glass}</defs>
      <ellipse cx="60" cy="190" rx="34" ry="5" fill="#000" opacity=".45"/><path d="${body}" fill="url(#gb${shape})"/><path d="${body}" fill="none" stroke="#fff" stroke-opacity=".12"/>
      <rect x="${shape === "square" ? 50 : 51}" y="${shape === "square" ? 52 : 26}" width="${shape === "square" ? 20 : 18}" height="${shape === "square" ? 20 : 16}" rx="2" fill="#1a1a1a"/>
      <rect x="36" y="118" width="48" height="42" rx="3" fill="${col}" stroke="#e8d9b0" stroke-opacity=".6"/>
      <text x="60" y="136" font-size="7.5" fill="#f4ecd8" text-anchor="middle" font-weight="700" font-family="inherit">${l1}</text><text x="60" y="147" font-size="7.5" fill="#f4ecd8" text-anchor="middle" font-weight="700" font-family="inherit">${l2}</text>
      <rect x="40" y="76" width="3" height="96" rx="1.5" fill="#fff" opacity=".18"/></svg>`; };
  return A;
})();
