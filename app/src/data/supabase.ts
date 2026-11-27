// Supabase 클라이언트 (Supabase 공식 Expo 예제 방식: 세션은 expo-sqlite localStorage에 저장)
import "react-native-url-polyfill/auto.js";
import "expo-sqlite/localStorage/install";
import { createClient } from "@supabase/supabase-js";
import { AppState } from "react-native";

export const supabase = createClient(
  process.env.EXPO_PUBLIC_SUPABASE_URL!,
  process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY!,
  {
    auth: { storage: localStorage, autoRefreshToken: true, persistSession: true, detectSessionInUrl: false },
  },
);

// RN에서는 앱이 앞에 있을 때만 토큰을 갱신한다 (공식 문서 권장, 한 번만 등록)
AppState.addEventListener("change", (s) =>
  s === "active" ? supabase.auth.startAutoRefresh() : supabase.auth.stopAutoRefresh(),
);
