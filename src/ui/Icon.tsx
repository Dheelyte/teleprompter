import Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps } from 'react';

import { ICON_SIZE } from './tokens';

export type IconName = ComponentProps<typeof Ionicons>['name'];

/** Ionicons, outline style at 24 dp by default. Decorative: hidden from screen readers. */
export function Icon({
  name,
  size = ICON_SIZE,
  color,
}: {
  name: IconName;
  size?: number;
  color: string;
}) {
  return (
    <Ionicons
      name={name}
      size={size}
      color={color}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    />
  );
}

/** Loads the icon font (called once while the launch screen shows). */
export const loadIconFont = (): Promise<void> => Ionicons.loadFont();
