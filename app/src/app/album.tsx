// S-07 씰 앨범 (F-DOGAM-01) + 환영 씰 (F-ONB-02). 올해 앨범, 계절별 칸.
import { useEffect, useState } from "react";
import { router } from "expo-router";
import { Image, ScrollView, StyleSheet, Text, View } from "react-native";
import { FOODS } from "../data/foods";
import { foodImages } from "../data/foodImages";
import { getCells } from "../data/records";
import { supabase } from "../data/supabase";
import { today } from "../data/today";
import type { Cell } from "../domain/seal";

const SEASONS: [string, string][] = [
  ["spring", "봄"],
  ["summer", "여름"],
  ["autumn", "가을"],
  ["winter", "겨울"],
  ["region", "지역"],
];

export default function Album() {
  const year = +today().slice(0, 4);
  const [cells, setCells] = useState<Record<string, Cell> | null>(null);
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

  const stage = (c?: Cell) => (c ? [c.normal, c.holo, c.gold].filter(Boolean).length : 0);
  return (
    <ScrollView contentContainerStyle={s.root}>
      <Text style={s.title}>{year} 씰 앨범</Text>
      {joinedYear === year && (
        <View style={s.cover}>
          <Image source={require("../../assets/foods/welcome.png")} style={s.img} />
          <Text>제철이가 붙여 준 환영 씰</Text>
        </View>
      )}
      {!!err && <Text>{err}</Text>}
      {SEASONS.map(([key, label]) => (
        <View key={key} style={s.section}>
          <Text style={s.h}>{label}</Text>
          <View style={s.grid}>
            {FOODS.filter((f) => f.dogamSeason === key).map((f) => {
              const c = cells?.[f.id];
              return (
                <View
                  key={f.id}
                  style={[s.cell, !c?.normal && s.empty, c?.holo && s.holo, c?.gold && s.gold]}
                >
                  <Image source={foodImages[f.id]} style={[s.img, !c?.normal && { opacity: 0.25 }]} />
                  <Text style={s.small}>{f.name}</Text>
                  <Text style={s.small}>
                    {stage(c)}/3 · 도장 {c?.stamps.length ?? 0}/4
                  </Text>
                </View>
              );
            })}
          </View>
        </View>
      ))}
      <Text style={s.link} onPress={() => router.replace("/")}>
        홈으로
      </Text>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  root: { padding: 16, paddingTop: 56, gap: 12 },
  title: { fontSize: 24, fontWeight: "700" },
  cover: { alignItems: "center", padding: 12, borderRadius: 12, backgroundColor: "#fff7e0" },
  section: { gap: 6 },
  h: { fontWeight: "700", fontSize: 16 },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  cell: { width: "31%", padding: 6, borderRadius: 10, backgroundColor: "#f3f3f3", alignItems: "center" },
  empty: { backgroundColor: "#fafafa" },
  holo: { backgroundColor: "#fdeef8" },
  gold: { borderWidth: 2, borderColor: "#d4a017" },
  img: { width: 56, height: 56 },
  small: { fontSize: 11, color: "#444" },
  link: { color: "#2a6", fontWeight: "600", paddingVertical: 12 },
});
