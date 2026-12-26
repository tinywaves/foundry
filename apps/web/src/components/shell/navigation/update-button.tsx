import ArrowUpRight01Icon from '@hugeicons/core-free-icons/ArrowUpRight01Icon';
import Cancel01Icon from '@hugeicons/core-free-icons/Cancel01Icon';
import Download04Icon from '@hugeicons/core-free-icons/Download04Icon';
import { HugeiconsIcon } from '@hugeicons/react';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '#components/ui/button';
import { useUpdates } from '../../../features/updates/use-updates';

export function UpdateButton() {
  const { t } = useTranslation();
  const update = useUpdates();
  const buttonRef = useRef<HTMLButtonElement>(null);
  const [showNotes, setShowNotes] = useState(false);
  if (!update || update.state.status === 'idle') {
    return null;
  }
  const { state, updates } = update;
  const isUpdating = state.status === 'updating';
  const canCancel = isUpdating && state.canCancel;
  const percent = isUpdating ? Math.floor(state.received / state.size * 100) : 0;
  const label = isUpdating
    ? t(canCancel ? 'updates.cancel' : 'updates.updating')
    : t(state.canInstall ? 'updates.install' : 'updates.download', { version: state.version });

  return (
    <div
      className="relative shrink-0"
      onPointerEnter={() => setShowNotes(true)}
      onPointerLeave={(event) => {
        if (!event.currentTarget.querySelector(':focus-visible')) {
          setShowNotes(false);
        }
      }}
      onFocus={() => setShowNotes(true)}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) {
          setShowNotes(false);
        }
      }}
      onKeyDown={(event) => {
        if (!showNotes || event.key !== 'Escape') {
          return;
        }
        event.stopPropagation();
        buttonRef.current?.focus();
        setShowNotes(false);
      }}
    >
      <Button
        ref={buttonRef}
        variant="ghost"
        size="icon-lg"
        aria-label={label}
        disabled={isUpdating && !canCancel}
        onClick={() => {
          setShowNotes(false);
          if (canCancel) {
            updates.cancel();
          } else {
            updates.install(state.version);
          }
        }}
      >
        {isUpdating
          ? (
              <span className="relative grid size-5 place-items-center">
                <svg
                  className="size-5 -rotate-90"
                  viewBox="0 0 20 20"
                  role="progressbar"
                  aria-label={t('updates.updating')}
                  aria-valuenow={percent}
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                >
                  <circle cx="10" cy="10" r="8" opacity="0.2" />
                  <circle cx="10" cy="10" r="8" pathLength="100" strokeDasharray={`${percent} 100`} />
                </svg>
                {canCancel && (
                  <HugeiconsIcon
                    icon={Cancel01Icon}
                    aria-hidden="true"
                    className="
                      absolute size-2.5 opacity-0
                      group-hover/button:opacity-100
                      group-focus-visible/button:opacity-100
                    "
                    strokeWidth={4}
                  />
                )}
              </span>
            )
          : <HugeiconsIcon icon={Download04Icon} aria-hidden="true" strokeWidth={2} />}
      </Button>
      {showNotes && !isUpdating && (
        <div
          className="
            absolute top-full -right-14 z-30 w-max max-w-48 pt-1
            [app-region:no-drag]
          "
        >
          <a
            className="
              flex items-center gap-1 rounded-md bg-popover px-2 py-1.5
              text-[11px] text-popover-foreground underline-offset-4 shadow-md
              ring-1 ring-foreground/10
              hover:underline
              focus-visible:ring-ring
            "
            href={`https://github.com/tinywaves/foundry/releases/tag/v${state.version}`}
            onClick={(event) => {
              event.preventDefault();
              updates.openNotes(state.version);
            }}
          >
            <span>
              {t('updates.notes')}
              {' · '}
              <span className="whitespace-nowrap">{`v${state.version}`}</span>
            </span>
            <HugeiconsIcon
              icon={ArrowUpRight01Icon}
              aria-hidden="true"
              className="size-3 shrink-0"
            />
          </a>
        </div>
      )}
    </div>
  );
}
