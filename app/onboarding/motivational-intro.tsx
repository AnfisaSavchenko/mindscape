import { useRef, useEffect } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Animated,
} from "react-native";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";

export default function MotivationalIntroScreen() {
  const router = useRouter();
  const buttonScale = useRef(new Animated.Value(1)).current;
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(30)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 800,
        useNativeDriver: true,
      }),
      Animated.spring(slideAnim, {
        toValue: 0,
        friction: 8,
        tension: 40,
        useNativeDriver: true,
      }),
    ]).start();
  }, [fadeAnim, slideAnim]);

  const handleContinue = () => {
    // Navigate to main app - placeholder for now
    router.replace("/chat-placeholder");
  };

  const handlePressIn = () => {
    Animated.spring(buttonScale, {
      toValue: 0.95,
      useNativeDriver: true,
    }).start();
  };

  const handlePressOut = () => {
    Animated.spring(buttonScale, {
      toValue: 1,
      friction: 3,
      tension: 40,
      useNativeDriver: true,
    }).start();
  };

  return (
    <View style={styles.container}>
      <Animated.View
        style={[
          styles.content,
          {
            opacity: fadeAnim,
            transform: [{ translateY: slideAnim }],
          },
        ]}
      >
        {/* Steaming cup icon with heart */}
        <View style={styles.iconContainer}>
          <View style={styles.cupContainer}>
            {/* Steam lines */}
            <View style={styles.steamContainer}>
              <View style={[styles.steamLine, styles.steamLine1]} />
              <View style={[styles.steamLine, styles.steamLine2]} />
              <View style={[styles.steamLine, styles.steamLine3]} />
            </View>

            {/* Cup with heart */}
            <View style={styles.cup}>
              <Ionicons name="heart" size={60} color="#FF6B9D" />
            </View>
          </View>
        </View>

        {/* Main headline */}
        <Text style={styles.headline}>Get mental clarity</Text>

        {/* Supporting text */}
        <Text style={styles.description}>
          Untangle your thoughts. Reflect, release stress, capture joy. We&apos;ll
          keep track of the important moments — so you don&apos;t have to.
        </Text>

        {/* Page indicators */}
        <View style={styles.pageIndicators}>
          <View style={[styles.dot, styles.dotActive]} />
          <View style={styles.dot} />
          <View style={styles.dot} />
        </View>

        {/* Continue button */}
        <Animated.View style={[styles.buttonContainer, { transform: [{ scale: buttonScale }] }]}>
          <TouchableOpacity
            style={styles.button}
            onPress={handleContinue}
            onPressIn={handlePressIn}
            onPressOut={handlePressOut}
            activeOpacity={0.9}
          >
            <Text style={styles.buttonText}>Continue</Text>
          </TouchableOpacity>
        </Animated.View>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#1E1E1E",
  },
  content: {
    flex: 1,
    padding: 24,
    paddingTop: 100,
    justifyContent: "space-between",
  },
  iconContainer: {
    alignItems: "center",
    marginBottom: 40,
  },
  cupContainer: {
    alignItems: "center",
  },
  steamContainer: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "flex-end",
    marginBottom: 8,
    height: 40,
  },
  steamLine: {
    width: 3,
    backgroundColor: "rgba(255, 255, 255, 0.4)",
    borderRadius: 1.5,
    marginHorizontal: 6,
  },
  steamLine1: {
    height: 30,
  },
  steamLine2: {
    height: 40,
  },
  steamLine3: {
    height: 25,
  },
  cup: {
    width: 140,
    height: 140,
    borderRadius: 70,
    backgroundColor: "rgba(74, 158, 255, 0.15)",
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 3,
    borderColor: "rgba(74, 158, 255, 0.3)",
  },
  headline: {
    fontSize: 38,
    fontWeight: "700",
    color: "#FFFFFF",
    textAlign: "center",
    marginBottom: 20,
    lineHeight: 46,
  },
  description: {
    fontSize: 17,
    fontWeight: "400",
    color: "#B0B0B0",
    textAlign: "center",
    lineHeight: 26,
    paddingHorizontal: 10,
    marginBottom: 40,
  },
  pageIndicators: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 40,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: "#3A3A3A",
    marginHorizontal: 4,
  },
  dotActive: {
    backgroundColor: "#4A9EFF",
    width: 24,
    borderRadius: 4,
  },
  buttonContainer: {
    marginBottom: 40,
  },
  button: {
    backgroundColor: "#4A9EFF",
    paddingVertical: 18,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  buttonText: {
    color: "#FFFFFF",
    fontSize: 18,
    fontWeight: "600",
  },
});
