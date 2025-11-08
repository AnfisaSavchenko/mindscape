import { useState, useEffect, useRef } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Animated,
  ActivityIndicator,
  Modal,
} from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Ionicons } from "@expo/vector-icons";

const NEWELL_API_URL = process.env.EXPO_PUBLIC_NEWELL_API_URL || "https://newell.fastshot.ai";
const PROJECT_ID = process.env.EXPO_PUBLIC_PROJECT_ID || "2b21911f-a6e2-414a-95c2-e77cfd614a15";

interface Emotion {
  name: string;
  percentage: number;
  color: string;
}

interface AnalysisData {
  emotions: Emotion[];
  patterns: string;
}

export default function InsightsScreen() {
  const [analysisData, setAnalysisData] = useState<AnalysisData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [showWeeklyReport, setShowWeeklyReport] = useState(false);
  const [weeklyReport, setWeeklyReport] = useState("");
  const [isGeneratingReport, setIsGeneratingReport] = useState(false);
  const fadeAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    loadAndAnalyzeEntries();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (analysisData) {
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 600,
        useNativeDriver: true,
      }).start();
    }
  }, [analysisData, fadeAnim]);

  const loadAndAnalyzeEntries = async () => {
    try {
      const entries = await AsyncStorage.getItem("journalEntries");
      if (!entries) {
        setAnalysisData({
          emotions: [],
          patterns: "Start journaling to see your emotional insights!",
        });
        setIsLoading(false);
        return;
      }

      const entriesArray = JSON.parse(entries);
      if (entriesArray.length === 0) {
        setAnalysisData({
          emotions: [],
          patterns: "Start journaling to see your emotional insights!",
        });
        setIsLoading(false);
        return;
      }

      // Combine all journal text
      const allText = entriesArray.map((entry: any) => entry.fullText).join(" ");

      // Analyze with AI
      const analysis = await analyzeEmotions(allText);
      setAnalysisData(analysis);
    } catch (error) {
      console.error("Error loading entries:", error);
      setAnalysisData({
        emotions: [],
        patterns: "Unable to load insights. Please try again.",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const analyzeEmotions = async (text: string): Promise<AnalysisData> => {
    try {
      const prompt = `Analyze the following journal entries and identify emotional patterns.

Journal text: "${text}"

Please respond in this EXACT format:
EMOTIONS:
- [Emotion1]: [percentage]%
- [Emotion2]: [percentage]%
- [Emotion3]: [percentage]%
- [Emotion4]: [percentage]%
- [Emotion5]: [percentage]%

PATTERNS:
[2-3 concise sentences about recurring themes or patterns]

Example format:
EMOTIONS:
- Joy: 35%
- Anxiety: 25%
- Gratitude: 20%
- Stress: 12%
- Hope: 8%

PATTERNS:
You frequently reflect on family relationships and work-life balance. Positive moments often involve quality time with loved ones. Stress patterns emerge around deadline-related situations.`;

      const response = await fetch(`${NEWELL_API_URL}/v1/generate/text`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          project_id: PROJECT_ID,
          prompt: prompt,
          max_tokens: 300,
          temperature: 0.7,
        }),
      });

      if (!response.ok) {
        throw new Error(`API error: ${response.status}`);
      }

      const result = await response.text();
      return parseAnalysisResponse(result);
    } catch (error) {
      console.error("Error analyzing emotions:", error);
      return {
        emotions: [
          { name: "Reflective", percentage: 40, color: "#4A9EFF" },
          { name: "Hopeful", percentage: 30, color: "#FF6B9D" },
          { name: "Thoughtful", percentage: 30, color: "#FFD700" },
        ],
        patterns: "Your journal entries show a thoughtful approach to self-reflection.",
      };
    }
  };

  const parseAnalysisResponse = (text: string): AnalysisData => {
    const emotions: Emotion[] = [];
    const emotionColors = ["#4A9EFF", "#FF6B9D", "#FFD700", "#9D50FF", "#50C878"];

    try {
      const emotionsMatch = text.match(/EMOTIONS:([\s\S]*?)PATTERNS:/);
      const patternsMatch = text.match(/PATTERNS:([\s\S]*?)$/);

      if (emotionsMatch) {
        const emotionLines = emotionsMatch[1].trim().split("\n");
        emotionLines.forEach((line, index) => {
          const match = line.match(/- (.*?):\s*(\d+)%/);
          if (match && index < 5) {
            emotions.push({
              name: match[1].trim(),
              percentage: parseInt(match[2]),
              color: emotionColors[index % emotionColors.length],
            });
          }
        });
      }

      const patterns = patternsMatch ? patternsMatch[1].trim() : "Continue journaling to discover patterns.";

      return { emotions, patterns };
    } catch (error) {
      console.error("Error parsing analysis:", error);
      return {
        emotions: [],
        patterns: "Analysis is being processed. Check back soon!",
      };
    }
  };

  const generateWeeklyReport = async () => {
    setIsGeneratingReport(true);
    try {
      const entries = await AsyncStorage.getItem("journalEntries");
      if (!entries) {
        setWeeklyReport("No entries available for report generation.");
        setShowWeeklyReport(true);
        return;
      }

      const entriesArray = JSON.parse(entries);
      const sevenDaysAgo = new Date();
      sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

      const recentEntries = entriesArray.filter((entry: any) => {
        return new Date(entry.timestamp) >= sevenDaysAgo;
      });

      if (recentEntries.length === 0) {
        setWeeklyReport("No entries from the past 7 days. Keep journaling!");
        setShowWeeklyReport(true);
        return;
      }

      const weekText = recentEntries.map((entry: any) => entry.fullText).join("\n\n");

      const prompt = `Create a detailed weekly psychological report based on these journal entries from the past 7 days.

Journal entries:
${weekText}

Please create a comprehensive report with these sections:

EXECUTIVE SUMMARY:
[2-3 sentences summarizing overall emotional state]

MOOD PATTERN ANALYSIS:
[Detailed analysis of emotional trends and triggers]

POSITIVE COPING STRATEGIES:
[Identify and reinforce healthy patterns observed]

RECOMMENDATIONS FOR UPCOMING WEEK:
[Actionable suggestions for continued well-being]

Keep the tone professional yet warm and supportive.`;

      const response = await fetch(`${NEWELL_API_URL}/v1/generate/text`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          project_id: PROJECT_ID,
          prompt: prompt,
          max_tokens: 800,
          temperature: 0.7,
        }),
      });

      if (!response.ok) {
        throw new Error(`API error: ${response.status}`);
      }

      const report = await response.text();
      setWeeklyReport(report);
      setShowWeeklyReport(true);
    } catch (error) {
      console.error("Error generating weekly report:", error);
      setWeeklyReport("Unable to generate report. Please try again later.");
      setShowWeeklyReport(true);
    } finally {
      setIsGeneratingReport(false);
    }
  };

  if (isLoading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#4A9EFF" />
        <Text style={styles.loadingText}>Analyzing your insights...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <Animated.View style={[styles.content, { opacity: fadeAnim }]}>
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Emotional Insights</Text>
        </View>

        <ScrollView style={styles.scrollView} contentContainerStyle={styles.scrollContent}>
          {analysisData && analysisData.emotions.length > 0 ? (
            <>
              <Text style={styles.sectionTitle}>Your Emotional Landscape</Text>
              <View style={styles.bubblesContainer}>
                {analysisData.emotions.map((emotion, index) => (
                  <EmotionBubble key={index} emotion={emotion} index={index} />
                ))}
              </View>

              <View style={styles.patternsCard}>
                <View style={styles.patternsHeader}>
                  <Ionicons name="bulb-outline" size={24} color="#FFD700" />
                  <Text style={styles.patternsTitle}>Recurring Patterns</Text>
                </View>
                <Text style={styles.patternsText}>{analysisData.patterns}</Text>
              </View>

              <TouchableOpacity
                style={styles.reportButton}
                onPress={generateWeeklyReport}
                disabled={isGeneratingReport}
              >
                {isGeneratingReport ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <>
                    <Ionicons name="document-text-outline" size={20} color="#FFFFFF" />
                    <Text style={styles.reportButtonText}>Generate Weekly Report</Text>
                  </>
                )}
              </TouchableOpacity>
            </>
          ) : (
            <View style={styles.emptyState}>
              <Ionicons name="analytics-outline" size={80} color="#666666" />
              <Text style={styles.emptyTitle}>No Insights Yet</Text>
              <Text style={styles.emptyText}>{analysisData?.patterns}</Text>
            </View>
          )}
        </ScrollView>
      </Animated.View>

      <Modal
        visible={showWeeklyReport}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setShowWeeklyReport(false)}
      >
        <View style={styles.modalContainer}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>Weekly Report</Text>
            <TouchableOpacity onPress={() => setShowWeeklyReport(false)}>
              <Ionicons name="close" size={28} color="#FFFFFF" />
            </TouchableOpacity>
          </View>
          <ScrollView style={styles.modalContent}>
            <Text style={styles.reportText}>{weeklyReport}</Text>
          </ScrollView>
        </View>
      </Modal>
    </View>
  );
}

function EmotionBubble({ emotion, index }: { emotion: Emotion; index: number }) {
  const scaleAnim = useRef(new Animated.Value(0)).current;
  const floatAnim = useRef(new Animated.Value(0)).current;
  const [isPressed, setIsPressed] = useState(false);

  useEffect(() => {
    Animated.spring(scaleAnim, {
      toValue: 1,
      friction: 8,
      tension: 40,
      delay: index * 100,
      useNativeDriver: true,
    }).start();

    Animated.loop(
      Animated.sequence([
        Animated.timing(floatAnim, {
          toValue: 1,
          duration: 2000 + index * 200,
          useNativeDriver: true,
        }),
        Animated.timing(floatAnim, {
          toValue: 0,
          duration: 2000 + index * 200,
          useNativeDriver: true,
        }),
      ])
    ).start();
  }, [scaleAnim, floatAnim, index]);

  const handlePress = () => {
    setIsPressed(true);
    Animated.sequence([
      Animated.spring(scaleAnim, {
        toValue: 1.2,
        friction: 8,
        useNativeDriver: true,
      }),
      Animated.spring(scaleAnim, {
        toValue: 1,
        friction: 8,
        useNativeDriver: true,
      }),
    ]).start(() => setIsPressed(false));
  };

  const size = 60 + emotion.percentage * 0.8;
  const translateY = floatAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0, -10],
  });

  return (
    <TouchableOpacity activeOpacity={0.8} onPress={handlePress} disabled={isPressed}>
      <Animated.View
        style={[
          styles.bubble,
          {
            width: size,
            height: size,
            borderRadius: size / 2,
            backgroundColor: emotion.color,
            transform: [{ scale: scaleAnim }, { translateY }],
          },
        ]}
      >
        <Text style={styles.bubblePercentage}>{emotion.percentage}%</Text>
        <Text style={styles.bubbleName}>{emotion.name}</Text>
      </Animated.View>
    </TouchableOpacity>
  );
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
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: 20,
  },
  sectionTitle: {
    fontSize: 20,
    fontWeight: "600",
    color: "#FFFFFF",
    marginBottom: 24,
  },
  bubblesContainer: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
    alignItems: "center",
    paddingVertical: 20,
    minHeight: 250,
  },
  bubble: {
    justifyContent: "center",
    alignItems: "center",
    margin: 8,
    opacity: 0.9,
  },
  bubblePercentage: {
    fontSize: 18,
    fontWeight: "700",
    color: "#FFFFFF",
  },
  bubbleName: {
    fontSize: 12,
    fontWeight: "600",
    color: "#FFFFFF",
    marginTop: 4,
  },
  patternsCard: {
    backgroundColor: "#2A2A2A",
    borderRadius: 16,
    padding: 20,
    marginTop: 24,
  },
  patternsHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 12,
  },
  patternsTitle: {
    fontSize: 18,
    fontWeight: "600",
    color: "#FFFFFF",
    marginLeft: 12,
  },
  patternsText: {
    fontSize: 16,
    color: "#B0B0B0",
    lineHeight: 24,
  },
  reportButton: {
    flexDirection: "row",
    backgroundColor: "#4A9EFF",
    paddingVertical: 16,
    paddingHorizontal: 24,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 24,
  },
  reportButtonText: {
    fontSize: 16,
    fontWeight: "600",
    color: "#FFFFFF",
    marginLeft: 8,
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
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 80,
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
    paddingHorizontal: 40,
  },
  modalContainer: {
    flex: 1,
    backgroundColor: "#1E1E1E",
  },
  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingTop: 60,
    paddingBottom: 20,
    borderBottomWidth: 1,
    borderBottomColor: "#2A2A2A",
  },
  modalTitle: {
    fontSize: 24,
    fontWeight: "700",
    color: "#FFFFFF",
  },
  modalContent: {
    flex: 1,
    padding: 20,
  },
  reportText: {
    fontSize: 16,
    color: "#E0E0E0",
    lineHeight: 26,
  },
});
