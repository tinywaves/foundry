import './styles';
import { Button as AstryxButton } from '@astryxdesign/core/Button';
import { Theme } from '@astryxdesign/core/theme';
import { neutralTheme } from '@astryxdesign/theme-neutral/built';
import { expect, it, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { Button } from '#components/ui/button';
import { Input } from '#components/ui/input';
import { Switch } from '#components/ui/switch';

it.each(['light', 'dark', 'system'] as const)('keeps shadcn typography and colors in %s mode', async (mode) => {
  const view = await render(
    <Theme theme={neutralTheme} mode={mode}>
      <AstryxButton label="Existing" />
      <div className="shadcn text-sm font-medium text-muted-foreground">
        <p>Provider address</p>
        <Button>
          <svg aria-hidden="true" />
          Save
        </Button>
        <Button variant="outline">Cancel</Button>
      </div>
    </Theme>,
  );
  const existing = view.getByRole('button', { name: 'Existing' }).element();
  const paragraph = view.getByText('Provider address').element();
  const save = view.getByRole('button', { name: 'Save' }).element();
  const cancel = view.getByRole('button', { name: 'Cancel' }).element();
  const isDark = mode === 'dark' || (mode === 'system' && matchMedia('(prefers-color-scheme: dark)').matches);

  expect(getComputedStyle(document.documentElement).colorScheme).toBe(mode === 'system' ? 'light dark' : mode);
  expect(getComputedStyle(existing).fontFamily).toContain('system-ui');
  const parentStyle = getComputedStyle(paragraph.parentElement!);
  const paragraphStyle = getComputedStyle(paragraph);
  expect(parentStyle.fontFamily).toContain('Figtree Variable');
  for (const property of ['fontFamily', 'fontSize', 'fontWeight', 'lineHeight', 'color'] as const) {
    expect(paragraphStyle[property]).toBe(parentStyle[property]);
  }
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

it('leaves shadcn actions on their native cursors and keeps specialized cursors', async () => {
  const view = await render(
    <>
      <Button className="shadcn">Add provider</Button>
      <div className="shadcn">
        <button type="button">Edit</button>
        <Switch aria-label="Enable provider" />
        <Switch aria-label="In use" disabled />
        <Input aria-label="Name" />
      </div>
    </>,
  );
  for (const control of [
    view.getByRole('button', { name: 'Add provider' }),
    view.getByRole('button', { name: 'Edit' }),
    view.getByRole('switch', { name: 'Enable provider' }),
  ]) {
    await control.hover();
    expect(getComputedStyle(control.element()).cursor).not.toBe('pointer');
  }
  await expect.element(view.getByRole('switch', { name: 'In use' })).toHaveStyle({ cursor: 'not-allowed' });
  await expect.element(view.getByRole('textbox')).toHaveStyle({ cursor: 'text' });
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
