import type { BackupSummary } from '@foundry/contracts';
import { useTranslation } from 'react-i18next';

export function Summary({ summary, current }: { summary: BackupSummary; current?: BackupSummary }) {
  const { t } = useTranslation();
  return (
    <table className="w-full text-right tabular-nums">
      {current && (
        <thead className="text-muted-foreground">
          <tr className="border-b">
            <th scope="col" className="pb-1 text-left font-normal">{t('settings.advanced.data.title')}</th>
            <th scope="col" className="pb-1 font-normal">{t('settings.advanced.data.current')}</th>
            <th scope="col" className="pb-1 pl-2 font-normal">{t('settings.advanced.data.after')}</th>
          </tr>
        </thead>
      )}
      <tbody className="divide-y">
        {(['providers', 'settings'] as const).map((key) => (
          <tr key={key}>
            <th scope="row" className="py-1 text-left font-normal">
              {t(key === 'providers' ? 'shell.navigation.providers' : 'settings.advanced.data.savedSettings')}
            </th>
            {current && <td>{current[key]}</td>}
            <td className="font-medium">{summary[key]}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
