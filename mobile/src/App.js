// mobile/src/App.js
import React, { useEffect, useState } from "react";
import { NavigationContainer } from "@react-navigation/native";

import LoginScreen from "./LoginScreen";
import { RootNavigator } from "./navigation/RootNavigator";
import { loadSettings } from "./services/storage";
import { injectWebFontsOnce } from "./utils/webFonts";

export default function App() {
  injectWebFontsOnce();

  const [settings, setSettings] = useState(null);
  const [session, setSession] = useState(null);

  useEffect(() => {
    loadSettings().then(setSettings);
  }, []);

  useEffect(() => {
    console.log("SESSION CHANGED:", session);
    console.log("TOKEN:", session?.token);
  }, [session]);

  // Load settings first
  if (!settings) return null;

  // Then handle login
  if (!session) return <LoginScreen onSuccess={(s) => setSession(s)} />;

  return (
    <NavigationContainer>
      <RootNavigator
        session={session}
        settings={settings}
        setSettings={setSettings}
        onLogout={() => setSession(null)}
      />
    </NavigationContainer>
  );
}

