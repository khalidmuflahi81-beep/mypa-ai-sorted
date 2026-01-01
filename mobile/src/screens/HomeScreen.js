// mobile/src/screens/HomeScreen.js
import React, { useEffect, useRef, useState } from "react";
import {
  View,
  Text,
  Pressable,
  ScrollView,
  Animated,
  Easing,
  useWindowDimensions,
  ActivityIndicator,
  PanResponder,
  Platform,
  StyleSheet,
} from "react-native";
import { useNavigation } from "@react-navigation/native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";

import SkiaBackground from "../components/SkiaBackground";
import SiriOrbital from "../components/SiriOrbital";
import { styles } from "../theme/styles";
import { BACKEND_BASE, BACKEND_URL } from "../config/constants";
import { sendAudio, pollJob } from "../services/voiceApi";

const isWeb = Platform.OS === "web";

let Audio;
if (!isWeb) {
  Audio = require("expo-av").Audio;
}

function HomeScreen({ settings, session }) {
  const rec = useRef(null);
  const sound = useRef(null);

  const [status, setStatus] = useState("tap mic to speak");
  const [isRecording, setIsRecording] = useState(false);

  const [conversation, setConversation] = useState([]);
  const [continuousMode, setContinuousMode] = useState(false);
  const continuousModeRef = useRef(false);

  const micOpacity = useRef(new Animated.Value(1)).current;
  const micTranslateY = useRef(new Animated.Value(0)).current;

  const conversationScrollRef = useRef(null);

  const [volume, setVolume] = useState(0);
  const audioContextRef = useRef(null);
  const analyserRef = useRef(null);
  const volumeIntervalRef = useRef(null);

  const SILENCE_THRESHOLD = 0.06;
  const SILENCE_DURATION_SEC = 0.9;
  const HARD_CAP_SEC = 60;

  const hardCapTimerRef = useRef(null);
  const lastVoiceTimeRef = useRef(Date.now());
  const isRecordingRef = useRef(false);

  const clearTimers = () => {
    if (hardCapTimerRef.current) {
      clearTimeout(hardCapTimerRef.current);
      hardCapTimerRef.current = null;
    }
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
  }, [isSpeaking, hasConversation, micOpacity, micTranslateY]);

  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();

  const navigation = useNavigation();
  const panResponder = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, gesture) =>
        Math.abs(gesture.dx) > 20 && Math.abs(gesture.dy) < 20,
      onPanResponderRelease: (_, gesture) => {
        if (gesture.dx < -40) navigation.navigate("Settings");
      },
    })
  ).current;

  const mediaRecorderRef = useRef(null);
  const audioChunksRef = useRef([]);

  const startVolumeMetering = (stream) => {
    if (!isWeb) return;
    try {
      audioContextRef.current = new (window.AudioContext ||
        window.webkitAudioContext)();
      analyserRef.current = audioContextRef.current.createAnalyser();
      analyserRef.current.fftSize = 256;

      const source = audioContextRef.current.createMediaStreamSource(stream);
      source.connect(analyserRef.current);

      const dataArray = new Uint8Array(analyserRef.current.frequencyBinCount);

      volumeIntervalRef.current = setInterval(() => {
        if (!analyserRef.current) return;

        analyserRef.current.getByteFrequencyData(dataArray);
        const sum = dataArray.reduce((a, b) => a + b, 0);
        const avg = sum / dataArray.length;
        const normalized = Math.min(1, avg / 128);
        setVolume(normalized);

        if (!isRecordingRef.current) return;

        if (normalized > SILENCE_THRESHOLD) {
          lastVoiceTimeRef.current = Date.now();
          return;
        }

        const silentFor = (Date.now() - lastVoiceTimeRef.current) / 1000;
        if (silentFor >= SILENCE_DURATION_SEC) stop();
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
      await Audio.setAudioModeAsync({
        allowsRecordingIOS: true,
        playsInSilentModeIOS: true,
      });
      rec.current = new Audio.Recording();
      await rec.current.prepareToRecordAsync(
        Audio.RecordingOptionsPresets.LOW_QUALITY
      );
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
          mediaRecorderRef.current.stream
            .getTracks()
            .forEach((track) => track.stop());
        } catch {}
      }
      setIsRecording(false);
    }

    Animated.timing(micTranslateY, {
      toValue: 0,
      duration: 300,
      useNativeDriver: !isWeb,
    }).start();

    setConversation([]);
  };

  const stop = async () => {
    setStatus("Processing…");
    clearTimers();
    stopVolumeMetering();

    isRecordingRef.current = false;
    setIsRecording(false);

    if (isWeb) {
      try {
        await new Promise((resolve) => {
          mediaRecorderRef.current.onstop = resolve;
          mediaRecorderRef.current.stop();
        });

        const audioBlob = new Blob(audioChunksRef.current, { type: "audio/webm" });

        mediaRecorderRef.current.stream
          .getTracks()
          .forEach((track) => track.stop());

        const form = new FormData();
        form.append("audio", audioBlob, "voice.webm");
        form.append("voice", settings.voice);
        form.append("langMode", settings.langMode);

          const res = await fetch(BACKEND_URL, {
            method: "POST",
            headers: {
              Authorization: `Bearer ${session?.token}`,
              // DON'T set Content-Type for FormData
            },
            body: form,
          });

          if (!res.ok) {
            const text = await res.text().catch(() => "");
            throw new Error(`POST /voice failed: ${res.status} ${text}`);
          }

          const startResp = await res.json();
          const result = await pollJob(startResp.jobId, session?.token);



        if (result.transcript) {
          setConversation((prev) => [...prev, { role: "user", text: result.transcript }]);
        }

        if (result.reply) {
          setConversation((prev) => [...prev, { role: "assistant", text: result.reply }]);
        }

        setStatus("Speaking…");

        let audioSrc = result.audioUrl;
        if (audioSrc) {
          if (audioSrc.startsWith("/")) audioSrc = `${BACKEND_BASE}${audioSrc}`;
        }

        const audio = new window.Audio(audioSrc);
        audio.onerror = (e) => {
          console.error("Audio playback error:", e);
          setStatus("Audio error");
        };
        audio.play().catch((err) => {
          console.error("Audio play failed:", err);
          setStatus("Play failed");
        });
        audio.onended = () => {
          if (continuousModeRef.current) setTimeout(() => start(), 500);
          else setStatus("Done");
        };
      } catch (err) {
        console.error("Error processing audio:", err);
        setStatus("Error");
      }
      return;
    }

    // Native
    await rec.current.stopAndUnloadAsync();
    const uri = rec.current.getURI();

    const startResp = await sendAudio(uri, settings, session.token);
      const result = await pollJob(startResp.jobId, session.token);


    if (result.transcript) {
      setConversation((prev) => [...prev, { role: "user", text: result.transcript }]);
    }

    if (result.reply) {
      setConversation((prev) => [...prev, { role: "assistant", text: result.reply }]);
    }

    setStatus("Speaking…");
    await Audio.setAudioModeAsync({ playsInSilentModeIOS: true });

    const { sound: s } = await Audio.Sound.createAsync(
      { uri: result.audioUrl },
      { shouldPlay: true }
    );
    sound.current = s;

    s.setOnPlaybackStatusUpdate((st) => {
      if (st.didJustFinish) {
        if (continuousModeRef.current) setTimeout(() => start(), 500);
        else setStatus("Done");
      }
    });
  };

  useEffect(() => () => clearTimers(), []);

  useEffect(() => {
    return () => {
      try { sound.current?.unloadAsync?.(); } catch {}
    };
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
            <Text style={styles.logoText}>MYPA</Text>
            <Text style={styles.logoTextAi}> AI</Text>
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
                  msg.role === "user" ? styles.userBubble : styles.assistantBubble,
                ]}
              >
                <Text
                  style={[
                    styles.messageText,
                    msg.role === "user" ? styles.userText : styles.assistantText,
                  ]}
                >
                  {msg.text}
                </Text>
              </View>
            ))}
          </ScrollView>
        )}
      </View>

      <SafeAreaView edges={["top"]} />

      <Animated.View
        style={[
          styles.heroArea,
          { opacity: micOpacity, transform: [{ translateY: micTranslateY }] },
        ]}
      >
        <Pressable
          onPress={() => {
            if (continuousMode) endConversation();
            else if (isRecording) stop();
            else if (!isProcessing) start();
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

        {isIdle ? (
          <Text style={styles.hint}>TAP TO SPEAK</Text>
        ) : (
          <Text style={styles.statusText}>
            {continuousMode ? `${status} - Tap to end` : status}
          </Text>
        )}
      </Animated.View>
    </View>
  );
}

export default HomeScreen;

