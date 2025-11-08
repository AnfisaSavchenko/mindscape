import { View, Text, StyleSheet } from "react-native";
import { Ionicons } from "@expo/vector-icons";

export default function ChatPlaceholder() {
  return (
    <View style={styles.container}>
      <Ionicons name="chatbubbles-outline" size={80} color="#4A9EFF" />
      <Text style={styles.title}>AI Chat Coming Soon</Text>
      <Text style={styles.subtitle}>
        This is where the main AI chat interface will be
      </Text>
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
  title: {
    fontSize: 28,
    fontWeight: "700",
    color: "#FFFFFF",
    marginTop: 20,
    marginBottom: 12,
  },
  subtitle: {
    fontSize: 16,
    color: "#B0B0B0",
    textAlign: "center",
  },
});
