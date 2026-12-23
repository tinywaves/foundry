import './styles';
import { Button as AstryxButton } from '@astryxdesign/core/Button';
import { Theme } from '@astryxdesign/core/theme';
import { neutralTheme } from '@astryxdesign/theme-neutral/built';
import { expect, it, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { Button } from '#components/ui/button';

it.each(['light', 'dark', 'system'] as const)('applies the shadcn preset alongside Astryx in %s mode', async (mode) => {
  const view = await render(
    <Theme theme={neutralTheme} mode={mode}>
      <AstryxButton label="Existing" />
      <div className="shadcn">
        <Button>
          <svg aria-hidden="true" />
          Save
        </Button>
        <Button variant="outline">Cancel</Button>
      </div>
    </Theme>,
  );
  const existing = view.getByRole('button', { name: 'Existing' }).element();
  const save = view.getByRole('button', { name: 'Save' }).element();
  const cancel = view.getByRole('button', { name: 'Cancel' }).element();
  const isDark = mode === 'dark' || (mode === 'system' && matchMedia('(prefers-color-scheme: dark)').matches);

  expect(getComputedStyle(existing).fontFamily).toContain('system-ui');
  expect(getComputedStyle(save).fontFamily).toContain('Figtree Variable');
  expect(getComputedStyle(save).height).toBe('28px');
  expect(save.querySelector('svg')?.getBoundingClientRect().width).toBe(14);
  expect(getComputedStyle(save).backgroundColor).toBe(isDark ? 'oklch(0.922 0 0)' : 'oklch(0.205 0 0)');
  const outlineBackground = getComputedStyle(cancel).backgroundColor;
  if (isDark) {
    expect(outlineBackground).not.toBe('rgba(0, 0, 0, 0)');
  } else {
    expect(outlineBackground).toBe('rgba(0, 0, 0, 0)');
  }
});

it('merges Base UI state classes and supports keyboard activation', async () => {
  const onClick = vi.fn();
  const view = await render(
    <Button className={({ disabled }) => disabled ? undefined : 'h-5'} onClick={onClick}>Save</Button>,
  );
  const button = view.getByRole('button', { name: 'Save' });
  expect(getComputedStyle(button.element()).height).toBe('20px');
  await userEvent.keyboard('{Tab}');
  await expect.element(button).toHaveFocus();
  await userEvent.keyboard('{Enter}');
  expect(onClick).toHaveBeenCalledOnce();
});
