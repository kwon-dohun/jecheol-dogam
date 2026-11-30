// /dev/* 는 개발 빌드 전용 (CLAUDE.md, 리뷰 S-09). 릴리스에서 딥링크로 열면 홈으로 보낸다.
import { Redirect, Stack } from "expo-router";

export default function DevLayout() {
  if (!__DEV__) return <Redirect href="/" />;
  return <Stack screenOptions={{ headerShown: false }} />;
}
