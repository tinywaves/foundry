import BookOpen01Icon from '@hugeicons/core-free-icons/BookOpen01Icon';
import BotIcon from '@hugeicons/core-free-icons/BotIcon';
import { useTranslation } from 'react-i18next';
import { Link, useMatch } from 'react-router';
import { SidebarGroup, SidebarMenu, SidebarMenuSubButton } from '#components/ui/sidebar';
import { providersPath, sitesPath } from '../../../app/paths';
import { MenuSection } from './menu-section';

export function MainMenu() {
  const { t } = useTranslation();
  const isProvidersActive = !!useMatch(providersPath);
  const isSitesActive = !!useMatch(sitesPath);
  return (
    <SidebarGroup>
      <SidebarMenu>
        {[
          {
            label: t('shell.navigation.agents'),
            icon: BotIcon,
            to: providersPath,
            title: t('shell.navigation.providers'),
            active: isProvidersActive,
          },
          {
            label: t('shell.navigation.library'),
            icon: BookOpen01Icon,
            to: sitesPath,
            title: t('shell.navigation.sites'),
            active: isSitesActive,
          },
        ].map(({ label, icon, to, title, active }) => (
          <MenuSection key={to} label={label} icon={icon} active={active}>
            <li>
              <SidebarMenuSubButton render={<Link to={to} />} isActive={active} aria-current={active ? 'page' : undefined}>
                <span>{title}</span>
              </SidebarMenuSubButton>
            </li>
          </MenuSection>
        ))}
      </SidebarMenu>
    </SidebarGroup>
  );
}
