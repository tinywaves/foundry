// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

import { useImperativeAlertDialog } from '@astryxdesign/core/AlertDialog';
import { useContainerReveal } from '@astryxdesign/core/hooks';
import { MoreMenu } from '@astryxdesign/core/MoreMenu';
import { SideNavItem } from '@astryxdesign/core/SideNav';
import { Stack } from '@astryxdesign/core/Stack';
import type { StatusDotVariant } from '@astryxdesign/core/StatusDot';
import { StatusDot } from '@astryxdesign/core/StatusDot';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNotifications } from '../../features/notifications/use-notifications';

export function ConversationItem({
  label,
  status,
  statusLabel,
}: {
  label: string;
  status: StatusDotVariant;
  statusLabel: string;
}) {
  const { t } = useTranslation();
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  // The options button stays mounted and in the tab order. It shows on hover,
  // on focus anywhere in the row, and under a coarse pointer, and stays shown
  // while its menu is open.
  const { getContainerProps, getContentRevealProps } = useContainerReveal();
  const notifications = useNotifications();
  const confirm = useImperativeAlertDialog();
  // Demo only: replace these toasts with the calls that act on the conversation.
  const demoAction = (verb: 'pin' | 'rename' | 'archive' | 'delete') =>
    notifications.inApp({
      body: t(`demo.actions.${verb}`, { name: label }),
      uniqueID: `${verb}-${label}`,
    });

  return (
    <Stack {...getContainerProps({ forceState: isMenuOpen ? 'active' : undefined })}>
      <SideNavItem
        label={label}
        href="#"
        endContent={<StatusDot variant={status} label={statusLabel} />}
        actions={(
          <span {...getContentRevealProps()}>
            <MoreMenu
              size="sm"
              label={t('shell.conversation.options')}
              onOpenChange={setIsMenuOpen}
              items={[
                { label: t('shell.conversation.pin'), onClick: () => demoAction('pin') },
                { label: t('shell.conversation.rename'), onClick: () => demoAction('rename') },
                { label: t('shell.conversation.archive'), onClick: () => demoAction('archive') },
                {
                  label: t('shell.conversation.delete'),
                  onClick: () =>
                    confirm.show({
                      title: t('shell.conversation.deleteTitle', { name: label }),
                      description: t('demo.actions.deleteWarning'),
                      actionLabel: t('shell.conversation.delete'),
                      onAction: () => {
                        confirm.hide();
                        demoAction('delete');
                      },
                    }),
                },
              ]}
            />
          </span>
        )}
      />
      {confirm.element}
    </Stack>
  );
}
