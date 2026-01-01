// mobile/src/navigation/RootNavigator.js
import React from "react";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";

import { FluidTabBar } from "./FluidTabBar";

import HomeScreen from "../screens/HomeScreen";
import BriefingScreen from "../screens/BriefingScreen";
import CalendarScreen from "../screens/CalendarScreen";
import SettingsScreen from "../screens/SettingsScreen";

const Tab = createBottomTabNavigator();

export function RootNavigator({ settings, setSettings, onLogout, session }) {
  return (
    <Tab.Navigator
      tabBar={(props) => <FluidTabBar {...props} />}
      screenOptions={{ headerShown: false }}
    >
          <Tab.Screen name="Home">
            {() => <HomeScreen settings={settings} session={session} />}
          </Tab.Screen>

      <Tab.Screen name="Briefing" component={BriefingScreen} />

      <Tab.Screen name="Calendar">
        {() => <CalendarScreen session={session} />}
      </Tab.Screen>

      <Tab.Screen name="Settings">
        {() => (
          <SettingsScreen
            settings={settings}
            setSettings={setSettings}
            onLogout={onLogout}
          />
        )}
      </Tab.Screen>
    </Tab.Navigator>
  );
}

