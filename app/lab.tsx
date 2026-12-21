import { Redirect, Stack } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { LAB_ENABLED } from '@/lib/env';

// The Lab is required only when EXPO_PUBLIC_LAB=1, so production bundles drop it.
let Lab: (() => React.ReactElement) | null = null;
if (LAB_ENABLED) {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  Lab = (require('@/features/lab') as typeof import('@/features/lab')).LabScreen;
}

export default function LabRoute() {
  const { t } = useTranslation();
  if (!Lab) return <Redirect href="/" />;
  return (
    <>
      <Stack.Screen options={{ title: t('lab.title') }} />
      <Lab />
    </>
  );
}
