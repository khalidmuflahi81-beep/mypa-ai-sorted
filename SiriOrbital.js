import React, { useEffect, useRef } from "react";
import { View, StyleSheet, Platform, Animated, Easing } from "react-native";

const isWeb = Platform.OS === 'web';

export default function SiriOrbital({ active, volume = 0, size = 200 }) {
  const baseScale = useRef(new Animated.Value(1)).current;
  const pulseScale = useRef(new Animated.Value(1)).current;
  const rotation = useRef(new Animated.Value(0)).current;
  const glowOpacity = useRef(new Animated.Value(0.3)).current;
  const orbitRotation1 = useRef(new Animated.Value(0)).current;
  const orbitRotation2 = useRef(new Animated.Value(0)).current;
  const orbitRotation3 = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (active) {
      const rotationLoop = Animated.loop(
        Animated.timing(rotation, {
          toValue: 1,
          duration: 8000,
          easing: Easing.linear,
          useNativeDriver: !isWeb,
        })
      );

      const orbit1Loop = Animated.loop(
        Animated.timing(orbitRotation1, {
          toValue: 1,
          duration: 3000,
          easing: Easing.linear,
          useNativeDriver: !isWeb,
        })
      );

      const orbit2Loop = Animated.loop(
        Animated.timing(orbitRotation2, {
          toValue: 1,
          duration: 4500,
          easing: Easing.linear,
          useNativeDriver: !isWeb,
        })
      );

      const orbit3Loop = Animated.loop(
        Animated.timing(orbitRotation3, {
          toValue: 1,
          duration: 6000,
          easing: Easing.linear,
          useNativeDriver: !isWeb,
        })
      );

      rotationLoop.start();
      orbit1Loop.start();
      orbit2Loop.start();
      orbit3Loop.start();

      Animated.timing(glowOpacity, {
        toValue: 0.8,
        duration: 300,
        useNativeDriver: !isWeb,
      }).start();

      return () => {
        rotationLoop.stop();
        orbit1Loop.stop();
        orbit2Loop.stop();
        orbit3Loop.stop();
      };
    } else {
      rotation.setValue(0);
      orbitRotation1.setValue(0);
      orbitRotation2.setValue(0);
      orbitRotation3.setValue(0);
      Animated.timing(glowOpacity, {
        toValue: 0.3,
        duration: 300,
        useNativeDriver: !isWeb,
      }).start();
    }
  }, [active]);

  useEffect(() => {
    const targetScale = 1 + (volume * 0.4);
    Animated.spring(pulseScale, {
      toValue: targetScale,
      friction: 8,
      tension: 100,
      useNativeDriver: !isWeb,
    }).start();
  }, [volume]);

  const spin = rotation.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '360deg'],
  });

  const orbit1Spin = orbitRotation1.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '360deg'],
  });

  const orbit2Spin = orbitRotation2.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '-360deg'],
  });

  const orbit3Spin = orbitRotation3.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '360deg'],
  });

  const coreSize = size * 0.35;
  const ringSize1 = size * 0.55;
  const ringSize2 = size * 0.75;
  const ringSize3 = size * 0.95;

  return (
    <View style={[styles.container, { width: size, height: size }]}>
      <Animated.View
        style={[
          styles.outerGlow,
          {
            width: size,
            height: size,
            borderRadius: size / 2,
            opacity: glowOpacity,
            transform: [{ scale: pulseScale }],
          },
        ]}
      />

      <Animated.View
        style={[
          styles.orbitRing,
          {
            width: ringSize3,
            height: ringSize3,
            borderRadius: ringSize3 / 2,
            transform: [{ rotate: orbit3Spin }, { scale: pulseScale }],
          },
        ]}
      >
        <View style={[styles.orbitDot, styles.orbitDot3, { top: 0, left: ringSize3 / 2 - 4 }]} />
        <View style={[styles.orbitDot, styles.orbitDot3, { bottom: 0, left: ringSize3 / 2 - 4 }]} />
      </Animated.View>

      <Animated.View
        style={[
          styles.orbitRing,
          {
            width: ringSize2,
            height: ringSize2,
            borderRadius: ringSize2 / 2,
            transform: [{ rotate: orbit2Spin }, { scale: pulseScale }],
          },
        ]}
      >
        <View style={[styles.orbitDot, styles.orbitDot2, { top: 0, left: ringSize2 / 2 - 5 }]} />
        <View style={[styles.orbitDot, styles.orbitDot2, { right: 0, top: ringSize2 / 2 - 5 }]} />
      </Animated.View>

      <Animated.View
        style={[
          styles.orbitRing,
          {
            width: ringSize1,
            height: ringSize1,
            borderRadius: ringSize1 / 2,
            transform: [{ rotate: orbit1Spin }, { scale: pulseScale }],
          },
        ]}
      >
        <View style={[styles.orbitDot, styles.orbitDot1, { top: 0, left: ringSize1 / 2 - 6 }]} />
        <View style={[styles.orbitDot, styles.orbitDot1, { left: 0, top: ringSize1 / 2 - 6 }]} />
        <View style={[styles.orbitDot, styles.orbitDot1, { bottom: 0, left: ringSize1 / 2 - 6 }]} />
      </Animated.View>

      <Animated.View
        style={[
          styles.core,
          {
            width: coreSize,
            height: coreSize,
            borderRadius: coreSize / 2,
            transform: [{ rotate: spin }, { scale: pulseScale }],
          },
        ]}
      />

      <Animated.View
        style={[
          styles.coreInner,
          {
            width: coreSize * 0.6,
            height: coreSize * 0.6,
            borderRadius: (coreSize * 0.6) / 2,
            transform: [{ scale: pulseScale }],
          },
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: "center",
    justifyContent: "center",
  },
  outerGlow: {
    position: "absolute",
    backgroundColor: "rgba(0, 212, 255, 0.15)",
  },
  orbitRing: {
    position: "absolute",
    borderWidth: 1,
    borderColor: "rgba(0, 212, 255, 0.2)",
  },
  orbitDot: {
    position: "absolute",
    borderRadius: 50,
  },
  orbitDot1: {
    width: 12,
    height: 12,
    backgroundColor: "#00d4ff",
    ...(isWeb ? {
      boxShadow: "0 0 12px 4px rgba(0, 212, 255, 0.8)",
    } : {}),
  },
  orbitDot2: {
    width: 10,
    height: 10,
    backgroundColor: "#00ffcc",
    ...(isWeb ? {
      boxShadow: "0 0 10px 3px rgba(0, 255, 204, 0.7)",
    } : {}),
  },
  orbitDot3: {
    width: 8,
    height: 8,
    backgroundColor: "#7b68ee",
    ...(isWeb ? {
      boxShadow: "0 0 8px 2px rgba(123, 104, 238, 0.6)",
    } : {}),
  },
  core: {
    position: "absolute",
    backgroundColor: "#00d4ff",
    ...(isWeb ? {
      boxShadow: "0 0 30px 10px rgba(0, 212, 255, 0.5), inset 0 0 20px rgba(255,255,255,0.3)",
    } : {}),
  },
  coreInner: {
    position: "absolute",
    backgroundColor: "rgba(255, 255, 255, 0.3)",
    ...(isWeb ? {
      boxShadow: "0 0 20px 5px rgba(255, 255, 255, 0.4)",
    } : {}),
  },
});
