// mobile/src/navigation/FluidTabBar.js
import React, { useEffect, useRef } from "react";
import {
  Animated,
  Easing,
  Text,
  View,
  useWindowDimensions,
} from "react-native";
import { TouchableOpacity } from "react-native";
import { styles } from "../theme/styles";

export function FluidTabBar({ state, descriptors, navigation }) {
  const anim = useRef(new Animated.Value(state.index)).current;
  const travel = useRef(new Animated.Value(0)).current;
  const { width } = useWindowDimensions();

  useEffect(() => {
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
  }, [state.index, anim, travel]);

  const sidePad = 12;
  const outerWidth = width - 40;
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

