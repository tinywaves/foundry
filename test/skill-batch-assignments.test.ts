import { expect, it } from 'vitest';
import { batchAssignmentChanges } from '../app/web/src/features/skills/batch-assignments';

const skills = [
  { name: 'alpha', agentIds: ['chatgpt', 'claude-code'] },
  { name: 'beta', agentIds: ['chatgpt'] },
  { name: 'gamma', agentIds: ['claude-code'] },
];

it('does nothing until agents are selected', () => {
  expect(batchAssignmentChanges(skills, ['alpha', 'beta'], [], true)).toEqual([]);
  expect(batchAssignmentChanges(skills, ['alpha', 'beta'], [], false)).toEqual([]);
});

it('assigns or unassigns only the selected skills and agents', () => {
  expect(batchAssignmentChanges(skills, ['alpha', 'beta'], ['claude-code'], true)).toEqual([{ name: 'beta', agentId: 'claude-code', isAssigned: true }]);
  expect(batchAssignmentChanges(skills, ['alpha', 'beta'], ['chatgpt'], false)).toEqual([
    { name: 'alpha', agentId: 'chatgpt', isAssigned: false },
    { name: 'beta', agentId: 'chatgpt', isAssigned: false },
  ]);
  expect(batchAssignmentChanges(skills, ['alpha', 'beta'], ['claude-code'], false)).toEqual([{ name: 'alpha', agentId: 'claude-code', isAssigned: false }]);
});

it('skips completed operations after a partial failure and already satisfied assignments', () => {
  const refreshed = [
    { name: 'alpha', agentIds: ['claude-code'] },
    { name: 'beta', agentIds: ['chatgpt', 'claude-code'] },
  ];
  expect(batchAssignmentChanges(refreshed, ['alpha', 'beta'], ['chatgpt'], false)).toEqual([{ name: 'beta', agentId: 'chatgpt', isAssigned: false }]);
  expect(batchAssignmentChanges(skills, ['alpha', 'beta'], ['chatgpt'], true)).toEqual([]);
});
