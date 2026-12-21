import * as Haptics from 'expo-haptics';
import { Pressable, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);
const PRESS_MS = 90;

export type PressableScaleProps = Omit<PressableProps, 'style'> & {
  style?: StyleProp<ViewStyle>;
  /** Light vibration on press (primary actions). */
  haptic?: boolean;
};

/**
 * Shrinks to 97% while pressed (a short fade instead when Reduce Motion is on).
 * Runs on the UI thread.
 */
export function PressableScale({
  style,
  haptic,
  onPressIn,
  onPressOut,
  onPress,
  disabled,
  ...rest
}: PressableScaleProps) {
  const reduceMotion = useReducedMotion();
  const pressed = useSharedValue(0);
  const animated = useAnimatedStyle(() =>
    reduceMotion
      ? { opacity: 1 - pressed.value * 0.3 }
      : { transform: [{ scale: 1 - pressed.value * 0.03 }] },
  );
  return (
    <AnimatedPressable
      disabled={disabled}
      onPressIn={(e) => {
        pressed.set(withTiming(1, { duration: PRESS_MS }));
        onPressIn?.(e);
      }}
      onPressOut={(e) => {
        pressed.set(withTiming(0, { duration: PRESS_MS * 1.5 }));
        onPressOut?.(e);
      }}
      onPress={(e) => {
        if (haptic)
          void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
        onPress?.(e);
      }}
      style={[style, animated, disabled ? { opacity: 0.4 } : null]}
      {...rest}
    />
  );
}
