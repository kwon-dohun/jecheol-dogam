// S-02 홈 (F-HOME-01). 시안: design/final-shots/screens-v8_0.png
// 이번 주 뜨는 제철 카드·24절기 칩은 운영 데이터가 생기면 붙인다 (없으면 숨김, SPEC 처리 3).
import { useEffect, useState } from "react";
import { router } from "expo-router";
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { FOODS } from "../data/foods";
import { foodImages } from "../data/foodImages";
import { getCells } from "../data/records";
import { useSession } from "../data/session";
import { today } from "../data/today";
import { daysLeft, homeGrid, homeLine, statusOf, type SealState } from "../domain/food";
import { SealBars, TabBar } from "../ui/kit";
import { C, F, holo, mascot, seasonOf } from "../ui/theme";

export default function Home() {
  const session = useSession();
  const [cells, setCells] = useState<Record<string, SealState> | null>(null);
  const [all, setAll] = useState(false);
  const [y, m, d] = today().split("-").map(Number);

  useEffect(() => {
    if (session)
      getCells(y)
        .then(setCells)
        .catch(() => {}); // 실패해도 제철 목록은 내장 데이터로 보인다
  }, [session, y]);

  const mine = session ? (cells ?? {}) : {};
  const grid = homeGrid(FOODS, m, { cells: mine });
  const got = grid.filter((f) => mine[f.id]?.normal).length;
  const line = homeLine(grid, { y, m, d }, !!session && cells !== null && Object.keys(cells).length === 0);

  return (
    <View style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={s.root}>
        <Text style={s.logo}>제철도감</Text>

        <View style={s.talk}>
          <Image source={mascot[seasonOf(m)]} style={s.mascot} />
          <Text style={s.talkText}>{line}</Text>
        </View>

        <View style={s.head}>
          <Text style={s.h2}>{m}월 제철</Text>
          {session && (
            <Text style={s.count}>
              씰 {got} / {grid.length}
            </Text>
          )}
        </View>
        <View style={s.grid}>
          {(all ? grid : grid.slice(0, 6)).map((f) => {
            const st = statusOf(f, m);
            const c = mine[f.id];
            const label = st === 2 ? "절정" : st === 3 ? `막바지 D-${daysLeft(f, { y, m, d })}` : "곧 시작";
            const body = (
              <>
                <View style={s.face}>
                  <Image source={foodImages[f.id]} style={s.img} />
                </View>
                <Text style={s.name}>{f.name}</Text>
                <Text style={[s.status, st === 3 && { color: C.alert }]}>{label}</Text>
                {session && <SealBars normal={!!c?.normal} holo={!!c?.holo} gold={!!c?.gold} />}
              </>
            );
            return (
              <Pressable
                key={f.id}
                style={s.cell}
                onPress={() => router.push(`/dish/${f.id}`)}
                accessibilityLabel={`${f.name} ${label}`}
              >
                {st === 2 ? (
                  <View style={s.tileHolo}>
                    <Image source={holo} style={StyleSheet.absoluteFill} />
                    {body}
                  </View>
                ) : (
                  <View style={s.tile}>{body}</View>
                )}
              </Pressable>
            );
          })}
        </View>
        {grid.length > 6 && (
          <Pressable onPress={() => setAll(!all)} style={s.more}>
            <Text style={s.moreText}>{all ? "접기" : `이번 달 전체 보기 (${grid.length})`}</Text>
          </Pressable>
        )}
        <Text style={s.legend}>무지개 칸 = 지금 먹으면 홀로그램 · 막대 = 씰 3단계</Text>
        {!session && (
          <Pressable onPress={() => router.push("/login")} style={s.more}>
            <Text style={s.moreText}>로그인하고 씰 모으기</Text>
          </Pressable>
        )}
        {__DEV__ && (
          <Text style={s.dev} onPress={() => router.push("/dev/ocr")}>
            OCR PoC (개발 빌드 전용)
          </Text>
        )}
      </ScrollView>
      <TabBar />
    </View>
  );
}

const s = StyleSheet.create({
  root: { padding: 20, paddingTop: 56, paddingBottom: 32 },
  logo: { fontFamily: F.title, fontSize: 28, color: C.green, marginBottom: 16 },
  talk: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: C.sky,
    borderRadius: 26,
    padding: 16,
  },
  mascot: { width: 64, height: 64 },
  talkText: { flex: 1, fontSize: 17, fontWeight: "900", color: C.ink, lineHeight: 24 },
  head: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "baseline",
    marginTop: 24,
    marginBottom: 8,
  },
  h2: { fontSize: 17, fontWeight: "900", color: C.ink },
  count: { fontFamily: F.num, fontSize: 13, color: C.muted },
  grid: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", rowGap: 10 },
  cell: { width: "31.5%" },
  tile: {
    backgroundColor: C.surface,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: C.line,
    alignItems: "center",
    paddingVertical: 12,
    gap: 4,
  },
  tileHolo: { borderRadius: 20, overflow: "hidden", alignItems: "center", paddingVertical: 12, gap: 4 },
  face: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: C.surface,
    alignItems: "center",
    justifyContent: "center",
  },
  img: { width: 42, height: 42 },
  name: { fontSize: 15, fontWeight: "800", color: C.ink },
  status: { fontSize: 12, color: C.muted },
  more: { minHeight: 44, justifyContent: "center", alignItems: "center", marginTop: 8 },
  moreText: { fontSize: 14, fontWeight: "800", color: C.green },
  legend: { fontSize: 12, color: C.muted, marginTop: 4 },
  dev: { fontSize: 12, color: C.faint, marginTop: 24, textAlign: "center", paddingVertical: 12 },
});
