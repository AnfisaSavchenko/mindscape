import { useState, useEffect, useRef } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Animated,
} from "react-native";
import { useRouter } from "expo-router";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Ionicons } from "@expo/vector-icons";

interface Goal {
  id: string;
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
}

const goals: Goal[] = [
  { id: "stress", label: "Stress less", icon: "cloud-outline" },
  { id: "therapy", label: "Prepare for therapy", icon: "people-outline" },
  { id: "anxiety", label: "Manage my anxiety", icon: "heart-outline" },
  { id: "sleep", label: "Sleep well", icon: "moon-outline" },
  { id: "archive", label: "Archive my life", icon: "book-outline" },
  { id: "patterns", label: "Discover my patterns", icon: "analytics-outline" },
  { id: "present", label: "Be more present", icon: "leaf-outline" },
  { id: "other", label: "Other", icon: "ellipsis-horizontal-outline" },
];

export default function GoalSelectionScreen() {
  const router = useRouter();
  const [userName, setUserName] = useState("");
  const [selectedGoal, setSelectedGoal] = useState<string | null>(null);
  const buttonScale = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    loadUserName();
  }, []);

  const loadUserName = async () => {
    try {
      const name = await AsyncStorage.getItem("userName");
      setUserName(name || "there");
    } catch (error) {
      console.error("Error loading name:", error);
      setUserName("there");
    }
  };

  const handleGoalSelect = (goalId: string) => {
    setSelectedGoal(goalId);
  };

  const handleContinue = async () => {
    if (selectedGoal) {
      try {
        await AsyncStorage.setItem("userGoal", selectedGoal);
        router.push("/onboarding/motivational-intro");
      } catch (error) {
        console.error("Error saving goal:", error);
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
    <View style={styles.container}>
      <View style={styles.content}>
        <Text style={styles.title}>Why are you here, {userName}?</Text>

        <ScrollView
          style={styles.goalsContainer}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.goalsContent}
        >
          {goals.map((goal) => (
            <GoalItem
              key={goal.id}
              goal={goal}
              selected={selectedGoal === goal.id}
              onPress={handleGoalSelect}
            />
          ))}
        </ScrollView>

        <Animated.View style={[styles.buttonContainer, { transform: [{ scale: buttonScale }] }]}>
          <TouchableOpacity
            style={[styles.button, !selectedGoal && styles.buttonDisabled]}
            onPress={handleContinue}
            onPressIn={handlePressIn}
            onPressOut={handlePressOut}
            disabled={!selectedGoal}
            activeOpacity={0.9}
          >
            <Text style={[styles.buttonText, !selectedGoal && styles.buttonTextDisabled]}>
              Continue
            </Text>
          </TouchableOpacity>
        </Animated.View>
      </View>
    </View>
  );
}

interface GoalItemProps {
  goal: Goal;
  selected: boolean;
  onPress: (goalId: string) => void;
}

function GoalItem({ goal, selected, onPress }: GoalItemProps) {
  const scaleAnim = useRef(new Animated.Value(1)).current;

  const handlePressIn = () => {
    Animated.spring(scaleAnim, {
      toValue: 0.96,
      useNativeDriver: true,
    }).start();
  };

  const handlePressOut = () => {
    Animated.spring(scaleAnim, {
      toValue: 1,
      friction: 3,
      tension: 40,
      useNativeDriver: true,
    }).start();
  };

  return (
    <Animated.View style={{ transform: [{ scale: scaleAnim }] }}>
      <TouchableOpacity
        style={[styles.goalItem, selected && styles.goalItemSelected]}
        onPress={() => onPress(goal.id)}
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
        activeOpacity={0.9}
      >
        <View style={styles.goalIcon}>
          <Ionicons
            name={goal.icon}
            size={24}
            color={selected ? "#4A9EFF" : "#FFFFFF"}
          />
        </View>
        <Text style={[styles.goalText, selected && styles.goalTextSelected]}>
          {goal.label}
        </Text>
        {selected && (
          <View style={styles.checkmark}>
            <Ionicons name="checkmark" size={20} color="#FFFFFF" />
          </View>
        )}
      </TouchableOpacity>
    </Animated.View>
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
    paddingTop: 80,
  },
  title: {
    fontSize: 32,
    fontWeight: "600",
    color: "#FFFFFF",
    marginBottom: 32,
    lineHeight: 40,
  },
  goalsContainer: {
    flex: 1,
  },
  goalsContent: {
    paddingBottom: 20,
  },
  goalItem: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#2A2A2A",
    padding: 16,
    borderRadius: 16,
    marginBottom: 12,
    borderWidth: 2,
    borderColor: "transparent",
  },
  goalItemSelected: {
    backgroundColor: "rgba(74, 158, 255, 0.15)",
    borderColor: "#4A9EFF",
  },
  goalIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "rgba(255, 255, 255, 0.1)",
    justifyContent: "center",
    alignItems: "center",
    marginRight: 12,
  },
  goalText: {
    flex: 1,
    fontSize: 17,
    fontWeight: "500",
    color: "#FFFFFF",
  },
  goalTextSelected: {
    color: "#4A9EFF",
  },
  checkmark: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: "#4A9EFF",
    justifyContent: "center",
    alignItems: "center",
  },
  buttonContainer: {
    marginTop: 20,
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
