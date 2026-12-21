import { useLocalSearchParams } from 'expo-router';

import { RecordingsScreen } from '@/features/recording';

export default function RecordingsRoute() {
  const { scriptId } = useLocalSearchParams<{ scriptId?: string }>();
  return <RecordingsScreen scriptId={scriptId} />;
}
