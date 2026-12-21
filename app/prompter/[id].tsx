import { useLocalSearchParams } from 'expo-router';

import { PrompterScreen } from '@/features/prompter';

export default function PrompterRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <PrompterScreen scriptId={id} />;
}
