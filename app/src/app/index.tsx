// S-02 홈 자리 (F-HOME-01). 첫 세로 조각에서 채운다.
import { Link } from "expo-router";
import { StyleSheet, Text, View } from "react-native";

export default function Home() {
  return (
    <View style={s.root}>
      <Text style={s.title}>제철도감</Text>
      {__DEV__ && <Link href="/dev/ocr">OCR PoC (개발 빌드 전용)</Link>}
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, alignItems: "center", justifyContent: "center", gap: 16 },
  title: { fontSize: 24, fontWeight: "700" },
});
