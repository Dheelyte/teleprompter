import { useLocalSearchParams } from 'expo-router';

import { RecorderScreen } from '@/features/recording';

export default function RecordRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <RecorderScreen scriptId={id} />;
}
