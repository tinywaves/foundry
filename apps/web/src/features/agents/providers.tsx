import { Button } from '@astryxdesign/core/Button';
import { Text } from '@astryxdesign/core/Text';
import { PlusIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { PageLayout } from '../../components/shell/page-layout';

export function ProvidersPage() {
  const { t } = useTranslation();
  return (
    <PageLayout
      toolbar={{
        right: <Button variant="primary" icon={<PlusIcon size={16} />} label={t('providers.add')} isDisabled />,
      }}
    >
      <Text>hello world</Text>
    </PageLayout>
  );
}
