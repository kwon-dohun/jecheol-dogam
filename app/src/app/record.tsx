// S-04~S-06 사진 인증 (F-REC-03): 앱 카메라 1장 → 경로 선택 → 확정 → 결과. 사진은 서버로 보내지 않는다.
import { useState } from "react";
import { router, useLocalSearchParams } from "expo-router";
import * as ImagePicker from "expo-image-picker";
import { Image, Pressable, StyleSheet, Text, View } from "react-native";
import { foodById } from "../data/foods";
import { commitPhoto } from "../data/records";
import type { Gain, Route } from "../domain/seal";

const ROUTES: [Route, string][] = [
  ["mart", "마트"],
  ["restaurant", "동네 식당"],
  ["online", "온라인 주문"],
];
const MSG: Record<string, string> = {
  NOT_IN_SEASON: "지금은 이 음식의 제철이 아니에요. 제철일 때 다시 와 주세요!",
  ROUTE_NOT_ALLOWED: "사진 인증으로는 고를 수 없는 경로예요.",
  UNAUTHENTICATED: "로그인이 만료됐어요. 다시 로그인해 주세요.",
  NETWORK: "인터넷에 연결되면 다시 눌러 주세요. 입력한 내용은 그대로예요.",
};

export default function Record() {
  const { food: id } = useLocalSearchParams<{ food: string }>();
  const food = foodById(id);
  const [uri, setUri] = useState<string | null>(null);
  const [route, setRoute] = useState<Route | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [gained, setGained] = useState<Gain[] | null>(null);
  if (!food) return <Text style={s.root}>음식 정보를 찾을 수 없어요.</Text>;
  if (food.type === "regional")
    return (
      <Text style={s.root}>
        지역 음식은 영수증(산지 방문·온라인)으로만 인증해요. 영수증 인증은 준비 중이에요.
      </Text>
    );

  async function shoot() {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) return setMsg("사진 인증은 카메라 권한이 필요해요.");
    const r = await ImagePicker.launchCameraAsync({ mediaTypes: ["images"], quality: 0.5 });
    if (!r.canceled) setUri(r.assets[0].uri);
  }

  async function confirm() {
    if (!food || !route || busy) return;
    setBusy(true);
    setMsg("확인하는 중이에요…");
    const r = await commitPhoto(food, route);
    setBusy(false);
    if (r.ok) {
      setUri(null); // 확정하면 사진을 버린다 (P-CONT-01)
      setGained(r.gained);
      setMsg("");
    } else setMsg(MSG[r.code] ?? MSG.NETWORK);
  }

  if (gained)
    return (
      <View style={s.root}>
        <Text style={s.title}>
          {gained.includes("normal")
            ? `${food.name} 씰을 받았어요!`
            : "이미 받은 씰이에요. 기록만 남겨 둘게요."}
        </Text>
        <Text style={s.dim}>영수증으로 인증하면 홀로그램·경로 도장도 받을 수 있어요.</Text>
        <Pressable style={s.cta} onPress={() => router.replace("/album")}>
          <Text style={s.ctaText}>앨범에 붙이기</Text>
        </Pressable>
        <Text style={s.link} onPress={() => router.replace("/")}>
          홈으로
        </Text>
      </View>
    );

  return (
    <View style={s.root}>
      <Text style={s.title}>{food.name} 사진 인증</Text>
      {uri ? (
        <Image source={{ uri }} style={s.photo} />
      ) : (
        <Text style={s.link} onPress={shoot}>
          음식 사진 찍기
        </Text>
      )}
      <Text>어디서 먹었나요?</Text>
      <View style={s.row}>
        {ROUTES.map(([r, label]) => (
          <Pressable
            key={r}
            onPress={() => setRoute(r)}
            style={[s.chip, route === r && s.on]}
            accessibilityState={{ selected: route === r }}
          >
            <Text>{label}</Text>
          </Pressable>
        ))}
      </View>
      <Text style={s.dim}>산지 방문은 영수증으로만 인증할 수 있어요.</Text>
      {!!msg && <Text>{msg}</Text>}
      <Pressable
        style={[s.cta, (!uri || !route || busy) && s.off]}
        disabled={!uri || !route || busy}
        onPress={confirm}
      >
        <Text style={s.ctaText}>확인</Text>
      </Pressable>
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, padding: 16, paddingTop: 56, gap: 12 },
  title: { fontSize: 20, fontWeight: "700" },
  photo: { width: "100%", height: 240, borderRadius: 12 },
  row: { flexDirection: "row", gap: 8, flexWrap: "wrap" },
  chip: {
    minHeight: 44,
    paddingHorizontal: 14,
    justifyContent: "center",
    borderRadius: 22,
    borderWidth: 1,
    borderColor: "#ccc",
  },
  on: { borderColor: "#2a6", backgroundColor: "#e5f6eb" },
  dim: { color: "#666" },
  link: { color: "#2a6", fontWeight: "600", paddingVertical: 12 },
  cta: {
    backgroundColor: "#2a6",
    borderRadius: 12,
    minHeight: 48,
    alignItems: "center",
    justifyContent: "center",
  },
  off: { opacity: 0.4 },
  ctaText: { color: "#fff", fontWeight: "700", fontSize: 16 },
});
