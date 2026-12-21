import { Link } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { LibraryScreen } from '@/features/scripts';
import { LAB_ENABLED } from '@/lib/env';
import { Button } from '@/ui';

export default function Home() {
  const { t } = useTranslation();
  return (
    <LibraryScreen
      labLink={
        <>
          <Link href="/recordings" asChild>
            <Button label={t('recordings.open')} variant="secondary" testID="open-recordings" />
          </Link>
          {LAB_ENABLED ? (
            <Link href="/lab" asChild>
              <Button label={t('home.openLab')} variant="secondary" />
            </Link>
          ) : null}
        </>
      }
    />
  );
}
