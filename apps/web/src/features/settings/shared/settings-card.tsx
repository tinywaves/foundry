import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Card } from '#components/ui/card';
import { ItemGroup } from '#components/ui/item';
import type { MessageKey } from '../../../app/i18n';

export function SettingsCard({ title, children }: { title?: MessageKey; children: ReactNode }) {
  const { t } = useTranslation();
  return (
    <div className="flex min-w-0 flex-col gap-2">
      {title && <h3 className="px-1 text-xs font-medium text-muted-foreground">{t(title)}</h3>}
      <Card className="gap-0 px-4 py-0 ring-border">
        <ItemGroup className="gap-0">{children}</ItemGroup>
      </Card>
    </div>
  );
}
