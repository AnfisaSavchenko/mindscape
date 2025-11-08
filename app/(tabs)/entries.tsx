import { useState, useEffect, useRef } from "react";
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  Animated,
  ActivityIndicator,
} from "react-native";
import { useRouter } from "expo-router";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Ionicons } from "@expo/vector-icons";

const NEWELL_API_URL = process.env.EXPO_PUBLIC_NEWELL_API_URL || "https://newell.fastshot.ai";
const PROJECT_ID = process.env.EXPO_PUBLIC_PROJECT_ID || "2b21911f-a6e2-414a-95c2-e77cfd614a15";

interface JournalEntry {
  id: string;
  date: string;
  timestamp: string;
  fullText: string;
  summary?: {
    title: string;
    highlight: string;
  };
}

export default function EntriesScreen() {
  const router = useRouter();
  const [entries, setEntries] = useState<JournalEntry[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const fadeAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    loadEntries();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!isLoading) {
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 600,
        useNativeDriver: true,
      }).start();
    }
  }, [isLoading, fadeAnim]);

  const loadEntries = async () => {
    try {
      const entriesData = await AsyncStorage.getItem("journalEntries");
      if (!entriesData) {
        setEntries([]);
        setIsLoading(false);
        return;
      }

      const entriesArray = JSON.parse(entriesData);
      const sortedEntries = entriesArray.sort((a: JournalEntry, b: JournalEntry) => {
        return new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime();
      });

      // Generate summaries for each entry
      const entriesWithSummaries = await Promise.all(
        sortedEntries.map(async (entry: JournalEntry) => {
          if (entry.summary) {
            return entry;
          }
          const summary = await generateEntrySummary(entry.fullText);
          return { ...entry, summary };
        })
      );

      setEntries(entriesWithSummaries);

      // Save updated entries with summaries
      await AsyncStorage.setItem("journalEntries", JSON.stringify(entriesWithSummaries));
    } catch (error) {
      console.error("Error loading entries:", error);
      setEntries([]);
    } finally {
      setIsLoading(false);
    }
  };

  const generateEntrySummary = async (
    text: string
  ): Promise<{ title: string; highlight: string }> => {
    try {
      const prompt = `Analyze this journal entry and create a brief summary.

Journal entry: "${text}"

Please respond in this EXACT format:
TITLE: [A short, engaging title capturing the main theme, 3-6 words]
HIGHLIGHT: [A key positive or significant phrase from the entry, showing what happened or how they felt]

Example:
TITLE: Quality time with kids
HIGHLIGHT: You were choosing snacks together and laughing

Keep it personal, warm, and highlight positive or meaningful moments when possible.`;

      const response = await fetch(`${NEWELL_API_URL}/v1/generate/text`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          project_id: PROJECT_ID,
          prompt: prompt,
          max_tokens: 100,
          temperature: 0.7,
        }),
      });

      if (!response.ok) {
        throw new Error(`API error: ${response.status}`);
      }

      const result = await response.text();
      return parseSummaryResponse(result, text);
    } catch (error) {
      console.error("Error generating summary:", error);
      return {
        title: "Journal Entry",
        highlight: text.substring(0, 50) + "...",
      };
    }
  };

  const parseSummaryResponse = (
    response: string,
    fallbackText: string
  ): { title: string; highlight: string } => {
    try {
      const titleMatch = response.match(/TITLE:\s*(.+)/);
      const highlightMatch = response.match(/HIGHLIGHT:\s*(.+)/);

      return {
        title: titleMatch ? titleMatch[1].trim() : "Journal Entry",
        highlight: highlightMatch
          ? highlightMatch[1].trim()
          : fallbackText.substring(0, 60) + "...",
      };
    } catch {
      return {
        title: "Journal Entry",
        highlight: fallbackText.substring(0, 60) + "...",
      };
    }
  };

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    const today = new Date();
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);

    if (date.toDateString() === today.toDateString()) {
      return "Today";
    } else if (date.toDateString() === yesterday.toDateString()) {
      return "Yesterday";
    } else {
      return date.toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
      });
    }
  };

  const handleEntryPress = (entry: JournalEntry) => {
    router.push({
      pathname: "/entry-detail",
      params: { entryId: entry.id },
    });
  };

  if (isLoading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#4A9EFF" />
        <Text style={styles.loadingText}>Loading your entries...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <Animated.View style={[styles.content, { opacity: fadeAnim }]}>
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Love Moments</Text>
          <Text style={styles.headerSubtitle}>{entries.length} entries</Text>
        </View>

        {entries.length === 0 ? (
          <View style={styles.emptyState}>
            <Ionicons name="book-outline" size={80} color="#666666" />
            <Text style={styles.emptyTitle}>No Entries Yet</Text>
            <Text style={styles.emptyText}>
              Start journaling to capture your thoughts and moments
            </Text>
          </View>
        ) : (
          <FlatList
            data={entries}
            keyExtractor={(item) => item.id}
            renderItem={({ item, index }) => (
              <EntryCard entry={item} onPress={handleEntryPress} index={index} />
            )}
            contentContainerStyle={styles.listContent}
            showsVerticalScrollIndicator={false}
          />
        )}
      </Animated.View>
    </View>
  );

  function EntryCard({
    entry,
    onPress,
    index,
  }: {
    entry: JournalEntry;
    onPress: (entry: JournalEntry) => void;
    index: number;
  }) {
    const scaleAnim = useRef(new Animated.Value(1)).current;
    const slideAnim = useRef(new Animated.Value(30)).current;
    const opacityAnim = useRef(new Animated.Value(0)).current;

    useEffect(() => {
      Animated.parallel([
        Animated.timing(slideAnim, {
          toValue: 0,
          duration: 400,
          delay: index * 50,
          useNativeDriver: true,
        }),
        Animated.timing(opacityAnim, {
          toValue: 1,
          duration: 400,
          delay: index * 50,
          useNativeDriver: true,
        }),
      ]).start();
    }, [index, slideAnim, opacityAnim]);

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
      <Animated.View
        style={[
          {
            opacity: opacityAnim,
            transform: [{ translateY: slideAnim }, { scale: scaleAnim }],
          },
        ]}
      >
        <TouchableOpacity
          style={styles.entryCard}
          onPress={() => onPress(entry)}
          onPressIn={handlePressIn}
          onPressOut={handlePressOut}
          activeOpacity={0.9}
        >
          <View style={styles.entryHeader}>
            <View style={styles.dateContainer}>
              <Ionicons name="calendar-outline" size={16} color="#4A9EFF" />
              <Text style={styles.dateText}>{formatDate(entry.timestamp)}</Text>
            </View>
            <Ionicons name="chevron-forward" size={20} color="#666666" />
          </View>

          <Text style={styles.entryTitle}>{entry.summary?.title || "Journal Entry"}</Text>

          <View style={styles.highlightContainer}>
            <View style={styles.arrowIcon}>
              <Ionicons name="arrow-forward" size={14} color="#4A9EFF" />
            </View>
            <Text style={styles.highlightText} numberOfLines={2}>
              {entry.summary?.highlight || entry.fullText.substring(0, 80) + "..."}
            </Text>
          </View>
        </TouchableOpacity>
      </Animated.View>
    );
  }
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#1E1E1E",
  },
  content: {
    flex: 1,
  },
  header: {
    paddingHorizontal: 20,
    paddingTop: 60,
    paddingBottom: 20,
    borderBottomWidth: 1,
    borderBottomColor: "#2A2A2A",
  },
  headerTitle: {
    fontSize: 28,
    fontWeight: "700",
    color: "#FFFFFF",
  },
  headerSubtitle: {
    fontSize: 14,
    color: "#B0B0B0",
    marginTop: 4,
  },
  listContent: {
    padding: 20,
  },
  entryCard: {
    backgroundColor: "#2A2A2A",
    borderRadius: 16,
    padding: 20,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: "rgba(74, 158, 255, 0.1)",
  },
  entryHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
  },
  dateContainer: {
    flexDirection: "row",
    alignItems: "center",
  },
  dateText: {
    fontSize: 14,
    color: "#B0B0B0",
    marginLeft: 6,
  },
  entryTitle: {
    fontSize: 20,
    fontWeight: "600",
    color: "#FFFFFF",
    marginBottom: 12,
  },
  highlightContainer: {
    flexDirection: "row",
    alignItems: "flex-start",
  },
  arrowIcon: {
    marginTop: 2,
    marginRight: 8,
  },
  highlightText: {
    flex: 1,
    fontSize: 15,
    color: "#B0B0B0",
    lineHeight: 22,
  },
  loadingContainer: {
    flex: 1,
    backgroundColor: "#1E1E1E",
    justifyContent: "center",
    alignItems: "center",
  },
  loadingText: {
    fontSize: 16,
    color: "#B0B0B0",
    marginTop: 16,
  },
  emptyState: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 40,
  },
  emptyTitle: {
    fontSize: 24,
    fontWeight: "700",
    color: "#FFFFFF",
    marginTop: 20,
    marginBottom: 12,
  },
  emptyText: {
    fontSize: 16,
    color: "#B0B0B0",
    textAlign: "center",
  },
});
