import ViewIcon from '@hugeicons/core-free-icons/ViewIcon';
import ViewOffIcon from '@hugeicons/core-free-icons/ViewOffIcon';
import { HugeiconsIcon } from '@hugeicons/react';
import { useState } from 'react';
import type { ComponentProps } from 'react';
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from '#components/ui/input-group';

type PasswordInputProps = Omit<ComponentProps<typeof InputGroupInput>, 'type' | 'defaultValue' | 'value'> & {
  value: string;
  showLabel: string;
  hideLabel: string;
};

export function PasswordInput({ value, disabled, showLabel, hideLabel, ...props }: PasswordInputProps) {
  const [visible, setVisible] = useState(false);
  if (visible && !value) {
    setVisible(false);
  }

  return (
    <InputGroup>
      <InputGroupInput
        autoComplete="new-password"
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
        {...props}
        type={visible ? 'text' : 'password'}
        value={value}
        disabled={disabled}
      />
      <InputGroupAddon align="inline-end">
        <InputGroupButton
          size="icon-xs"
          aria-label={visible ? hideLabel : showLabel}
          disabled={disabled || !value}
          onClick={() => setVisible((current) => !current)}
        >
          <HugeiconsIcon icon={visible ? ViewOffIcon : ViewIcon} aria-hidden="true" />
        </InputGroupButton>
      </InputGroupAddon>
    </InputGroup>
  );
}
