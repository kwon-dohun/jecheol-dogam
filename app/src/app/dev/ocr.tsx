// OCR PoC 화면 (일회용). 영수증 사진 → 한국어 OCR → 가게명·결제일 → 사람이 맞음/틀림 판정.
// 합격선(ADR-0006): 20장 중 가게명·결제일 모두 맞은 것 14장(70%) 이상.
// OCR 원문은 화면에만 보여 주고 로그로 내보내지 않는다 (ADR-0002).
import { useState } from "react";
import { Button, Image, ScrollView, StyleSheet, Text, View } from "react-native";
import { StatusBar } from "expo-status-bar";
import * as ImagePicker from "expo-image-picker";
import { recognizeText } from "rn-mlkit-ocr";
import { parseReceipt } from "../../domain/receiptParser";

type Verdict = "ok" | "bad" | null;
type Item = {
  uri: string;
  text: string;
  store: string | null;
  paidAt: string | null;
  ms: number;
  error?: string;
  verdict: Verdict;
};

export default function OcrPoc() {
  const [items, setItems] = useState<Item[]>([]);
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState<number | null>(null);

  async function run(uris: string[]) {
    setBusy(true);
    for (const uri of uris) {
      const t0 = Date.now();
      let item: Item;
      try {
        const res = await recognizeText(uri, "korean");
        const p = parseReceipt(res.text);
        item = { uri, text: res.text, ...p, ms: Date.now() - t0, verdict: null };
      } catch (e) {
        item = {
          uri,
          text: "",
          store: null,
          paidAt: null,
          ms: Date.now() - t0,
          error: String(e),
          verdict: null,
        };
      }
      setItems((prev) => [...prev, item]);
    }
    setBusy(false);
  }

  async function fromCamera() {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) return;
    const r = await ImagePicker.launchCameraAsync({ mediaTypes: ["images"], quality: 1 });
    if (!r.canceled) await run(r.assets.map((a) => a.uri));
  }

  async function fromGallery() {
    const r = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
      allowsMultipleSelection: true,
      selectionLimit: 20,
      quality: 1,
    });
    if (!r.canceled) await run(r.assets.map((a) => a.uri));
  }

  const judged = items.filter((i) => i.verdict !== null).length;
  const ok = items.filter((i) => i.verdict === "ok").length;
  const setVerdict = (idx: number, v: Verdict) =>
    setItems((prev) => prev.map((it, i) => (i === idx ? { ...it, verdict: v } : it)));

  return (
    <View style={s.root}>
      <StatusBar style="auto" />
      <Text style={s.title}>OCR PoC</Text>
      <Text style={s.score}>
        맞음 {ok} / 판정 {judged} / 전체 {items.length} (합격선 14/20)
      </Text>
      <View style={s.row}>
        <Button title="촬영" onPress={fromCamera} disabled={busy} />
        <Button title="갤러리에서 여러 장" onPress={fromGallery} disabled={busy} />
        <Button title="비우기" onPress={() => setItems([])} disabled={busy} />
      </View>
      {busy && <Text>읽는 중…</Text>}
      <ScrollView>
        {items.map((it, idx) => (
          <View key={idx} style={s.card}>
            <View style={s.row}>
              <Image source={{ uri: it.uri }} style={s.thumb} />
              <View style={{ flex: 1 }}>
                <Text>가게명: {it.store ?? "(못 읽음)"}</Text>
                <Text>결제일: {it.paidAt ?? "(못 읽음)"}</Text>
                <Text style={s.dim}>
                  {it.ms}ms {it.error ? `오류: ${it.error}` : ""}
                </Text>
              </View>
            </View>
            <View style={s.row}>
              <Button title={it.verdict === "ok" ? "✓ 맞음" : "맞음"} onPress={() => setVerdict(idx, "ok")} />
              <Button
                title={it.verdict === "bad" ? "✗ 틀림" : "틀림"}
                onPress={() => setVerdict(idx, "bad")}
              />
              <Button
                title={open === idx ? "원문 닫기" : "원문"}
                onPress={() => setOpen(open === idx ? null : idx)}
              />
            </View>
            {open === idx && <Text style={s.raw}>{it.text || "(빈 결과)"}</Text>}
          </View>
        ))}
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, paddingTop: 56, paddingHorizontal: 16, backgroundColor: "#fff" },
  title: { fontSize: 20, fontWeight: "700" },
  score: { marginVertical: 8, fontSize: 16 },
  row: { flexDirection: "row", gap: 8, alignItems: "center", flexWrap: "wrap", marginVertical: 4 },
  card: { borderTopWidth: 1, borderColor: "#ddd", paddingVertical: 8 },
  thumb: { width: 72, height: 96, backgroundColor: "#eee" },
  dim: { color: "#888", fontSize: 12 },
  raw: { fontFamily: "monospace", fontSize: 12, backgroundColor: "#f6f6f6", padding: 8 },
});
