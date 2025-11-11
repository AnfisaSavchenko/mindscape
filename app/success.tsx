import { useEffect, useRef } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Animated,
} from "react-native";
import { useRouter } from "expo-router";
import { Ionicons } from "@expo/vector-icons";

export default function SuccessScreen() {
  const router = useRouter();
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const scaleAnim = useRef(new Animated.Value(0.5)).current;
  const pulseAnim = useRef(new Animated.Value(1)).current;
  const sparkleRotate = useRef(new Animated.Value(0)).current;
  const buttonScale = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    // Initial fade and scale in
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 600,
        useNativeDriver: true,
      }),
      Animated.spring(scaleAnim, {
        toValue: 1,
        friction: 6,
        tension: 40,
        useNativeDriver: true,
      }),
    ]).start();

    // Continuous pulse animation for heart
    Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 1.1,
          duration: 1000,
          useNativeDriver: true,
        }),
        Animated.timing(pulseAnim, {
          toValue: 1,
          duration: 1000,
          useNativeDriver: true,
        }),
      ])
    ).start();

    // Sparkle rotation animation
    Animated.loop(
      Animated.timing(sparkleRotate, {
        toValue: 1,
        duration: 3000,
        useNativeDriver: true,
      })
    ).start();
  }, [fadeAnim, scaleAnim, pulseAnim, sparkleRotate]);

  const handleContinue = () => {
    router.push("/(tabs)/insights");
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

  const spin = sparkleRotate.interpolate({
    inputRange: [0, 1],
    outputRange: ["0deg", "360deg"],
  });

  return (
    <View style={styles.container}>
      <Animated.View
        style={[
          styles.content,
          {
            opacity: fadeAnim,
            transform: [{ scale: scaleAnim }],
          },
        ]}
      >
        {/* Sparkles around heart */}
        <View style={styles.iconContainer}>
          <Animated.View
            style={[
              styles.sparkle,
              styles.sparkleTopLeft,
              { transform: [{ rotate: spin }] },
            ]}
          >
            <Ionicons name="sparkles" size={24} color="#FFD700" />
          </Animated.View>

          <Animated.View
            style={[
              styles.sparkle,
              styles.sparkleTopRight,
              { transform: [{ rotate: spin }] },
            ]}
          >
            <Ionicons name="sparkles" size={20} color="#4A9EFF" />
          </Animated.View>

          <Animated.View
            style={[
              styles.sparkle,
              styles.sparkleBottomRight,
              { transform: [{ rotate: spin }] },
            ]}
          >
            <Ionicons name="sparkles" size={22} color="#FF6B9D" />
          </Animated.View>

          {/* Heart with pulse animation */}
          <Animated.View
            style={[
              styles.heartContainer,
              {
                transform: [{ scale: pulseAnim }],
              },
            ]}
          >
            <Ionicons name="heart" size={100} color="#FF6B9D" />
          </Animated.View>
        </View>

        {/* Success message */}
        <Text style={styles.title}>Great job!</Text>
        <Text style={styles.subtitle}>
          Your thoughts have been safely recorded.
        </Text>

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
    justifyContent: "center",
    alignItems: "center",
    padding: 24,
  },
  content: {
    alignItems: "center",
    width: "100%",
  },
  iconContainer: {
    position: "relative",
    width: 200,
    height: 200,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 40,
  },
  heartContainer: {
    width: 140,
    height: 140,
    borderRadius: 70,
    backgroundColor: "rgba(255, 107, 157, 0.15)",
    justifyContent: "center",
    alignItems: "center",
  },
  sparkle: {
    position: "absolute",
  },
  sparkleTopLeft: {
    top: 20,
    left: 10,
  },
  sparkleTopRight: {
    top: 10,
    right: 20,
  },
  sparkleBottomRight: {
    bottom: 30,
    right: 10,
  },
  title: {
    fontSize: 42,
    fontWeight: "700",
    color: "#FFFFFF",
    marginBottom: 16,
    textAlign: "center",
  },
  subtitle: {
    fontSize: 17,
    fontWeight: "400",
    color: "#B0B0B0",
    textAlign: "center",
    marginBottom: 60,
    paddingHorizontal: 20,
    lineHeight: 24,
  },
  buttonContainer: {
    width: "100%",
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
