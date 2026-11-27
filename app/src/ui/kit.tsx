// 공통 부품 (DESIGN.md 4~5장): 씰, 씰 3단계 막대, 주 버튼, 하단 탭바.
import Feather from "@expo/vector-icons/Feather";
import { router, usePathname } from "expo-router";
import type { ReactNode } from "react";
import {
  Image,
  ImageBackground,
  Pressable,
  StyleSheet,
  Text,
  View,
  type ImageSourcePropType,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useSession } from "../data/session";
import { C, holo } from "./theme";

// 씰: 흰 칼선 3px + 그림자. 홀로그램이면 무지개 바탕, 금테면 금색 테두리, 빈 칸이면 점선 + 실루엣 + "?"
export function Seal(p: {
  src: ImageSourcePropType;
  size: number;
  holo?: boolean;
  gold?: boolean;
  empty?: boolean;
  tilt?: number;
}) {
  const box = { width: p.size, height: p.size, borderRadius: p.size * 0.22 };
  const img = { width: p.size * 0.7, height: p.size * 0.7 };
  if (p.empty)
    return (
      <View style={[box, s.empty]}>
        <Image source={p.src} style={[img, { tintColor: "#ded3bf" }]} />
        <Text style={s.q}>?</Text>
      </View>
    );
  const frame = [box, s.seal, p.gold && s.gold, { transform: [{ rotate: `${p.tilt ?? 0}deg` }] }];
  return p.holo ? (
    <ImageBackground source={holo} style={frame} imageStyle={{ borderRadius: box.borderRadius - 3 }}>
      <Image source={p.src} style={img} />
    </ImageBackground>
  ) : (
    <View style={frame}>
      <Image source={p.src} style={img} />
    </View>
  );
}

// 씰 3단계 막대: 일반 · 홀로그램 · 금테 (색과 함께 접근성 라벨로도 알린다)
export function SealBars({ normal, holo: h, gold }: { normal: boolean; holo: boolean; gold: boolean }) {
  const n = [normal, h, gold].filter(Boolean).length;
  return (
    <View style={s.bars} accessibilityLabel={`씰 ${n}/3 단계`}>
      <View style={[s.bar, normal && { backgroundColor: C.ink }]} />
      {h ? <Image source={holo} style={s.bar} /> : <View style={s.bar} />}
      <View style={[s.bar, gold && { backgroundColor: C.gold }]} />
    </View>
  );
}

export function Pill({
  label,
  onPress,
  disabled,
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={[s.pill, disabled && { opacity: 0.35 }]}
      accessibilityRole="button"
    >
      <Text style={s.pillText}>{label}</Text>
    </Pressable>
  );
}

export function Back({ label = "홈" }: { label?: string }) {
  return (
    <Pressable
      onPress={() => (router.canGoBack() ? router.back() : router.replace("/"))}
      style={s.back}
      hitSlop={12}
    >
      <Feather name="arrow-left" size={18} color={C.muted} />
      <Text style={{ color: C.muted, fontSize: 14 }}>{label}</Text>
    </Pressable>
  );
}

// 하단 탭 3개: 홈 · 인증(가운데, 노랑 원) · 씰 앨범
export function TabBar() {
  const path = usePathname();
  const session = useSession();
  const inset = useSafeAreaInsets().bottom;
  const go = (to: "/" | "/album" | "/record") =>
    to === "/" || session ? router.replace(to) : router.push("/login");
  const tab = (to: "/" | "/album", icon: "home" | "book-open", label: string) => {
    const on = path === to;
    return (
      <Pressable
        style={s.tab}
        onPress={() => go(to)}
        accessibilityRole="tab"
        accessibilityState={{ selected: on }}
      >
        <Feather name={icon} size={22} color={on ? C.yellow : C.greenOn} />
        <Text style={[s.tabText, on && { color: C.yellow, fontWeight: "800" }]}>{label}</Text>
      </Pressable>
    );
  };
  return (
    <View style={[s.tabbar, { paddingBottom: inset }]}>
      {tab("/", "home", "홈")}
      <Pressable
        style={s.tab}
        onPress={() => (session ? router.push("/record") : router.push("/login"))}
        accessibilityRole="button"
        accessibilityLabel="인증"
      >
        <View style={s.cam}>
          <Feather name="camera" size={26} color={C.ink} />
        </View>
        <Text style={[s.tabText, { color: C.yellow, fontWeight: "800" }]}>인증</Text>
      </Pressable>
      {tab("/album", "book-open", "씰 앨범")}
    </View>
  );
}

export function Card({ children, style }: { children: ReactNode; style?: object }) {
  return <View style={[s.card, style]}>{children}</View>;
}

const s = StyleSheet.create({
  seal: {
    backgroundColor: C.surface,
    borderWidth: 3,
    borderColor: C.surface,
    alignItems: "center",
    justifyContent: "center",
    elevation: 3,
    shadowColor: "#000",
    shadowOpacity: 0.12,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
  },
  gold: { borderColor: C.gold },
  empty: {
    borderWidth: 2,
    borderStyle: "dashed",
    borderColor: C.dash,
    alignItems: "center",
    justifyContent: "center",
  },
  q: { position: "absolute", fontSize: 18, fontWeight: "900", color: C.faint },
  bars: { flexDirection: "row", gap: 3 },
  bar: { width: 14, height: 4, borderRadius: 2, backgroundColor: C.line, overflow: "hidden" },
  pill: {
    height: 58,
    borderRadius: 29,
    backgroundColor: C.ink,
    alignItems: "center",
    justifyContent: "center",
  },
  pillText: { color: C.cream, fontSize: 16, fontWeight: "800" },
  back: { flexDirection: "row", alignItems: "center", gap: 4, minHeight: 44 },
  tabbar: {
    flexDirection: "row",
    backgroundColor: C.green,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    height: 84,
    alignItems: "flex-end",
  },
  tab: {
    flex: 1,
    alignItems: "center",
    justifyContent: "flex-end",
    gap: 4,
    paddingBottom: 12,
    minHeight: 44,
  },
  tabText: { fontSize: 13, color: C.greenOn, fontWeight: "500" },
  cam: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: C.yellow,
    borderWidth: 5,
    borderColor: C.cream,
    alignItems: "center",
    justifyContent: "center",
    marginTop: -28,
  },
  card: { backgroundColor: C.surface, borderRadius: 20, borderWidth: 1, borderColor: C.line, padding: 16 },
});
