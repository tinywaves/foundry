// Copyright (c) Meta Platforms, Inc. and affiliates.

import type { IconType } from '@astryxdesign/core/Icon';
import type { StatusDotVariant } from '@astryxdesign/core/StatusDot';
import { BuildingIcon, CodeIcon, UserIcon } from 'lucide-react';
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
  {
    name: 'demo.workspaces.company',
    icon: BuildingIcon,
    chats: [
      { label: 'demo.conversations.roadmap', status: 'accent', statusLabel: 'shell.status.inProgress' },
      {
        label: 'demo.conversations.onboarding',
        status: 'success',
        statusLabel: 'shell.status.active',
      },
      {
        label: 'demo.conversations.pricing',
        status: 'warning',
        statusLabel: 'shell.status.needsReview',
      },
      { label: 'demo.conversations.standup', status: 'neutral', statusLabel: 'shell.status.idle' },
    ],
  },
  {
    name: 'demo.workspaces.openSource',
    icon: CodeIcon,
    chats: [
      {
        label: 'demo.conversations.stylexMigration',
        status: 'accent',
        statusLabel: 'shell.status.inProgress',
      },
      {
        label: 'demo.conversations.skeletons',
        status: 'success',
        statusLabel: 'shell.status.active',
      },
      { label: 'demo.conversations.accessibility', status: 'error', statusLabel: 'shell.status.blocked' },
      { label: 'demo.conversations.releaseNotes', status: 'neutral', statusLabel: 'shell.status.idle' },
    ],
  },
];

export const SELECTED_CHAT = 'demo.conversations.stylexMigration';
