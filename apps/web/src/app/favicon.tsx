import { useTheme } from '@astryxdesign/core/theme';

export function Favicon() {
  const { mode } = useTheme();
  const href = `/favicon-${mode}.png`;
  return <link rel="icon" type="image/png" href={href} />;
}
