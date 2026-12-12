import type {
  BundledSkillStatus,
  BundledSkillTarget,
  BundledSkillTargetStatus,
} from '@dhzh/foundry-shared';
import {
  CheckCircle2Icon,
  CircleXIcon,
  TerminalIcon,
  TriangleAlertIcon,
} from 'lucide-react';
import { useRef, useState } from 'react';
import { Trans, useTranslation } from 'react-i18next';

import {
  CodeBlock,
  CodeBlockActions,
  CodeBlockContent,
  CodeBlockCopyButton,
  CodeBlockHeader,
  CodeBlockTitle,
} from '@/components/ui/code-block';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import type { FullScreenNavigationState } from '@/app/full-screen-layout';
import { useSkillStatus } from '@/features/settings/state/use-skill-status';
import { useIsMobile } from '@/hooks/use-mobile';
import { createPath, Link, useLocation } from 'react-router-dom';

import type { TranslationKey } from '@/i18n/resources';

const targetLabels: Record<BundledSkillTarget, TranslationKey> = {
  agents: 'statusBar.targetAgents',
  claude: 'statusBar.targetClaude',
};

const statusLabels: Record<BundledSkillStatus, TranslationKey> = {
  missing: 'statusBar.statusMissing',
  outdated: 'statusBar.statusOutdated',
  current: 'statusBar.statusCurrent',
};

const statusClasses: Record<BundledSkillStatus, string> = {
  missing: 'text-red-600 dark:text-red-400',
  outdated: 'text-amber-600 dark:text-amber-400',
  current: 'text-emerald-600 dark:text-emerald-400',
};

const statusIcons = {
  missing: CircleXIcon,
  outdated: TriangleAlertIcon,
  current: CheckCircle2Icon,
} satisfies Record<BundledSkillStatus, typeof CircleXIcon>;

export function SkillStatusBar() {
  const { t } = useTranslation();
  const location = useLocation();
  const isMobile = useIsMobile();
  const barRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const query = useSkillStatus();
  const targets = query.data?.targets ?? [];
  const overallStatus = targets.length > 0
    ? getOverallStatus(targets)
    : undefined;
  const OverallIcon = overallStatus ? statusIcons[overallStatus] : undefined;
  const outdatedTargets = targets.filter(
    ({ status }) => status !== 'current',
  );
  const refreshCommand = `foundry settings download-skill --target ${
    outdatedTargets
      .map(({ target }) => target === 'agents' ? '.agents' : '.claude')
      .join(',')
  }`;

  return (
    <div
      ref={barRef}
      data-slot="skill-status-bar"
      className="
        fixed inset-x-0 bottom-0 z-20 flex h-6 items-center justify-between
        gap-3 border-t bg-background/95 px-3 text-[11px] text-muted-foreground
        backdrop-blur-sm
      "
    >
      <span data-slot="skill-status-version" className="min-w-0 truncate">
        {query.data
          ? t('statusBar.foundryVersion', { version: query.data.version })
          : t('statusBar.foundry')}
      </span>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger
          openOnHover={!isMobile}
          delay={120}
          aria-label={t('statusBar.skillStatus')}
          className="
            flex h-5 cursor-pointer items-center gap-1.5 rounded-sm px-1.5
            outline-none
            hover:bg-muted hover:text-foreground
            focus-visible:ring-2 focus-visible:ring-ring/50
          "
        >
          <span>{t('statusBar.skill')}</span>
          {query.isPending && (
            <span
              className="
                size-1.5 animate-pulse rounded-full bg-muted-foreground
              "
            />
          )}
          {query.isError && (
            <TriangleAlertIcon
              className="
                size-3 text-amber-600
                dark:text-amber-400
              "
            />
          )}
          {OverallIcon && overallStatus && (
            <OverallIcon
              className={`
                size-3
                ${statusClasses[overallStatus]}
              `}
            />
          )}
        </PopoverTrigger>
        <PopoverContent
          anchor={isMobile ? barRef : undefined}
          side="top"
          align={isMobile ? 'center' : 'end'}
          sideOffset={8}
          className="
            w-[calc(100vw-2rem)] max-w-[calc(100vw-2rem)]
            md:w-116
          "
        >
          <div className="flex flex-col gap-3">
            {query.isPending && (
              <p className="text-xs text-muted-foreground">
                {t('statusBar.skillChecking')}
              </p>
            )}
            {query.isError && (
              <p
                className="
                  text-xs text-amber-600
                  dark:text-amber-400
                "
              >
                {t('statusBar.skillUnavailable')}
              </p>
            )}
            {targets.length > 0 && (
              <div className="flex flex-col gap-3">
                {targets.map((target) => (
                  <SkillTargetStatus key={target.target} {...target} />
                ))}
              </div>
            )}
            {outdatedTargets.length > 0 && (
              <div className="flex flex-col gap-1.5">
                <p className="text-[11px] text-muted-foreground">
                  <Trans
                    i18nKey="statusBar.skillRefreshHint"
                    components={{
                      settings: (
                        <Link
                          to="/settings?panel=advanced"
                          state={{ backTo: createPath(location) } satisfies FullScreenNavigationState}
                          onClick={() => setOpen(false)}
                          className="
                            font-medium text-foreground underline
                            underline-offset-2
                          "
                        />
                      ),
                    }}
                  />
                </p>
                <CodeBlock size="sm">
                  <CodeBlockHeader>
                    <CodeBlockTitle>
                      <TerminalIcon />
                      {t('statusBar.terminal')}
                    </CodeBlockTitle>
                    <CodeBlockActions>
                      <CodeBlockCopyButton
                        value={refreshCommand}
                        aria-label={t('statusBar.copyCommand')}
                      />
                    </CodeBlockActions>
                  </CodeBlockHeader>
                  <CodeBlockContent wrap>{refreshCommand}</CodeBlockContent>
                </CodeBlock>
              </div>
            )}
          </div>
        </PopoverContent>
      </Popover>
    </div>
  );
}

function SkillTargetStatus({
  target,
  status,
  destination,
}: BundledSkillTargetStatus) {
  const { t } = useTranslation();
  const Icon = statusIcons[status];

  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-center justify-between gap-2">
        <span
          className="
            flex items-center gap-1.5 text-xs font-medium text-foreground
          "
        >
          <Icon
            className={`
              size-3
              ${statusClasses[status]}
            `}
          />
          {t(targetLabels[target])}
        </span>
        <span
          className={`
            text-[11px]
            ${statusClasses[status]}
          `}
        >
          {t(statusLabels[status])}
        </span>
      </div>
      <code
        className="font-mono text-[11px] break-all text-muted-foreground"
      >
        {destination}
      </code>
    </div>
  );
}

function getOverallStatus(
  targets: BundledSkillTargetStatus[],
): BundledSkillStatus {
  if (targets.some(({ status }) => status === 'missing')) {
    return 'missing';
  }
  if (targets.some(({ status }) => status === 'outdated')) {
    return 'outdated';
  }
  return 'current';
}
