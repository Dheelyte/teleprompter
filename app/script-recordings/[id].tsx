import { useLocalSearchParams } from 'expo-router';

import { RecordingsScreen } from '@/features/recording';

/** Recordings for one script, stacked above the editor (back returns to it). */
export default function ScriptRecordingsRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <RecordingsScreen scriptId={id} />;
}
