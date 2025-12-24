import React, { useState } from "react";
import { View, Text, TextInput, Pressable, StyleSheet, ActivityIndicator, Alert } from "react-native";

export default function LoginScreen({ onSuccess }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  // For now: simple local login (no backend needed yet)
  async function login() {
    if (!email || !password) return Alert.alert("Missing", "Enter email and password");

    setLoading(true);
    try {
      if (email.trim().toLowerCase() === "test@mypa.ai" && password === "Pass1234!") {
        onSuccess({ token: "local-dev-token", user: { email: "test@mypa.ai" } });
        return;
      }
      Alert.alert("Wrong login", "Use test@mypa.ai and Pass1234!");
    } finally {
      setLoading(false);
    }
  }

  return (
    <View style={s.wrap}>
      <Text style={s.title}>MyPA AI</Text>
      <Text style={s.sub}>Login to continue</Text>

      <TextInput
        style={s.input}
        placeholder="Email"
        autoCapitalize="none"
        keyboardType="email-address"
        value={email}
        onChangeText={setEmail}
      />
      <TextInput
        style={s.input}
        placeholder="Password"
        secureTextEntry
        value={password}
        onChangeText={setPassword}
      />

      <Pressable style={s.btn} onPress={login} disabled={loading}>
        {loading ? <ActivityIndicator /> : <Text style={s.btnText}>Login</Text>}
      </Pressable>
    </View>
  );
}

const s = StyleSheet.create({
  wrap: { flex: 1, justifyContent: "center", padding: 24 },
  title: { fontSize: 34, fontWeight: "800" },
  sub: { marginTop: 6, marginBottom: 18, opacity: 0.7 },
  input: { borderWidth: 1, borderColor: "#ddd", padding: 14, borderRadius: 12, marginBottom: 12 },
  btn: { backgroundColor: "#111", padding: 14, borderRadius: 12, alignItems: "center" },
  btnText: { color: "#fff", fontWeight: "700", fontSize: 16 },
});
