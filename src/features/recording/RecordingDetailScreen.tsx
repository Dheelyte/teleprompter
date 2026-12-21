import { Stack, useRouter } from 'expo-router';

import { ReviewPanel } from './ReviewPanel';

export function RecordingDetailScreen({ id }: { id: string }) {
  const router = useRouter();
  return (
    <>
      <Stack.Screen options={{ headerShown: false }} />
      <ReviewPanel recordingId={id} notice={null} onDone={() => router.back()} />
    </>
  );
}
