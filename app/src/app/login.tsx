// S-01 로그인 (F-AUTH-01). 시안: design/final-shots/screens-v10_2.png
// 소셜 3종은 각 개발자 콘솔 등록 후 붙인다. 지금은 개발 빌드에서만 로컬 Supabase 이메일 테스트 로그인.
import { useState } from "react";
import Feather from "@expo/vector-icons/Feather";
import { router } from "expo-router";
import { Image, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { supabase } from "../data/supabase";
import { C, F, mascot } from "../ui/theme";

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

  const social = (label: string) => (
    <Pressable key={label} disabled style={[s.social, { opacity: 0.45 }]}>
      <Text style={s.socialText}>{label}로 시작하기 (준비 중)</Text>
    </Pressable>
  );

  return (
    <ScrollView contentContainerStyle={s.root}>
      <Image source={mascot.base} style={s.mascot} />
      <Text style={s.logo}>제철도감</Text>
      <Text style={s.sub}>제철 음식 먹고, 띠부씰 모으기</Text>
      <View style={s.note}>
        <Text style={s.small}>로그인하면 씰 앨범·뱃지·찜이 내 계정에 저장돼요</Text>
      </View>

      <Pressable
        style={s.age}
        onPress={() => setAge(!age)}
        accessibilityRole="checkbox"
        accessibilityState={{ checked: age }}
      >
        <View style={[s.box, age && { backgroundColor: C.ink }]}>
          {age && <Feather name="check" size={16} color={C.cream} />}
        </View>
        <Text style={s.body}>만 14세 이상이에요</Text>
      </Pressable>
      {social("카카오")}
      {social("구글")}
      {Platform.OS === "ios" && social("Apple")}

      {__DEV__ && (
        <View style={s.dev}>
          <Text style={s.small}>개발 빌드 전용 테스트 로그인 (로컬 Supabase)</Text>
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
          <View style={{ flexDirection: "row", gap: 8 }}>
            <Pressable
              style={[s.devBtn, (!age || busy) && { opacity: 0.4 }]}
              disabled={!age || busy}
              onPress={() => devLogin(false)}
            >
              <Text style={s.socialText}>로그인</Text>
            </Pressable>
            <Pressable
              style={[s.devBtn, (!age || busy) && { opacity: 0.4 }]}
              disabled={!age || busy}
              onPress={() => devLogin(true)}
            >
              <Text style={s.socialText}>가입</Text>
            </Pressable>
          </View>
        </View>
      )}
      {!!msg && <Text style={s.body}>{msg}</Text>}
      <Pressable onPress={() => router.replace("/")} style={s.link}>
        <Text style={[s.small, { textDecorationLine: "underline" }]}>로그인 없이 둘러보기</Text>
      </Pressable>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  root: { flexGrow: 1, padding: 20, paddingTop: 72, alignItems: "stretch", gap: 12 },
  mascot: { width: 120, height: 120, alignSelf: "center" },
  logo: { fontFamily: F.title, fontSize: 40, color: C.ink, textAlign: "center" },
  sub: { fontSize: 14, color: C.muted, textAlign: "center" },
  note: {
    backgroundColor: C.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: C.line,
    padding: 12,
    marginBottom: 24,
  },
  small: { fontSize: 12, color: C.muted, textAlign: "center" },
  age: { flexDirection: "row", alignItems: "center", gap: 10, minHeight: 44 },
  box: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: C.ink,
    alignItems: "center",
    justifyContent: "center",
  },
  body: { fontSize: 14, color: C.ink },
  social: {
    height: 58,
    borderRadius: 29,
    borderWidth: 2,
    borderColor: C.ink,
    backgroundColor: C.surface,
    alignItems: "center",
    justifyContent: "center",
  },
  socialText: { fontSize: 16, fontWeight: "800", color: C.ink },
  dev: { gap: 8, padding: 12, borderRadius: 16, borderWidth: 1, borderStyle: "dashed", borderColor: C.dash },
  input: {
    minHeight: 48,
    borderWidth: 1,
    borderColor: C.line,
    borderRadius: 12,
    paddingHorizontal: 12,
    backgroundColor: C.surface,
  },
  devBtn: {
    flex: 1,
    height: 48,
    borderRadius: 24,
    borderWidth: 2,
    borderColor: C.ink,
    alignItems: "center",
    justifyContent: "center",
  },
  link: { minHeight: 44, alignItems: "center", justifyContent: "center" },
});
