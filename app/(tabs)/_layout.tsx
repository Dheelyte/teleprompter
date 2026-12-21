import { Tabs } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { TabBar, type TabItem } from '@/ui';

export default function TabsLayout() {
  const { t } = useTranslation();
  const items: TabItem[] = [
    {
      name: 'index',
      label: t('tabs.scripts'),
      icon: 'document-text-outline',
      iconActive: 'document-text',
      testID: 'tab-scripts',
    },
    {
      name: 'recordings',
      label: t('tabs.recordings'),
      icon: 'videocam-outline',
      iconActive: 'videocam',
      testID: 'tab-recordings',
    },
    {
      name: 'settings',
      label: t('tabs.settings'),
      icon: 'settings-outline',
      iconActive: 'settings',
      testID: 'tab-settings',
    },
  ];
  return (
    <Tabs
      screenOptions={{ headerShown: false }}
      tabBar={(props) => <TabBar {...props} items={items} />}
    >
      <Tabs.Screen name="index" options={{ title: t('tabs.scripts') }} />
      <Tabs.Screen name="recordings" options={{ title: t('tabs.recordings') }} />
      <Tabs.Screen name="settings" options={{ title: t('tabs.settings') }} />
    </Tabs>
  );
}
