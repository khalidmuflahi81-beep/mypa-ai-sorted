import React, { useEffect, useRef, useState } from "react";
import { StyleSheet, Image, View } from "react-native";

export default function SkiaBackground({ width, height, isRecording = false, isProcessing = false, logoSource, logoWidth = 160, logoHeight = 40, logoTop = 32 }) {
  const [time, setTime] = useState(0);
  const rafId = useRef(null);
  const start = useRef(Date.now());

  useEffect(() => {
    const tick = () => {
      const now = Date.now();
      setTime((now - start.current) / 1000);
      rafId.current = requestAnimationFrame(tick);
    };
    rafId.current = requestAnimationFrame(tick);
    return () => {
      if (rafId.current) cancelAnimationFrame(rafId.current);
    };
  }, []);

  const tempo = isProcessing ? 0.8 : 1.0;
  const energy = isRecording ? 1.6 : 1.0;

  const gradientAngle = 135 + Math.sin(time * 0.25 * tempo) * 10 * energy;

  return (
    <View style={{ width, height, position: 'relative', overflow: 'hidden' }}>
      <View
        style={{
          ...StyleSheet.absoluteFillObject,
          background: `linear-gradient(${gradientAngle}deg, #051018 0%, #081B2A 50%, #041017 100%)`,
        }}
      />
      
      <View
        style={{
          ...StyleSheet.absoluteFillObject,
          opacity: 0.22 + 0.22 * Math.sin(time * 0.6 * tempo),
          background: 'linear-gradient(135deg, #00131a 0%, #05242b 50%, #001015 100%)',
        }}
      />

      {[...Array(5)].map((_, i) => {
        const baseX = [0.75, 0.25, 0.50, 0.20, 0.85][i];
        const baseY = [0.22, 0.78, 0.40, 0.30, 0.70][i];
        const phaseOffset = [0, 0, 1.2, 2.1, 0.3][i];
        const size = [150, 170, 130, 95, 120][i];
        
        const x = width * baseX + Math.sin(time * 0.6 * tempo + phaseOffset) * 40 * energy;
        const y = height * baseY + Math.cos(time * 0.8 * tempo + phaseOffset) * 30 * energy;
        
        return (
          <View
            key={i}
            style={{
              position: 'absolute',
              left: x - size,
              top: y - size,
              width: size * 2,
              height: size * 2,
              borderRadius: size,
              backgroundColor: ['#00c9ff33', '#7af7ff2e', '#00ffd52a', '#00e5ff26', '#7af7ff22'][i],
              filter: 'blur(60px)',
            }}
          />
        );
      })}

      {isProcessing && (
        <>
          <View
            style={{
              position: 'absolute',
              left: width / 2 - 80 - 6 * Math.sin(time * 1.2),
              top: height / 2 - 80 - 6 * Math.sin(time * 1.2),
              width: (80 + 6 * Math.sin(time * 1.2)) * 2,
              height: (80 + 6 * Math.sin(time * 1.2)) * 2,
              borderRadius: 80 + 6 * Math.sin(time * 1.2),
              backgroundColor: '#7af7ff12',
              filter: 'blur(40px)',
            }}
          />
          <View
            style={{
              position: 'absolute',
              left: width / 2 - 110 - 8 * Math.sin(time * 1.2),
              top: height / 2 - 110 - 8 * Math.sin(time * 1.2),
              width: (110 + 8 * Math.sin(time * 1.2)) * 2,
              height: (110 + 8 * Math.sin(time * 1.2)) * 2,
              borderRadius: 110 + 8 * Math.sin(time * 1.2),
              borderWidth: 2,
              borderColor: '#7af7ff22',
              backgroundColor: 'transparent',
            }}
          />
        </>
      )}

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
