import InformationCircleIcon from '@hugeicons/core-free-icons/InformationCircleIcon';
import { HugeiconsIcon } from '@hugeicons/react';
import { Trans, useTranslation } from 'react-i18next';
import { Button } from '#components/ui/button';
import { Tooltip, TooltipContent, TooltipTrigger } from '#components/ui/tooltip';

export function D1ConfigInfo() {
  const { t } = useTranslation();
  return (
    <Tooltip>
      <TooltipTrigger
        aria-label={t('sources.configInfo')}
        render={(
          <Button
            type="button"
            variant="ghost"
            size="icon-xs"
            className="text-muted-foreground"
          />
        )}
      >
        <HugeiconsIcon icon={InformationCircleIcon} className="size-3.5" aria-hidden="true" />
      </TooltipTrigger>
      <TooltipContent role="tooltip" className="leading-relaxed text-pretty">
        <Trans
          parent="p"
          i18nKey="sources.storageHint"
          components={{ code: <code className="font-mono whitespace-nowrap" /> }}
        />
      </TooltipContent>
    </Tooltip>
  );
}
