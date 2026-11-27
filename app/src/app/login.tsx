// S-01 로그인 (F-AUTH-01). 소셜 3종은 각 개발자 콘솔 등록 후 붙인다.
// 지금은 개발 빌드에서만 로컬 Supabase 이메일 테스트 로그인을 쓴다 (릴리스에는 없음).
import { useState } from "react";
import { router } from "expo-router";
import { Platform, Pressable, StyleSheet, Switch, Text, TextInput, View } from "react-native";
import { supabase } from "../data/supabase";

export default function Login() {
  const [age, setAge] = useState(false);
  const [email, setEmail] = useState("");
  const [pw, setPw] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  async function devLogin(signUp: boolean) {
    setBusy(true);
    setMsg("");
    const creds = { email: email.trim(), password: pw };
    const r = signUp ? await supabase.auth.signUp(creds) : await supabase.auth.signInWithPassword(creds);
    if (r.error || !r.data.user) {
      setBusy(false);
      return setMsg(r.error?.message ?? "로그인에 실패했어요.");
    }
    // 최초 로그인이면 profiles를 만든다 (이미 있으면 기본키 충돌 23505 → 무시)
    const p = await supabase.from("profiles").insert({ id: r.data.user.id, age_confirmed: true });
    setBusy(false);
    if (p.error && p.error.code !== "23505")
      return setMsg("가입 정보를 저장하지 못했어요. 다시 시도해 주세요.");
    router.replace("/");
  }

  return (
    <View style={s.root}>
      <Text style={s.title}>제철도감 시작하기</Text>
      <View style={s.row}>
        <Switch value={age} onValueChange={setAge} accessibilityLabel="만 14세 이상입니다" />
        <Text>만 14세 이상입니다</Text>
      </View>
      <Pressable style={[s.btn, s.off]} disabled>
        <Text>카카오로 시작하기 (준비 중)</Text>
      </Pressable>
      <Pressable style={[s.btn, s.off]} disabled>
        <Text>구글로 시작하기 (준비 중)</Text>
      </Pressable>
      {Platform.OS === "ios" && (
        <Pressable style={[s.btn, s.off]} disabled>
          <Text>Apple로 시작하기 (준비 중)</Text>
        </Pressable>
      )}
      {__DEV__ && (
        <View style={s.dev}>
          <Text style={s.dim}>개발 빌드 전용 테스트 로그인 (로컬 Supabase)</Text>
          <TextInput
            style={s.input}
            placeholder="이메일"
            autoCapitalize="none"
            keyboardType="email-address"
            value={email}
            onChangeText={setEmail}
          />
          <TextInput
            style={s.input}
            placeholder="비밀번호 (6자 이상)"
            secureTextEntry
            value={pw}
            onChangeText={setPw}
          />
          <View style={s.row}>
            <Pressable
              style={[s.btn, (!age || busy) && s.off]}
              disabled={!age || busy}
              onPress={() => devLogin(false)}
            >
              <Text>로그인</Text>
            </Pressable>
            <Pressable
              style={[s.btn, (!age || busy) && s.off]}
              disabled={!age || busy}
              onPress={() => devLogin(true)}
            >
              <Text>가입</Text>
            </Pressable>
          </View>
        </View>
      )}
      {!!msg && <Text>{msg}</Text>}
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, padding: 16, paddingTop: 56, gap: 12 },
  title: { fontSize: 22, fontWeight: "700" },
  row: { flexDirection: "row", alignItems: "center", gap: 8 },
  btn: {
    minHeight: 48,
    paddingHorizontal: 16,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#ccc",
    alignItems: "center",
    justifyContent: "center",
  },
  off: { opacity: 0.4 },
  dev: { gap: 8, padding: 12, borderRadius: 12, backgroundColor: "#f6f6f6" },
  dim: { color: "#666", fontSize: 12 },
  input: {
    minHeight: 44,
    borderWidth: 1,
    borderColor: "#ccc",
    borderRadius: 8,
    paddingHorizontal: 10,
    backgroundColor: "#fff",
  },
});
