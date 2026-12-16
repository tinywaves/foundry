// Copyright (c) Meta Platforms, Inc. and affiliates.

import type { IconType } from '@astryxdesign/core/Icon';
import type { StatusDotVariant } from '@astryxdesign/core/StatusDot';
import { UserIcon } from 'lucide-react';
import type { MessageKey } from '../../app/i18n';

type Conversation = {
  label: MessageKey;
  status: StatusDotVariant;
  statusLabel: MessageKey;
};

type Workspace = {
  name: MessageKey;
  icon: IconType;
  chats: Conversation[];
};

export const WORKSPACES: Workspace[] = [
  {
    name: 'demo.workspaces.personal',
    icon: UserIcon,
    chats: [
      {
        label: 'demo.conversations.weekendTrip',
        status: 'success',
        statusLabel: 'shell.status.active',
      },
      {
        label: 'demo.conversations.recipeIdeas',
        status: 'neutral',
        statusLabel: 'shell.status.idle',
      },
      {
        label: 'demo.conversations.bookRecommendations',
        status: 'warning',
        statusLabel: 'shell.status.needsReview',
      },
      { label: 'demo.conversations.workoutPlan', status: 'neutral', statusLabel: 'shell.status.idle' },
    ],
  },
];
