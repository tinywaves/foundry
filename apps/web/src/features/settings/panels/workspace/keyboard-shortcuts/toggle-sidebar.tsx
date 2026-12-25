import { definitions, inAppEnabled, settingChange, toggleSidebarShortcut } from '@foundry/contracts';
import Cancel01Icon from '@hugeicons/core-free-icons/Cancel01Icon';
import Undo02Icon from '@hugeicons/core-free-icons/Undo02Icon';
import { HugeiconsIcon } from '@hugeicons/react';
import { normalizeHotkey, useFormatForDisplay, useHotkeyRecorder } from '@tanstack/react-hotkeys';
import { useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { useSetting } from '#app/data/settings';
import { Button } from '#components/ui/button';
import { Kbd, KbdGroup } from '#components/ui/kbd';
import { Tooltip, TooltipContent, TooltipTrigger } from '#components/ui/tooltip';
import { SettingsRow } from '../../../shared/settings-row';
import { useSaveSetting } from '../../../shared/use-save-setting';

const key = toggleSidebarShortcut;
const { defaultValue } = definitions[key];

export function ToggleSidebar({ value }: { value: string }) {
  const { t } = useTranslation();
  const fieldRef = useRef<HTMLButtonElement>(null);
  const format = useFormatForDisplay();
  const shouldShowInlineError = useSetting(inAppEnabled) === 'off';
  // A replacement can arrive before the clear request finishes.
  const save = useSaveSetting({ id: key });
  const isClearing = save.isPending && 'value' in save.variables && save.variables.value === 'off';
  const isSaving = save.isPending && !isClearing;
  const current = isClearing ? 'off' : value;
  const { isRecording, startRecording, stopRecording } = useHotkeyRecorder({
    ignoreInputs: false,
    validate: (keys) => settingChange.safeParse({ key, value: keys.toLowerCase() }).success,
    onRecord: (keys) => change(keys.toLowerCase()),
    onClear: clear,
  });

  function change(next: string) {
    if (next !== current && !isSaving) {
      save.mutate({ key, value: next });
    }
  }

  function clear() {
    change('off');
    fieldRef.current?.focus();
    startRecording();
  }

  const binding = current === 'off' ? null : normalizeHotkey(current);
  const prompt = isRecording ? t('settings.shortcuts.record') : t('settings.shortcuts.unassigned');
  return (
    <SettingsRow
      title="settings.shortcuts.toggleSidebar.label"
      description="settings.shortcuts.toggleSidebar.description"
      control={(
        <div className="flex items-center gap-1" aria-busy={save.isPending}>
          <Button
            ref={fieldRef}
            variant="ghost"
            size="sm"
            className="
              px-1
              hover:bg-transparent
              dark:hover:bg-transparent
            "
            aria-label={t('settings.shortcuts.toggleSidebar.inputLabel')}
            aria-description={binding && !isRecording ? format(binding) : prompt}
            disabled={isSaving}
            onFocus={startRecording}
            onClick={startRecording}
            onBlur={stopRecording}
            onKeyDown={(event) => {
              if (event.key === 'Meta' || event.key === 'Control') {
                startRecording();
              }
            }}
          >
            {binding && !isRecording
              ? (
                  <KbdGroup dir="ltr">
                    {format(binding, { parts: true }).map((part) => (
                      <Kbd
                        key={part}
                        className="
                          h-6 min-w-6 rounded-md border bg-muted px-1.5 text-xs
                          text-foreground shadow-xs transition-colors
                          group-hover/button:bg-foreground/10
                        "
                      >
                        {part}
                      </Kbd>
                    ))}
                  </KbdGroup>
                )
              : <span className="text-muted-foreground">{prompt}</span>}
          </Button>
          {binding && (
            <Button
              variant="ghost"
              size="icon-sm"
              className="bg-clip-border text-muted-foreground"
              aria-label={t('settings.shortcuts.clear')}
              disabled={isSaving}
              onClick={clear}
            >
              <HugeiconsIcon icon={Cancel01Icon} strokeWidth={2} aria-hidden="true" />
            </Button>
          )}
          {current !== defaultValue && (
            <Tooltip>
              <TooltipTrigger
                render={(
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    className="bg-clip-border text-muted-foreground"
                    aria-label={t('settings.shortcuts.reset')}
                    disabled={save.isPending}
                    onClick={() => save.mutate({ key, reset: true })}
                  >
                    <HugeiconsIcon icon={Undo02Icon} strokeWidth={2} aria-hidden="true" />
                  </Button>
                )}
              />
              <TooltipContent role="tooltip">
                {`${t('settings.shortcuts.reset')} (${format(normalizeHotkey(defaultValue))})`}
              </TooltipContent>
            </Tooltip>
          )}
        </div>
      )}
      detail={save.isError && shouldShowInlineError && (
        <p role="alert" className="text-destructive">{t('settings.saveError')}</p>
      )}
    />
  );
}
