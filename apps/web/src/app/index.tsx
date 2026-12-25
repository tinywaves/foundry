import { WindowGuard } from '#components/shell/window-guard';
import { NotificationsProvider } from '../features/notifications';
import { useLiveUpdates } from './data/live-updates';
import { LanguageProvider } from './i18n';
import { AppRoutes } from './routes';
import { ThemeProvider } from './theme/theme-provider';
import { useFonts } from './theme/use-fonts';

export function App() {
  useFonts();
  useLiveUpdates();
  return (
    <ThemeProvider>
      <LanguageProvider>
        <WindowGuard>
          <NotificationsProvider>
            <AppRoutes />
          </NotificationsProvider>
        </WindowGuard>
      </LanguageProvider>
    </ThemeProvider>
  );
}
