// styles.js
import { StyleSheet, Platform } from "react-native";

const styles = StyleSheet.create({
  /* ==============================
   * Layout & Background
   * ============================== */
  container: {
    flexGrow: 1,
    padding: 24,
    paddingTop: 80,
    paddingBottom: 120,
    backgroundColor: "#0a0e12",
  },
  bg: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: "#0a0e12",
  },

  /* ==============================
   * Branding (Logo + Slogan)
   * ============================== */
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
    fontFamily:
      Platform.OS === "web" ? "'Orbitron', 'Rajdhani', 'Exo 2', sans-serif" : undefined,
  },
  logoTextAi: {
    fontSize: 32,
    fontWeight: "600",
    color: "#00d4ff",
    letterSpacing: 2,
    fontFamily:
      Platform.OS === "web" ? "'Orbitron', 'Rajdhani', 'Exo 2', sans-serif" : undefined,
    ...(Platform.OS === "web"
      ? {
          textShadow:
            "0 0 20px rgba(0, 212, 255, 0.6), 0 0 40px rgba(0, 212, 255, 0.3)",
        }
      : {}),
  },
  sloganText: {
    fontSize: 12,
    fontWeight: "400",
    color: "rgba(255, 255, 255, 0.6)",
    letterSpacing: 3,
    marginTop: 4,
    textTransform: "uppercase",
    fontFamily: Platform.OS === "web" ? "'Rajdhani', 'Exo 2', sans-serif" : undefined,
  },

  /* ==============================
   * Background Transcript
   * ============================== */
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

  /* ==============================
   * Conversation (Chat Bubbles)
   * ============================== */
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
    ...(Platform.OS === "web" ? { backdropFilter: "blur(10px)" } : {}),
  },
  assistantBubble: {
    alignSelf: "flex-start",
    backgroundColor: "rgba(255, 255, 255, 0.1)",
    borderBottomLeftRadius: 6,
    ...(Platform.OS === "web" ? { backdropFilter: "blur(10px)" } : {}),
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

  /* ==============================
   * Hero / Orbital / Wave
   * ============================== */
  heroArea: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 20,
    paddingVertical: 32,
    marginTop: 60,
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

  /* ==============================
   * Typography
   * ============================== */
  title: {
    fontSize: 30,
    fontWeight: "900",
    marginBottom: 16,
    color: "#EAFBFF",
    letterSpacing: 0.3,
    ...(Platform.OS === "web" ? { textShadow: "0 0 18px rgba(0,212,255,0.35)" } : {}),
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
  status: {
    textAlign: "center",
    marginTop: 14,
    color: "#B7E8F5",
    fontSize: 16,
    fontWeight: "600",
  },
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
  sectionDescription: {
    fontSize: 13,
    color: "rgba(234,251,255,0.55)",
    marginBottom: 12,
    lineHeight: 20,
  },
  reply: {
    color: "#CDEAF6",
    fontSize: 20,
    textAlign: "center",
    marginTop: 12,
  },

  /* ==============================
   * Microphone (Primary / Fancy)
   * ============================== */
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
  micOuterActive: {
    borderColor: "rgba(0, 201, 255, 0.4)",
    backgroundColor: "rgba(0, 201, 255, 0.12)",
    ...(Platform.OS === "web" ? { boxShadow: "0 0 40px rgba(0, 201, 255, 0.2)" } : {}),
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
    ...(Platform.OS === "web"
      ? {
          backgroundImage: "linear-gradient(145deg, #00d4ff, #0099cc)",
          boxShadow:
            "0 8px 32px rgba(0, 201, 255, 0.4), 0 0 60px rgba(0, 201, 255, 0.2), inset 0 1px 0 rgba(255,255,255,0.2)",
          transitionDuration: "0.2s",
          transitionProperty: "all",
        }
      : {
          shadowColor: "#00c9ff",
          shadowOpacity: 0.6,
          shadowOffset: { width: 0, height: 12 },
          shadowRadius: 32,
          elevation: 12,
        }),
  },
  micLargePressed: {
    transform: [{ scale: 0.95 }],
    ...(Platform.OS === "web"
      ? { boxShadow: "0 4px 20px rgba(0, 201, 255, 0.5), 0 0 40px rgba(0, 201, 255, 0.3)" }
      : { shadowOpacity: 0.8, shadowRadius: 40 }),
  },
  micLargeRecording: {
    borderColor: "#9afaff",
    ...(Platform.OS === "web"
      ? {
          boxShadow:
            "0 8px 40px rgba(0, 201, 255, 0.6), 0 0 80px rgba(0, 201, 255, 0.4), inset 0 1px 0 rgba(255,255,255,0.3)",
        }
      : { shadowColor: "#7af7ff", shadowOpacity: 0.9 }),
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
    ...(Platform.OS === "web" ? { backdropFilter: "blur(4px)" } : {}),
  },

  /* Legacy mic (kept as-is) */
  mic: {
    width: 140,
    height: 140,
    borderRadius: 70,
    backgroundColor: "#00c9ff",
    alignItems: "center",
    justifyContent: "center",
    alignSelf: "center",
    shadowColor: "#00e5ff",
    shadowOpacity: 0.6,
    shadowOffset: { width: 0, height: 10 },
    shadowRadius: 20,
    elevation: 8,
    borderWidth: 2,
    borderColor: "#7af7ff",
  },
  micText: { fontSize: 54, color: "#00141a" },

  /* ==============================
   * Pills / Segments
   * ============================== */
  row: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
    marginTop: 12,
  },
  pill: {
    paddingVertical: 12,
    paddingHorizontal: 18,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "rgba(0, 201, 255, 0.15)",
    backgroundColor: "rgba(10, 20, 26, 0.8)",
    ...(Platform.OS === "web" ? { transition: "all 0.2s ease", cursor: "pointer" } : {}),
  },
  pillSelected: {
    backgroundColor: "rgba(0, 201, 255, 0.15)",
    borderColor: "#00c9ff",
    ...(Platform.OS === "web" ? { boxShadow: "0 0 20px rgba(0, 201, 255, 0.2)" } : {}),
  },
  pillText: {
    color: "#8cc4d6",
    fontWeight: "500",
    fontSize: 14,
    textTransform: "capitalize",
  },
  pillTextSelected: { color: "#00d4ff", fontWeight: "700" },

  segment: {
    marginTop: 14,
    marginBottom: 4,
    flexDirection: "row",
    backgroundColor: "rgba(255,255,255,0.04)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.08)",
    borderRadius: 18,
    padding: 4,
    overflow: "hidden",
  },
  segBtn: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  segBtnActive: {
    backgroundColor: "rgba(0,201,255,0.16)",
    borderWidth: 1,
    borderColor: "rgba(0,201,255,0.22)",
    ...(Platform.OS === "web" ? { boxShadow: "0 0 18px rgba(0,201,255,0.18)" } : {}),
  },
  segText: {
    color: "rgba(234,251,255,0.55)",
    fontWeight: "800",
    letterSpacing: 0.4,
    fontSize: 13,
  },
  segTextActive: {
    color: "#00d4ff",
  },

  /* ==============================
   * Settings
   * ============================== */
  settingsContainer: {
    padding: 22,
    paddingTop: 36,
  },
  settingsSubtitle: {
    fontSize: 15,
    color: "rgba(234,251,255,0.55)",
    marginBottom: 18,
    lineHeight: 22,
    letterSpacing: 0.2,
  },
  settingsCard: {
    marginTop: 14,
    borderRadius: 22,
    padding: 16,
    backgroundColor: "rgba(10,18,22,0.72)",
    borderWidth: 1,
    borderColor: "rgba(0,201,255,0.14)",
    ...(Platform.OS === "web"
      ? {
          backdropFilter: "blur(18px)",
          boxShadow: "0 14px 48px rgba(0,0,0,0.45), 0 0 0 1px rgba(0,201,255,0.08)",
        }
      : {
          shadowColor: "#000",
          shadowOpacity: 0.38,
          shadowRadius: 18,
          shadowOffset: { width: 0, height: 12 },
          elevation: 14,
        }),
  },

  /* ==============================
   * Notes
   * ============================== */
  notesHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 12,
  },
  notesHeaderActions: {
    flexDirection: "row",
    gap: 10,
  },
  notesHeaderBtn: {
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 10,
    backgroundColor: "rgba(255,255,255,0.06)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.10)",
  },
  notesHeaderBtnText: {
    color: "rgba(255,255,255,0.75)",
    fontSize: 13,
    fontWeight: "700",
  },
  notesAddBtn: {
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 10,
    backgroundColor: "rgba(0,212,255,0.18)",
    borderWidth: 1,
    borderColor: "rgba(0,212,255,0.30)",
  },
  notesAddBtnText: {
    color: "#bff5ff",
    fontSize: 13,
    fontWeight: "800",
  },
  noteCard: {
    marginRight: 12,
    borderRadius: 16,
    backgroundColor: "rgba(255,255,255,0.06)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.10)",
    padding: 14,
    minHeight: 180,
  },
  noteInput: {
    color: "#ffffff",
    fontSize: 16,
    lineHeight: 22,
    minHeight: 160,
  },
  dotsRow: {
    flexDirection: "row",
    justifyContent: "center",
    gap: 8,
    marginTop: 12,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: "rgba(255,255,255,0.25)",
  },
  dotActive: {
    backgroundColor: "rgba(0,212,255,0.85)",
  },
  notesContainer: {
    backgroundColor: "rgba(255, 255, 255, 0.06)",
    borderRadius: 14,
    padding: 16,
    minHeight: 140,
    borderWidth: 1,
    borderColor: "rgba(0, 212, 255, 0.18)",
    shadowColor: "#000",
    shadowOpacity: 0.25,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 6 },
    elevation: 2,
  },
  notesInput: {
    color: "#ffffff",
    fontSize: 16,
    lineHeight: 22,
  },

  /* ==============================
   * Tasks / Todo
   * ============================== */
  taskInputRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 18,
    gap: 10,
  },
  taskInput: {
    flex: 1,
    backgroundColor: "rgba(255, 255, 255, 0.06)",
    borderRadius: 14,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: "rgba(0, 212, 255, 0.18)",
    shadowColor: "#000",
    shadowOpacity: 0.25,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 6 },
    elevation: 2,
  },
  taskInputText: {
    color: "#ffffff",
    fontSize: 16,
    minHeight: 22,
  },
  addTaskBtn: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: "rgba(0, 212, 255, 0.22)",
    borderWidth: 1,
    borderColor: "rgba(0, 212, 255, 0.35)",
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#00d4ff",
    shadowOpacity: 0.18,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    elevation: 2,
  },
  addTaskBtnText: {
    color: "#bff5ff",
    fontSize: 26,
    fontWeight: "700",
    marginTop: -1,
  },
  taskItem: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 12,
    paddingHorizontal: 12,
    borderRadius: 14,
    marginBottom: 6,
    backgroundColor: "rgba(255, 255, 255, 0.04)",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.08)",
    shadowColor: "#000",
    shadowOpacity: 0.22,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 6 },
    elevation: 1,
  },
  taskCheckbox: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(0, 0, 0, 0.25)",
    borderWidth: 1,
    borderColor: "rgba(0, 212, 255, 0.20)",
  },
  taskText: {
    flex: 1,
    color: "#ffffff",
    fontSize: 16,
    marginLeft: 10,
  },
  taskTextDone: {
    textDecorationLine: "line-through",
    color: "rgba(255,255,255,0.45)",
  },
  taskDelete: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255, 107, 107, 0.12)",
    borderWidth: 1,
    borderColor: "rgba(255, 107, 107, 0.25)",
  },
  emptyText: {
    color: "rgba(255, 255, 255, 0.55)",
    fontSize: 14,
    textAlign: "center",
    paddingVertical: 18,
    lineHeight: 20,
  },
  taskMetaRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 8,
    marginBottom: 10,
  },
  taskMetaText: {
    color: "rgba(255,255,255,0.65)",
    fontSize: 13,
  },
  clearCompletedText: {
    color: "#8eefff",
    fontSize: 13,
    fontWeight: "700",
  },
  progressBar: {
    height: 10,
    borderRadius: 10,
    backgroundColor: "rgba(255,255,255,0.10)",
    overflow: "hidden",
    marginBottom: 14,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.06)",
  },
  progressFill: {
    height: 10,
    borderRadius: 10,
    backgroundColor: "rgba(0,212,255,0.75)",
  },

  /* ==============================
   * Calendar Connect + Events
   * ============================== */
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

  /* Event styles (kept as the CURRENT effective ones from your file) */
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

  /* Optional: your earlier (fancier) event visuals preserved as variants */
  eventItemFancy: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(255,255,255,0.06)",
  },
  eventTimeFancy: {
    minWidth: 92,
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderRadius: 14,
    backgroundColor: "rgba(0,201,255,0.10)",
    borderWidth: 1,
    borderColor: "rgba(0,201,255,0.18)",
    alignItems: "center",
    justifyContent: "center",
  },
  eventTimeTextFancy: {
    color: "#00d4ff",
    fontWeight: "900",
    fontSize: 12,
    letterSpacing: 0.2,
  },
  eventDateTextFancy: {
    color: "#00d4ff",
    fontWeight: "900",
    fontSize: 11,
    letterSpacing: 0.2,
    marginBottom: 2,
  },
  eventDetailsFancy: { flex: 1 },
  eventTitleFancy: {
    color: "#EAFBFF",
    fontWeight: "900",
    fontSize: 15,
    letterSpacing: 0.2,
  },
  eventLocationFancy: {
    marginTop: 4,
    color: "rgba(234,251,255,0.55)",
    fontSize: 12,
    fontWeight: "700",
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

  /* ==============================
   * Bottom Fluid Tab
   * ============================== */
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
          boxShadow: "0 8px 32px rgba(0, 0, 0, 0.4), 0 0 0 1px rgba(0, 201, 255, 0.05)",
        }
      : {
          elevation: 16,
          shadowColor: "#000",
          shadowOpacity: 0.4,
          shadowRadius: 16,
          shadowOffset: { width: 0, height: 8 },
        }),
  },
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
    marginTop: -8,
    marginBottom: 8,
    color: "#6a8a99",
  },
  fluidLabelActive: { color: "#00d4ff" },
});

export { styles };

