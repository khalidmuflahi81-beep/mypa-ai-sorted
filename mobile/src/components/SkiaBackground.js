import React, { useEffect, useRef, useState } from "react";
import { StyleSheet, Image, View } from "react-native";
import {
  Canvas,
  LinearGradient,
  vec,
  Circle,
  Group,
  Paint,
  Blur,
  Rect,
} from "@shopify/react-native-skia";

export default function SkiaBackground({ width, height, isRecording = false, isProcessing = false, logoSource, logoWidth = 160, logoHeight = 40, logoTop = 32 }) {
  // Drive animation using React state (no Skia hook APIs)
  const [time, setTime] = useState(0);
  const rafId = useRef(null);
  const start = useRef(Date.now());

  useEffect(() => {
    const tick = () => {
      const now = Date.now();
      setTime((now - start.current) / 1000); // seconds
      rafId.current = requestAnimationFrame(tick);
    };
    rafId.current = requestAnimationFrame(tick);
    return () => {
      if (rafId.current) cancelAnimationFrame(rafId.current);
    };
  }, []);

  // When processing, slow down the breathing a bit to feel "busy"
  const tempo = isProcessing ? 0.8 : 1.0;

  // Energy multiplier to boost motion when recording
  const energy = isRecording ? 1.6 : 1.0;

  const gradStart = vec(
    width * (0.15 + 0.10 * Math.sin(time * 0.25 * tempo) * energy),
    height * (0.10 + 0.08 * Math.cos(time * 0.20 * tempo) * energy)
  );
  const gradEnd = vec(
    width * (0.85 + 0.10 * Math.cos(time * 0.22 * tempo) * energy),
    height * (0.90 + 0.08 * Math.sin(time * 0.18 * tempo) * energy)
  );

  // Animated blob positions (layered)
  const blobMain1 = vec(
    width * 0.75 + Math.sin(time * 0.6 * tempo) * 40 * energy,
    height * 0.22 + Math.cos(time * 0.8 * tempo) * 30 * energy
  );
  const blobMain2 = vec(
    width * 0.25 + Math.cos(time * 0.7 * tempo) * 50 * energy,
    height * 0.78 + Math.sin(time * 0.5 * tempo) * 40 * energy
  );
  const blobExtra1 = vec(
    width * 0.50 + Math.sin(time * 0.9 * tempo + 1.2) * 60 * energy,
    height * 0.40 + Math.cos(time * 0.7 * tempo + 0.8) * 50 * energy
  );
  const blobExtra2 = vec(
    width * 0.20 + Math.sin(time * 0.4 * tempo + 2.1) * 35 * energy,
    height * 0.30 + Math.cos(time * 0.6 * tempo + 1.7) * 28 * energy
  );
  const blobExtra3 = vec(
    width * 0.85 + Math.sin(time * 0.5 * tempo + 0.3) * 30 * energy,
    height * 0.70 + Math.cos(time * 0.9 * tempo + 2.8) * 36 * energy
  );

  return (
    <View style={{ width, height }}>
      <Canvas style={{ width, height }}>
        {/* Gradient A */}
        <Rect x={0} y={0} width={width} height={height}>
          <LinearGradient
            start={gradStart}
            end={gradEnd}
            colors={["#051018", "#081B2A", "#041017"]}
          />
        </Rect>

        {/* Gradient B overlay with animated opacity for breathing color */}
        <Rect x={0} y={0} width={width} height={height} opacity={0.22 + 0.22 * Math.sin(time * 0.6 * tempo)}>
          <LinearGradient
            start={vec(width * 0.1, 0)}
            end={vec(width, height)}
            colors={["#00131a", "#05242b", "#001015"]}
          />
        </Rect>

        {/* Soft vignette pulse */}
        <Rect x={0} y={0} width={width} height={height} opacity={0.06 + 0.06 * Math.sin(time * 0.8 * tempo)}>
          <LinearGradient
            start={vec(width / 2, height / 2)}
            end={vec(width, height)}
            colors={["#00000000", "#000000"]}
          />
        </Rect>

        {/* Parallax streaks */}
        <Group>
          {Array.from({ length: 8 }).map((_, i) => {
            const phase = time * 0.05 * tempo + i * 0.3;
            const x = (width * 1.2) * (i / 8) - (width * 0.1);
            const y = (height * 0.15) + Math.sin(phase) * 20;
            return (
              <Rect key={i} x={x} y={y} width={width * 0.2} height={2} color="#7af7ff22" />
            );
          })}
        </Group>

        {/* Blobs with heavier blur & layered motion */}
        <Group layer={<Paint><Blur blur={60} /></Paint>}>
          <Circle c={blobMain1} r={150} color="#00c9ff33" />
          <Circle c={blobMain2} r={170} color="#7af7ff2e" />
          <Circle c={blobExtra1} r={130} color="#00ffd52a" />
          <Circle c={blobExtra2} r={95} color="#00e5ff26" />
          <Circle c={blobExtra3} r={120} color="#7af7ff22" />
        </Group>

        {/* Processing overlay: soft pulsing ring + center glow */}
        {isRecording && isProcessing && (
          <Group>
            {/* center glow */}
            <Group layer={<Paint><Blur blur={40} /></Paint>}>
              <Circle
                c={vec(width / 2, height / 2)}
                r={80 + 6 * Math.sin(time * 1.2)}
                color="#7af7ff12"
              />
            </Group>

            {/* pulsing ring */}
            <Group>
              <Circle
                c={vec(width / 2, height / 2)}
                r={110 + 8 * Math.sin(time * 1.2)}
                color="#7af7ff22"
              />
            </Group>
          </Group>
        )}
      </Canvas>

      {logoSource && (
        <Image
          source={logoSource}
          style={{
            position: "absolute",
            top: logoTop,
            alignSelf: "flex-start",
            width: logoWidth,
            height: logoHeight,
            resizeMode: "contain",
            opacity: 0.95 + 0.05 * Math.sin(time * 0.8 * tempo),
            transform: [{ scale: 0.99 + 0.01 * Math.sin(time * 0.8 * tempo) }],
          }}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({});
