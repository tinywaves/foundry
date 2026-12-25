import type { ComponentType, ReactNode, SVGProps } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemHeader,
  ItemMedia,
  ItemTitle,
} from '#components/ui/item';
import type { MessageKey } from '../../../app/i18n';

export function SettingsRow({
  title,
  description,
  icon: Icon,
  control,
  detail,
}: {
  title: MessageKey;
  description?: MessageKey;
  icon?: ComponentType<SVGProps<SVGSVGElement>>;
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
        {Icon && (
          <ItemMedia variant="icon" className="text-muted-foreground">
            <Icon aria-hidden="true" />
          </ItemMedia>
        )}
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
