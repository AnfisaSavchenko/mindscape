import { Stack } from "expo-router";

export default function OnboardingLayout() {
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: "#1E1E1E" },
        animation: "fade",
      }}
    >
      <Stack.Screen name="splash" />
      <Stack.Screen name="name-input" />
      <Stack.Screen name="goal-selection" />
      <Stack.Screen name="motivational-intro" />
    </Stack>
  );
}
