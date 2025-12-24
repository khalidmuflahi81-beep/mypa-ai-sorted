import React, { useEffect, useRef, useState } from "react";
import LoginScreen from "./LoginScreen";
import { View, Text, Pressable, StyleSheet, ScrollView, Animated, Easing, useWindowDimensions, Image, ActivityIndicator, PanResponder, Platform } from "react-native";
import { NavigationContainer, useNavigation } from "@react-navigation/native";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import SkiaBackground from "./components/SkiaBackground";
import SiriOrbital from "./components/SiriOrbital";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { TouchableOpacity } from "react-native";



console.log("✅ APP.JS UPDATED ON MAC");

const isWeb = Platform.OS === 'web';

if (isWeb && typeof document !== 'undefined') {
  const link = document.createElement('link');
  link.href = 'https://fonts.googleapis.com/css2?family=Orbitron:wght@400;500;600;700&family=Rajdhani:wght@300;400;500;600;700&display=swap';
  link.rel = 'stylesheet';
  if (!document.querySelector('link[href*="Orbitron"]')) {
    document.head.appendChild(link);
  }
}

let Audio;
if (!isWeb) {
  Audio = require('expo-av').Audio;
}

const BACKEND_BASE = "https://a1af8981-c51b-4c9e-bdf1-b47d26a88735-00-1jffla5qlomgh.picard.replit.dev:3000";
const BACKEND_URL = `${BACKEND_BASE}/voice`;

const VOICES = ["nova", "alloy", "shimmer"];
const LANG_MODES = [
  { key: "auto", label: "Auto" },
  { key: "en", label: "English" },
  { key: "ar", label: "Arabic" },
];

const STORAGE_KEY = "mypa_settings";

const ALLOWED_VOICES = ["nova", "alloy", "shimmer"];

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
          Animated.timing(a, { toValue: 1, duration: 400 + i * 20, easing: Easing.inOut(Easing.sin), useNativeDriver: !isWeb }),
          Animated.timing(a, { toValue: 0, duration: 400 + i * 20, easing: Easing.inOut(Easing.sin), useNativeDriver: !isWeb }),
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
  const [status, setStatus] = useState("tap mic to speak");
  const [reply, setReply] = useState("");
  const [transcript, setTranscript] = useState("");
  const [isRecording, setIsRecording] = useState(false);
  const [pressed, setPressed] = useState(false);
  const [conversation, setConversation] = useState([]);
  const [continuousMode, setContinuousMode] = useState(false);
  const continuousModeRef = useRef(false);
  const micOpacity = useRef(new Animated.Value(1)).current;
  const micTranslateY = useRef(new Animated.Value(0)).current;
  const conversationScrollRef = useRef(null);
  const [chatHistory, setChatHistory] = useState([]);
  const [showHistory, setShowHistory] = useState(false);
  const [volume, setVolume] = useState(0);
  const audioContextRef = useRef(null);
  const analyserRef = useRef(null);
  const volumeIntervalRef = useRef(null);

  // Silence detection configuration (seconds)
  const SILENCE_THRESHOLD = 0.08;
  const SILENCE_DURATION_SEC = 2.5;
  const HARD_CAP_SEC = 120;

  // Timer refs
  const silenceTimerRef = useRef(null);
  const hardCapTimerRef = useRef(null);
  const lastVoiceTimeRef = useRef(Date.now());
  const isRecordingRef = useRef(false);

  const clearTimers = () => {
    if (silenceTimerRef.current) { clearTimeout(silenceTimerRef.current); silenceTimerRef.current = null; }
    if (hardCapTimerRef.current) { clearTimeout(hardCapTimerRef.current); hardCapTimerRef.current = null; }
  };

  const isIdle = !isRecording && status === "tap mic to speak" && !continuousMode;
  const isProcessing = status === "Processing…";
  const isSpeaking = status === "Speaking…";
  const hasConversation = conversation.length > 0 || continuousMode;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(micOpacity, {
        toValue: isSpeaking ? 0.4 : 1,
        duration: 300,
        useNativeDriver: !isWeb,
      }),
      Animated.timing(micTranslateY, {
        toValue: hasConversation ? 80 : 0,
        duration: 400,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: !isWeb,
      }),
    ]).start();
  }, [isSpeaking, hasConversation]);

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
          Animated.timing(val, { toValue: to, duration, easing: Easing.inOut(Easing.quad), useNativeDriver: !isWeb }),
          Animated.timing(val, { toValue: -to, duration, easing: Easing.inOut(Easing.quad), useNativeDriver: !isWeb }),
          Animated.timing(val, { toValue: 0, duration: duration * 0.6, easing: Easing.inOut(Easing.quad), useNativeDriver: !isWeb }),
        ])
      );

    const glow1XLoop = drift(glow1X, 18, 5000);
    const glow1YLoop = drift(glow1Y, 12, 6000);
    const glow2XLoop = drift(glow2X, 22, 6500);
    const glow2YLoop = drift(glow2Y, 18, 5200);

    const vignetteLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(vignette, { toValue: 1, duration: 4000, easing: Easing.inOut(Easing.sin), useNativeDriver: !isWeb }),
        Animated.timing(vignette, { toValue: 0, duration: 4000, easing: Easing.inOut(Easing.sin), useNativeDriver: !isWeb }),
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

  const startVolumeMetering = (stream) => {
    if (!isWeb) return;
    try {
      audioContextRef.current = new (window.AudioContext || window.webkitAudioContext)();
      analyserRef.current = audioContextRef.current.createAnalyser();
      analyserRef.current.fftSize = 256;
      const source = audioContextRef.current.createMediaStreamSource(stream);
      source.connect(analyserRef.current);
      
      const dataArray = new Uint8Array(analyserRef.current.frequencyBinCount);
      
      volumeIntervalRef.current = setInterval(() => {
        if (analyserRef.current) {
          analyserRef.current.getByteFrequencyData(dataArray);
          const sum = dataArray.reduce((a, b) => a + b, 0);
          const avg = sum / dataArray.length;
          const normalized = Math.min(1, avg / 128);
          setVolume(normalized);
          
          if (isRecordingRef.current) {
            if (normalized > SILENCE_THRESHOLD) {
              lastVoiceTimeRef.current = Date.now();
            } else {
              const silentFor = (Date.now() - lastVoiceTimeRef.current) / 1000;
              if (silentFor >= SILENCE_DURATION_SEC) {
                console.log(`Silence detected for ${silentFor.toFixed(1)}s - stopping`);
                stop();
              }
            }
          }
        }
      }, 50);
    } catch (e) {
      console.log("Volume metering error:", e);
    }
  };

  const stopVolumeMetering = () => {
    if (volumeIntervalRef.current) {
      clearInterval(volumeIntervalRef.current);
      volumeIntervalRef.current = null;
    }
    if (audioContextRef.current) {
      audioContextRef.current.close().catch(() => {});
      audioContextRef.current = null;
    }
    analyserRef.current = null;
    setVolume(0);
  };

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
        startVolumeMetering(stream);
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
    lastVoiceTimeRef.current = Date.now();
    isRecordingRef.current = true;
    
    hardCapTimerRef.current = setTimeout(() => {
      stop();
    }, HARD_CAP_SEC * 1000);

    setContinuousMode(true);
    continuousModeRef.current = true;
    setIsRecording(true);
    setStatus("Recording…");
    
    Animated.timing(micTranslateY, {
      toValue: 80,
      duration: 300,
      useNativeDriver: !isWeb,
    }).start();
  };

  const endConversation = () => {
    setContinuousMode(false);
    continuousModeRef.current = false;
    isRecordingRef.current = false;
    setStatus("tap mic to speak");
    clearTimers();
    stopVolumeMetering();
    if (isRecording) {
      if (isWeb && mediaRecorderRef.current) {
        try {
          mediaRecorderRef.current.stop();
          mediaRecorderRef.current.stream.getTracks().forEach(track => track.stop());
        } catch (e) {}
      }
      setIsRecording(false);
    }
    
    Animated.timing(micTranslateY, {
      toValue: 0,
      duration: 300,
      useNativeDriver: !isWeb,
    }).start();
    
    if (conversation.length > 0) {
      const newChat = {
        id: Date.now(),
        date: new Date().toLocaleString(),
        messages: [...conversation]
      };
      setChatHistory(prev => [newChat, ...prev].slice(0, 20));
      setConversation([]);
    }
  };

  const stop = async () => {
    setStatus("Processing…");
    clearTimers();
    stopVolumeMetering();
    isRecordingRef.current = false;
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
        if (result.transcript) {
          setTranscript(result.transcript);
          setConversation(prev => [...prev, { role: 'user', text: result.transcript }]);
        }
        setReply(result.reply);
        if (result.reply) {
          setConversation(prev => [...prev, { role: 'assistant', text: result.reply }]);
        }
        setStatus("Speaking…");
        
        let audioSrc = result.audioUrl;
        if (audioSrc) {
          if (audioSrc.startsWith('/')) {
            audioSrc = `${BACKEND_BASE}${audioSrc}`;
          } else if (audioSrc.includes('/audio/') && !audioSrc.includes(':3000')) {
            audioSrc = audioSrc.replace('.picard.replit.dev/', '.picard.replit.dev:3000/');
          }
        }
        console.log("Playing audio from:", audioSrc);
        const audio = new window.Audio(audioSrc);
        audio.onerror = (e) => {
          console.error("Audio playback error:", e);
          setStatus("Audio error");
        };
        audio.play().catch(err => {
          console.error("Audio play failed:", err);
          setStatus("Play failed");
        });
        audio.onended = () => {
          if (continuousModeRef.current) {
            setTimeout(() => start(), 500);
          } else {
            setStatus("done");
          }
        };
      } catch (err) {
        console.error("Error processing audio:", err);
        setStatus("Error");
      }
    } else {
      await rec.current.stopAndUnloadAsync();
      const uri = rec.current.getURI();

      const startResp = await sendAudio(uri, settings);
      const result = await pollJob(startResp.jobId);
      if (result.transcript) {
        setTranscript(result.transcript);
        setConversation(prev => [...prev, { role: 'user', text: result.transcript }]);
      }
      setReply(result.reply);
      if (result.reply) {
        setConversation(prev => [...prev, { role: 'assistant', text: result.reply }]);
      }
      setStatus("Speaking…");

      await Audio.setAudioModeAsync({ playsInSilentModeIOS: true });

      const { sound: s } = await Audio.Sound.createAsync(
        { uri: result.audioUrl },
        { shouldPlay: true }
      );
      sound.current = s;
      
      s.setOnPlaybackStatusUpdate((status) => {
        if (status.didJustFinish) {
          if (continuousModeRef.current) {
            setTimeout(() => start(), 500);
          } else {
            setStatus("Done");
          }
        }
      });
    }
  };

  useEffect(() => {
    return () => clearTimers();
  }, []);

  useEffect(() => {
    if (conversationScrollRef.current && conversation.length > 0) {
      setTimeout(() => {
        conversationScrollRef.current?.scrollToEnd({ animated: true });
      }, 100);
    }
  }, [conversation]);

  return (
    <View style={styles.container} {...panResponder.panHandlers}>
      <View style={StyleSheet.absoluteFill}>
        <SkiaBackground
          width={width}
          height={height}
          isRecording={isRecording}
          isProcessing={isProcessing}
        />
        
        <View style={[styles.brandingContainer, { top: insets.top + 20 }]}>
          <View style={styles.logoTextContainer}>
            <Text style={styles.logoText}>mypa</Text>
            <Text style={styles.logoTextAi}> ai</Text>
          </View>
          <Text style={styles.sloganText}>your life on co-pilot</Text>
        </View>
        {conversation.length > 0 && (
          <ScrollView 
            ref={conversationScrollRef}
            style={[styles.conversationContainer, { top: insets.top + 100 }]}
            contentContainerStyle={styles.conversationContent}
            showsVerticalScrollIndicator={false}
          >
            {conversation.map((msg, idx) => (
              <View 
                key={idx} 
                style={[
                  styles.messageBubble,
                  msg.role === 'user' ? styles.userBubble : styles.assistantBubble
                ]}
              >
                <Text style={[
                  styles.messageText,
                  msg.role === 'user' ? styles.userText : styles.assistantText
                ]}>
                  {msg.text}
                </Text>
              </View>
            ))}
          </ScrollView>
        )}
        
        <Pressable 
          style={[styles.historyButton, { top: insets.top + 12 }]}
          onPress={() => setShowHistory(!showHistory)}
        >
          <Text style={styles.historyIcon}>📋</Text>
        </Pressable>
        
        {showHistory && (
          <View style={[styles.historyPanel, { top: insets.top + 60 }]}>
            <Text style={styles.historyTitle}>Chat History</Text>
            <ScrollView style={styles.historyScroll} showsVerticalScrollIndicator={false}>
              {chatHistory.length === 0 ? (
                <Text style={styles.historyEmpty}>No previous chats yet</Text>
              ) : (
                chatHistory.map((chat) => (
                  <Pressable 
                    key={chat.id} 
                    style={styles.historyItem}
                    onPress={() => {
                      setConversation(chat.messages);
                      setShowHistory(false);
                    }}
                  >
                    <Text style={styles.historyDate}>{chat.date}</Text>
                    <Text style={styles.historyPreview} numberOfLines={2}>
                      {chat.messages[0]?.text || "Empty chat"}
                    </Text>
                  </Pressable>
                ))
              )}
            </ScrollView>
          </View>
        )}
      </View>

      <SafeAreaView edges={["top"]} />

      <Animated.View style={[
        styles.heroArea, 
        { 
          opacity: micOpacity,
          transform: [{ translateY: micTranslateY }]
        }
      ]}>
        <Pressable
          onPress={() => {
            if (continuousMode) {
              endConversation();
            } else if (isRecording) {
              stop();
            } else if (!isProcessing) {
              start();
            }
          }}
          style={styles.orbitalContainer}
        >
          <SiriOrbital 
            active={isRecording || isSpeaking || isProcessing} 
            volume={volume}
            size={220}
          />
          {isProcessing && (
            <View style={styles.orbitalOverlay}>
              <ActivityIndicator size="large" color="#EAFBFF" />
            </View>
          )}
          {continuousMode && !isProcessing && (
            <View style={styles.orbitalOverlay}>
              <Text style={styles.endIcon}>✕</Text>
            </View>
          )}
        </Pressable>
        {continuousMode && <Text style={styles.statusText}>{status} - Tap to end</Text>}
        {!continuousMode && !isIdle && <Text style={styles.statusText}>{status}</Text>}
        {isIdle && <Text style={styles.hint}>TAP TO SPEAK</Text>}
      </Animated.View>
    </View>
  );
}

/* ---------------- BRIEFING ---------------- */

const NOTES_STORAGE_KEY = "mypa_notes";
const TASKS_STORAGE_KEY = "mypa_tasks";

function Briefing() {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [notes, setNotes] = useState("");
  const [tasks, setTasks] = useState([]);
  const [newTask, setNewTask] = useState("");

  useEffect(() => {
    AsyncStorage.getItem(NOTES_STORAGE_KEY).then(val => val && setNotes(val));
    AsyncStorage.getItem(TASKS_STORAGE_KEY).then(val => val && setTasks(JSON.parse(val)));
  }, []);

  const saveNotes = async (text) => {
    setNotes(text);
    await AsyncStorage.setItem(NOTES_STORAGE_KEY, text);
  };

  const addTask = async () => {
    if (!newTask.trim()) return;
    const updated = [...tasks, { id: Date.now().toString(), text: newTask, done: false }];
    setTasks(updated);
    setNewTask("");
    await AsyncStorage.setItem(TASKS_STORAGE_KEY, JSON.stringify(updated));
  };

  const toggleTask = async (id) => {
    const updated = tasks.map(t => t.id === id ? { ...t, done: !t.done } : t);
    setTasks(updated);
    await AsyncStorage.setItem(TASKS_STORAGE_KEY, JSON.stringify(updated));
  };

  const deleteTask = async (id) => {
    const updated = tasks.filter(t => t.id !== id);
    setTasks(updated);
    await AsyncStorage.setItem(TASKS_STORAGE_KEY, JSON.stringify(updated));
  };

  const today = new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });

  return (
    <View style={{ flex: 1, backgroundColor: "#0a0e12" }}>
      <View style={StyleSheet.absoluteFill}>
        <SkiaBackground width={width} height={height} isRecording={false} isProcessing={false} />
      </View>
      <ScrollView contentContainerStyle={[styles.settingsContainer, { paddingBottom: 140, paddingTop: insets.top + 20 }]}>
        <Text style={styles.title}>Daily Briefing</Text>
        <Text style={styles.settingsSubtitle}>{today}</Text>

        <View style={styles.settingsCard}>
          <Text style={styles.sectionHeader}>Today's Tasks</Text>
          <View style={styles.taskInputRow}>
            <View style={styles.taskInput}>
              <Text
                style={styles.taskInputText}
                contentEditable={isWeb}
                suppressContentEditableWarning
                onInput={(e) => setNewTask(e.target?.innerText || "")}
              >{newTask}</Text>
            </View>
            <Pressable style={styles.addTaskBtn} onPress={addTask}>
              <Text style={styles.addTaskBtnText}>+</Text>
            </Pressable>
          </View>
          {tasks.map(task => (
            <View key={task.id} style={styles.taskItem}>
              <Pressable onPress={() => toggleTask(task.id)} style={styles.taskCheckbox}>
                <Text style={{ color: task.done ? "#00d4ff" : "#6a8a99" }}>{task.done ? "✓" : "○"}</Text>
              </Pressable>
              <Text style={[styles.taskText, task.done && styles.taskTextDone]}>{task.text}</Text>
              <Pressable onPress={() => deleteTask(task.id)} style={styles.taskDelete}>
                <Text style={{ color: "#ff6b6b" }}>✕</Text>
              </Pressable>
            </View>
          ))}
          {tasks.length === 0 && <Text style={styles.emptyText}>No tasks yet. Add one above!</Text>}
        </View>

        <View style={styles.settingsCard}>
          <Text style={styles.sectionHeader}>Quick Notes</Text>
          <View style={styles.notesContainer}>
            <Text
              style={styles.notesInput}
              contentEditable={isWeb}
              suppressContentEditableWarning
              onInput={(e) => saveNotes(e.target?.innerText || "")}
            >{notes || "Tap to add notes..."}</Text>
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

/* ---------------- CALENDAR ---------------- */

function CalendarScreen() {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [todayEvents, setTodayEvents] = useState([]);
  const [upcomingEvents, setUpcomingEvents] = useState([]);
  const [connected, setConnected] = useState(false);
  const [loading, setLoading] = useState(true);

  const today = new Date();
  const dateStr = today.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });

  const fetchEvents = async () => {
    setLoading(true);
    try {
      const [todayRes, upcomingRes] = await Promise.all([
        fetch(`${BACKEND_BASE}/calendar/today`).then(r => r.json()),
        fetch(`${BACKEND_BASE}/calendar/upcoming?days=7`).then(r => r.json()),
      ]);
      
      if (todayRes.success) {
        setTodayEvents(todayRes.events);
        setConnected(true);
      } else {
        setConnected(false);
      }
      
      if (upcomingRes.success) {
        setUpcomingEvents(upcomingRes.events);
      }
    } catch (err) {
      console.log("Calendar fetch error:", err);
      setConnected(false);
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchEvents();
  }, []);

  return (
    <View style={{ flex: 1, backgroundColor: "#0a0e12" }}>
      <View style={StyleSheet.absoluteFill}>
        <SkiaBackground width={width} height={height} isRecording={false} isProcessing={false} />
      </View>
      <ScrollView contentContainerStyle={[styles.settingsContainer, { paddingBottom: 140, paddingTop: insets.top + 20 }]}>
        <Text style={styles.title}>Calendar</Text>
        <Text style={styles.settingsSubtitle}>{dateStr}</Text>

        <View style={styles.settingsCard}>
          <Text style={styles.sectionHeader}>Today's Schedule</Text>
          {loading ? (
            <View style={styles.connectCalendarBox}>
              <ActivityIndicator size="large" color="#00d4ff" />
              <Text style={[styles.emptyText, { marginTop: 12 }]}>Loading calendar...</Text>
            </View>
          ) : !connected ? (
            <View style={styles.connectCalendarBox}>
              <Text style={styles.connectCalendarText}>Calendar connected! Refresh to see your events.</Text>
              <Pressable style={styles.connectBtn} onPress={fetchEvents}>
                <Text style={styles.connectBtnText}>Refresh Calendar</Text>
              </Pressable>
            </View>
          ) : (
            todayEvents.length === 0 ? (
              <Text style={styles.emptyText}>No events scheduled for today</Text>
            ) : (
              todayEvents.map((event, idx) => (
                <View key={idx} style={styles.eventItem}>
                  <View style={styles.eventTime}>
                    <Text style={styles.eventTimeText}>{event.time}</Text>
                  </View>
                  <View style={styles.eventDetails}>
                    <Text style={styles.eventTitle}>{event.title}</Text>
                    {event.location && <Text style={styles.eventLocation}>{event.location}</Text>}
                  </View>
                </View>
              ))
            )
          )}
        </View>

        <View style={styles.settingsCard}>
          <View style={styles.sectionHeaderRow}>
            <Text style={styles.sectionHeader}>Upcoming Week</Text>
            <Pressable onPress={fetchEvents} style={styles.refreshBtn}>
              <Text style={styles.refreshBtnText}>↻</Text>
            </Pressable>
          </View>
          {connected && upcomingEvents.length > 0 ? (
            upcomingEvents.map((event, idx) => (
              <View key={idx} style={styles.eventItem}>
                <View style={styles.eventTime}>
                  <Text style={styles.eventDateText}>{event.date}</Text>
                  <Text style={styles.eventTimeText}>{event.time}</Text>
                </View>
                <View style={styles.eventDetails}>
                  <Text style={styles.eventTitle}>{event.title}</Text>
                  {event.location && <Text style={styles.eventLocation}>{event.location}</Text>}
                </View>
              </View>
            ))
          ) : (
            <Text style={styles.emptyText}>{connected ? "No upcoming events this week" : "Connect calendar to see events"}</Text>
          )}
        </View>
      </ScrollView>
    </View>
  );
}

/* ---------------- SETTINGS ---------------- */

function Settings({ settings, setSettings, onLogout }) {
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

  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();

  return (
    <View style={{ flex: 1, backgroundColor: "#0a0e12" }}>
      <View style={StyleSheet.absoluteFill}>
        <SkiaBackground
          width={width}
          height={height}
          isRecording={false}
          isProcessing={false}
        />
      </View>
      <ScrollView contentContainerStyle={[styles.settingsContainer, { paddingBottom: 140, paddingTop: insets.top + 20 }]} {...panResponder.panHandlers}>
        <Text style={styles.title}>Settings</Text>
        <Text style={styles.settingsSubtitle}>Customize your voice assistant experience</Text>

        <View style={styles.settingsCard}>
          <Text style={styles.sectionHeader}>Language Mode</Text>
          <Text style={styles.sectionDescription}>Choose how the assistant detects your language</Text>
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
        </View>

        <View style={styles.settingsCard}>
          <Text style={styles.sectionHeader}>Voice</Text>
          <Text style={styles.sectionDescription}>Select the voice for AI responses</Text>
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
        </View>
        <View style={styles.settingsCard}>
          <Text style={styles.sectionHeader}>Account</Text>

          <Pressable
            onPress={onLogout}
            style={{
              marginTop: 16,
              paddingVertical: 14,
              borderRadius: 14,
              alignItems: "center",
              backgroundColor: "rgba(255,80,80,0.15)",
              borderWidth: 1,
              borderColor: "rgba(255,80,80,0.4)",
            }}
          >
            <Text style={{ color: "#ff8080", fontWeight: "700", fontSize: 16 }}>
              Log Out
            </Text>
          </Pressable>
        </View>
      </ScrollView>
    </View>
  );
}

/* ---------------- APP ---------------- */

const Tab = createBottomTabNavigator();

function FluidTabBar({ state, descriptors, navigation }) {
  const anim = useRef(new Animated.Value(state.index)).current;
  const travel = useRef(new Animated.Value(0)).current; // 0→1→0 during moves
  const { width } = useWindowDimensions();

  useEffect(() => {
    // liquid stretch pulse during tab change
    travel.stopAnimation();
    travel.setValue(0);

    Animated.parallel([
      Animated.spring(anim, {
        toValue: state.index,
        friction: 11,
        tension: 120,
        useNativeDriver: false,
      }),
      Animated.sequence([
        Animated.timing(travel, {
          toValue: 1,
          duration: 180,
          easing: Easing.out(Easing.quad),
          useNativeDriver: false,
        }),
        Animated.timing(travel, {
          toValue: 0,
          duration: 240,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: false,
        }),
      ]),
    ]).start();
  }, [state.index]);

  const sidePad = 12;
  const outerWidth = width - 40; // left/right 20
  const innerWidth = outerWidth - sidePad * 2;

  const count = state.routes.length;
  const itemWidth = innerWidth / count;

  const translateX = anim.interpolate({
    inputRange: [0, count - 1],
    outputRange: [0, itemWidth * (count - 1)],
  });

  const stretchX = travel.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 1.12],
  });

  const stretchY = travel.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 0.96],
  });

  const glow = travel.interpolate({
    inputRange: [0, 1],
    outputRange: [0.55, 1],
  });


  return (
    <View style={styles.fluidTabWrap}>
      <View style={styles.fluidTabInner}>
        {/* Bloom glow behind pill */}
        <Animated.View
          pointerEvents="none"
          style={[
            styles.fluidHighlightGlow,
            {
              width: itemWidth,
              opacity: glow,
              transform: [{ translateX }, { scaleX: stretchX }, { scaleY: stretchY }],
            },
          ]}
        />

        {/* Pill itself */}
        <Animated.View
          pointerEvents="none"
          style={[
            styles.fluidHighlight,
            {
              width: itemWidth,
              transform: [{ translateX }, { scaleX: stretchX }, { scaleY: stretchY }],
            },
          ]}
        />

        {state.routes.map((route, index) => {
          const isFocused = state.index === index;
          const { options } = descriptors[route.key];

          const label = options.tabBarLabel ?? options.title ?? route.name;

          const onPress = () => {
            const event = navigation.emit({
              type: "tabPress",
              target: route.key,
              canPreventDefault: true,
            });
            if (!isFocused && !event.defaultPrevented) navigation.navigate(route.name);
          };

          let icon = "🏠";
          if (route.name === "Briefing") icon = "📋";
          else if (route.name === "Calendar") icon = "📅";
          else if (route.name === "Settings") icon = "⚙️";

          return (
            <TouchableOpacity
              key={route.key}
              onPress={onPress}
              activeOpacity={0.75}
              style={[styles.fluidTabItem, { width: itemWidth }]}
            >
              <View style={styles.fluidIconPill}>
                <Text style={styles.fluidIcon}>{icon}</Text>
              </View>
              <Text style={[styles.fluidLabel, isFocused && styles.fluidLabelActive]}>
                {label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
}


export default function App() {
  const [settings, setSettings] = useState(null);
    const [session, setSession] = useState(null);


  useEffect(() => {
    loadSettings().then(setSettings);
  }, []);

  if (!session) {
    return <LoginScreen onSuccess={(s) => setSession(s)} />;
  }


  if (!settings) return null;


  return (
    <NavigationContainer>
     
      <Tab.Navigator
        tabBar={(props) => <FluidTabBar {...props} />}
        screenOptions={{ headerShown: false }}
      >

        <Tab.Screen name="Home">
          {() => <Home settings={settings} />}
        </Tab.Screen>
        <Tab.Screen name="Briefing">
          {() => <Briefing />}
        </Tab.Screen>
        <Tab.Screen name="Calendar">
          {() => <CalendarScreen />}
        </Tab.Screen>
        <Tab.Screen name="Settings">
          {() => (
            <Settings
              settings={settings}
              setSettings={setSettings}
              onLogout={() => setSession(null)}
            />
          )}
        </Tab.Screen>
      </Tab.Navigator>
    </NavigationContainer>
  );
}

/* ---------------- STYLES ---------------- */

const styles = StyleSheet.create({
  container: { 
    flexGrow: 1, 
    padding: 24, 
    paddingTop: 80, 
    paddingBottom: 120, 
    backgroundColor: "#0a0e12" 
  },
  bg: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0, backgroundColor: "#0a0e12" },

  brandingContainer: {
    position: "absolute",
    left: 24,
    zIndex: 50,
  },
  logoTextContainer: {
    flexDirection: "row",
    alignItems: "baseline",
  },
  logoText: {
    fontSize: 32,
    fontWeight: "300",
    color: "#ffffff",
    letterSpacing: 2,
    fontFamily: Platform.OS === 'web' ? "'Orbitron', 'Rajdhani', 'Exo 2', sans-serif" : undefined,
  },
  logoTextAi: {
    fontSize: 32,
    fontWeight: "600",
    color: "#00d4ff",
    letterSpacing: 2,
    fontFamily: Platform.OS === 'web' ? "'Orbitron', 'Rajdhani', 'Exo 2', sans-serif" : undefined,
    ...(Platform.OS === 'web' ? {
      textShadow: "0 0 20px rgba(0, 212, 255, 0.6), 0 0 40px rgba(0, 212, 255, 0.3)",
    } : {}),
  },
  sloganText: {
    fontSize: 12,
    fontWeight: "400",
    color: "rgba(255, 255, 255, 0.6)",
    letterSpacing: 3,
    marginTop: 4,
    textTransform: "uppercase",
    fontFamily: Platform.OS === 'web' ? "'Rajdhani', 'Exo 2', sans-serif" : undefined,
  },

  bgTranscript: {
    position: "absolute",
    left: 32,
    right: 32,
    color: "#CDEAF6",
    opacity: 0.25,
    fontSize: 20,
    lineHeight: 30,
    fontWeight: "400",
    letterSpacing: 0.3,
    textAlign: "center",
  },

  conversationContainer: {
    position: "absolute",
    left: 20,
    right: 20,
    maxHeight: 280,
    zIndex: 10,
  },
  conversationContent: {
    paddingVertical: 10,
    paddingBottom: 20,
    gap: 12,
  },
  messageBubble: {
    maxWidth: "85%",
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 20,
  },
  userBubble: {
    alignSelf: "flex-end",
    backgroundColor: "rgba(0, 212, 255, 0.25)",
    borderBottomRightRadius: 6,
    ...(Platform.OS === 'web' ? {
      backdropFilter: 'blur(10px)',
    } : {}),
  },
  assistantBubble: {
    alignSelf: "flex-start",
    backgroundColor: "rgba(255, 255, 255, 0.1)",
    borderBottomLeftRadius: 6,
    ...(Platform.OS === 'web' ? {
      backdropFilter: 'blur(10px)',
    } : {}),
  },
  messageText: {
    fontSize: 15,
    lineHeight: 22,
  },
  userText: {
    color: "#00d4ff",
    textAlign: "right",
  },
  assistantText: {
    color: "#ffffff",
    textAlign: "left",
  },
  
  historyButton: {
    position: "absolute",
    right: 16,
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "rgba(0, 212, 255, 0.2)",
    alignItems: "center",
    justifyContent: "center",
    zIndex: 100,
    ...(Platform.OS === 'web' ? {
      backdropFilter: 'blur(10px)',
    } : {}),
  },
  historyIcon: {
    fontSize: 22,
  },
  historyPanel: {
    position: "absolute",
    right: 16,
    width: 280,
    maxHeight: 350,
    backgroundColor: "rgba(10, 30, 40, 0.95)",
    borderRadius: 16,
    padding: 16,
    zIndex: 99,
    ...(Platform.OS === 'web' ? {
      backdropFilter: 'blur(20px)',
    } : {}),
    borderWidth: 1,
    borderColor: "rgba(0, 212, 255, 0.3)",
  },
  historyTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: "#00d4ff",
    marginBottom: 12,
  },
  historyScroll: {
    maxHeight: 280,
  },
  historyEmpty: {
    color: "rgba(255, 255, 255, 0.5)",
    fontSize: 14,
    textAlign: "center",
    paddingVertical: 20,
  },
  historyItem: {
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(255, 255, 255, 0.1)",
  },
  historyDate: {
    fontSize: 12,
    color: "rgba(0, 212, 255, 0.7)",
    marginBottom: 4,
  },
  historyPreview: {
    fontSize: 14,
    color: "rgba(255, 255, 255, 0.8)",
    lineHeight: 20,
  },

  orbitalContainer: {
    alignItems: "center",
    justifyContent: "center",
    width: 220,
    height: 220,
  },
  orbitalOverlay: {
    position: "absolute",
    alignItems: "center",
    justifyContent: "center",
  },
  endIcon: {
    fontSize: 48,
    color: "rgba(255, 255, 255, 0.9)",
    fontWeight: "300",
  },

  waveContainer: { 
    flexDirection: "row", 
    alignSelf: "center", 
    marginBottom: 24, 
    gap: 6, 
    height: 50, 
    alignItems: "center" 
  },
  waveBar: { 
    width: 6, 
    height: 40, 
    borderRadius: 3, 
    backgroundColor: "#00d4ff",
    ...(Platform.OS === 'web' ? {
      boxShadow: '0 0 12px rgba(0, 212, 255, 0.6)',
    } : {
      shadowColor: "#00d4ff", 
      shadowOpacity: 0.8, 
      shadowRadius: 10, 
      shadowOffset: { width: 0, height: 0 },
    }),
  },

  title: { 
    fontSize: 32, 
    fontWeight: "700", 
    marginBottom: 24, 
    color: "#ffffff",
    letterSpacing: -0.5,
  },

  heroArea: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 20,
    paddingVertical: 32,
    marginTop: 60,
  },
  
  micOuter: {
    width: 220,
    height: 220,
    borderRadius: 110,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(0, 201, 255, 0.08)",
    borderWidth: 1,
    borderColor: "rgba(0, 201, 255, 0.15)",
  },
  
  micLarge: {
    width: 160,
    height: 160,
    borderRadius: 80,
    backgroundColor: "#00c9ff",
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 2,
    borderColor: "rgba(122, 247, 255, 0.5)",
    ...(Platform.OS === 'web' ? {
      backgroundImage: 'linear-gradient(145deg, #00d4ff, #0099cc)',
      boxShadow: '0 8px 32px rgba(0, 201, 255, 0.4), 0 0 60px rgba(0, 201, 255, 0.2), inset 0 1px 0 rgba(255,255,255,0.2)',
      transitionDuration: '0.2s',
      transitionProperty: 'all',
    } : {
      shadowColor: "#00c9ff",
      shadowOpacity: 0.6,
      shadowOffset: { width: 0, height: 12 },
      shadowRadius: 32,
      elevation: 12,
    }),
  },
  micLargePressed: {
    transform: [{ scale: 0.95 }],
    ...(Platform.OS === 'web' ? {
      boxShadow: '0 4px 20px rgba(0, 201, 255, 0.5), 0 0 40px rgba(0, 201, 255, 0.3)',
    } : {
      shadowOpacity: 0.8,
      shadowRadius: 40,
    }),
  },
  micLargeRecording: {
    borderColor: "#9afaff",
    ...(Platform.OS === 'web' ? {
      boxShadow: '0 8px 40px rgba(0, 201, 255, 0.6), 0 0 80px rgba(0, 201, 255, 0.4), inset 0 1px 0 rgba(255,255,255,0.3)',
    } : {
      shadowColor: "#7af7ff",
      shadowOpacity: 0.9,
    }),
  },
  micTextLarge: { fontSize: 72, color: "#001a22" },
  micOverlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(0, 20, 26, 0.4)",
    borderRadius: 80,
    backdropFilter: "blur(4px)",
  },
  hint: {
    marginTop: 12,
    color: "#8cc4d6",
    opacity: 0.9,
    fontSize: 16,
    fontWeight: "500",
    letterSpacing: 0.5,
  },

  statusText: {
    marginTop: 8,
    color: "#00d4ff",
    fontSize: 15,
    fontWeight: "600",
    letterSpacing: 1,
    textTransform: "uppercase",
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
  
  label: { 
    fontWeight: "700", 
    marginTop: 28, 
    marginBottom: 4,
    color: "#ffffff",
    fontSize: 16,
    letterSpacing: 0.3,
  },
  
  sectionHeader: {
    fontSize: 13,
    color: "#6a8a99",
    fontWeight: "600",
    letterSpacing: 1.5,
    textTransform: "uppercase",
    marginTop: 32,
    marginBottom: 12,
  },
  
  row: { 
    flexDirection: "row", 
    flexWrap: "wrap", 
    gap: 10, 
    marginTop: 12 
  },
  
  pill: {
    paddingVertical: 12, 
    paddingHorizontal: 18,
    borderRadius: 12, 
    borderWidth: 1, 
    borderColor: "rgba(0, 201, 255, 0.15)", 
    backgroundColor: "rgba(10, 20, 26, 0.8)",
    ...(Platform.OS === 'web' ? {
      transition: 'all 0.2s ease',
      cursor: 'pointer',
    } : {}),
  },
  pillSelected: { 
    backgroundColor: "rgba(0, 201, 255, 0.15)", 
    borderColor: "#00c9ff",
    ...(Platform.OS === 'web' ? {
      boxShadow: '0 0 20px rgba(0, 201, 255, 0.2)',
    } : {}),
  },
  pillText: { 
    color: "#8cc4d6", 
    fontWeight: "500",
    fontSize: 14,
    textTransform: "capitalize",
  },
  pillTextSelected: { color: "#00d4ff", fontWeight: "700" },

  reply: { color: "#CDEAF6", fontSize: 20, textAlign: "center", marginTop: 12 },
  
  micOuterActive: {
    borderColor: "rgba(0, 201, 255, 0.4)",
    backgroundColor: "rgba(0, 201, 255, 0.12)",
    ...(Platform.OS === 'web' ? {
      boxShadow: '0 0 40px rgba(0, 201, 255, 0.2)',
    } : {}),
  },
  
  settingsContainer: {
    padding: 24,
    paddingTop: 40,
  },
  
  settingsSubtitle: {
    fontSize: 16,
    color: "#6a8a99",
    marginBottom: 32,
    lineHeight: 22,
  },
  
  settingsCard: {
    backgroundColor: "rgba(10, 20, 26, 0.7)",
    borderRadius: 16,
    padding: 20,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: "rgba(0, 201, 255, 0.1)",
    ...(Platform.OS === 'web' ? {
      backdropFilter: 'blur(10px)',
    } : {}),
  },
  
  sectionDescription: {
    fontSize: 14,
    color: "#6a8a99",
    marginBottom: 16,
    lineHeight: 20,
  },

  taskInputRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 16,
    gap: 12,
  },
  taskInput: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.3)",
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: "rgba(0, 212, 255, 0.2)",
  },
  taskInputText: {
    color: "#ffffff",
    fontSize: 15,
    minHeight: 20,
  },
  addTaskBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "rgba(0, 212, 255, 0.3)",
    alignItems: "center",
    justifyContent: "center",
  },
  addTaskBtnText: {
    color: "#00d4ff",
    fontSize: 24,
    fontWeight: "600",
  },
  taskItem: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(255, 255, 255, 0.1)",
  },
  taskCheckbox: {
    width: 28,
    height: 28,
    alignItems: "center",
    justifyContent: "center",
  },
  taskText: {
    flex: 1,
    color: "#ffffff",
    fontSize: 15,
    marginLeft: 8,
  },
  taskTextDone: {
    textDecorationLine: "line-through",
    color: "#6a8a99",
  },
  taskDelete: {
    padding: 8,
  },
  emptyText: {
    color: "rgba(255, 255, 255, 0.5)",
    fontSize: 14,
    textAlign: "center",
    paddingVertical: 20,
  },
  notesContainer: {
    backgroundColor: "rgba(0, 0, 0, 0.3)",
    borderRadius: 12,
    padding: 16,
    minHeight: 120,
    borderWidth: 1,
    borderColor: "rgba(0, 212, 255, 0.2)",
  },
  notesInput: {
    color: "#ffffff",
    fontSize: 15,
    lineHeight: 22,
  },

  connectCalendarBox: {
    alignItems: "center",
    paddingVertical: 24,
  },
  connectCalendarText: {
    color: "rgba(255, 255, 255, 0.6)",
    fontSize: 14,
    textAlign: "center",
    marginBottom: 16,
    lineHeight: 20,
  },
  connectBtn: {
    backgroundColor: "rgba(0, 212, 255, 0.2)",
    paddingHorizontal: 24,
    paddingVertical: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "rgba(0, 212, 255, 0.4)",
  },
  connectBtnText: {
    color: "#00d4ff",
    fontSize: 15,
    fontWeight: "600",
  },
  eventItem: {
    flexDirection: "row",
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(255, 255, 255, 0.1)",
  },
  eventTime: {
    width: 70,
  },
  eventTimeText: {
    color: "#00d4ff",
    fontSize: 14,
    fontWeight: "600",
  },
  eventDetails: {
    flex: 1,
  },
  eventTitle: {
    color: "#ffffff",
    fontSize: 15,
    fontWeight: "500",
  },
  eventLocation: {
    color: "#6a8a99",
    fontSize: 13,
    marginTop: 4,
  },
  eventDateText: {
    color: "#00d4ff",
    fontSize: 11,
    fontWeight: "500",
    marginBottom: 2,
  },
  sectionHeaderRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 16,
  },
  refreshBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "rgba(0, 212, 255, 0.2)",
    alignItems: "center",
    justifyContent: "center",
  },
  refreshBtnText: {
    color: "#00d4ff",
    fontSize: 20,
  
  },
  fluidTabWrap: {
    position: "absolute",
    left: 20,
    right: 20,
    bottom: 18,
  },
  fluidTabInner: {
    height: 60,
    borderRadius: 24,
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: "rgba(10, 18, 22, 0.85)",
    borderWidth: 1,
    borderColor: "rgba(0, 201, 255, 0.1)",
    flexDirection: "row",
    alignItems: "center",
    overflow: "hidden",
    ...(Platform.OS === "web"
      ? {
          backdropFilter: "blur(20px)",
          boxShadow:
            "0 8px 32px rgba(0, 0, 0, 0.4), 0 0 0 1px rgba(0, 201, 255, 0.05)",
        }
      : {
          elevation: 16,
          shadowColor: "#000",
          shadowOpacity: 0.4,
          shadowRadius: 16,
          shadowOffset: { width: 0, height: 8 },
        }),
  },

  // pill should be tall enough for icon+label, so DON'T squeeze it with top/bottom
  fluidHighlightGlow: {
    position: "absolute",
    left: 12,
    top: "50%",
    height: 50,
    marginTop: -25,
    borderRadius: 20,
    backgroundColor: "rgba(0, 201, 255, 0.22)",
    shadowColor: "#00d4ff",
    shadowOpacity: 0.55,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 0 },
    elevation: 10,
  },
  fluidHighlight: {
    position: "absolute",
    left: 12,
    top: "50%",
    height: 50,
    marginTop: -25,
    borderRadius: 20,
    backgroundColor: "rgba(0, 201, 255, 0.15)",
    borderWidth: 1,
    borderColor: "rgba(0, 201, 255, 0.16)",
  },

  fluidTabItem: {
    alignItems: "center",
    justifyContent: "center",
  },
  fluidIconPill: {
    width: 40,
    height: 40,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 0,
    transform: [{ translateY: -1 }],
    },
  fluidIcon: { fontSize: 20 },

  fluidLabel: {
    fontSize: 12,
    fontWeight: "600",
    marginTop: -8,     // pull label closer into pill
    marginBottom: 8,
    color: "#6a8a99",
  },
  fluidLabelActive: { color: "#00d4ff" },

});


