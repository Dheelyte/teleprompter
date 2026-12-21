import { useLocalSearchParams } from 'expo-router';

import { RecordingDetailScreen } from '@/features/recording';

export default function RecordingRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <RecordingDetailScreen id={id} />;
}
