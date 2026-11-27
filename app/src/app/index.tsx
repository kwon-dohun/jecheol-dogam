// S-02 홈 (F-HOME-01): 이번 달 제철 그리드. 첫 세로 조각 — 한마디·트렌드 카드·디자인은 다음 단계.
import { useEffect, useState } from "react";
import { Link } from "expo-router";
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { FOODS } from "../data/foods";
import { foodImages } from "../data/foodImages";
import { getCells } from "../data/records";
import { useSession } from "../data/session";
import { today } from "../data/today";
import { daysLeft, homeGrid, statusOf, type SealState } from "../domain/food";

const STATUS = ["", "곧 시작", "절정", "막바지"];

export default function Home() {
  const session = useSession();
  const [cells, setCells] = useState<Record<string, SealState>>({});
  const [all, setAll] = useState(false);
  const day = today();
  const [y, m, d] = day.split("-").map(Number);

  useEffect(() => {
    if (session)
      getCells(y)
        .then(setCells)
        .catch(() => {}); // 실패해도 제철 목록은 내장 데이터로 보인다
  }, [session, y]);

  const grid = homeGrid(FOODS, m, { cells: session ? cells : {} });
  return (
    <ScrollView contentContainerStyle={s.root}>
      <Text style={s.title}>{m}월의 제철</Text>
      <View style={s.grid}>
        {(all ? grid : grid.slice(0, 6)).map((f) => {
          const st = statusOf(f, m);
          return (
            <Link key={f.id} href={`/dish/${f.id}`} asChild>
              <Pressable
                style={StyleSheet.flatten([s.tile, st === 2 && s.peak])}
                accessibilityLabel={`${f.name} ${STATUS[st]}`}
              >
                <Image source={foodImages[f.id]} style={s.img} />
                <Text style={s.name}>{f.name}</Text>
                <Text style={s.dim}>{st === 3 ? `막바지 D-${daysLeft(f, { y, m, d })}` : STATUS[st]}</Text>
              </Pressable>
            </Link>
          );
        })}
      </View>
      {grid.length > 6 && (
        <Text style={s.link} onPress={() => setAll(!all)}>
          {all ? "접기" : `전체 보기 (${grid.length})`}
        </Text>
      )}
      <Text style={s.dim}>무지개 칸 = 지금 먹으면 홀로그램</Text>
      <View style={s.row}>
        <Link href={session ? "/album" : "/login"} style={s.link}>
          씰 앨범
        </Link>
        {!session && (
          <Link href="/login" style={s.link}>
            로그인
          </Link>
        )}
        {__DEV__ && (
          <Link href="/dev/ocr" style={s.link}>
            OCR PoC
          </Link>
        )}
      </View>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  root: { padding: 16, paddingTop: 56, gap: 12 },
  title: { fontSize: 24, fontWeight: "700" },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  tile: {
    width: "31%",
    minHeight: 44,
    padding: 8,
    borderRadius: 12,
    backgroundColor: "#f3f3f3",
    alignItems: "center",
  },
  peak: { backgroundColor: "#fdeef8" },
  img: { width: 64, height: 64 },
  name: { fontWeight: "600" },
  dim: { color: "#666", fontSize: 12 },
  row: { flexDirection: "row", gap: 16 },
  link: { color: "#2a6", fontWeight: "600", paddingVertical: 12 },
});
