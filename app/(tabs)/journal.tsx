import { useState, useEffect, useRef } from "react";
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  Animated,
  ActivityIndicator,
} from "react-native";
import { useRouter } from "expo-router";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Ionicons } from "@expo/vector-icons";

const NEWELL_API_URL = process.env.EXPO_PUBLIC_NEWELL_API_URL || "https://newell.fastshot.ai";
const PROJECT_ID = process.env.EXPO_PUBLIC_PROJECT_ID || "2b21911f-a6e2-414a-95c2-e77cfd614a15";

interface Message {
  id: string;
  text: string;
  isUser: boolean;
  timestamp: Date;
}

export default function JournalScreen() {
  const router = useRouter();
  const [messages, setMessages] = useState<Message[]>([]);
  const [inputText, setInputText] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [conversationCount, setConversationCount] = useState(0);
  const scrollViewRef = useRef<ScrollView>(null);
  const fadeAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    loadUserData();
  }, []);

  useEffect(() => {
    Animated.timing(fadeAnim, {
      toValue: 1,
      duration: 600,
      useNativeDriver: true,
    }).start();
  }, [fadeAnim]);

  const loadUserData = async () => {
    try {
      const name = await AsyncStorage.getItem("userName");
      const initialMessage: Message = {
        id: "initial",
        text: `${name || "Hey"}, how are you feeling, really?`,
        isUser: false,
        timestamp: new Date(),
      };
      setMessages([initialMessage]);
    } catch (error) {
      console.error("Error loading user data:", error);
    }
  };

  const generateAIResponse = async (userText: string, conversationHistory: Message[]): Promise<string> => {
    try {
      // Build context from conversation
      const context = conversationHistory
        .slice(-4)
        .map((msg) => `${msg.isUser ? "User" : "AI"}: ${msg.text}`)
        .join("\n");

      let prompt = "";
      if (conversationCount === 0) {
        // First follow-up: encourage elaboration
        prompt = `You are an empathetic journaling companion. The user just shared: "${userText}".

Previous context:
${context}

Generate a single, warm, empathetic follow-up question that encourages them to elaborate on their feelings or explore their thoughts deeper. Keep it conversational and supportive. Maximum 2 sentences.`;
      } else if (conversationCount === 1) {
        // Second follow-up: dig deeper or explore patterns
        prompt = `You are an empathetic journaling companion. The user is opening up about their feelings.

Conversation so far:
${context}

User's latest message: "${userText}"

Generate a thoughtful follow-up question that helps them explore patterns, underlying emotions, or connections. Keep it warm and supportive. Maximum 2 sentences.`;
      } else {
        // Final response: supportive conclusion
        prompt = `You are an empathetic journaling companion. The user has shared their thoughts with you.

Full conversation:
${context}

User's latest message: "${userText}"

Provide a warm, supportive concluding remark that acknowledges their sharing and offers gentle encouragement. No questions. Maximum 2-3 sentences.`;
      }

      const response = await fetch(`${NEWELL_API_URL}/v1/generate/text`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          project_id: PROJECT_ID,
          prompt: prompt,
          max_tokens: 150,
          temperature: 0.8,
        }),
      });

      if (!response.ok) {
        throw new Error(`API error: ${response.status}`);
      }

      return await response.text();
    } catch (error) {
      console.error("Error generating AI response:", error);
      // Fallback responses
      if (conversationCount === 0) {
        return "Tell me more about that. What feelings came up for you?";
      } else if (conversationCount === 1) {
        return "That's really interesting. How does that connect with other areas of your life?";
      } else {
        return "Thank you for sharing this with me. Your reflections are valuable.";
      }
    }
  };

  const handleSubmit = async () => {
    if (inputText.trim() && !isSubmitting) {
      setIsSubmitting(true);

      const userMessage: Message = {
        id: Date.now().toString(),
        text: inputText.trim(),
        isUser: true,
        timestamp: new Date(),
      };

      const newMessages = [...messages, userMessage];
      setMessages(newMessages);
      setInputText("");

      try {
        // Check if we should conclude the conversation
        if (conversationCount >= 2) {
          // Generate final supportive message
          const aiResponse = await generateAIResponse(userMessage.text, newMessages);
          const aiMessage: Message = {
            id: (Date.now() + 1).toString(),
            text: aiResponse,
            isUser: false,
            timestamp: new Date(),
          };

          const finalMessages = [...newMessages, aiMessage];
          setMessages(finalMessages);

          // Save the entire conversation
          await saveJournalEntry(finalMessages);

          // Navigate to success screen after a delay
          setTimeout(() => {
            router.push("/success");
          }, 2000);
        } else {
          // Generate follow-up question
          const aiResponse = await generateAIResponse(userMessage.text, newMessages);
          const aiMessage: Message = {
            id: (Date.now() + 1).toString(),
            text: aiResponse,
            isUser: false,
            timestamp: new Date(),
          };

          setMessages([...newMessages, aiMessage]);
          setConversationCount((prev) => prev + 1);
        }
      } catch (error) {
        console.error("Error in conversation:", error);
      } finally {
        setIsSubmitting(false);
      }
    }
  };

  const saveJournalEntry = async (conversationMessages: Message[]) => {
    try {
      const entries = await AsyncStorage.getItem("journalEntries");
      const entriesArray = entries ? JSON.parse(entries) : [];

      const today = new Date().toISOString().split("T")[0];

      const newEntry = {
        id: Date.now().toString(),
        date: today,
        timestamp: new Date().toISOString(),
        messages: conversationMessages.map((msg) => ({
          text: msg.text,
          isUser: msg.isUser,
          timestamp: msg.timestamp.toISOString(),
        })),
        fullText: conversationMessages
          .filter((msg) => msg.isUser)
          .map((msg) => msg.text)
          .join(" "),
      };

      entriesArray.push(newEntry);
      await AsyncStorage.setItem("journalEntries", JSON.stringify(entriesArray));
    } catch (error) {
      console.error("Error saving journal entry:", error);
    }
  };

  const handleFinishEntry = async () => {
    if (messages.length <= 1) {
      // Only initial message, nothing to save
      return;
    }

    setIsSubmitting(true);
    try {
      // Generate a final closing message if user hasn't typed anything
      const finalMessages = [...messages];

      // Save the entire conversation
      await saveJournalEntry(finalMessages);

      // Navigate to success screen
      setTimeout(() => {
        router.push("/success");
      }, 500);
    } catch (error) {
      console.error("Error finishing entry:", error);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
      keyboardVerticalOffset={0}
    >
      <Animated.View style={[styles.content, { opacity: fadeAnim }]}>
        <View style={styles.header}>
          <View style={styles.logoContainer}>
            <Ionicons name="flower" size={32} color="#4A9EFF" />
          </View>
          <Text style={styles.headerTitle}>Journal</Text>
          {messages.length > 1 && (
            <TouchableOpacity
              style={styles.finishButton}
              onPress={handleFinishEntry}
              disabled={isSubmitting}
            >
              <Ionicons name="checkmark-circle" size={24} color="#50C878" />
              <Text style={styles.finishButtonText}>Finish</Text>
            </TouchableOpacity>
          )}
        </View>

        <ScrollView
          ref={scrollViewRef}
          style={styles.messagesContainer}
          contentContainerStyle={styles.messagesContent}
          onContentSizeChange={() => scrollViewRef.current?.scrollToEnd({ animated: true })}
        >
          {messages.map((message) => (
            <MessageBubble key={message.id} message={message} />
          ))}
          {isSubmitting && (
            <View style={styles.loadingContainer}>
              <ActivityIndicator size="small" color="#4A9EFF" />
              <Text style={styles.loadingText}>Thinking...</Text>
            </View>
          )}
        </ScrollView>

        <View style={styles.inputContainer}>
          <TextInput
            style={styles.input}
            placeholder="Type your thoughts..."
            placeholderTextColor="#666666"
            value={inputText}
            onChangeText={setInputText}
            multiline
            maxLength={2000}
            editable={!isSubmitting}
          />
          <TouchableOpacity
            style={[styles.sendButton, !inputText.trim() && styles.sendButtonDisabled]}
            onPress={handleSubmit}
            disabled={!inputText.trim() || isSubmitting}
          >
            <Ionicons
              name="send"
              size={24}
              color={inputText.trim() ? "#FFFFFF" : "#666666"}
            />
          </TouchableOpacity>
        </View>
      </Animated.View>
    </KeyboardAvoidingView>
  );
}

function MessageBubble({ message }: { message: Message }) {
  const scaleAnim = useRef(new Animated.Value(0.8)).current;

  useEffect(() => {
    Animated.spring(scaleAnim, {
      toValue: 1,
      friction: 8,
      tension: 100,
      useNativeDriver: true,
    }).start();
  }, [scaleAnim]);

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
          <Ionicons name="sparkles" size={16} color="#4A9EFF" />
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
  content: {
    flex: 1,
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
  finishButton: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "rgba(80, 200, 120, 0.15)",
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: "#50C878",
  },
  finishButtonText: {
    fontSize: 16,
    fontWeight: "600",
    color: "#50C878",
    marginLeft: 6,
  },
  logoContainer: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "rgba(74, 158, 255, 0.15)",
    justifyContent: "center",
    alignItems: "center",
    marginRight: 12,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: "700",
    color: "#FFFFFF",
  },
  messagesContainer: {
    flex: 1,
  },
  messagesContent: {
    padding: 20,
    paddingBottom: 10,
  },
  messageBubble: {
    maxWidth: "80%",
    padding: 16,
    borderRadius: 20,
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
    top: -8,
    left: 8,
    width: 24,
    height: 24,
    borderRadius: 12,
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
  loadingContainer: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    backgroundColor: "#2A2A2A",
    padding: 16,
    borderRadius: 20,
    borderBottomLeftRadius: 4,
  },
  loadingText: {
    marginLeft: 12,
    fontSize: 16,
    color: "#B0B0B0",
    fontStyle: "italic",
  },
  inputContainer: {
    flexDirection: "row",
    alignItems: "flex-end",
    padding: 16,
    paddingBottom: Platform.OS === "ios" ? 8 : 16,
    borderTopWidth: 1,
    borderTopColor: "#2A2A2A",
    backgroundColor: "#1E1E1E",
  },
  input: {
    flex: 1,
    backgroundColor: "#2A2A2A",
    borderRadius: 24,
    paddingHorizontal: 20,
    paddingVertical: 12,
    paddingTop: 12,
    fontSize: 16,
    color: "#FFFFFF",
    maxHeight: 120,
    marginRight: 12,
  },
  sendButton: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: "#4A9EFF",
    justifyContent: "center",
    alignItems: "center",
  },
  sendButtonDisabled: {
    backgroundColor: "#2A2A2A",
  },
});
