import { interfaceFont, monospaceFont } from '@foundry/contracts';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Button } from '#components/ui/button';
import { Select, SelectContent, SelectGroup, SelectItem, SelectTrigger, SelectValue } from '#components/ui/select';
import { fontFamily } from '#lib/font-family';
import { client } from '../../../../../../app/client';
import { saveSetting, useSetting } from '../../../../../../app/settings';
import { SettingsCard } from '../../../../shared/settings-card';
import { SettingsRow } from '../../../../shared/settings-row';
import { InterfaceFontPreview, MonospaceFontPreview } from './font-previews';

const fontKeys = { interfaceFont, monospaceFont } as const;

function FontRow({ name, fonts, loading }: {
  name: keyof typeof fontKeys;
  fonts?: string[];
  loading: boolean;
}) {
  const { t } = useTranslation();
  const key = fontKeys[name];
  const current = useSetting(key);
  const save = useMutation({ mutationFn: saveSetting, scope: { id: key } });
  const choices = ['system', ...(fonts ?? [])];
  const isMissing = !choices.includes(current);
  if (isMissing) {
    choices.push(current);
  }
  const items = choices.map((value) => {
    const isDisabled = isMissing && value === current;
    const label = value === 'system'
      ? t('common.system')
      : (isDisabled && fonts ? t('settings.appearance.unavailableFont', { name: value }) : value);
    return {
      value,
      disabled: isDisabled,
      label: <span className="truncate" style={{ fontFamily: fontFamily(key, value) }}>{label}</span>,
    };
  });

  return (
    <SettingsRow
      title={`settings.appearance.${name}.label`}
      description={`settings.appearance.${name}.description`}
      control={(
        <Select
          items={items}
          value={current}
          disabled={loading || save.isPending}
          onValueChange={(value) => {
            if (value && value !== current) {
              save.mutate({ key, value });
            }
          }}
        >
          <SelectTrigger
            className="w-48"
            aria-label={t(`settings.appearance.${name}.label`)}
            aria-busy={loading || save.isPending}
          >
            <SelectValue className="min-w-0" />
          </SelectTrigger>
          <SelectContent align="end" className="min-w-56">
            <SelectGroup>
              {items.map(({ value, label, disabled }) => (
                <SelectItem
                  key={value}
                  value={value}
                  disabled={disabled}
                  className="
                    pr-7
                    [&>span:first-child]:min-w-0
                  "
                >
                  {label}
                </SelectItem>
              ))}
            </SelectGroup>
          </SelectContent>
        </Select>
      )}
      detail={(
        <>
          {save.isError && <p role="alert" className="text-destructive">{t('settings.saveError')}</p>}
          {key === interfaceFont ? <InterfaceFontPreview /> : <MonospaceFontPreview />}
        </>
      )}
    />
  );
}

export function Typography() {
  const { t } = useTranslation();
  const fonts = useQuery({
    queryKey: ['fonts'],
    queryFn: () => client.settings.fonts(),
    retry: false,
  });
  return (
    <SettingsCard title="settings.appearance.typography">
      {fonts.isError && (
        <div className="flex items-center justify-between gap-4 border-b py-3">
          <p role="alert" className="text-destructive">{t('settings.appearance.loadFontsError')}</p>
          <Button variant="outline" disabled={fonts.isFetching} onClick={() => void fonts.refetch()}>
            {t('common.retry')}
          </Button>
        </div>
      )}
      <FontRow name="interfaceFont" fonts={fonts.data} loading={fonts.isPending} />
      <FontRow name="monospaceFont" fonts={fonts.data} loading={fonts.isPending} />
    </SettingsCard>
  );
}
