// S-07 씰 앨범 (F-DOGAM-01) + 환영 씰 (F-ONB-02). 시안: design/final-shots/screens-v8_4.png
// 우상단 뱃지·책장 버튼은 F-DOGAM-02·F-ALBUM-02를 만들 때 붙인다.
import { useEffect, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { FOODS } from "../data/foods";
import { foodImages } from "../data/foodImages";
import { getCells } from "../data/records";
import { supabase } from "../data/supabase";
import { today } from "../data/today";
import type { Cell } from "../domain/seal";
import { Seal, SealBars, TabBar } from "../ui/kit";
import { C, F, mascot, seasonOf } from "../ui/theme";

const TABS: [string, string][] = [
  ["spring", "봄"],
  ["summer", "여름"],
  ["autumn", "가을"],
  ["winter", "겨울"],
  ["region", "지역"],
];

export default function Album() {
  const day = today();
  const year = +day.slice(0, 4);
  const [tab, setTab] = useState<string>(seasonOf(+day.slice(5, 7)));
  const [cells, setCells] = useState<Record<string, Cell>>({});
  const [joinedYear, setJoinedYear] = useState<number | null>(null);
  const [err, setErr] = useState("");

  useEffect(() => {
    getCells(year)
      .then(setCells)
      .catch(() => setErr("씰 상태를 불러오지 못했어요."));
    supabase
      .from("profiles")
      .select("created_at")
      .single()
      .then(({ data }) => data && setJoinedYear(new Date(data.created_at).getFullYear()));
  }, [year]);

  const all = Object.values(cells);
  const page = FOODS.filter((f) => f.dogamSeason === tab);
  const got = page.filter((f) => cells[f.id]?.normal).length;
  const label = TABS.find(([k]) => k === tab)?.[1];

  return (
    <View style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={s.root}>
        <Text style={s.title}>{year} 씰 앨범</Text>
        <View style={s.stats}>
          <Stat n={all.filter((c) => c.normal).length} label={`씰 / ${FOODS.length}`} />
          <Stat n={all.filter((c) => c.holo).length} label="홀로그램" />
          <Stat n={all.filter((c) => c.gold).length} label="금테" />
        </View>

        {joinedYear === year && (
          <View style={s.cover}>
            <Seal src={mascot.base} size={56} tilt={-4} />
            <Text style={s.item}>제철이가 붙여 준 환영 씰</Text>
          </View>
        )}

        <View style={s.tabs}>
          {TABS.map(([k, l]) => (
            <Pressable
              key={k}
              onPress={() => setTab(k)}
              style={[s.tab, tab === k && s.tabOn]}
              accessibilityRole="tab"
              accessibilityState={{ selected: tab === k }}
            >
              <Text style={[s.tabText, tab === k && { color: C.cream }]}>{l}</Text>
            </Pressable>
          ))}
        </View>

        <View style={s.board}>
          <View style={s.between}>
            <Text style={s.item}>{label} 페이지</Text>
            <Text style={s.num}>
              {got} / {page.length} 장
            </Text>
          </View>
          <View style={s.grid}>
            {page.map((f, i) => {
              const c = cells[f.id];
              return (
                <View key={f.id} style={s.slot}>
                  <Seal
                    src={foodImages[f.id]}
                    size={64}
                    empty={!c?.normal}
                    holo={c?.holo}
                    gold={c?.gold}
                    tilt={i % 2 ? 3 : -3}
                  />
                  <Text style={s.name}>{f.name}</Text>
                  {c?.normal && <SealBars normal holo={c.holo} gold={c.gold} />}
                </View>
              );
            })}
          </View>
        </View>
        {!!err && <Text style={s.sub}>{err}</Text>}
      </ScrollView>
      <TabBar />
    </View>
  );
}

function Stat({ n, label }: { n: number; label: string }) {
  return (
    <View style={s.stat}>
      <Text style={s.statN}>{n}</Text>
      <Text style={s.sub}>{label}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  root: { padding: 20, paddingTop: 56, paddingBottom: 32, gap: 16 },
  title: { fontFamily: F.title, fontSize: 28, color: C.green },
  stats: { flexDirection: "row", gap: 8 },
  stat: {
    flex: 1,
    backgroundColor: C.surface,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: C.line,
    alignItems: "center",
    paddingVertical: 12,
  },
  statN: { fontFamily: F.num, fontSize: 22, color: C.ink },
  cover: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: C.goldBg,
    borderRadius: 20,
    padding: 12,
  },
  tabs: { flexDirection: "row", gap: 6 },
  tab: {
    flex: 1,
    minHeight: 44,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: C.line,
    backgroundColor: C.surface,
    alignItems: "center",
    justifyContent: "center",
  },
  tabOn: { backgroundColor: C.ink, borderColor: C.ink },
  tabText: { fontSize: 13, fontWeight: "700", color: C.ink },
  board: { backgroundColor: C.sage, borderRadius: 26, padding: 16, gap: 12 },
  between: { flexDirection: "row", justifyContent: "space-between", alignItems: "baseline" },
  grid: { flexDirection: "row", flexWrap: "wrap", rowGap: 14 },
  slot: { width: "25%", alignItems: "center", gap: 6 },
  name: { fontSize: 12, fontWeight: "700", color: C.ink },
  item: { fontSize: 15, fontWeight: "800", color: C.ink },
  num: { fontFamily: F.num, fontSize: 13, color: C.muted },
  sub: { fontSize: 12, color: C.muted },
});
