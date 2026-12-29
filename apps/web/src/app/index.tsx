import { WindowGuard } from '#components/shell/window-guard';
import { SourceBoundary } from '../features/data-sources';
import { UpdateProvider } from '../features/updates';
import { NotificationToaster } from '../features/notifications';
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
          <UpdateProvider>
            <SourceBoundary>
              <AppRoutes />
            </SourceBoundary>
          </UpdateProvider>
          <NotificationToaster />
        </WindowGuard>
      </LanguageProvider>
    </ThemeProvider>
  );
}
