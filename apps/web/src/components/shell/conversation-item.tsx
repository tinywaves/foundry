// Copyright (c) Meta Platforms, Inc. and affiliates.

'use client';

import { useImperativeAlertDialog } from '@astryxdesign/core/AlertDialog';
import { useContainerReveal } from '@astryxdesign/core/hooks';
import { MoreMenu } from '@astryxdesign/core/MoreMenu';
import { SideNavItem } from '@astryxdesign/core/SideNav';
import { Stack } from '@astryxdesign/core/Stack';
import type { StatusDotVariant } from '@astryxdesign/core/StatusDot';
import { StatusDot } from '@astryxdesign/core/StatusDot';
import { useToast } from '@astryxdesign/core/Toast';
import { useState } from 'react';

export function ConversationItem({
  label,
  status,
  statusLabel,
  isSelected,
}: {
  label: string;
  status: StatusDotVariant;
  statusLabel: string;
  isSelected?: boolean;
}) {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  // The options button stays mounted and in the tab order. It shows on hover,
  // on focus anywhere in the row, and under a coarse pointer, and stays shown
  // while its menu is open.
  const { getContainerProps, getContentRevealProps } = useContainerReveal();
  const showToast = useToast();
  const confirm = useImperativeAlertDialog();
  // Demo only: replace these toasts with the calls that act on the conversation.
  const demoAction = (verb: string) =>
    showToast({
      body: `Demo: ${label} would be ${verb} here`,
      uniqueID: `${verb}-${label}`,
    });

  return (
    <Stack {...getContainerProps({ forceState: isMenuOpen ? 'active' : undefined })}>
      <SideNavItem
        label={label}
        href="#"
        isSelected={isSelected}
        endContent={<StatusDot variant={status} label={statusLabel} />}
        actions={(
          <span {...getContentRevealProps()}>
            <MoreMenu
              size="sm"
              label="Conversation options"
              onOpenChange={setIsMenuOpen}
              items={[
                { label: 'Pin', onClick: () => demoAction('pinned') },
                { label: 'Rename', onClick: () => demoAction('renamed') },
                { label: 'Archive', onClick: () => demoAction('archived') },
                {
                  label: 'Delete',
                  onClick: () =>
                    confirm.show({
                      title: `Delete ${label}?`,
                      description: 'This demo won\'t delete anything.',
                      actionLabel: 'Delete',
                      onAction: () => {
                        confirm.hide();
                        demoAction('deleted');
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
