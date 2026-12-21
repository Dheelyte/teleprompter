import { useLocalSearchParams } from 'expo-router';

import { ScriptRecordingsChip } from '@/features/recording';
import { EditorScreen } from '@/features/scripts';

export default function ScriptRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <EditorScreen id={id} recordingsChip={<ScriptRecordingsChip scriptId={id} />} />;
}
