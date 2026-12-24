import Settings01Icon from '@hugeicons/core-free-icons/Settings01Icon';
import { HugeiconsIcon } from '@hugeicons/react';
import { useTranslation } from 'react-i18next';
import { useLocation, useNavigate } from 'react-router';
import { Button } from '#components/ui/button';
import { panelPath } from '../../../features/settings/panels';

export function SettingsButton() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  return (
    <Button
      type="button"
      variant="ghost"
      size="icon-lg"
      aria-label={t('settings.title')}
      onClick={() => void navigate(panelPath('appearance'), { state: { background: location } })}
    >
      <HugeiconsIcon icon={Settings01Icon} aria-hidden="true" strokeWidth={2} />
    </Button>
  );
}
