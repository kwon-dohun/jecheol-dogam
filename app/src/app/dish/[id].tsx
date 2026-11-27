// S-03 음식 상세 (F-DISH-01): 요약 + 12달 달력 + 산지. 레시피 덩어리는 범위 밖(ADR-0006).
import { Link, router, useLocalSearchParams } from "expo-router";
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { foodById } from "../../data/foods";
import { foodImages } from "../../data/foodImages";
import { useSession } from "../../data/session";
import { today } from "../../data/today";
import { seasonSummary, statusOf } from "../../domain/food";

const CELL = ["#eee", "#dff3e4", "#fdd7f0", "#ffe7c7"]; // 시즌 아님 / 제철 / 절정 / 막바지
const LABEL = ["", "제철", "절정", "막바지"];

export default function Dish() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const session = useSession();
  const food = foodById(id);
  if (!food)
    return (
      <View style={s.root}>
        <Text>음식 정보를 찾을 수 없어요.</Text>
        <Text style={s.link} onPress={() => router.back()}>
          뒤로 가기
        </Text>
      </View>
    );
  const m = +today().slice(5, 7);
  return (
    <ScrollView contentContainerStyle={s.root}>
      <Image source={foodImages[food.id]} style={s.img} />
      <Text style={s.title}>{food.name}</Text>
      {!!food.intro && <Text>{food.intro}</Text>}
      {food.type === "seasonal" && (
        <>
          <View style={s.cal}>
            {food.seasonByMonth.map((st, i) => (
              <View key={i} style={[s.month, { backgroundColor: CELL[st] }, i + 1 === m && s.now]}>
                <Text style={s.mText}>{i + 1}</Text>
                <Text style={s.mText}>{LABEL[st]}</Text>
              </View>
            ))}
          </View>
          <Text>{seasonSummary(food)}</Text>
          {statusOf(food, m) === 0 && <Text style={s.dim}>지금은 시즌이 아니에요.</Text>}
        </>
      )}
      {!!food.originsText && <Text style={s.dim}>이름난 산지: {food.originsText}</Text>}
      <Link href={session ? `/record?food=${food.id}` : "/login"} asChild>
        <Pressable style={s.cta}>
          <Text style={s.ctaText}>먹었어요 · 인증</Text>
        </Pressable>
      </Link>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  root: { padding: 16, paddingTop: 56, gap: 12 },
  img: { width: 120, height: 120, alignSelf: "center" },
  title: { fontSize: 24, fontWeight: "700" },
  cal: { flexDirection: "row", flexWrap: "wrap", gap: 4 },
  month: { width: "15%", paddingVertical: 6, borderRadius: 8, alignItems: "center" },
  now: { borderWidth: 2, borderColor: "#333" },
  mText: { fontSize: 11 },
  dim: { color: "#666" },
  link: { color: "#2a6", fontWeight: "600", paddingVertical: 12 },
  cta: {
    backgroundColor: "#2a6",
    borderRadius: 12,
    minHeight: 48,
    alignItems: "center",
    justifyContent: "center",
  },
  ctaText: { color: "#fff", fontWeight: "700", fontSize: 16 },
});
