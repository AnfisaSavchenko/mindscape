import { useState, useRef } from "react";
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  TouchableOpacity,
  Animated,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import { useRouter } from "expo-router";
import AsyncStorage from "@react-native-async-storage/async-storage";

export default function NameInputScreen() {
  const router = useRouter();
  const [name, setName] = useState("");
  const buttonScale = useRef(new Animated.Value(1)).current;

  const handleContinue = async () => {
    if (name.trim()) {
      try {
        await AsyncStorage.setItem("userName", name.trim());
        Keyboard.dismiss();
        router.push("/onboarding/goal-selection");
      } catch (error) {
        console.error("Error saving name:", error);
      }
    }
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
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
    >
      <View style={styles.content}>
        <View style={styles.topSection}>
          <Text style={styles.title}>First, what should we call you?</Text>

          <View style={styles.inputContainer}>
            <TextInput
              style={styles.input}
              placeholder="Your name"
              placeholderTextColor="#666666"
              value={name}
              onChangeText={setName}
              autoFocus
              autoCapitalize="words"
              autoCorrect={false}
              returnKeyType="done"
              onSubmitEditing={handleContinue}
            />
          </View>
        </View>

        <Animated.View style={[styles.buttonContainer, { transform: [{ scale: buttonScale }] }]}>
          <TouchableOpacity
            style={[styles.button, !name.trim() && styles.buttonDisabled]}
            onPress={handleContinue}
            onPressIn={handlePressIn}
            onPressOut={handlePressOut}
            disabled={!name.trim()}
            activeOpacity={0.9}
          >
            <Text style={[styles.buttonText, !name.trim() && styles.buttonTextDisabled]}>
              Continue
            </Text>
          </TouchableOpacity>
        </Animated.View>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#1E1E1E",
  },
  content: {
    flex: 1,
    justifyContent: "space-between",
    padding: 24,
    paddingTop: 80,
  },
  topSection: {
    flex: 1,
  },
  title: {
    fontSize: 32,
    fontWeight: "600",
    color: "#FFFFFF",
    marginBottom: 40,
    lineHeight: 40,
  },
  inputContainer: {
    marginTop: 20,
  },
  input: {
    fontSize: 20,
    fontWeight: "500",
    color: "#FFFFFF",
    borderBottomWidth: 2,
    borderBottomColor: "#4A9EFF",
    paddingVertical: 12,
    paddingHorizontal: 4,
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
  buttonDisabled: {
    backgroundColor: "#2A2A2A",
  },
  buttonText: {
    color: "#FFFFFF",
    fontSize: 18,
    fontWeight: "600",
  },
  buttonTextDisabled: {
    color: "#666666",
  },
});
