import { useEffect, useRef, useState } from "react";
import { View, StyleSheet, Animated } from "react-native";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";

export default function Index() {
  const router = useRouter();
  const [isReady, setIsReady] = useState(false);
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const scaleAnim = useRef(new Animated.Value(0.8)).current;

  useEffect(() => {
    async function checkOnboardingStatus() {
      try {
        const userName = await AsyncStorage.getItem("userName");
        const hasCompletedOnboarding = userName !== null;

        // Fade in and scale animation
        Animated.parallel([
          Animated.timing(fadeAnim, {
            toValue: 1,
            duration: 800,
            useNativeDriver: true,
          }),
          Animated.spring(scaleAnim, {
            toValue: 1,
            friction: 8,
            tension: 40,
            useNativeDriver: true,
          }),
        ]).start();

        // Navigate after delay
        setTimeout(() => {
          if (hasCompletedOnboarding) {
            router.replace("/(tabs)/journal");
          } else {
            router.replace("/onboarding/name-input");
          }
        }, 2500);

        setIsReady(true);
      } catch (error) {
        console.error("Error checking onboarding status:", error);
        // Default to onboarding if there's an error
        setTimeout(() => {
          router.replace("/onboarding/name-input");
        }, 2500);
        setIsReady(true);
      }
    }

    checkOnboardingStatus();
  }, [fadeAnim, scaleAnim, router]);

  if (!isReady) {
    return null;
  }

  return (
    <View style={styles.container}>
      <Animated.View
        style={[
          styles.logoContainer,
          {
            opacity: fadeAnim,
            transform: [{ scale: scaleAnim }],
          },
        ]}
      >
        {/* JOMO logo - using a flower/lotus icon as placeholder */}
        <View style={styles.logoCircle}>
          <Ionicons name="flower" size={80} color="#4A9EFF" />
        </View>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#1E1E1E",
    justifyContent: "center",
    alignItems: "center",
  },
  logoContainer: {
    alignItems: "center",
    justifyContent: "center",
  },
  logoCircle: {
    width: 160,
    height: 160,
    borderRadius: 80,
    backgroundColor: "rgba(74, 158, 255, 0.15)",
    justifyContent: "center",
    alignItems: "center",
  },
});
