import { Redirect, Stack } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { LAB_ENABLED } from '@/lib/env';

// Like the Lab, the gallery is required only when EXPO_PUBLIC_LAB=1.
let Gallery: (() => React.ReactElement) | null = null;
if (LAB_ENABLED) {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  Gallery = (require('@/features/lab') as typeof import('@/features/lab')).GalleryScreen;
}

export default function GalleryRoute() {
  const { t } = useTranslation();
  if (!Gallery) return <Redirect href="/" />;
  return (
    <>
      <Stack.Screen options={{ title: t('lab.galleryTitle') }} />
      <Gallery />
    </>
  );
}
