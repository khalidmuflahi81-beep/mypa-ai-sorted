// mobile/src/screens/CalendarScreen.js
import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  Pressable,
  ScrollView,
  StyleSheet,
  RefreshControl,
  ActivityIndicator,
  useWindowDimensions,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Linking, Alert } from "react-native";

import SkiaBackground from "../components/SkiaBackground";
import { styles } from "../theme/styles";
import { BACKEND_BASE } from "../config/constants";

export default function CalendarScreen({ session }) {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();

  const [todayEvents, setTodayEvents] = useState([]);
  const [upcomingEvents, setUpcomingEvents] = useState([]);
  const [connected, setConnected] = useState(false);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [tab, setTab] = useState("today"); // today | upcoming

  const today = new Date();
  const dateStr = today.toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  });

  const fetchEvents = async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);

      try {
          const token = session?.token;

          const authHeaders = token
            ? { Authorization: `Bearer ${token}` }
            : {};

          const [todayRes, upcomingRes] = await Promise.all([
            fetch(`${BACKEND_BASE}/calendar/today`, { headers: authHeaders }).then((r) => r.json()),
            fetch(`${BACKEND_BASE}/calendar/upcoming?days=7`, { headers: authHeaders }).then((r) => r.json()),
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

    if (isRefresh) setRefreshing(false);
    else setLoading(false);
  };
    async function connectGoogle() {
      try {
        const res = await fetch(`${BACKEND_BASE}/google/auth-url`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${session.token}`,
          },
        });
        const data = await res.json();
        if (!data?.url) {
          Alert.alert("Error", "No auth URL returned");
          return;
        }
        Linking.openURL(data.url);
      } catch (e) {
        Alert.alert("Error", "Could not start Google connect flow");
      }
    }


    useEffect(() => {
      fetchEvents();
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);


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
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => fetchEvents(true)}
            tintColor="#00d4ff"
          />
        }
        contentContainerStyle={[
          styles.settingsContainer,
          { paddingBottom: 140, paddingTop: insets.top + 20 },
        ]}
      >
        <Text style={styles.title}>Calendar</Text>
        <Text style={styles.settingsSubtitle}>{dateStr}</Text>

        <View style={styles.segment}>
          <Pressable
            onPress={() => setTab("today")}
            style={[styles.segBtn, tab === "today" && styles.segBtnActive]}
          >
            <Text style={[styles.segText, tab === "today" && styles.segTextActive]}>
              Today
            </Text>
          </Pressable>

          <Pressable
            onPress={() => setTab("upcoming")}
            style={[styles.segBtn, tab === "upcoming" && styles.segBtnActive]}
          >
            <Text
              style={[styles.segText, tab === "upcoming" && styles.segTextActive]}
            >
              Week
            </Text>
          </Pressable>
        </View>

        {loading ? (
          <View style={styles.settingsCard}>
            <View style={styles.connectCalendarBox}>
              <ActivityIndicator size="large" color="#00d4ff" />
              <Text style={[styles.emptyText, { marginTop: 12 }]}>
                Loading calendar...
              </Text>
            </View>
          </View>
        ) : !connected ? (
          <View style={styles.settingsCard}>
            <View style={styles.connectCalendarBox}>
              <Text style={styles.connectCalendarText}>
                          Calendar not connected. Tap below to connect Google Calendar.

              </Text>
                          <Pressable style={styles.connectBtn} onPress={connectGoogle}>
                            <Text style={styles.connectBtnText}>Connect Google Calendar</Text>
                          </Pressable>

                          <Pressable
                            style={[styles.connectBtn, { marginTop: 10, opacity: 0.85 }]}
                            onPress={() => fetchEvents(false)}
                          >
                            <Text style={styles.connectBtnText}>Refresh</Text>
                          </Pressable>
            </View>
          </View>
        ) : (
          <>
            {tab === "today" && (
              <View style={styles.settingsCard}>
                <Text style={styles.sectionHeader}>Today's Schedule</Text>

                {todayEvents.length === 0 ? (
                  <Text style={styles.emptyText}>No events scheduled for today</Text>
                ) : (
                  todayEvents.map((event, idx) => (
                    <View
                      key={idx}
                      style={[
                        styles.eventItem,
                        idx === todayEvents.length - 1 && { borderBottomWidth: 0 },
                      ]}
                    >
                      <View style={styles.eventTime}>
                        <Text style={styles.eventTimeText}>
                          {event.allDay ? "All day" : event.time}
                        </Text>
                      </View>

                      <View style={styles.eventDetails}>
                        <Text style={styles.eventTitle}>{event.title}</Text>
                        {event.location && (
                          <Text style={styles.eventLocation}>{event.location}</Text>
                        )}
                      </View>
                    </View>
                  ))
                )}
              </View>
            )}

            {tab === "upcoming" && (
              <View style={styles.settingsCard}>
                <View style={styles.sectionHeaderRow}>
                  <Text style={styles.sectionHeader}>Upcoming Week</Text>
                  <Pressable onPress={() => fetchEvents(false)} style={styles.refreshBtn}>
                    <Text style={styles.refreshBtnText}>↻</Text>
                  </Pressable>
                </View>

                {upcomingEvents.length === 0 ? (
                  <Text style={styles.emptyText}>No upcoming events this week</Text>
                ) : (
                  upcomingEvents.map((event, idx) => (
                    <View
                      key={idx}
                      style={[
                        styles.eventItem,
                        idx === upcomingEvents.length - 1 && { borderBottomWidth: 0 },
                      ]}
                    >
                      <View style={styles.eventTime}>
                        <Text style={styles.eventDateText}>{event.date}</Text>
                        <Text style={styles.eventTimeText}>
                          {event.allDay ? "All day" : event.time}
                        </Text>
                      </View>

                      <View style={styles.eventDetails}>
                        <Text style={styles.eventTitle}>{event.title}</Text>
                        {event.location && (
                          <Text style={styles.eventLocation}>{event.location}</Text>
                        )}
                      </View>
                    </View>
                  ))
                )}
              </View>
            )}
          </>
        )}
      </ScrollView>
    </View>
  );
}


