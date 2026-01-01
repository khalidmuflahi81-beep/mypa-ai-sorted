
// =====================================================
// File: src/screens/BriefingScreen.js
// =====================================================
import React, { useEffect, useRef, useState } from "react";
import {
  View,
  Text,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  useWindowDimensions,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import AsyncStorage from "@react-native-async-storage/async-storage";

import SkiaBackground from "../components/SkiaBackground";
import { styles } from "../theme/styles";
import { NOTES_STORAGE_KEY, TASKS_STORAGE_KEY } from "../config/constants";

export default function BriefingScreen() {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();

  const [notesPages, setNotesPages] = useState([
    { id: Date.now().toString(), text: "" },
  ]);
  const [activeNoteIndex, setActiveNoteIndex] = useState(0);
  const notesPagerRef = useRef(null);

  const [tasks, setTasks] = useState([]);
  const [newTask, setNewTask] = useState("");

  const notesSaveTimer = useRef(null);

  const doneCount = tasks.filter((t) => t.done).length;
  const totalCount = tasks.length;
  const progress = totalCount === 0 ? 0 : doneCount / totalCount;

  const clearCompleted = async () => {
    const updated = tasks.filter((t) => !t.done);
    setTasks(updated);
    await AsyncStorage.setItem(TASKS_STORAGE_KEY, JSON.stringify(updated));
  };

  const saveNoteText = (index, text) => {
    setNotesPages((prev) => {
      const copy = [...prev];
      copy[index] = { ...copy[index], text };
      return copy;
    });

    if (notesSaveTimer.current) clearTimeout(notesSaveTimer.current);
    notesSaveTimer.current = setTimeout(async () => {
      setNotesPages((current) => {
        AsyncStorage.setItem(NOTES_STORAGE_KEY, JSON.stringify(current));
        return current;
      });
    }, 400);
  };

  const addNotePage = async () => {
    const newNote = { id: Date.now().toString(), text: "" };
    const updated = [...notesPages, newNote];
    setNotesPages(updated);
    await AsyncStorage.setItem(NOTES_STORAGE_KEY, JSON.stringify(updated));

    const nextIndex = updated.length - 1;
    setActiveNoteIndex(nextIndex);
    requestAnimationFrame(() => {
      notesPagerRef.current?.scrollTo({
        x: nextIndex * (width - 48),
        animated: true,
      });
    });
  };

  const deleteActiveNote = async () => {
    if (notesPages.length <= 1) {
      const updated = [{ id: Date.now().toString(), text: "" }];
      setNotesPages(updated);
      setActiveNoteIndex(0);
      await AsyncStorage.setItem(NOTES_STORAGE_KEY, JSON.stringify(updated));
      return;
    }

    const updated = notesPages.filter((_, i) => i !== activeNoteIndex);
    const nextIndex = Math.max(0, activeNoteIndex - 1);
    setNotesPages(updated);
    setActiveNoteIndex(nextIndex);
    await AsyncStorage.setItem(NOTES_STORAGE_KEY, JSON.stringify(updated));

    requestAnimationFrame(() => {
      notesPagerRef.current?.scrollTo({
        x: nextIndex * (width - 48),
        animated: true,
      });
    });
  };

  useEffect(() => {
    (async () => {
      const notesRaw = await AsyncStorage.getItem(NOTES_STORAGE_KEY);
      if (notesRaw) {
        try {
          const parsed = JSON.parse(notesRaw);
          if (Array.isArray(parsed)) {
            setNotesPages(
              parsed.length ? parsed : [{ id: Date.now().toString(), text: "" }]
            );
          } else {
            setNotesPages([{ id: Date.now().toString(), text: String(parsed) }]);
          }
        } catch {
          setNotesPages([{ id: Date.now().toString(), text: notesRaw }]);
        }
      }

      const tasksVal = await AsyncStorage.getItem(TASKS_STORAGE_KEY);
      if (tasksVal) {
        try {
          setTasks(JSON.parse(tasksVal));
        } catch {
          setTasks([]);
        }
      }
    })();

    return () => {
      if (notesSaveTimer.current) clearTimeout(notesSaveTimer.current);
    };
  }, []);

  const addTask = async () => {
    if (!newTask.trim()) return;
    const updated = [
      ...tasks,
      { id: Date.now().toString(), text: newTask, done: false },
    ];
    setTasks(updated);
    setNewTask("");
    await AsyncStorage.setItem(TASKS_STORAGE_KEY, JSON.stringify(updated));
  };

  const toggleTask = async (id) => {
    const updated = tasks.map((t) =>
      t.id === id ? { ...t, done: !t.done } : t
    );
    setTasks(updated);
    await AsyncStorage.setItem(TASKS_STORAGE_KEY, JSON.stringify(updated));
  };

  const deleteTask = async (id) => {
    const updated = tasks.filter((t) => t.id !== id);
    setTasks(updated);
    await AsyncStorage.setItem(TASKS_STORAGE_KEY, JSON.stringify(updated));
  };

  const today = new Date().toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
  });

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
      >
        <Text style={styles.title}>Daily Briefing</Text>
        <Text style={styles.settingsSubtitle}>{today}</Text>

        <View style={styles.settingsCard}>
          <Text style={styles.sectionHeader}>Today's Tasks</Text>

          <View style={styles.taskMetaRow}>
            <Text style={styles.taskMetaText}>
              {doneCount}/{totalCount} done
            </Text>

            {doneCount > 0 && (
              <Pressable onPress={clearCompleted}>
                <Text style={styles.clearCompletedText}>Clear completed</Text>
              </Pressable>
            )}
          </View>

          <View style={styles.progressBar}>
            <View style={[styles.progressFill, { width: `${progress * 100}%` }]} />
          </View>

          <View style={styles.taskInputRow}>
            <View style={styles.taskInput}>
              <TextInput
                style={styles.taskInputText}
                value={newTask}
                onChangeText={setNewTask}
                placeholder="Add a task…"
                placeholderTextColor="rgba(255,255,255,0.4)"
                returnKeyType="done"
                onSubmitEditing={addTask}
              />
            </View>

            <Pressable style={styles.addTaskBtn} onPress={addTask}>
              <Text style={styles.addTaskBtnText}>+</Text>
            </Pressable>
          </View>

          {tasks.map((task) => (
            <View key={task.id} style={styles.taskItem}>
              <Pressable
                onPress={() => toggleTask(task.id)}
                style={styles.taskCheckbox}
              >
                <Text
                  style={{
                    color: task.done ? "#00d4ff" : "rgba(255,255,255,0.5)",
                    fontSize: 16,
                    fontWeight: "700",
                  }}
                >
                  {task.done ? "✓" : "○"}
                </Text>
              </Pressable>

              <Text style={[styles.taskText, task.done && styles.taskTextDone]}>
                {task.text}
              </Text>

              <Pressable
                onPress={() => deleteTask(task.id)}
                style={styles.taskDelete}
              >
                <Text style={{ color: "#ff9b9b", fontSize: 16, fontWeight: "700" }}>
                  ✕
                </Text>
              </Pressable>
            </View>
          ))}

          {tasks.length === 0 && (
            <Text style={styles.emptyText}>No tasks yet. Add one above!</Text>
          )}
        </View>

        <View style={styles.settingsCard}>
          <View style={styles.notesHeaderRow}>
            <Text style={styles.sectionHeader}>Quick Notes</Text>

            <View style={styles.notesHeaderActions}>
              <Pressable onPress={deleteActiveNote} style={styles.notesHeaderBtn}>
                <Text style={styles.notesHeaderBtnText}>Delete</Text>
              </Pressable>
              <Pressable onPress={addNotePage} style={styles.notesAddBtn}>
                <Text style={styles.notesAddBtnText}>+ Note</Text>
              </Pressable>
            </View>
          </View>

          <ScrollView
            ref={notesPagerRef}
            horizontal
            pagingEnabled
            showsHorizontalScrollIndicator={false}
            nestedScrollEnabled
            decelerationRate="fast"
            snapToInterval={width - 48}
            snapToAlignment="start"
            contentContainerStyle={{ paddingRight: 16 }}
            onMomentumScrollEnd={(e) => {
              const pageWidth = width - 48;
              const index = Math.round(e.nativeEvent.contentOffset.x / pageWidth);
              setActiveNoteIndex(index);
            }}
          >
            {notesPages.map((note, idx) => (
              <View key={note.id} style={[styles.noteCard, { width: width - 48 }]}>
                <TextInput
                  style={styles.noteInput}
                  value={note.text}
                  onChangeText={(t) => saveNoteText(idx, t)}
                  placeholder="Write something…"
                  placeholderTextColor="rgba(255,255,255,0.35)"
                  multiline
                  textAlignVertical="top"
                />
              </View>
            ))}
          </ScrollView>

          <View style={styles.dotsRow}>
            {notesPages.map((_, i) => (
              <View key={i} style={[styles.dot, i === activeNoteIndex && styles.dotActive]} />
            ))}
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

//

