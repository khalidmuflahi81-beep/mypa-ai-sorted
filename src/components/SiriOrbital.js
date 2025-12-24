import React, { useEffect, useMemo, useRef } from "react";
import { View, StyleSheet, Platform, Animated, Easing } from "react-native";

const isWeb = Platform.OS === "web";

export default function SiriOrbital({ active, volume = 0, size = 200 }) {
  // Core animation values
  const rotation = useRef(new Animated.Value(0)).current;
  const orbit1 = useRef(new Animated.Value(0)).current;
  const orbit2 = useRef(new Animated.Value(0)).current;
  const orbit3 = useRef(new Animated.Value(0)).current;

  // Life/energy
  const energy = useRef(new Animated.Value(0)).current; // 0 idle -> 1 active
  const glowOpacity = useRef(new Animated.Value(0.25)).current;

  // Volume smoothing + pulse
  const volSmoothed = useRef(new Animated.Value(0)).current;
  const pulseScale = useRef(new Animated.Value(1)).current;

  // Extra “alive” motion
  const breathe = useRef(new Animated.Value(0)).current;
  const wobble = useRef(new Animated.Value(0)).current;
  const sparkle = useRef(new Animated.Value(0)).current;

  // Helpers
  const loop = (val, duration, reverse = false) =>
    Animated.loop(
      Animated.timing(val, {
        toValue: 1,
        duration,
        easing: Easing.linear,
        useNativeDriver: !isWeb,
      })
    );

  useEffect(() => {
    // Smooth volume to avoid jitter
    Animated.timing(volSmoothed, {
      toValue: Math.max(0, Math.min(1, volume)),
      duration: 120,
      easing: Easing.out(Easing.quad),
      useNativeDriver: !isWeb,
    }).start();
  }, [volume]);

  useEffect(() => {
    // Energy ramp (makes transitions feel fluid)
    Animated.timing(energy, {
      toValue: active ? 1 : 0,
      duration: active ? 260 : 420,
      easing: active ? Easing.out(Easing.cubic) : Easing.inOut(Easing.quad),
      useNativeDriver: !isWeb,
    }).start();

    Animated.timing(glowOpacity, {
      toValue: active ? 0.85 : 0.25,
      duration: active ? 260 : 420,
      easing: Easing.inOut(Easing.quad),
      useNativeDriver: !isWeb,
    }).start();
  }, [active]);

  useEffect(() => {
    // Start/stop loops
    const rotLoop = loop(rotation, 9000);
    const o1 = loop(orbit1, 3200);
    const o2 = loop(orbit2, 5100); // slower, opposite direction via interpolate
    const o3 = loop(orbit3, 7400);

    // Breathing (subtle)
    const breatheLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(breathe, {
          toValue: 1,
          duration: 2400,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: !isWeb,
        }),
        Animated.timing(breathe, {
          toValue: 0,
          duration: 2400,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: !isWeb,
        }),
      ])
    );

    // Wobble for organic feel
    const wobbleLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(wobble, {
          toValue: 1,
          duration: 1600,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: !isWeb,
        }),
        Animated.timing(wobble, {
          toValue: 0,
          duration: 1600,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: !isWeb,
        }),
      ])
    );

    // Tiny sparkle flicker
    const sparkleLoop = Animated.loop(
      Animated.sequence([
        Animated.timing(sparkle, {
          toValue: 1,
          duration: 900,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: !isWeb,
        }),
        Animated.timing(sparkle, {
          toValue: 0,
          duration: 1200,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: !isWeb,
        }),
      ])
    );

    rotLoop.start();
    o1.start();
    o2.start();
    o3.start();
    breatheLoop.start();
    wobbleLoop.start();
    sparkleLoop.start();

    return () => {
      rotLoop.stop();
      o1.stop();
      o2.stop();
      o3.stop();
      breatheLoop.stop();
      wobbleLoop.stop();
      sparkleLoop.stop();
    };
  }, []);

  // Drive pulseScale from energy + smoothed volume + breathing
  useEffect(() => {
    const id = volSmoothed.addListener(({ value }) => {
      // Base scales: idle breath + active response
      const v = Math.max(0, Math.min(1, value));
      // Dynamic target, feels less “springy rubber band” and more liquid
      const target = 1 + 0.06 * (active ? 1 : 0) + 0.32 * v;
      Animated.spring(pulseScale, {
        toValue: target,
        friction: 10,
        tension: 120,
        useNativeDriver: !isWeb,
      }).start();
    });

    return () => volSmoothed.removeListener(id);
  }, [active]);

  // Interpolations
  const spin = rotation.interpolate({
    inputRange: [0, 1],
    outputRange: ["0deg", "360deg"],
  });

  const orbit1Spin = orbit1.interpolate({
    inputRange: [0, 1],
    outputRange: ["0deg", "360deg"],
  });

  const orbit2Spin = orbit2.interpolate({
    inputRange: [0, 1],
    outputRange: ["0deg", "-360deg"],
  });

  const orbit3Spin = orbit3.interpolate({
    inputRange: [0, 1],
    outputRange: ["0deg", "360deg"],
  });

  // Subtle wobble angle
  const wobbleDeg = wobble.interpolate({
    inputRange: [0, 1],
    outputRange: ["-2deg", "2deg"],
  });

  // Idle breath scale
  const breatheScale = breathe.interpolate({
    inputRange: [0, 1],
    outputRange: [1, 1.05],
  });

  // Energy boosts ring opacity/thickness a bit
  const ringOpacity = energy.interpolate({
    inputRange: [0, 1],
    outputRange: [0.18, 0.32],
  });

  const dotSparkle = sparkle.interpolate({
    inputRange: [0, 1],
    outputRange: [0.7, 1],
  });

  const coreSize = size * 0.35;
  const ringSize1 = size * 0.55;
  const ringSize2 = size * 0.75;
  const ringSize3 = size * 0.95;

  const ringBorderWidth = useMemo(() => (active ? 1.2 : 1), [active]);

  return (
    <View style={[styles.container, { width: size, height: size }]}>
      {/* Outer glow */}
      <Animated.View
        style={[
          styles.outerGlow,
          {
            width: size,
            height: size,
            borderRadius: size / 2,
            opacity: glowOpacity,
            transform: [{ scale: Animated.multiply(pulseScale, breatheScale) }],
          },
        ]}
      />

      {/* Ring 3 */}
      <Animated.View
        style={[
          styles.orbitRing,
          {
            width: ringSize3,
            height: ringSize3,
            borderRadius: ringSize3 / 2,
            borderWidth: ringBorderWidth,
            opacity: ringOpacity,
            transform: [{ rotate: orbit3Spin }, { rotate: wobbleDeg }, { scale: pulseScale }],
          },
        ]}
      >
        <Animated.View
          style={[
            styles.orbitDot,
            styles.orbitDot3,
            { top: 0, left: ringSize3 / 2 - 4, opacity: dotSparkle },
          ]}
        />
        <Animated.View
          style={[
            styles.orbitDot,
            styles.orbitDot3,
            { bottom: 0, left: ringSize3 / 2 - 4, opacity: dotSparkle },
          ]}
        />
      </Animated.View>

      {/* Ring 2 */}
      <Animated.View
        style={[
          styles.orbitRing,
          {
            width: ringSize2,
            height: ringSize2,
            borderRadius: ringSize2 / 2,
            borderWidth: ringBorderWidth,
            opacity: ringOpacity,
            transform: [{ rotate: orbit2Spin }, { rotate: wobbleDeg }, { scale: pulseScale }],
          },
        ]}
      >
        <Animated.View
          style={[
            styles.orbitDot,
            styles.orbitDot2,
            { top: 0, left: ringSize2 / 2 - 5, opacity: dotSparkle },
          ]}
        />
        <Animated.View
          style={[
            styles.orbitDot,
            styles.orbitDot2,
            { right: 0, top: ringSize2 / 2 - 5, opacity: dotSparkle },
          ]}
        />
      </Animated.View>

      {/* Ring 1 */}
      <Animated.View
        style={[
          styles.orbitRing,
          {
            width: ringSize1,
            height: ringSize1,
            borderRadius: ringSize1 / 2,
            borderWidth: ringBorderWidth,
            opacity: ringOpacity,
            transform: [{ rotate: orbit1Spin }, { rotate: wobbleDeg }, { scale: pulseScale }],
          },
        ]}
      >
        <Animated.View
          style={[
            styles.orbitDot,
            styles.orbitDot1,
            { top: 0, left: ringSize1 / 2 - 6, opacity: dotSparkle },
          ]}
        />
        <Animated.View
          style={[
            styles.orbitDot,
            styles.orbitDot1,
            { left: 0, top: ringSize1 / 2 - 6, opacity: dotSparkle },
          ]}
        />
        <Animated.View
          style={[
            styles.orbitDot,
            styles.orbitDot1,
            { bottom: 0, left: ringSize1 / 2 - 6, opacity: dotSparkle },
          ]}
        />
      </Animated.View>

      {/* Core */}
      <Animated.View
        style={[
          styles.core,
          {
            width: coreSize,
            height: coreSize,
            borderRadius: coreSize / 2,
            transform: [{ rotate: spin }, { scale: Animated.multiply(pulseScale, breatheScale) }],
          },
        ]}
      />

      <Animated.View
        style={[
          styles.coreInner,
          {
            width: coreSize * 0.62,
            height: coreSize * 0.62,
            borderRadius: (coreSize * 0.62) / 2,
            opacity: energy.interpolate({ inputRange: [0, 1], outputRange: [0.25, 0.45] }),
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
    ...(isWeb
      ? { boxShadow: "0 0 12px 4px rgba(0, 212, 255, 0.8)" }
      : {}),
  },
  orbitDot2: {
    width: 10,
    height: 10,
    backgroundColor: "#00ffcc",
    ...(isWeb
      ? { boxShadow: "0 0 10px 3px rgba(0, 255, 204, 0.7)" }
      : {}),
  },
  orbitDot3: {
    width: 8,
    height: 8,
    backgroundColor: "#7b68ee",
    ...(isWeb
      ? { boxShadow: "0 0 8px 2px rgba(123, 104, 238, 0.6)" }
      : {}),
  },
  core: {
    position: "absolute",
    backgroundColor: "#00d4ff",
    ...(isWeb
      ? {
          boxShadow:
            "0 0 30px 10px rgba(0, 212, 255, 0.5), inset 0 0 20px rgba(255,255,255,0.3)",
        }
      : {}),
  },
  coreInner: {
    position: "absolute",
    backgroundColor: "rgba(255, 255, 255, 0.3)",
    ...(isWeb
      ? { boxShadow: "0 0 20px 5px rgba(255, 255, 255, 0.4)" }
      : {}),
  },
});
