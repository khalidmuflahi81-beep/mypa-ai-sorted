// mobile/src/screens/SettingsScreen.js
import React, { useRef } from "react";
import {
  View,
  Text,
  Pressable,
  ScrollView,
  StyleSheet,
  PanResponder,
  useWindowDimensions,
} from "react-native";
import { useNavigation } from "@react-navigation/native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import SkiaBackground from "../components/SkiaBackground";
import { styles } from "../theme/styles";
import { LANG_MODES, VOICES } from "../config/constants";
import { saveSettings } from "../services/storage";

export default function SettingsScreen({ settings, setSettings, onLogout }) {
  const navigation = useNavigation();

  const panResponder = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, gesture) =>
        Math.abs(gesture.dx) > 20 && Math.abs(gesture.dy) < 20,
      onPanResponderRelease: (_, gesture) => {
        if (gesture.dx > 40) navigation.navigate("Home");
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

      <ScrollView
        contentContainerStyle={[
          styles.settingsContainer,
          { paddingBottom: 140, paddingTop: insets.top + 20 },
        ]}
        {...panResponder.panHandlers}
      >
        <Text style={styles.title}>Settings</Text>
        <Text style={styles.settingsSubtitle}>
          Customize your voice assistant experience
        </Text>

        <View style={styles.settingsCard}>
          <Text style={styles.sectionHeader}>Language Mode</Text>
          <Text style={styles.sectionDescription}>
            Choose how the assistant detects your language
          </Text>

          <View style={styles.row}>
            {LANG_MODES.map((l) => {
              const selected = settings.langMode === l.key;
              return (
                <Pressable
                  key={l.key}
                  onPress={() => update("langMode", l.key)}
                  style={[styles.pill, selected && styles.pillSelected]}
                >
                  <Text
                    style={[styles.pillText, selected && styles.pillTextSelected]}
                  >
                    {l.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        <View style={styles.settingsCard}>
          <Text style={styles.sectionHeader}>Voice</Text>
          <Text style={styles.sectionDescription}>
            Select the voice for AI responses
          </Text>

          <View style={styles.row}>
            {VOICES.map((v) => {
              const selected = settings.voice === v;
              return (
                <Pressable
                  key={v}
                  onPress={() => update("voice", v)}
                  style={[styles.pill, selected && styles.pillSelected]}
                >
                  <Text
                    style={[styles.pillText, selected && styles.pillTextSelected]}
                  >
                    {v}
                  </Text>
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

