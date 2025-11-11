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

type TimePeriod = "7days" | "30days" | "all";

interface ReportData {
  topEmotions: { emotion: string; emoji: string }[];
  peopleMentioned: string[];
  insightfulQuotes: string[];
}

export default function InsightsScreen() {
  const [analysisData, setAnalysisData] = useState<AnalysisData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [showWeeklyReport, setShowWeeklyReport] = useState(false);
  const [reportData, setReportData] = useState<ReportData | null>(null);
  const [isGeneratingReport, setIsGeneratingReport] = useState(false);
  const [selectedTimePeriod, setSelectedTimePeriod] = useState<TimePeriod>("7days");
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

  const getFilteredEntries = (entriesArray: any[], period: TimePeriod) => {
    if (period === "all") {
      return entriesArray;
    }

    const daysBack = period === "7days" ? 7 : 30;
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - daysBack);

    return entriesArray.filter((entry: any) => {
      return new Date(entry.timestamp) >= cutoffDate;
    });
  };

  const generateTherapistReport = async () => {
    setIsGeneratingReport(true);
    try {
      const entries = await AsyncStorage.getItem("journalEntries");
      if (!entries) {
        setReportData({
          topEmotions: [],
          peopleMentioned: [],
          insightfulQuotes: [],
        });
        setShowWeeklyReport(true);
        setIsGeneratingReport(false);
        return;
      }

      const entriesArray = JSON.parse(entries);
      const filteredEntries = getFilteredEntries(entriesArray, selectedTimePeriod);

      if (filteredEntries.length === 0) {
        setReportData({
          topEmotions: [],
          peopleMentioned: [],
          insightfulQuotes: [],
        });
        setShowWeeklyReport(true);
        setIsGeneratingReport(false);
        return;
      }

      const journalText = filteredEntries.map((entry: any) => entry.fullText).join("\n\n");

      const prompt = `You are an expert Gestalt therapist analyzing journal entries. Your task is to provide deep, personal insights that promote self-awareness.

Journal entries:
${journalText}

Generate a structured report in the following EXACT format:

TOP_EMOTIONS:
- [Emotion1] [emoji]
- [Emotion2] [emoji]
- [Emotion3] [emoji]
- [Emotion4] [emoji]
- [Emotion5] [emoji]

PEOPLE_MENTIONED:
- [Name1]
- [Name2]
- [Name3]

INSIGHTFUL_QUOTES:
- "[Direct quote from journal that captures a key feeling or moment]"
- "[Another meaningful quote]"
- "[A third impactful quote]"

Requirements:
- Each emotion MUST be followed by a relevant emoji (e.g., "Joy 😊", "Anxiety 😰", "Hope 🌟")
- Identify actual people mentioned by name in the entries
- Pull direct, word-for-word quotes from the journal that are insightful or emotionally significant
- Keep quotes concise (1-2 sentences max)
- Focus on self-awareness and patterns

Example format:
TOP_EMOTIONS:
- Joy 😊
- Anxiety 😰
- Gratitude 🙏
- Frustration 😤
- Hope 🌟

PEOPLE_MENTIONED:
- Sarah
- Mom
- Jake

INSIGHTFUL_QUOTES:
- "I realized I've been avoiding difficult conversations because I fear conflict."
- "Today I felt truly present with my family for the first time in weeks."
- "My stress always peaks when I compare myself to others on social media."`;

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

      const result = await response.text();
      const parsedReport = parseTherapistReport(result);
      setReportData(parsedReport);
      setShowWeeklyReport(true);
    } catch (error) {
      console.error("Error generating report:", error);
      setReportData({
        topEmotions: [{ emotion: "Unable to generate", emoji: "❓" }],
        peopleMentioned: ["Error occurred"],
        insightfulQuotes: ["Please try again later."],
      });
      setShowWeeklyReport(true);
    } finally {
      setIsGeneratingReport(false);
    }
  };

  const parseTherapistReport = (text: string): ReportData => {
    const report: ReportData = {
      topEmotions: [],
      peopleMentioned: [],
      insightfulQuotes: [],
    };

    try {
      // Parse top emotions
      const emotionsMatch = text.match(/TOP_EMOTIONS:([\s\S]*?)PEOPLE_MENTIONED:/);
      if (emotionsMatch) {
        const emotionLines = emotionsMatch[1].trim().split("\n");
        emotionLines.forEach((line) => {
          const match = line.match(/- (.+)/);
          if (match) {
            const emotionText = match[1].trim();
            // Split on last space to separate emoji from emotion name
            const parts = emotionText.split(" ");
            if (parts.length >= 2) {
              const emoji = parts[parts.length - 1];
              const emotion = parts.slice(0, -1).join(" ");
              report.topEmotions.push({ emotion, emoji });
            } else {
              report.topEmotions.push({ emotion: emotionText, emoji: "💭" });
            }
          }
        });
      }

      // Parse people mentioned
      const peopleMatch = text.match(/PEOPLE_MENTIONED:([\s\S]*?)INSIGHTFUL_QUOTES:/);
      if (peopleMatch) {
        const peopleLines = peopleMatch[1].trim().split("\n");
        peopleLines.forEach((line) => {
          const match = line.match(/- (.+)/);
          if (match) {
            report.peopleMentioned.push(match[1].trim());
          }
        });
      }

      // Parse quotes
      const quotesMatch = text.match(/INSIGHTFUL_QUOTES:([\s\S]*?)$/);
      if (quotesMatch) {
        const quoteLines = quotesMatch[1].trim().split("\n");
        quoteLines.forEach((line) => {
          const match = line.match(/- "(.+?)"/);
          if (match) {
            report.insightfulQuotes.push(match[1].trim());
          }
        });
      }

      return report;
    } catch (error) {
      console.error("Error parsing report:", error);
      return report;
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

              <View style={styles.reportSection}>
                <Text style={styles.reportSectionTitle}>Generate Therapist Report</Text>
                <Text style={styles.reportSectionSubtitle}>
                  Select a time period for your personalized insights
                </Text>

                <View style={styles.timePeriodContainer}>
                  <TouchableOpacity
                    style={[
                      styles.timePeriodButton,
                      selectedTimePeriod === "7days" && styles.timePeriodButtonActive,
                    ]}
                    onPress={() => setSelectedTimePeriod("7days")}
                  >
                    <Text
                      style={[
                        styles.timePeriodText,
                        selectedTimePeriod === "7days" && styles.timePeriodTextActive,
                      ]}
                    >
                      Last 7 Days
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[
                      styles.timePeriodButton,
                      selectedTimePeriod === "30days" && styles.timePeriodButtonActive,
                    ]}
                    onPress={() => setSelectedTimePeriod("30days")}
                  >
                    <Text
                      style={[
                        styles.timePeriodText,
                        selectedTimePeriod === "30days" && styles.timePeriodTextActive,
                      ]}
                    >
                      Last 30 Days
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[
                      styles.timePeriodButton,
                      selectedTimePeriod === "all" && styles.timePeriodButtonActive,
                    ]}
                    onPress={() => setSelectedTimePeriod("all")}
                  >
                    <Text
                      style={[
                        styles.timePeriodText,
                        selectedTimePeriod === "all" && styles.timePeriodTextActive,
                      ]}
                    >
                      All Time
                    </Text>
                  </TouchableOpacity>
                </View>

                <TouchableOpacity
                  style={styles.reportButton}
                  onPress={generateTherapistReport}
                  disabled={isGeneratingReport}
                >
                  {isGeneratingReport ? (
                    <ActivityIndicator size="small" color="#FFFFFF" />
                  ) : (
                    <>
                      <Ionicons name="document-text-outline" size={20} color="#FFFFFF" />
                      <Text style={styles.reportButtonText}>Generate Report</Text>
                    </>
                  )}
                </TouchableOpacity>
              </View>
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
            <Text style={styles.modalTitle}>Therapist Report</Text>
            <TouchableOpacity onPress={() => setShowWeeklyReport(false)}>
              <Ionicons name="close" size={28} color="#FFFFFF" />
            </TouchableOpacity>
          </View>
          <ScrollView style={styles.modalContent} contentContainerStyle={styles.modalScrollContent}>
            {reportData ? (
              <>
                {/* Top Emotions Section */}
                <View style={styles.reportSectionCard}>
                  <View style={styles.reportCardHeader}>
                    <Ionicons name="heart" size={24} color="#FF6B9D" />
                    <Text style={styles.reportCardTitle}>Top Emotions</Text>
                  </View>
                  {reportData.topEmotions.length > 0 ? (
                    <View style={styles.emotionsGrid}>
                      {reportData.topEmotions.map((item, index) => (
                        <View key={index} style={styles.emotionItem}>
                          <Text style={styles.emotionEmoji}>{item.emoji}</Text>
                          <Text style={styles.emotionName}>{item.emotion}</Text>
                        </View>
                      ))}
                    </View>
                  ) : (
                    <Text style={styles.emptyReportText}>No emotions identified</Text>
                  )}
                </View>

                {/* People Mentioned Section */}
                <View style={styles.reportSectionCard}>
                  <View style={styles.reportCardHeader}>
                    <Ionicons name="people" size={24} color="#4A9EFF" />
                    <Text style={styles.reportCardTitle}>People Mentioned</Text>
                  </View>
                  {reportData.peopleMentioned.length > 0 ? (
                    <View style={styles.peopleList}>
                      {reportData.peopleMentioned.map((person, index) => (
                        <View key={index} style={styles.personItem}>
                          <Ionicons name="person-circle-outline" size={20} color="#4A9EFF" />
                          <Text style={styles.personName}>{person}</Text>
                        </View>
                      ))}
                    </View>
                  ) : (
                    <Text style={styles.emptyReportText}>No people mentioned</Text>
                  )}
                </View>

                {/* Insightful Quotes Section */}
                <View style={styles.reportSectionCard}>
                  <View style={styles.reportCardHeader}>
                    <Ionicons name="chatbox-ellipses" size={24} color="#FFD700" />
                    <Text style={styles.reportCardTitle}>Insightful Quotes</Text>
                  </View>
                  {reportData.insightfulQuotes.length > 0 ? (
                    <View style={styles.quotesList}>
                      {reportData.insightfulQuotes.map((quote, index) => (
                        <View key={index} style={styles.quoteItem}>
                          <Ionicons
                            name="chatbubble-ellipses-outline"
                            size={20}
                            color="#FFD700"
                            style={styles.quoteIcon}
                          />
                          <Text style={styles.quoteText}>{quote}</Text>
                        </View>
                      ))}
                    </View>
                  ) : (
                    <Text style={styles.emptyReportText}>No quotes extracted</Text>
                  )}
                </View>
              </>
            ) : (
              <Text style={styles.emptyReportText}>No report data available</Text>
            )}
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
  reportSection: {
    marginTop: 32,
  },
  reportSectionTitle: {
    fontSize: 20,
    fontWeight: "600",
    color: "#FFFFFF",
    marginBottom: 8,
  },
  reportSectionSubtitle: {
    fontSize: 14,
    color: "#B0B0B0",
    marginBottom: 16,
  },
  timePeriodContainer: {
    flexDirection: "row",
    gap: 12,
    marginBottom: 20,
  },
  timePeriodButton: {
    flex: 1,
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 12,
    backgroundColor: "#2A2A2A",
    borderWidth: 2,
    borderColor: "#2A2A2A",
    alignItems: "center",
  },
  timePeriodButtonActive: {
    backgroundColor: "rgba(74, 158, 255, 0.15)",
    borderColor: "#4A9EFF",
  },
  timePeriodText: {
    fontSize: 14,
    fontWeight: "600",
    color: "#B0B0B0",
  },
  timePeriodTextActive: {
    color: "#4A9EFF",
  },
  reportButton: {
    flexDirection: "row",
    backgroundColor: "#4A9EFF",
    paddingVertical: 16,
    paddingHorizontal: 24,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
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
  },
  modalScrollContent: {
    padding: 20,
  },
  reportSectionCard: {
    backgroundColor: "#2A2A2A",
    borderRadius: 16,
    padding: 20,
    marginBottom: 20,
  },
  reportCardHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 16,
  },
  reportCardTitle: {
    fontSize: 20,
    fontWeight: "700",
    color: "#FFFFFF",
    marginLeft: 12,
  },
  emotionsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
  },
  emotionItem: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#1E1E1E",
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 12,
    minWidth: "45%",
  },
  emotionEmoji: {
    fontSize: 24,
    marginRight: 10,
  },
  emotionName: {
    fontSize: 16,
    fontWeight: "600",
    color: "#FFFFFF",
  },
  peopleList: {
    gap: 12,
  },
  personItem: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#1E1E1E",
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 12,
  },
  personName: {
    fontSize: 16,
    fontWeight: "600",
    color: "#FFFFFF",
    marginLeft: 12,
  },
  quotesList: {
    gap: 16,
  },
  quoteItem: {
    flexDirection: "row",
    backgroundColor: "#1E1E1E",
    padding: 16,
    borderRadius: 12,
    borderLeftWidth: 4,
    borderLeftColor: "#FFD700",
  },
  quoteIcon: {
    marginRight: 12,
    marginTop: 2,
  },
  quoteText: {
    flex: 1,
    fontSize: 15,
    color: "#E0E0E0",
    lineHeight: 22,
    fontStyle: "italic",
  },
  emptyReportText: {
    fontSize: 14,
    color: "#666666",
    fontStyle: "italic",
  },
  reportText: {
    fontSize: 16,
    color: "#E0E0E0",
    lineHeight: 26,
  },
});
