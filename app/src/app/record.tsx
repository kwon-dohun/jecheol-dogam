// S-04~S-06 사진 인증 (F-REC-03). 시안: screens-v10_3(확인), screens-v8_3(결과).
// 사진은 서버로 보내지 않고 확정하면 버린다 (P-CONT-01). 영수증 인증은 OCR을 붙일 때 같은 화면에 더한다.
import { useEffect, useState } from "react";
import Feather from "@expo/vector-icons/Feather";
import { router, useLocalSearchParams } from "expo-router";
import * as ImagePicker from "expo-image-picker";
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { FOODS, foodById } from "../data/foods";
import { foodImages } from "../data/foodImages";
import { commitPhoto, getCells } from "../data/records";
import { today } from "../data/today";
import { homeGrid, type Food } from "../domain/food";
import { EMPTY_CELL, type Cell, type Gain, type Route } from "../domain/seal";
import { Back, Card, Pill, Seal } from "../ui/kit";
import { C, F, holo } from "../ui/theme";

const ROUTES: [Route, string, "shopping-cart" | "coffee" | "package" | "map-pin"][] = [
  ["mart", "마트", "shopping-cart"],
  ["restaurant", "동네 식당", "coffee"],
  ["online", "온라인 주문", "package"],
  ["visit", "산지 방문", "map-pin"],
];
const MSG: Record<string, string> = {
  NOT_IN_SEASON: "지금은 이 음식의 제철이 아니에요. 제철일 때 다시 와 주세요!",
  ROUTE_NOT_ALLOWED: "사진 인증으로는 고를 수 없는 경로예요.",
  UNAUTHENTICATED: "로그인이 만료됐어요. 다시 로그인해 주세요.",
  RATE_LIMITED: "오늘은 인증을 너무 많이 했어요. 내일 다시 해 주세요.",
  INVALID_INPUT: "인증 내용을 확인하지 못했어요. 앱을 업데이트해 주세요.",
  NETWORK: "인터넷에 연결되면 다시 눌러 주세요. 입력한 내용은 그대로예요.",
};

export default function Record() {
  const params = useLocalSearchParams<{ food?: string }>();
  const [food, setFood] = useState<Food | undefined>(params.food ? foodById(params.food) : undefined);
  const [uri, setUri] = useState<string | null>(null);
  const [route, setRoute] = useState<Route | null>(null);
  const [cells, setCells] = useState<Record<string, Cell>>({});
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [done, setDone] = useState<Gain[] | null>(null);
  const day = today();
  const m = +day.slice(5, 7);

  useEffect(() => {
    getCells(+day.slice(0, 4))
      .then(setCells)
      .catch(() => setMsg("씰 상태를 불러오지 못했어요."));
  }, [day]);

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
      setUri(null); // 확정하면 사진을 버린다
      setDone(r.gained);
      setMsg("");
    } else setMsg(MSG[r.code] ?? MSG.NETWORK);
  }

  const cell = (food && cells[food.id]) || EMPTY_CELL;

  if (done && food) {
    const after = { ...cell, normal: true };
    return (
      <View style={s.root}>
        <Text style={s.cheer}>
          {done.includes("normal") ? `띠부띠부!\n${food.name} 씰` : `이미 붙인\n${food.name} 씰이에요`}
        </Text>
        <View style={{ alignItems: "center", marginVertical: 16 }}>
          <Seal src={foodImages[food.id]} size={150} holo={after.holo} gold={after.gold} tilt={-6} />
        </View>
        <Card style={{ gap: 12 }}>
          <View style={s.between}>
            <Text style={s.item}>{food.name} 씰</Text>
            <Text style={s.num}>
              {[after.normal, after.holo, after.gold].filter(Boolean).length} / 3 단계
            </Text>
          </View>
          <View style={s.row}>
            <Stage label="일반" on={after.normal} />
            <Stage label="홀로그램" on={after.holo} holoBg />
            <Stage label="금테" on={after.gold} sub={`도장 ${after.stamps.length} / 4`} gold />
          </View>
          <Text style={s.sub}>영수증으로 인증하면 홀로그램·경로 도장도 받을 수 있어요.</Text>
        </Card>
        <View style={{ flex: 1 }} />
        <Pill label="앨범에 붙이기" onPress={() => router.replace("/album")} />
        <Pressable onPress={() => router.replace("/")} style={s.link}>
          <Text style={s.sub}>홈으로</Text>
        </Pressable>
      </View>
    );
  }

  const choices = homeGrid(FOODS, m, {}).slice(0, 6);
  return (
    <View style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={[s.root, { paddingBottom: 120 }]}>
        <Back />
        <Text style={s.title}>{"사진 찍고\n뭐 드셨어요?"}</Text>
        <Pressable
          onPress={shoot}
          style={s.photo}
          accessibilityRole="button"
          accessibilityLabel="음식 사진 찍기"
        >
          {uri ? (
            <Image source={{ uri }} style={StyleSheet.absoluteFill} />
          ) : (
            <>
              <Feather name="camera" size={28} color={C.muted} />
              <Text style={s.sub}>앱 카메라로 음식 사진 1장</Text>
            </>
          )}
        </Pressable>

        <Text style={s.h3}>음식</Text>
        <View style={s.grid}>
          {(food ? [food] : choices).map((f) => (
            <Pressable
              key={f.id}
              onPress={() => setFood(f)}
              style={[s.pick, food?.id === f.id && s.on]}
              accessibilityState={{ selected: food?.id === f.id }}
            >
              <Image source={foodImages[f.id]} style={{ width: 40, height: 40 }} />
              <Text style={s.item}>{f.name}</Text>
            </Pressable>
          ))}
          {food && !params.food && (
            <Pressable onPress={() => setFood(undefined)} style={[s.pick, s.dashed]}>
              <Text style={s.sub}>다른 음식</Text>
            </Pressable>
          )}
        </View>

        <Text style={s.h3}>어디서?</Text>
        <View style={s.grid2}>
          {ROUTES.map(([r, label, icon]) => {
            const off = r === "visit";
            return (
              <Pressable
                key={r}
                disabled={off}
                onPress={() => setRoute(r)}
                style={[s.route, route === r && s.on, off && { opacity: 0.45 }]}
                accessibilityState={{ selected: route === r, disabled: off }}
              >
                <Feather name={icon} size={20} color={C.ink} />
                <View>
                  <Text style={s.item}>{label}</Text>
                  {off && <Text style={s.sub}>산지 영수증만</Text>}
                </View>
              </Pressable>
            );
          })}
        </View>

        {food && (
          <View style={s.preview}>
            <Image source={holo} style={s.sw} />
            <Text style={s.body}>
              {cell.normal ? `${food.name} 씰은 이미 있어요 · 기록만 남아요` : `${food.name} 일반 씰`}
            </Text>
          </View>
        )}
        {!!msg && <Text style={s.body}>{msg}</Text>}
      </ScrollView>
      <View style={s.bottom}>
        <Pill label="인증하기" onPress={confirm} disabled={!uri || !food || !route || busy} />
      </View>
    </View>
  );
}

function Stage({
  label,
  on,
  sub,
  holoBg,
  gold,
}: {
  label: string;
  on: boolean;
  sub?: string;
  holoBg?: boolean;
  gold?: boolean;
}) {
  return (
    <View style={[s.stage, gold && { borderColor: C.gold }]}>
      {holoBg && on && <Image source={holo} style={[StyleSheet.absoluteFill, { borderRadius: 14 }]} />}
      <Text style={s.item}>{label}</Text>
      <Text style={s.sub}>{sub ?? (on ? "받음" : "아직")}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  root: { flexGrow: 1, padding: 20, paddingTop: 48, gap: 12 },
  title: { fontFamily: F.title, fontSize: 28, color: C.green, lineHeight: 34 },
  cheer: {
    fontFamily: F.title,
    fontSize: 28,
    color: C.green,
    lineHeight: 34,
    textAlign: "center",
    marginTop: 24,
  },
  photo: {
    height: 180,
    borderRadius: 20,
    borderWidth: 2,
    borderStyle: "dashed",
    borderColor: C.dash,
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    overflow: "hidden",
  },
  h3: { fontSize: 17, fontWeight: "900", color: C.ink, marginTop: 8 },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  pick: {
    width: "31.5%",
    minHeight: 96,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: C.line,
    backgroundColor: C.surface,
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
  },
  dashed: { borderStyle: "dashed", borderColor: C.dash, borderWidth: 2, backgroundColor: "transparent" },
  on: { borderColor: C.ink, borderWidth: 2 },
  grid2: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", rowGap: 8 },
  route: {
    width: "48.5%",
    minHeight: 60,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 14,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: C.line,
    backgroundColor: C.surface,
  },
  preview: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: C.butter,
    borderRadius: 16,
    padding: 12,
  },
  sw: { width: 24, height: 24, borderRadius: 6 },
  item: { fontSize: 15, fontWeight: "800", color: C.ink },
  num: { fontFamily: F.num, fontSize: 13, color: C.muted },
  body: { fontSize: 14, color: C.ink, lineHeight: 22, flexShrink: 1 },
  sub: { fontSize: 12, color: C.muted },
  row: { flexDirection: "row", gap: 8 },
  between: { flexDirection: "row", justifyContent: "space-between", alignItems: "baseline" },
  stage: {
    flex: 1,
    minHeight: 60,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: C.line,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  link: { minHeight: 44, alignItems: "center", justifyContent: "center" },
  bottom: { position: "absolute", left: 20, right: 20, bottom: 28 },
});
