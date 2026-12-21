import { useLocalSearchParams } from 'expo-router';

import { EditorScreen } from '@/features/scripts';

export default function ScriptRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <EditorScreen id={id} />;
}
