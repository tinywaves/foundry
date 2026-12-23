import { iconLimit, providerIcon } from '@foundry/contracts';
import Cancel01Icon from '@hugeicons/core-free-icons/Cancel01Icon';
import ImageAdd01Icon from '@hugeicons/core-free-icons/ImageAdd01Icon';
import { HugeiconsIcon } from '@hugeicons/react';
import { useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '#components/ui/button';
import { Input } from '#components/ui/input';
import { Tooltip, TooltipContent, TooltipTrigger } from '#components/ui/tooltip';
import type { MessageKey } from '../../../../app/i18n';

function readIcon(file: File) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.addEventListener('loadend', () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Could not read the icon', { cause: reader.error }));
      }
    });
    reader.readAsDataURL(file);
  });
}

export function IconPicker({ icon, onChange, disabled, onReadingChange, errorId, onError }: {
  icon: string | null;
  onChange: (icon: string | null) => void;
  disabled: boolean;
  onReadingChange: (isReading: boolean) => void;
  errorId?: string;
  onError: (error?: MessageKey) => void;
}) {
  const { t } = useTranslation();
  const inputRef = useRef<HTMLInputElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  async function choose(file: File) {
    if (file.size === 0 || file.size > iconLimit) {
      onError('providers.iconError');
      return;
    }
    onReadingChange(true);
    try {
      const result = providerIcon.safeParse(await readIcon(file));
      if (!result.success) {
        onError('providers.iconError');
        return;
      }
      const image = new Image();
      image.src = result.data;
      await image.decode();
      onChange(result.data);
      onError();
    } catch (error) {
      onError(error instanceof DOMException && error.name === 'EncodingError' ? 'providers.iconError' : 'providers.pickerError');
    } finally {
      onReadingChange(false);
    }
  }

  return (
    <div className="group/icon relative flex self-center">
      <Input
        ref={inputRef}
        type="file"
        className="hidden"
        accept="image/png,image/jpeg,image/webp,image/gif,image/svg+xml"
        disabled={disabled}
        aria-label={t('providers.icon')}
        onChange={(event) => {
          const file = event.currentTarget.files?.[0];
          event.currentTarget.value = '';
          if (file) {
            void choose(file);
          }
        }}
      />
      <Tooltip>
        <TooltipTrigger
          render={(
            <Button
              ref={buttonRef}
              type="button"
              variant="outline"
              size="icon-lg"
              className="size-12.5"
              disabled={disabled}
              aria-label={t('providers.icon')}
              aria-describedby={errorId}
              onClick={() => inputRef.current?.click()}
            />
          )}
        >
          {icon
            ? <img className="size-full object-contain p-1" src={icon} alt="" />
            : <HugeiconsIcon icon={ImageAdd01Icon} aria-hidden="true" />}
        </TooltipTrigger>
        <TooltipContent>{t('providers.icon')}</TooltipContent>
      </Tooltip>
      {icon && (
        <Button
          type="button"
          size="icon-xs"
          className="
            pointer-events-none absolute top-0 right-0 translate-x-1/2
            -translate-y-1/2 opacity-0
            group-focus-within/icon:pointer-events-auto
            group-focus-within/icon:opacity-100
            group-hover/icon:pointer-events-auto group-hover/icon:opacity-100
          "
          disabled={disabled}
          aria-label={t('providers.removeIcon')}
          onClick={() => {
            onChange(null);
            onError();
            buttonRef.current?.focus();
          }}
        >
          <HugeiconsIcon icon={Cancel01Icon} strokeWidth={2} aria-hidden="true" />
        </Button>
      )}
    </div>
  );
}
