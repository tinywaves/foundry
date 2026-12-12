import type { SkillAgent } from '@dhzh/foundry-shared';

import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { cn } from '@/lib/utils';

import { AgentIcon } from './agent-icon';

export function AgentToggles({
  agents,
  value,
  onValueChange,
  label,
  disabled = false,
  shouldShowNames = false,
}: {
  agents: Array<Pick<SkillAgent, 'id' | 'name' | 'icon'>>;
  value: string[];
  onValueChange: (value: string[]) => void;
  label: string;
  disabled?: boolean;
  shouldShowNames?: boolean;
}) {
  return (
    <ToggleGroup
      multiple
      value={value}
      onValueChange={onValueChange}
      disabled={disabled}
      aria-label={label}
      className="max-w-full flex-wrap"
    >
      {agents.map((agent) => (
        <ToggleGroupItem
          key={agent.id}
          value={agent.id}
          aria-label={agent.name}
          title={agent.name}
          className={cn('disabled:opacity-100', !shouldShowNames && 'size-7 p-0')}
        >
          <AgentIcon
            icon={agent.icon}
            monochrome={!value.includes(agent.id)}
            className="size-4 rounded-none bg-transparent"
          />
          {shouldShowNames && <span>{agent.name}</span>}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  );
}
