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
  cognitivePatterns: string;
  thoughtBehaviorConnections: string;
  awarenessInsights: string;
  reflectiveQuestions: string[];
}

export default function InsightsScreen() {
  const [analysisData, setAnalysisData] = useState<AnalysisData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [showWeeklyReport, setShowWeeklyReport] = useState(false);
  const [reportData, setReportData] = useState<ReportData | null>(null);
  const [isGeneratingReport, setIsGeneratingReport] = useState(false);
  const [selectedTimePeriod, setSelectedTimePeriod] = useState<TimePeriod>("7days");
  const [selectedChartPeriod, setSelectedChartPeriod] = useState<TimePeriod>("all");
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const fadeAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    loadAndAnalyzeEntries("all");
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

  const loadAndAnalyzeEntries = async (period: TimePeriod) => {
    try {
      setIsAnalyzing(true);
      const entries = await AsyncStorage.getItem("journalEntries");
      if (!entries) {
        setAnalysisData({
          emotions: [],
          patterns: "Start journaling to see your emotional insights!",
        });
        setIsLoading(false);
        setIsAnalyzing(false);
        return;
      }

      const entriesArray = JSON.parse(entries);
      if (entriesArray.length === 0) {
        setAnalysisData({
          emotions: [],
          patterns: "Start journaling to see your emotional insights!",
        });
        setIsLoading(false);
        setIsAnalyzing(false);
        return;
      }

      // Filter entries based on time period
      const filteredEntries = getFilteredEntries(entriesArray, period);

      if (filteredEntries.length === 0) {
        const periodText =
          period === "7days"
            ? "the past 7 days"
            : period === "30days"
            ? "the past 30 days"
            : "all time";
        setAnalysisData({
          emotions: [],
          patterns: `No entries found for ${periodText}. Keep journaling!`,
        });
        setIsLoading(false);
        setIsAnalyzing(false);
        return;
      }

      // Combine filtered journal text
      const allText = filteredEntries.map((entry: any) => entry.fullText).join(" ");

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
      setIsAnalyzing(false);
    }
  };

  const handleChartPeriodChange = (period: TimePeriod) => {
    setSelectedChartPeriod(period);
    loadAndAnalyzeEntries(period);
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
          cognitivePatterns: "No entries available for analysis.",
          thoughtBehaviorConnections: "",
          awarenessInsights: "",
          reflectiveQuestions: [],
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
          cognitivePatterns: "No entries found for the selected time period.",
          thoughtBehaviorConnections: "",
          awarenessInsights: "",
          reflectiveQuestions: [],
        });
        setShowWeeklyReport(true);
        setIsGeneratingReport(false);
        return;
      }

      const journalText = filteredEntries.map((entry: any) => entry.fullText).join("\n\n");

      const prompt = `You are an expert therapist trained in Cognitive Behavioral Therapy (CBT) and Gestalt therapy. Analyze these journal entries with deep therapeutic insight, focusing on cognitive patterns, emotional awareness, and the connections between thoughts, feelings, and behaviors.

Journal entries:
${journalText}

Generate a structured therapeutic report in the following EXACT format:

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
- "[Direct quote from journal]"
- "[Another meaningful quote]"
- "[A third impactful quote]"

COGNITIVE_PATTERNS:
[2-3 sentences identifying cognitive distortions with gentle, non-judgmental language. Look for: all-or-nothing thinking, catastrophizing, overgeneralization, mental filtering, jumping to conclusions, emotional reasoning, should statements, labeling, personalization. Example: "I noticed a pattern of thinking in extremes when describing social interactions - situations are framed as either complete successes or total failures, which may create unnecessary emotional pressure."]

THOUGHT_BEHAVIOR_CONNECTIONS:
[2-3 sentences exploring how thoughts influence feelings and behaviors, and vice versa. Example: "There appears to be a cycle where thoughts about not being 'good enough' lead to feelings of anxiety, which then result in avoidance behaviors. When you do engage despite the anxiety, you notice feelings of accomplishment, suggesting the initial thoughts may not reflect reality."]

AWARENESS_INSIGHTS:
[2-3 sentences using Gestalt principles - focus on present moment awareness, unfinished business, or recurring unresolved feelings. Example: "I'm noticing recurring mentions of unresolved feelings toward your father that seem to linger in the background. When you speak of him, there's a sense of something left unsaid. Your awareness of bodily tension when thinking about this relationship suggests your body is holding onto something your mind hasn't fully processed."]

REFLECTIVE_QUESTIONS:
- [Open-ended question encouraging deeper exploration]
- [Question about physical/somatic awareness]
- [Question about patterns or connections]

Requirements:
- Use warm, empathetic, non-judgmental language
- Be specific and reference actual content from the entries
- Focus on self-awareness and growth, not diagnosis
- Each emotion MUST have a relevant emoji
- Pull direct quotes word-for-word from the journal

Example format:
TOP_EMOTIONS:
- Anxiety 😰
- Hope 🌟
- Frustration 😤
- Gratitude 🙏
- Confusion 😕

PEOPLE_MENTIONED:
- Sarah
- Mom

INSIGHTFUL_QUOTES:
- "I realized I've been avoiding difficult conversations because I fear conflict."
- "My stress always peaks when I compare myself to others on social media."

COGNITIVE_PATTERNS:
I noticed a pattern of catastrophizing when you think about work deadlines - the language suggests you anticipate the worst possible outcomes before they occur. There's also a tendency toward "should" statements about productivity, which may be creating internal pressure and guilt when rest is needed.

THOUGHT_BEHAVIOR_CONNECTIONS:
When you experience thoughts about not meeting expectations, you describe feeling physically drained and then withdrawing from social connections. Interestingly, on days when you challenge these thoughts or accomplish small tasks, you report feeling more energized and open to connection - suggesting the relationship between your thoughts and energy levels is bidirectional.

AWARENESS_INSIGHTS:
I'm noticing unfinished emotional business around your career transition that keeps surfacing. You mention feeling "stuck" but haven't fully explored what that sensation means in your body or what it's trying to tell you. Your present-moment awareness seems strongest during outdoor activities, while indoor work time feels dissociated from bodily experience.

REFLECTIVE_QUESTIONS:
- When you notice anxiety rising, what physical sensations accompany it in your body - where do you feel it most?
- What might the recurring theme of "not being ready" be protecting you from, and what would readiness actually feel like?
- If your frustration could speak, what do you imagine it would say it needs from you right now?`;

      const response = await fetch(`${NEWELL_API_URL}/v1/generate/text`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          project_id: PROJECT_ID,
          prompt: prompt,
          max_tokens: 1500,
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
        cognitivePatterns: "An error occurred while generating the report.",
        thoughtBehaviorConnections: "",
        awarenessInsights: "",
        reflectiveQuestions: [],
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
      cognitivePatterns: "",
      thoughtBehaviorConnections: "",
      awarenessInsights: "",
      reflectiveQuestions: [],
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
      const quotesMatch = text.match(/INSIGHTFUL_QUOTES:([\s\S]*?)COGNITIVE_PATTERNS:/);
      if (quotesMatch) {
        const quoteLines = quotesMatch[1].trim().split("\n");
        quoteLines.forEach((line) => {
          const match = line.match(/- "(.+?)"/);
          if (match) {
            report.insightfulQuotes.push(match[1].trim());
          }
        });
      }

      // Parse cognitive patterns
      const cognitiveMatch = text.match(/COGNITIVE_PATTERNS:([\s\S]*?)THOUGHT_BEHAVIOR_CONNECTIONS:/);
      if (cognitiveMatch) {
        report.cognitivePatterns = cognitiveMatch[1].trim();
      }

      // Parse thought-behavior connections
      const thoughtBehaviorMatch = text.match(/THOUGHT_BEHAVIOR_CONNECTIONS:([\s\S]*?)AWARENESS_INSIGHTS:/);
      if (thoughtBehaviorMatch) {
        report.thoughtBehaviorConnections = thoughtBehaviorMatch[1].trim();
      }

      // Parse awareness insights
      const awarenessMatch = text.match(/AWARENESS_INSIGHTS:([\s\S]*?)REFLECTIVE_QUESTIONS:/);
      if (awarenessMatch) {
        report.awarenessInsights = awarenessMatch[1].trim();
      }

      // Parse reflective questions
      const questionsMatch = text.match(/REFLECTIVE_QUESTIONS:([\s\S]*?)$/);
      if (questionsMatch) {
        const questionLines = questionsMatch[1].trim().split("\n");
        questionLines.forEach((line) => {
          const match = line.match(/- (.+)/);
          if (match) {
            report.reflectiveQuestions.push(match[1].trim());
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

              {/* Time Period Selector for Chart */}
              <View style={styles.chartPeriodContainer}>
                <TouchableOpacity
                  style={[
                    styles.chartPeriodButton,
                    selectedChartPeriod === "7days" && styles.chartPeriodButtonActive,
                  ]}
                  onPress={() => handleChartPeriodChange("7days")}
                  disabled={isAnalyzing}
                >
                  <Text
                    style={[
                      styles.chartPeriodText,
                      selectedChartPeriod === "7days" && styles.chartPeriodTextActive,
                    ]}
                  >
                    Last 7 Days
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[
                    styles.chartPeriodButton,
                    selectedChartPeriod === "30days" && styles.chartPeriodButtonActive,
                  ]}
                  onPress={() => handleChartPeriodChange("30days")}
                  disabled={isAnalyzing}
                >
                  <Text
                    style={[
                      styles.chartPeriodText,
                      selectedChartPeriod === "30days" && styles.chartPeriodTextActive,
                    ]}
                  >
                    Last 30 Days
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[
                    styles.chartPeriodButton,
                    selectedChartPeriod === "all" && styles.chartPeriodButtonActive,
                  ]}
                  onPress={() => handleChartPeriodChange("all")}
                  disabled={isAnalyzing}
                >
                  <Text
                    style={[
                      styles.chartPeriodText,
                      selectedChartPeriod === "all" && styles.chartPeriodTextActive,
                    ]}
                  >
                    All Time
                  </Text>
                </TouchableOpacity>
              </View>

              <View style={styles.chartContainer}>
                {isAnalyzing ? (
                  <View style={styles.chartLoadingContainer}>
                    <ActivityIndicator size="small" color="#4A9EFF" />
                    <Text style={styles.chartLoadingText}>Analyzing emotions...</Text>
                  </View>
                ) : (
                  <>
                    {analysisData.emotions.map((emotion, index) => (
                      <EmotionBar key={`${emotion.name}-${index}`} emotion={emotion} index={index} />
                    ))}
                  </>
                )}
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
            <>
              <Text style={styles.sectionTitle}>Your Emotional Landscape</Text>

              {/* Time Period Selector for Chart (also shown in empty state) */}
              <View style={styles.chartPeriodContainer}>
                <TouchableOpacity
                  style={[
                    styles.chartPeriodButton,
                    selectedChartPeriod === "7days" && styles.chartPeriodButtonActive,
                  ]}
                  onPress={() => handleChartPeriodChange("7days")}
                  disabled={isAnalyzing}
                >
                  <Text
                    style={[
                      styles.chartPeriodText,
                      selectedChartPeriod === "7days" && styles.chartPeriodTextActive,
                    ]}
                  >
                    Last 7 Days
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[
                    styles.chartPeriodButton,
                    selectedChartPeriod === "30days" && styles.chartPeriodButtonActive,
                  ]}
                  onPress={() => handleChartPeriodChange("30days")}
                  disabled={isAnalyzing}
                >
                  <Text
                    style={[
                      styles.chartPeriodText,
                      selectedChartPeriod === "30days" && styles.chartPeriodTextActive,
                    ]}
                  >
                    Last 30 Days
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[
                    styles.chartPeriodButton,
                    selectedChartPeriod === "all" && styles.chartPeriodButtonActive,
                  ]}
                  onPress={() => handleChartPeriodChange("all")}
                  disabled={isAnalyzing}
                >
                  <Text
                    style={[
                      styles.chartPeriodText,
                      selectedChartPeriod === "all" && styles.chartPeriodTextActive,
                    ]}
                  >
                    All Time
                  </Text>
                </TouchableOpacity>
              </View>

              <View style={styles.emptyState}>
                <Ionicons name="analytics-outline" size={80} color="#666666" />
                <Text style={styles.emptyTitle}>No Insights Yet</Text>
                <Text style={styles.emptyText}>{analysisData?.patterns}</Text>
              </View>
            </>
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

                {/* Cognitive Patterns (CBT) */}
                {reportData.cognitivePatterns && (
                  <View style={styles.reportSectionCard}>
                    <View style={styles.reportCardHeader}>
                      <Ionicons name="analytics" size={24} color="#9D50FF" />
                      <Text style={styles.reportCardTitle}>Cognitive Patterns</Text>
                    </View>
                    <Text style={styles.therapeuticText}>{reportData.cognitivePatterns}</Text>
                  </View>
                )}

                {/* Thought-Behavior Connections (CBT) */}
                {reportData.thoughtBehaviorConnections && (
                  <View style={styles.reportSectionCard}>
                    <View style={styles.reportCardHeader}>
                      <Ionicons name="git-network-outline" size={24} color="#50C878" />
                      <Text style={styles.reportCardTitle}>Thought-Behavior Connections</Text>
                    </View>
                    <Text style={styles.therapeuticText}>
                      {reportData.thoughtBehaviorConnections}
                    </Text>
                  </View>
                )}

                {/* Awareness Insights (Gestalt) */}
                {reportData.awarenessInsights && (
                  <View style={styles.reportSectionCard}>
                    <View style={styles.reportCardHeader}>
                      <Ionicons name="eye" size={24} color="#FF6B9D" />
                      <Text style={styles.reportCardTitle}>Present Awareness Insights</Text>
                    </View>
                    <Text style={styles.therapeuticText}>{reportData.awarenessInsights}</Text>
                  </View>
                )}

                {/* Reflective Questions */}
                {reportData.reflectiveQuestions.length > 0 && (
                  <View style={styles.reportSectionCard}>
                    <View style={styles.reportCardHeader}>
                      <Ionicons name="help-circle" size={24} color="#4A9EFF" />
                      <Text style={styles.reportCardTitle}>Questions for Reflection</Text>
                    </View>
                    <View style={styles.questionsList}>
                      {reportData.reflectiveQuestions.map((question, index) => (
                        <View key={index} style={styles.questionItem}>
                          <View style={styles.questionBullet}>
                            <Text style={styles.questionBulletText}>?</Text>
                          </View>
                          <Text style={styles.questionText}>{question}</Text>
                        </View>
                      ))}
                    </View>
                  </View>
                )}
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

function EmotionBar({ emotion, index }: { emotion: Emotion; index: number }) {
  const widthAnim = useRef(new Animated.Value(0)).current;
  const fadeAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    // Reset animations
    widthAnim.setValue(0);
    fadeAnim.setValue(0);

    // Start animations
    Animated.parallel([
      Animated.timing(widthAnim, {
        toValue: emotion.percentage,
        duration: 800,
        delay: index * 150,
        useNativeDriver: false,
      }),
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 600,
        delay: index * 150,
        useNativeDriver: true,
      }),
    ]).start();
  }, [widthAnim, fadeAnim, emotion.percentage, emotion.name, index]);

  const animatedWidth = widthAnim.interpolate({
    inputRange: [0, 100],
    outputRange: ["0%", "100%"],
  });

  return (
    <Animated.View style={[styles.barContainer, { opacity: fadeAnim }]}>
      <View style={styles.barLabelContainer}>
        <Text style={styles.barLabel}>{emotion.name}</Text>
        <Text style={styles.barPercentage}>{emotion.percentage}%</Text>
      </View>
      <View style={styles.barBackground}>
        <Animated.View
          style={[
            styles.barFill,
            {
              width: animatedWidth,
              backgroundColor: emotion.color,
            },
          ]}
        />
      </View>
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
    marginBottom: 16,
  },
  chartPeriodContainer: {
    flexDirection: "row",
    gap: 10,
    marginBottom: 16,
  },
  chartPeriodButton: {
    flex: 1,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 10,
    backgroundColor: "#2A2A2A",
    borderWidth: 2,
    borderColor: "#2A2A2A",
    alignItems: "center",
  },
  chartPeriodButtonActive: {
    backgroundColor: "rgba(74, 158, 255, 0.15)",
    borderColor: "#4A9EFF",
  },
  chartPeriodText: {
    fontSize: 13,
    fontWeight: "600",
    color: "#B0B0B0",
  },
  chartPeriodTextActive: {
    color: "#4A9EFF",
  },
  chartContainer: {
    backgroundColor: "#2A2A2A",
    borderRadius: 16,
    padding: 20,
    marginBottom: 24,
    minHeight: 100,
  },
  chartLoadingContainer: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 40,
  },
  chartLoadingText: {
    marginLeft: 12,
    fontSize: 14,
    color: "#B0B0B0",
  },
  barContainer: {
    marginBottom: 20,
  },
  barLabelContainer: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 8,
  },
  barLabel: {
    fontSize: 16,
    fontWeight: "600",
    color: "#FFFFFF",
    flex: 1,
  },
  barPercentage: {
    fontSize: 16,
    fontWeight: "700",
    color: "#FFFFFF",
    marginLeft: 12,
  },
  barBackground: {
    height: 32,
    backgroundColor: "#1E1E1E",
    borderRadius: 8,
    overflow: "hidden",
  },
  barFill: {
    height: "100%",
    borderRadius: 8,
    justifyContent: "center",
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
  therapeuticText: {
    fontSize: 15,
    color: "#E0E0E0",
    lineHeight: 24,
  },
  questionsList: {
    gap: 16,
  },
  questionItem: {
    flexDirection: "row",
    alignItems: "flex-start",
  },
  questionBullet: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: "#4A9EFF",
    justifyContent: "center",
    alignItems: "center",
    marginRight: 12,
    marginTop: 2,
  },
  questionBulletText: {
    fontSize: 16,
    fontWeight: "700",
    color: "#FFFFFF",
  },
  questionText: {
    flex: 1,
    fontSize: 15,
    color: "#E0E0E0",
    lineHeight: 22,
  },
});
