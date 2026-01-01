import React, { useMemo, useRef, useState } from "react";
import {
  View,
  Text,
  TextInput,
  Pressable,
  StyleSheet,
  ActivityIndicator,
  Alert,
  Animated,
  Easing,
  Platform,
} from "react-native";

import SkiaBackground from "./components/SkiaBackground";
import SiriOrbital from "./components/SiriOrbital";
import { BACKEND_BASE } from "./config/constants";


export default function LoginScreen({ onSuccess }) {
  const [email, setEmail] = useState("test@mypa.ai");
  const [password, setPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [loading, setLoading] = useState(false);

  const shake = useRef(new Animated.Value(0)).current;

  const canSubmit = useMemo(() => {
    return email.trim().length > 3 && password.length > 2 && !loading;
  }, [email, password, loading]);

  const doShake = () => {
    shake.setValue(0);
    Animated.sequence([
      Animated.timing(shake, { toValue: 1, duration: 60, easing: Easing.linear, useNativeDriver: true }),
      Animated.timing(shake, { toValue: -1, duration: 60, easing: Easing.linear, useNativeDriver: true }),
      Animated.timing(shake, { toValue: 1, duration: 60, easing: Easing.linear, useNativeDriver: true }),
      Animated.timing(shake, { toValue: 0, duration: 60, easing: Easing.linear, useNativeDriver: true }),
    ]).start();
  };

  const shakeX = shake.interpolate({
    inputRange: [-1, 1],
    outputRange: [-10, 10],
  });

    async function login() {
      const e = (email || "").trim().toLowerCase();
      const p = password || "";

      if (!e || !p) {
        doShake();
        Alert.alert("Missing", "Enter email and password");
        return;
      }

      setLoading(true);
      try {
        
        // REAL backend login
        const res = await fetch(`${BACKEND_BASE}/auth/login`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email: e, password: p }),
        });
        console.log("HITTING:", `${BACKEND_BASE}/auth/login`);


        const data = await res.json();

        console.log("LOGIN RESPONSE:", data);

        if (!res.ok) {
          doShake();
          Alert.alert("Login failed", data?.error || "Unknown error");
          return;
        }

        if (!data?.token) {
          doShake();
          Alert.alert("Login failed", "No token returned from backend");
          return;
        }

        // ✅ this is where you call onSuccess
        onSuccess({ token: data.token, user: data.user });

      } catch (err) {
        console.log("LOGIN ERROR:", err);
        doShake();
        Alert.alert("Error", "Could not reach server");
      } finally {
        setLoading(false);
      }
    }


  return (
    <View style={styles.root}>
      {/* Background */}
      <View style={StyleSheet.absoluteFill}>
        <SkiaBackground />
      </View>
      
<Animated.View style={[styles.card, { transform: [{ translateX: shakeX }] }]}>
        <View style={{ alignItems: "center", marginBottom: 12,  }}>
          <View style={styles.logoRow}>
            <Text style={styles.logoText}>MYPA</Text>
            <Text style={[styles.logoTextAi,{marginLeft: 8}]}>AI</Text>
          </View>

           {/* Subtle orb for “alive” feel */}
      <View style={{ alignItems: "center", marginBottom: 7, marginTop: 12 }}>
        <SiriOrbital active={true} volume={0.18} size={110} />
      </View>

      {/* Glass card */}
 <Text style={styles.sloganText}>Your Life On Co-Pilot</Text>
        </View>     


        <View style={styles.field}>
          <Text style={styles.label}>Email</Text>
          <TextInput
            style={styles.input}
            value={email}
            onChangeText={setEmail}
            placeholder="you@example.com"
            placeholderTextColor="rgba(255,255,255,0.35)"
            autoCapitalize="none"
            keyboardType="email-address"
            autoCorrect={false}
            returnKeyType="next"
          />
        </View>

        <View style={styles.field}>
          <Text style={styles.label}>Password</Text>
          <View style={styles.pwRow}>
            <TextInput
              style={[styles.input, styles.pwInput]}
              value={password}
              onChangeText={setPassword}
              placeholder="••••••••"
              placeholderTextColor="rgba(255,255,255,0.35)"
              secureTextEntry={!showPw}
              autoCapitalize="none"
              autoCorrect={false}
              returnKeyType="done"
              onSubmitEditing={login}
            />
            <Pressable onPress={() => setShowPw((v) => !v)} style={styles.pwToggle}>
              <Text style={styles.pwToggleText}>{showPw ? "Hide" : "Show"}</Text>
            </Pressable>
          </View>
        </View>

        <Pressable
          onPress={login}
          disabled={!canSubmit}
          style={({ pressed }) => [
            styles.btn,
            !canSubmit && styles.btnDisabled,
            pressed && canSubmit && styles.btnPressed,
          ]}
        >
          {loading ? <ActivityIndicator /> : <Text style={styles.btnText}>Login</Text>}
        </Pressable>
        <View style={{ marginTop: 14 }}>
          <View style={styles.dividerRow}>
            <View style={styles.dividerLine} />
            <Text style={styles.dividerText}>or continue with</Text>
            <View style={styles.dividerLine} />
          </View>
          <View style={styles.socialRow}>
            <Pressable
              onPress={() => Alert.alert("Apple Sign-In", "Frontend only for now")}
              style={({ pressed }) => [
                styles.socialIconBtn,
                styles.appleBtn,
                pressed && styles.socialBtnPressed,
              ]}
            >
              <Text style={styles.appleIcon}></Text>
            </Pressable>

            <Pressable
              onPress={() => Alert.alert("Google Sign-In", "Frontend only for now")}
              style={({ pressed }) => [
                styles.socialIconBtn,
                styles.googleBtn,
                pressed && styles.socialBtnPressed,
              ]}
            >
              <Text style={styles.googleIcon}>G</Text>
            </Pressable>

            <Pressable
              onPress={() => Alert.alert("Facebook Sign-In", "Frontend only for now")}
              style={({ pressed }) => [
                styles.socialIconBtn,
                styles.facebookBtn,
                pressed && styles.socialBtnPressed,
              ]}
            >
              <Text style={styles.facebookIcon}>f</Text>
            </Pressable>
          </View>
        </View>
         
       <Text style={styles.hint}>
          Dev login: <Text style={styles.hintStrong}>test@mypa.ai</Text> /{" "}
          <Text style={styles.hintStrong}>Pass1234!</Text>
        </Text>
      </Animated.View>
    </View>
    
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, justifyContent: "center", padding: 20, backgroundColor: "#0a0e12" },

  orbWrap: {
    position: "absolute",
    top: 80,
    alignSelf: "center",
    opacity: 0.9,
  },

  card: {
    borderRadius: 26,
    padding: 18,
    backgroundColor: "rgba(10, 18, 22, 0.78)",
    borderWidth: 1,
    borderColor: "rgba(0, 201, 255, 0.14)",
    ...(Platform.OS === "web"
      ? {
          backdropFilter: "blur(18px)",
          boxShadow:
            "0 14px 50px rgba(0,0,0,0.45), 0 0 0 1px rgba(0, 201, 255, 0.06)",
        }
      : {
          shadowColor: "#000",
          shadowOpacity: 0.45,
          shadowRadius: 18,
          shadowOffset: { width: 0, height: 10 },
          elevation: 18,
        }),
  },

  brand: {
    fontSize: 28,
    fontWeight: "900",
    letterSpacing: 0.4,
    color: "#EAFBFF",
  },
  sub: { marginTop: 6, marginBottom: 16, color: "rgba(234,251,255,0.7)", fontSize: 14 },

  field: { marginBottom: 12 },
  label: { color: "rgba(234,251,255,0.75)", marginBottom: 6, fontSize: 12, fontWeight: "700" },

  input: {
    height: 48,
    borderRadius: 14,
    paddingHorizontal: 14,
    color: "#EAFBFF",
    backgroundColor: "rgba(255,255,255,0.06)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.08)",
  },

  pwRow: { flexDirection: "row", alignItems: "center" },
  pwInput: { flex: 1 },
  pwToggle: {
    marginLeft: 10,
    height: 48,
    paddingHorizontal: 14,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(0, 201, 255, 0.10)",
    borderWidth: 1,
    borderColor: "rgba(0, 201, 255, 0.18)",
  },
  pwToggleText: { color: "rgba(234,251,255,0.9)", fontWeight: "800" },

  btn: {
    height: 52,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 8,
    backgroundColor: "rgba(0, 201, 255, 0.20)",
    borderWidth: 1,
    borderColor: "rgba(0, 201, 255, 0.26)",
  },
  btnPressed: { transform: [{ scale: 0.985 }] },
  btnDisabled: { opacity: 0.45 },
  btnText: { color: "#EAFBFF", fontWeight: "900", fontSize: 16, letterSpacing: 0.2 },

  hint: { marginTop: 12, color: "rgba(234,251,255,0.55)", fontSize: 12 },
  hintStrong: { color: "rgba(234,251,255,0.85)", fontWeight: "800" },
  logoRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
  },

  logoText: {
    fontSize: 32,
    fontWeight: "300",
    color: "#ffffff",
    letterSpacing: 2,
    fontFamily: Platform.OS === "web"
      ? "'Orbitron', 'Rajdhani', 'Exo 2', sans-serif"
      : undefined,
  },
  logoTextAi: {
    fontSize: 32,
    fontWeight: "600",
    color: "#00d4ff",
    letterSpacing: 2,
    fontFamily: Platform.OS === "web"
      ? "'Orbitron', 'Rajdhani', 'Exo 2', sans-serif"
      : undefined,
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
    marginTop: 10,
    textTransform: "uppercase",
    fontFamily: Platform.OS === "web"
      ? "'Rajdhani', 'Exo 2', sans-serif"
      : undefined,
  },
  
   dividerRow: {
     flexDirection: "row",
     alignItems: "center",
     marginBottom: 12,
     marginTop: 6,
   },
   dividerLine: {
     flex: 1,
     height: 1,
     backgroundColor: "rgba(255,255,255,0.10)",
   },
   dividerText: {
     marginHorizontal: 10,
     color: "rgba(234,251,255,0.55)",
     fontSize: 12,
     fontWeight: "700",
     letterSpacing: 0.6,
   },

   socialRow: {
     flexDirection: "row",
     marginTop: 10,
     gap: 10,
   },

   socialIconBtn: {
     flex: 1,
     height: 52,
     borderRadius: 16,
     alignItems: "center",
     justifyContent: "center",
     borderWidth: 1,
     backgroundColor: "rgba(255,255,255,0.06)",
   },

   socialBtnPressed: {
     transform: [{ scale: 0.97 }],
     opacity: 0.92,
   },

   appleBtn: {
     borderColor: "rgba(255,255,255,0.28)",
     backgroundColor: "rgba(255,255,255,0.08)",
     shadowColor: "#ffffff",
     shadowOpacity: 0.30,
     shadowRadius: 10,
     shadowOffset: { width: 0, height: 0 },
     elevation: 8,
     ...(Platform.OS === "web" && {
       boxShadow:
         "0 0 0 1px rgba(255,255,255,0.18), 0 0 20px rgba(255,255,255,0.18)",
     }),
   },
   
   googleBtn: {
     borderColor: "rgba(66,133,244,0.55)",
     backgroundColor: "rgba(66,133,244,0.12)",
     shadowColor: "#4285F4",
     shadowOpacity: 0.35,
     shadowRadius: 10,
     shadowOffset: { width: 0, height: 0 },
     ...(Platform.OS === "web" && {
       boxShadow:
         "0 0 0 1px rgba(66,133,244,0.25), 0 0 20px rgba(66,133,244,0.25)",
     }),
   },

   facebookBtn: {
     borderColor: "rgba(24,119,242,0.5)",
     backgroundColor: "rgba(24,119,242,0.08)",
     shadowColor: "#1877F2",
     shadowOpacity: 0.35,
     shadowRadius: 10,
     shadowOffset: { width: 0, height: 0 },
     ...(Platform.OS === "web" && {
       boxShadow:
         "0 0 0 1px rgba(24,119,242,0.25), 0 0 20px rgba(24,119,242,0.25)",
     }),
   },

   appleIcon: { fontSize: 18, color: "#fff", fontWeight: "900" },
   googleIcon: { fontSize: 16, color: "#4285F4", fontWeight: "900" },
   facebookIcon: { fontSize: 18, color: "#1877F2", fontWeight: "900" },

});
