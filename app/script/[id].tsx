import { useLocalSearchParams } from 'expo-router';

import { ScriptRecordingsLink } from '@/features/recording';
import { EditorScreen } from '@/features/scripts';

export default function ScriptRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <EditorScreen id={id} extra={<ScriptRecordingsLink scriptId={id} />} />;
}
