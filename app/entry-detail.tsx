import { useState, useEffect, useRef } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Animated,
  ActivityIndicator,
} from "react-native";
import { useRouter, useLocalSearchParams } from "expo-router";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Ionicons } from "@expo/vector-icons";

interface Message {
  text: string;
  isUser: boolean;
  timestamp: string;
}

interface JournalEntry {
  id: string;
  date: string;
  timestamp: string;
  fullText: string;
  messages: Message[];
}

export default function EntryDetailScreen() {
  const router = useRouter();
  const params = useLocalSearchParams();
  const [entry, setEntry] = useState<JournalEntry | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(30)).current;

  useEffect(() => {
    loadEntry();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params.entryId]);

  useEffect(() => {
    if (entry) {
      Animated.parallel([
        Animated.timing(fadeAnim, {
          toValue: 1,
          duration: 600,
          useNativeDriver: true,
        }),
        Animated.spring(slideAnim, {
          toValue: 0,
          friction: 8,
          tension: 40,
          useNativeDriver: true,
        }),
      ]).start();
    }
  }, [entry, fadeAnim, slideAnim]);

  const loadEntry = async () => {
    try {
      const entriesData = await AsyncStorage.getItem("journalEntries");
      if (!entriesData) {
        setIsLoading(false);
        return;
      }

      const entriesArray = JSON.parse(entriesData);
      const foundEntry = entriesArray.find((e: JournalEntry) => e.id === params.entryId);

      if (foundEntry) {
        setEntry(foundEntry);
      }
    } catch (error) {
      console.error("Error loading entry:", error);
    } finally {
      setIsLoading(false);
    }
  };

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString("en-US", {
      weekday: "long",
      year: "numeric",
      month: "long",
      day: "numeric",
    });
  };

  const formatTime = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleTimeString("en-US", {
      hour: "numeric",
      minute: "2-digit",
    });
  };

  if (isLoading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#4A9EFF" />
      </View>
    );
  }

  if (!entry) {
    return (
      <View style={styles.container}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
            <Ionicons name="arrow-back" size={24} color="#FFFFFF" />
          </TouchableOpacity>
        </View>
        <View style={styles.emptyState}>
          <Text style={styles.emptyText}>Entry not found</Text>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <Ionicons name="arrow-back" size={24} color="#FFFFFF" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Entry Details</Text>
        <View style={styles.headerSpacer} />
      </View>

      <Animated.View
        style={[
          styles.content,
          {
            opacity: fadeAnim,
            transform: [{ translateY: slideAnim }],
          },
        ]}
      >
        <ScrollView
          style={styles.scrollView}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.dateHeader}>
            <View style={styles.dateIconContainer}>
              <Ionicons name="calendar" size={24} color="#4A9EFF" />
            </View>
            <View style={styles.dateInfo}>
              <Text style={styles.dateText}>{formatDate(entry.timestamp)}</Text>
              <Text style={styles.timeText}>{formatTime(entry.timestamp)}</Text>
            </View>
          </View>

          {entry.messages && entry.messages.length > 0 ? (
            <View style={styles.conversationContainer}>
              <Text style={styles.conversationTitle}>Full Conversation</Text>
              {entry.messages.map((message, index) => (
                <ConversationBubble key={index} message={message} index={index} />
              ))}
            </View>
          ) : (
            <View style={styles.textContainer}>
              <Text style={styles.entryText}>{entry.fullText}</Text>
            </View>
          )}
        </ScrollView>
      </Animated.View>
    </View>
  );
}

function ConversationBubble({ message, index }: { message: Message; index: number }) {
  const scaleAnim = useRef(new Animated.Value(0.8)).current;

  useEffect(() => {
    Animated.spring(scaleAnim, {
      toValue: 1,
      friction: 8,
      tension: 100,
      delay: index * 100,
      useNativeDriver: true,
    }).start();
  }, [scaleAnim, index]);

  return (
    <Animated.View
      style={[
        styles.messageBubble,
        message.isUser ? styles.userBubble : styles.aiBubble,
        { transform: [{ scale: scaleAnim }] },
      ]}
    >
      {!message.isUser && (
        <View style={styles.aiIconContainer}>
          <Ionicons name="sparkles" size={14} color="#4A9EFF" />
        </View>
      )}
      <Text style={[styles.messageText, message.isUser && styles.userMessageText]}>
        {message.text}
      </Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#1E1E1E",
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingTop: 60,
    paddingBottom: 20,
    borderBottomWidth: 1,
    borderBottomColor: "#2A2A2A",
  },
  backButton: {
    width: 40,
    height: 40,
    justifyContent: "center",
    alignItems: "flex-start",
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: "600",
    color: "#FFFFFF",
  },
  headerSpacer: {
    width: 40,
  },
  content: {
    flex: 1,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: 20,
  },
  dateHeader: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#2A2A2A",
    padding: 16,
    borderRadius: 12,
    marginBottom: 24,
  },
  dateIconContainer: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: "rgba(74, 158, 255, 0.15)",
    justifyContent: "center",
    alignItems: "center",
    marginRight: 16,
  },
  dateInfo: {
    flex: 1,
  },
  dateText: {
    fontSize: 16,
    fontWeight: "600",
    color: "#FFFFFF",
    marginBottom: 4,
  },
  timeText: {
    fontSize: 14,
    color: "#B0B0B0",
  },
  conversationContainer: {
    marginBottom: 20,
  },
  conversationTitle: {
    fontSize: 18,
    fontWeight: "600",
    color: "#FFFFFF",
    marginBottom: 16,
  },
  messageBubble: {
    maxWidth: "85%",
    padding: 16,
    borderRadius: 16,
    marginBottom: 12,
  },
  aiBubble: {
    alignSelf: "flex-start",
    backgroundColor: "#2A2A2A",
    borderBottomLeftRadius: 4,
  },
  userBubble: {
    alignSelf: "flex-end",
    backgroundColor: "#4A9EFF",
    borderBottomRightRadius: 4,
  },
  aiIconContainer: {
    position: "absolute",
    top: -6,
    left: 8,
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: "#1E1E1E",
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 2,
    borderColor: "#2A2A2A",
  },
  messageText: {
    fontSize: 16,
    color: "#FFFFFF",
    lineHeight: 22,
  },
  userMessageText: {
    color: "#FFFFFF",
  },
  textContainer: {
    backgroundColor: "#2A2A2A",
    padding: 20,
    borderRadius: 16,
  },
  entryText: {
    fontSize: 16,
    color: "#E0E0E0",
    lineHeight: 26,
  },
  loadingContainer: {
    flex: 1,
    backgroundColor: "#1E1E1E",
    justifyContent: "center",
    alignItems: "center",
  },
  emptyState: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  emptyText: {
    fontSize: 18,
    color: "#B0B0B0",
  },
});
