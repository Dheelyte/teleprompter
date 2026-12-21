import { Redirect } from 'expo-router';

import { useAppPrefs } from '@/features/preferences';
import { useRecordingCounts } from '@/features/recording';
import { LibraryScreen } from '@/features/scripts';

export default function Home() {
  const { prefs } = useAppPrefs();
  const counts = useRecordingCounts();
  if (prefs === null) return null;
  if (!prefs.onboarded) return <Redirect href="/onboarding" />;
  return <LibraryScreen recordingCounts={counts} />;
}
