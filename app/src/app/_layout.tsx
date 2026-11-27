import { BagelFatOne_400Regular } from "@expo-google-fonts/bagel-fat-one";
import { SpaceGrotesk_700Bold } from "@expo-google-fonts/space-grotesk";
import { useFonts } from "expo-font";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { C } from "../ui/theme";

export default function RootLayout() {
  const [loaded] = useFonts({ BagelFatOne_400Regular, SpaceGrotesk_700Bold });
  if (!loaded) return null; // 글꼴은 앱에 들어 있어 순간이다
  return (
    <>
      <StatusBar style="dark" />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: C.cream } }} />
    </>
  );
}
