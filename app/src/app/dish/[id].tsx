// S-03 음식 상세 (F-DISH-01). 시안: design/final-shots/screens-v9_2.png
// 레시피("어떻게 먹나")는 범위 밖, 찜 하트·고르는 법은 그 기능을 만들 때 붙인다.
import { useEffect, useState } from "react";
import Feather from "@expo/vector-icons/Feather";
import { router, useLocalSearchParams } from "expo-router";
import { Image, ScrollView, StyleSheet, Text, View } from "react-native";
import { foodById } from "../../data/foods";
import { foodImages } from "../../data/foodImages";
import { getCells } from "../../data/records";
import { useSession } from "../../data/session";
import { today } from "../../data/today";
import { daysLeft, seasonSummary, statusOf } from "../../domain/food";
import type { Cell } from "../../domain/seal";
import { Back, Card, Pill } from "../../ui/kit";
import { C, F, holo } from "../../ui/theme";

const CHIP = ["시즌 아님", "곧 시작", "지금 절정", "막바지"];
const KIND: Record<string, string> = {
  fruit: "과일",
  veg: "채소·나물",
  fish: "생선",
  seafood: "조개·해산물",
  regional: "지역 음식",
};
// 안전 문구 (P-SAFE-01)
const SAFETY = {
  cook: "충분히 익혀 드세요.",
  "raw-caution": "신선한 것을 바로 드시고, 면역이 약하면 익혀 드세요.",
};
const MARK = ["transparent", C.success, "transparent", "#f0a060"]; // 제철 초록 · 막바지 주황 (절정은 무지개 칸)

export default function Dish() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const session = useSession();
  const [cell, setCell] = useState<Cell | null>(null);
  const [err, setErr] = useState(false);
  const food = foodById(id);
  const [y, m, d] = today().split("-").map(Number);

  useEffect(() => {
    if (session && food)
      getCells(y)
        .then((c) => setCell(c[food.id] ?? null))
        .catch(() => setErr(true));
  }, [session, food, y]);

  if (!food)
    return (
      <View style={s.root}>
        <Back />
        <Text style={s.body}>음식 정보를 찾을 수 없어요.</Text>
      </View>
    );

  const st = food.type === "seasonal" ? statusOf(food, m) : 0;
  const chip = st === 3 ? `막바지 D-${daysLeft(food, { y, m, d })}` : CHIP[st];
  const next = !cell?.normal
    ? st === 2
      ? "지금 먹으면 일반 씰 · 영수증이면 홀로그램까지"
      : "지금 먹으면 일반 씰"
    : st === 2 && !cell.holo
      ? "영수증으로 인증하면 홀로그램 씰"
      : "올해 씰을 받았어요";

  return (
    <View style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={s.root}>
        <Back />
        <View style={s.hero}>
          <Image source={foodImages[food.id]} style={s.img} />
          <View style={{ flex: 1, gap: 8 }}>
            <Text style={s.title}>{food.name}</Text>
            <View style={s.row}>
              {food.type === "seasonal" && (
                <View style={[s.chip, st === 2 && { overflow: "hidden" }]}>
                  {st === 2 && <Image source={holo} style={StyleSheet.absoluteFill} />}
                  <Text style={s.chipText}>{chip}</Text>
                </View>
              )}
              <View style={s.chip}>
                <Text style={s.chipText}>{KIND[food.category]}</Text>
              </View>
            </View>
          </View>
        </View>
        {!!food.intro && <Text style={s.body}>{food.intro}</Text>}
        {!!food.safetyNote && (
          <View style={s.safety}>
            <Feather name="alert-circle" size={16} color={C.alert} />
            <Text style={[s.body, { flex: 1 }]}>{SAFETY[food.safetyNote]}</Text>
          </View>
        )}

        {food.type === "seasonal" && (
          <>
            <View style={s.cal}>
              {food.seasonByMonth.map((v, i) => (
                <View key={i} style={s.mWrap}>
                  {i + 1 === m && <Text style={s.now}>지금</Text>}
                  <View style={[s.month, i + 1 === m && { borderColor: C.ink, borderWidth: 2 }]}>
                    {v === 2 && (
                      <Image source={holo} style={[StyleSheet.absoluteFill, { borderRadius: 12 }]} />
                    )}
                    {(v === 1 || v === 3) && <View style={[s.mark, { backgroundColor: MARK[v] }]} />}
                    <Text style={[s.mNum, v === 0 && { color: C.faint }]}>{i + 1}</Text>
                  </View>
                </View>
              ))}
            </View>
            <Text style={s.summary}>{seasonSummary(food)}</Text>
            <View style={s.row}>
              <Legend holoSwatch label="절정" />
              <Legend color={C.success} label="제철" />
              <Legend color="#f0a060" label="막바지" />
            </View>
          </>
        )}

        {session && (
          <Card style={s.sealCard}>
            <Image source={holo} style={s.sw} />
            <View style={{ flex: 1 }}>
              <Text style={s.item}>{err ? "씰 상태를 불러오지 못했어요" : next}</Text>
              <Text style={s.sub}>금테까지 경로 도장 {cell?.stamps.length ?? 0} / 4</Text>
            </View>
          </Card>
        )}

        {(!!food.originsText || !!food.howToPick?.length) && (
          <>
            <View style={s.band} />
            <Text style={s.h2}>어디서 사나</Text>
            {!!food.howToPick?.length && (
              <Card style={{ gap: 10 }}>
                <Text style={s.item}>고르는 법</Text>
                {food.howToPick.map((t) => (
                  <View key={t} style={s.check}>
                    <Feather name="check" size={16} color={C.success} />
                    <Text style={[s.body, { flex: 1 }]}>{t}</Text>
                  </View>
                ))}
                {!!food.howToStore && <Text style={s.sub}>보관 · {food.howToStore}</Text>}
              </Card>
            )}
            {!!food.originsText && (
              <Card style={s.origin}>
                <Feather name="map-pin" size={20} color={C.ink} />
                <Text style={[s.item, { flex: 1 }]}>이름난 산지 · {food.originsText}</Text>
              </Card>
            )}
          </>
        )}
      </ScrollView>
      <View style={s.bottom}>
        <Pill
          label="먹었어요 · 인증"
          onPress={() => router.push(session ? `/record?food=${food.id}` : "/login")}
        />
      </View>
    </View>
  );
}

function Legend({ color, holoSwatch, label }: { color?: string; holoSwatch?: boolean; label: string }) {
  return (
    <View style={[s.row, { gap: 4 }]}>
      {holoSwatch ? (
        <Image source={holo} style={s.lg} />
      ) : (
        <View style={[s.lg, { backgroundColor: color }]} />
      )}
      <Text style={s.sub}>{label}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  root: { padding: 20, paddingTop: 48, paddingBottom: 120, gap: 16 },
  hero: { flexDirection: "row", alignItems: "center", gap: 16 },
  img: { width: 96, height: 96 },
  title: { fontFamily: F.title, fontSize: 36, color: C.green, lineHeight: 42 },
  row: { flexDirection: "row", alignItems: "center", gap: 8, flexWrap: "wrap" },
  chip: {
    borderRadius: 14,
    borderWidth: 1,
    borderColor: C.line,
    backgroundColor: C.surface,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  chipText: { fontSize: 13, fontWeight: "700", color: C.ink },
  body: { fontSize: 14, lineHeight: 22, color: C.ink },
  cal: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", rowGap: 12 },
  mWrap: { width: "15.5%", alignItems: "center" },
  now: {
    position: "absolute",
    top: -9,
    zIndex: 1,
    backgroundColor: C.ink,
    color: C.cream,
    fontSize: 10,
    fontWeight: "800",
    paddingHorizontal: 5,
    borderRadius: 6,
    overflow: "hidden",
  },
  month: {
    width: "100%",
    height: 46,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: C.line,
    backgroundColor: C.surface,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  mark: { position: "absolute", top: 7, width: 18, height: 4, borderRadius: 2 },
  mNum: { fontFamily: F.num, fontSize: 15, color: C.ink },
  summary: { fontSize: 15, fontWeight: "800", color: C.ink },
  lg: { width: 14, height: 6, borderRadius: 3 },
  sub: { fontSize: 12, color: C.muted },
  sealCard: { flexDirection: "row", alignItems: "center", gap: 12 },
  sw: { width: 36, height: 36, borderRadius: 10 },
  item: { fontSize: 15, fontWeight: "800", color: C.ink },
  band: { height: 6, backgroundColor: C.lineSoft, marginHorizontal: -20 },
  h2: { fontFamily: F.title, fontSize: 22, color: C.green },
  safety: {
    flexDirection: "row",
    gap: 8,
    alignItems: "flex-start",
    backgroundColor: "#fdecea",
    borderRadius: 14,
    padding: 12,
  },
  check: { flexDirection: "row", gap: 8, alignItems: "flex-start" },
  origin: { flexDirection: "row", alignItems: "center", gap: 12 },
  bottom: { position: "absolute", left: 20, right: 20, bottom: 28 },
});
