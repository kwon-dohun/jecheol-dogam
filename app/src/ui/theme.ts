// 디자인 토큰 (docs/DESIGN.md 2~3장). 본문은 시스템 글꼴(Android = Noto Sans CJK), 제목·숫자만 글꼴을 싣는다.
export const C = {
  cream: "#fff8ec",
  surface: "#ffffff",
  line: "#ede4d3",
  lineSoft: "#f1e9da",
  dash: "#d3c6af",
  green: "#0e5236",
  greenOn: "#cfe3d6",
  ink: "#1c1b17",
  muted: "#5f5a4e",
  faint: "#8a8070",
  yellow: "#ffe68a",
  success: "#2ba35b",
  alert: "#e8553e",
  sky: "#cde8fa",
  butter: "#fff1c2",
  sage: "#e3efe6",
  peach: "#ffd2b0",
  gold: "#d9a43a",
  goldBg: "#fff6dd",
};

export const F = { title: "BagelFatOne_400Regular", num: "SpaceGrotesk_700Bold" };

export const holo = require("../../assets/ui/holo.png");
export const mascot = {
  base: require("../../assets/ui/mascot_base.png"),
  spring: require("../../assets/ui/mascot_spring.png"),
  summer: require("../../assets/ui/mascot_summer.png"),
  autumn: require("../../assets/ui/mascot_autumn.png"),
  winter: require("../../assets/ui/mascot_winter.png"),
};
export const seasonOf = (m: number) =>
  m <= 2 || m === 12 ? "winter" : m <= 5 ? "spring" : m <= 8 ? "summer" : "autumn";
