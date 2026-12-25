import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemHeader,
  ItemTitle,
} from '#components/ui/item';
import type { MessageKey } from '#app/i18n';

export function SettingsRow({
  title,
  description,
  control,
  detail,
}: {
  title: MessageKey;
  description?: MessageKey;
  control?: ReactNode;
  detail?: ReactNode;
}) {
  const { t } = useTranslation();
  return (
    <Item
      role="listitem"
      variant="outline"
      className="
        flex-col flex-nowrap items-stretch gap-2.5 rounded-none border-0 px-0
        py-3
        not-last:border-b
      "
    >
      <ItemHeader className="basis-auto items-center gap-4">
        <ItemContent className="min-w-0 gap-0.5">
          <ItemTitle className="text-sm/5 font-medium">{t(title)}</ItemTitle>
          {description && <ItemDescription className="line-clamp-none text-xs/4">{t(description)}</ItemDescription>}
        </ItemContent>
        {control != null && <ItemActions className="shrink-0">{control}</ItemActions>}
      </ItemHeader>
      {detail}
    </Item>
  );
}
