import { useState } from 'react';
import {
  Pressable,
  StyleSheet,
  View,
  type GestureResponderEvent,
  type LayoutChangeEvent,
} from 'react-native';

interface SeekBarProps {
  progress: number;
  disabled?: boolean;
  height?: number;
  onSeek: (fraction: number) => void;
}

export function SeekBar({
  progress,
  disabled = false,
  height = 6,
  onSeek,
}: SeekBarProps) {
  const [barWidth, setBarWidth] = useState(0);

  const handleLayout = (e: LayoutChangeEvent) => {
    setBarWidth(e.nativeEvent.layout.width);
  };

  const handlePress = (e: GestureResponderEvent) => {
    if (disabled || barWidth <= 0) return;
    const fraction = Math.min(1, Math.max(0, e.nativeEvent.locationX / barWidth));
    onSeek(fraction);
  };

  const clampedProgress = Math.min(100, Math.max(0, progress));

  return (
    <Pressable
      onPress={handlePress}
      onLayout={handleLayout}
      hitSlop={{ top: 12, bottom: 12 }}
      style={styles.touchArea}
      disabled={disabled}
      accessibilityRole="adjustable"
      accessibilityLabel="Playback progress"
    >
      <View style={[styles.track, { height }]}>
        <View
          style={[
            styles.fill,
            { width: `${clampedProgress}%`, height },
          ]}
        />
        {!disabled && clampedProgress > 0 && (
          <View
            style={[
              styles.thumb,
              {
                left: `${clampedProgress}%`,
                top: height / 2 - 7,
              },
            ]}
          />
        )}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  touchArea: {
    width: '100%',
    paddingVertical: 8,
    justifyContent: 'center',
  },
  track: {
    width: '100%',
    backgroundColor: '#3a3a3a',
    borderRadius: 999,
    position: 'relative',
  },
  fill: {
    backgroundColor: '#6a20c2',
    borderRadius: 999,
  },
  thumb: {
    position: 'absolute',
    width: 14,
    height: 14,
    marginLeft: -7,
    borderRadius: 7,
    backgroundColor: '#ffffff',
    borderWidth: 2,
    borderColor: '#6a20c2',
  },
});
