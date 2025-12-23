console.log("✅ APP.JS UPDATED ON MAC");

import React, { useEffect, useRef, useState } from "react";
import { View, Text, Pressable, StyleSheet, ScrollView, Animated, Easing, useWindowDimensions, Image, ActivityIndicator, PanResponder, Platform } from "react-native";
import { NavigationContainer, useNavigation } from "@react-navigation/native";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import SkiaBackground from "./SkiaBackground";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import AsyncStorage from "@react-native-async-storage/async-storage";

const isWeb = Platform.OS === 'web';

let Audio;
if (!isWeb) {
  Audio = require('expo-av').Audio;
}

const BACKEND_URL = "https://mypa-ai-backend--khalidmuflahi81.replit.app/voice"; // ← CHANGE THIS

const VOICES = ["nova", "shimmer", "echo", "onyx", "fable", "alloy", "ash", "sage", "coral"];
const LANG_MODES = [
  { key: "auto", label: "Auto" },
  { key: "en", label: "English" },
  { key: "ar", label: "Arabic" },
];

const STORAGE_KEY = "mypa_settings";

const ALLOWED_VOICES = ["nova", "shimmer", "echo", "onyx", "fable", "alloy", "ash", "sage", "coral"];

async function loadSettings() {
  const raw = await AsyncStorage.getItem(STORAGE_KEY);
  const s = raw ? JSON.parse(raw) : { voice: "nova", langMode: "auto" };
  if (!ALLOWED_VOICES.includes(s.voice)) {
    s.voice = "nova";
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(s));
  }
  return s;
}

async function saveSettings(s) {
  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(s));
}

async function sendAudio(uri, settings) {
  const form = new FormData();
  form.append("audio", { uri, name: "voice.m4a", type: "audio/m4a" });
  form.append("voice", settings.voice);
  form.append("langMode", settings.langMode);

  const res = await fetch(BACKEND_URL, { method: "POST", body: form });
  return res.json();
}

async function pollJob(jobId) {
  const url = BACKEND_URL.replace("/voice", `/job/${jobId}`);
  for (let i = 0; i < 120; i++) {
    const r = await fetch(url);
    const d = await r.json();
    if (d.status === "done") return d;
    if (d.status === "error") throw new Error(d.error);
    await new Promise(r => setTimeout(r, 1000));
  }
  throw new Error("Timeout");
}

/* ---------------- HOME ---------------- */

function Waveform({ active }) {
  const bars = Array.from({ length: 12 });
  const anims = useRef(bars.map(() => new Animated.Value(0))).current;

  useEffect(() => {
    const loops = anims.map((a, i) => {
      const loop = Animated.loop(
        Animated.sequence([
          Animated.timing(a, { toValue: 1, duration: 400 + i * 20, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
          Animated.timing(a, { toValue: 0, duration: 400 + i * 20, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        ])
      );
      return loop;
    });

    if (active) {
      loops.forEach(l => l.start());
    } else {
      loops.forEach(l => l.stop());
      anims.forEach(a => a.setValue(0));
    }

    return () => loops.forEach(l => l.stop());
  }, [active]);

  return (
    <View style={styles.waveContainer}>
      {anims.map((a, idx) => {
        const scaleY = a.interpolate({ inputRange: [0, 1], outputRange: [0.4, 1.0] });
        const opacity = a.interpolate({ inputRange: [0, 1], outputRange: [0.6, 1] });
        return (
          <Animated.View
            key={idx}
            style={[styles.waveBar, { transform: [{ scaleY }], opacity }]}
          />
        );
      })}
    </View>
  );
}

function Home({ settings }) {
  const rec = useRef(null);
  const sound = useRef(null);
  const [status, setStatus] = useState("Hold mic to speak");
  const [reply, setReply] = useState("");
  const [transcript, setTranscript] = useState("");
  const [isRecording, setIsRecording] = useState(false);
  const [pressed, setPressed] = useState(false);

  // Silence detection configuration (seconds)
  const SILENCE_WINDOW_SEC = 4;     // auto-stop after this window (changed from 6 to 4)
  const HARD_CAP_SEC = 20;          // force stop after this cap

  // Timer refs
  const silenceTimerRef = useRef(null);
  const hardCapTimerRef = useRef(null);

  const clearTimers = () => {
    if (silenceTimerRef.current) { clearTimeout(silenceTimerRef.current); silenceTimerRef.current = null; }
    if (hardCapTimerRef.current) { clearTimeout(hardCapTimerRef.current); hardCapTimerRef.current = null; }
  };

  const isIdle = !isRecording && status === "Hold mic to speak";
  const isProcessing = status === "Processing…";
  const isSpeaking = status === "Speaking…";

  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();

  // Animated background values (no extra deps)
  const glow1X = useRef(new Animated.Value(0)).current;
  const glow1Y = useRef(new Animated.Value(0)).current;
  const glow2X = useRef(new Animated.Value(0)).current;
  const glow2Y = useRef(new Animated.Value(0)).current;
  const vignette = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const drift = (val, to, duration) =>
      Animated.loop(
        Animated.sequence([
          Animated.timing(val, { toValue: to, duration, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
          Animated.timing(val, { toValue: -to, duration, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
          Animated.timing(val, { toValue: 0, duration: duration * 0.6, easing: Easing.inOut(Easing.quad), useNativeDriver: true }),
        ])
      );

    const glow1XLoop = drift(glow1X, 18, 5000);
    const glow1YLoop = drift(glow1Y, 12, 6000);
    const glow2XLoop = drift(glow2X, 22, 6500);
    const glow2YLoop = drift(glow2Y, 18, 5200);

    const vignetteLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(vignette, { toValue: 1, duration: 4000, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
        Animated.timing(vignette, { toValue: 0, duration: 4000, easing: Easing.inOut(Easing.sin), useNativeDriver: true }),
      ])
    );

    glow1XLoop.start();
    glow1YLoop.start();
    glow2XLoop.start();
    glow2YLoop.start();
    vignetteLoop.start();

    return () => {
      glow1XLoop.stop();
      glow1YLoop.stop();
      glow2XLoop.stop();
      glow2YLoop.stop();
      vignetteLoop.stop();
    };
  }, []);

  // Swipe left/right to switch tabs
  const navigation = useNavigation();
  const panResponder = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, gesture) => Math.abs(gesture.dx) > 20 && Math.abs(gesture.dy) < 20,
      onPanResponderRelease: (_, gesture) => {
        if (gesture.dx < -40) {
          navigation.navigate("Settings");
        }
      },
    })
  ).current;

  const mediaRecorderRef = useRef(null);
  const audioChunksRef = useRef([]);

  const start = async () => {
    if (isWeb) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        mediaRecorderRef.current = new MediaRecorder(stream);
        audioChunksRef.current = [];
        
        mediaRecorderRef.current.ondataavailable = (event) => {
          audioChunksRef.current.push(event.data);
        };
        
        mediaRecorderRef.current.start();
      } catch (err) {
        console.error("Failed to start recording:", err);
        setStatus("Mic access denied");
        return;
      }
    } else {
      await Audio.requestPermissionsAsync();
      await Audio.setAudioModeAsync({ allowsRecordingIOS: true, playsInSilentModeIOS: true });
      rec.current = new Audio.Recording();
      await rec.current.prepareToRecordAsync(Audio.RecordingOptionsPresets.LOW_QUALITY);
      await rec.current.startAsync();
    }

    clearTimers();
    silenceTimerRef.current = setTimeout(() => {
      stop();
    }, SILENCE_WINDOW_SEC * 1000);
    hardCapTimerRef.current = setTimeout(() => {
      stop();
    }, HARD_CAP_SEC * 1000);

    setIsRecording(true);
    setStatus("Recording…");
  };

  const stop = async () => {
    setStatus("Processing…");
    clearTimers();
    setIsRecording(false);

    let audioBlob;
    
    if (isWeb) {
      await new Promise((resolve) => {
        mediaRecorderRef.current.onstop = resolve;
        mediaRecorderRef.current.stop();
      });
      
      audioBlob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
      
      mediaRecorderRef.current.stream.getTracks().forEach(track => track.stop());
      
      const form = new FormData();
      form.append("audio", audioBlob, "voice.webm");
      form.append("voice", settings.voice);
      form.append("langMode", settings.langMode);
      
      try {
        const res = await fetch(BACKEND_URL, { method: "POST", body: form });
        const startResp = await res.json();
        const result = await pollJob(startResp.jobId);
        if (result.transcript) setTranscript(result.transcript);
        setReply(result.reply);
        setStatus("Speaking…");
        
        const audio = new window.Audio(result.audioUrl);
        audio.play();
        audio.onended = () => setStatus("Done");
      } catch (err) {
        console.error("Error processing audio:", err);
        setStatus("Error");
      }
    } else {
      await rec.current.stopAndUnloadAsync();
      const uri = rec.current.getURI();

      const startResp = await sendAudio(uri, settings);
      const result = await pollJob(startResp.jobId);
      if (result.transcript) setTranscript(result.transcript);
      setReply(result.reply);
      setStatus("Speaking…");

      await Audio.setAudioModeAsync({ playsInSilentModeIOS: true });

      const { sound: s } = await Audio.Sound.createAsync(
        { uri: result.audioUrl },
        { shouldPlay: true }
      );
      sound.current = s;

      setStatus("Done");
    }
  };

  useEffect(() => {
    return () => clearTimers();
  }, []);

  return (
    <View style={styles.container} {...panResponder.panHandlers}>
      <View style={StyleSheet.absoluteFill}>
        <SkiaBackground
          width={width}
          height={height}
          isRecording={isRecording}
          isProcessing={isProcessing}
          logoSource={require("./assets/mypa logo.png")}
          logoWidth={260}
          logoHeight={60}
          logoTop={insets.top + 8}
        />
        {(transcript || reply) ? (
          <Text
            numberOfLines={10}
            ellipsizeMode="tail"
            style={[styles.bgTranscript, { top: insets.top + 140 }]}
          >
            {transcript || reply}
          </Text>
        ) : null}
      </View>

      <SafeAreaView edges={["top"]} />

      <View style={styles.heroArea}>
        <Waveform active={isRecording || isSpeaking} />
        <Pressable
          onPress={() => {
            if (isRecording) {
              stop();
            } else if (!isProcessing) {
              start();
            }
          }}
          onPressIn={() => setPressed(true)}
          onPressOut={() => setPressed(false)}
          style={[
            styles.micLarge,
            pressed && styles.micLargePressed,
            (isRecording || isSpeaking) && styles.micLargeRecording,
          ]}
        >
          <Text style={styles.micTextLarge}>🎤</Text>
          {isProcessing && (
            <View style={styles.micOverlay}>
              <ActivityIndicator size="large" color="#EAFBFF" />
            </View>
          )}
        </Pressable>
        {isIdle && <Text style={styles.hint}>Tap the mic to speak</Text>}
      </View>

      {/* Removed the foreground reply text line as instructed */}
    </View>
  );
}

/* ---------------- SETTINGS ---------------- */

function Settings({ settings, setSettings }) {
  const navigation = useNavigation();
  const panResponder = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, gesture) => Math.abs(gesture.dx) > 20 && Math.abs(gesture.dy) < 20,
      onPanResponderRelease: (_, gesture) => {
        if (gesture.dx > 40) {
          navigation.navigate("Home");
        }
      },
    })
  ).current;

  const update = async (k, v) => {
    const s = { ...settings, [k]: v };
    setSettings(s);
    await saveSettings(s);
  };

  return (
    <ScrollView contentContainerStyle={[styles.container, { paddingBottom: 140 }]} {...panResponder.panHandlers}>
      <Text style={styles.title}>Settings</Text>

      <Text style={styles.label}>Language</Text>
      <View style={styles.row}>
        {LANG_MODES.map(l => {
          const selected = settings.langMode === l.key;
          return (
            <Pressable
              key={l.key}
              onPress={() => update("langMode", l.key)}
              style={[styles.pill, selected && styles.pillSelected]}
            >
              <Text style={[styles.pillText, selected && styles.pillTextSelected]}>{l.label}</Text>
            </Pressable>
          );
        })}
      </View>

      <Text style={styles.label}>Voice</Text>
      <View style={styles.row}>
        {VOICES.map(v => {
          const selected = settings.voice === v;
          return (
            <Pressable
              key={v}
              onPress={() => update("voice", v)}
              style={[styles.pill, selected && styles.pillSelected]}
            >
              <Text style={[styles.pillText, selected && styles.pillTextSelected]}>{v}</Text>
            </Pressable>
          );
        })}
      </View>
    </ScrollView>
  );
}

/* ---------------- APP ---------------- */

const Tab = createBottomTabNavigator();

export default function App() {
  const [settings, setSettings] = useState(null);

  useEffect(() => {
    loadSettings().then(setSettings);
  }, []);

  if (!settings) return null;

  return (
    <NavigationContainer>
      <Tab.Navigator
        screenOptions={({ route }) => ({
          headerShown: false,
          tabBarIcon: ({ focused, color, size }) => {
            const icon = route.name === "Home" ? "🏠" : "⚙️";
            return <Text style={{ fontSize: 18, color: focused ? "#7af7ff" : "#9CC9D9" }}>{icon}</Text>;
          },
          tabBarActiveTintColor: "#7af7ff",
          tabBarInactiveTintColor: "#9CC9D9",
          tabBarStyle: {
            position: "absolute",
            left: 12,
            right: 12,
            bottom: 8,
            backgroundColor: "rgba(10, 15, 18, 0.6)",
            borderTopColor: "transparent",
            borderRadius: 20,
            paddingVertical: 4,
            paddingHorizontal: 6,
            elevation: 12,
            shadowColor: "#000",
            shadowOpacity: 0.25,
            shadowRadius: 12,
            shadowOffset: { width: 0, height: 8 },
          },
          tabBarItemStyle: {
            marginHorizontal: 6,
            borderRadius: 14,
          },
          tabBarActiveBackgroundColor: "rgba(0, 201, 255, 0.15)",
          tabBarLabelStyle: { fontSize: 12, fontWeight: "600" },
          tabBarPressColor: "#05242b",
          tabBarPressOpacity: 0.7,
        })}
      >
        <Tab.Screen name="Home">
          {() => <Home settings={settings} />}
        </Tab.Screen>
        <Tab.Screen name="Settings">
          {() => <Settings settings={settings} setSettings={setSettings} />}
        </Tab.Screen>
      </Tab.Navigator>
    </NavigationContainer>
  );
}

/* ---------------- STYLES ---------------- */

const styles = StyleSheet.create({
  container: { flexGrow: 1, padding: 24, paddingTop: 80, paddingBottom: 100, backgroundColor: "#12041A" },
  bg: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0, backgroundColor: "#12041A" },

  bgTranscript: {
    position: "absolute",
    left: 24,
    right: 24,
    color: "#CDEAF6",
    opacity: 0.18,
    fontSize: 18,
    lineHeight: 26,
    fontWeight: "500",
  },

  waveContainer: { flexDirection: "row", alignSelf: "center", marginBottom: 10, gap: 7, height: 38, alignItems: "center" },
  waveBar: { width: 8, height: 36, borderRadius: 4, backgroundColor: "#33e7ff", shadowColor: "#00e5ff", shadowOpacity: 0.6, shadowRadius: 6, shadowOffset: { width: 0, height: 0 } },

  title: { fontSize: 26, fontWeight: "700", marginBottom: 16, color: "#EAF6FF" },

  heroArea: {
    flexGrow: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 16,
    paddingVertical: 24,
  },
  micLarge: {
    width: 200,
    height: 200,
    borderRadius: 100,
    backgroundColor: "#00c9ff",
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#00e5ff",
    shadowOpacity: 0.7,
    shadowOffset: { width: 0, height: 14 },
    shadowRadius: 28,
    elevation: 10,
    borderWidth: 3,
    borderColor: "#7af7ff",
  },
  micLargePressed: {
    transform: [{ scale: 0.97 }],
    shadowOpacity: 0.9,
    shadowRadius: 34,
  },
  micLargeRecording: {
    borderColor: "#9afaff",
    shadowColor: "#7af7ff",
    shadowOpacity: 0.85,
  },
  micTextLarge: { fontSize: 88, color: "#00141a" },
  micOverlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(0, 20, 26, 0.25)",
    borderRadius: 100,
  },
  hint: {
    marginTop: 6,
    color: "#B7E8F5",
    opacity: 0.8,
    fontSize: 14,
  },

  mic: {
    width: 140, height: 140, borderRadius: 70,
    backgroundColor: "#00c9ff",
    alignItems: "center", justifyContent: "center", alignSelf: "center",
    shadowColor: "#00e5ff",
    shadowOpacity: 0.6,
    shadowOffset: { width: 0, height: 10 },
    shadowRadius: 20,
    elevation: 8,
    borderWidth: 2,
    borderColor: "#7af7ff"
  },
  micText: { fontSize: 54, color: "#00141a" },

  status: { textAlign: "center", marginTop: 14, color: "#B7E8F5", fontSize: 16, fontWeight: "600" },
  label: { fontWeight: "600", marginTop: 20, color: "#CDEAF6" },
  row: { flexDirection: "row", flexWrap: "wrap", gap: 10, marginTop: 10 },
  pill: {
    paddingVertical: 10, paddingHorizontal: 14,
    borderRadius: 999, borderWidth: 1, borderColor: "#1e3a44", backgroundColor: "#0a0f12"
  },
  pillSelected: { backgroundColor: "#05242b", borderColor: "#00c9ff" },
  pillText: { color: "#9CC9D9", fontWeight: "500" },
  pillTextSelected: { color: "#7af7ff", fontWeight: "700" },

  reply: { color: "#CDEAF6", fontSize: 20, textAlign: "center", marginTop: 12 }, // kept for possible future use
});


