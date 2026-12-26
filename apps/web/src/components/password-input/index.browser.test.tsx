import { createRef } from 'react';
import { expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-react';
import { PasswordInput } from './index';

it('masks the next value after the parent clears a revealed password', async () => {
  const ref = createRef<HTMLInputElement>();
  const onChange = vi.fn();
  const tokenInput = (value: string) => (
    <PasswordInput ref={ref} value={value} onChange={onChange} aria-label="Token" showLabel="Show token" hideLabel="Hide token" />
  );
  const view = await render(tokenInput('first'));
  const input = view.getByLabelText('Token', { exact: true });
  const show = view.getByRole('button', { name: 'Show token' });
  expect(ref.current).toBe(input.element());
  await expect.element(input).toHaveAttribute('type', 'password');
  await show.click();
  await expect.element(input).toHaveAttribute('type', 'text');
  await expect.element(view.getByRole('button', { name: 'Hide token' })).toBeEnabled();

  await view.rerender(tokenInput(''));
  await expect.element(input).toHaveAttribute('type', 'password');
  await expect.element(show).toBeDisabled();
  await view.rerender(tokenInput('second'));
  await expect.element(input).toHaveAttribute('type', 'password');
  await expect.element(show).toBeEnabled();
  expect(onChange).not.toHaveBeenCalled();
});
