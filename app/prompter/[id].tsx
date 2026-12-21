import { useTranslation } from 'react-i18next';
import { Text, View } from 'react-native';

export default function PrompterRoute() {
  const { t } = useTranslation();
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
      <Text>{t('prompter.comingSoon')}</Text>
    </View>
  );
}
