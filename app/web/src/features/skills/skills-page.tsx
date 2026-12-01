import { PageHeaderActions } from '@/app/page-header-actions';

import { NewSkillMenu } from './components/new-skill-menu';

export function SkillsPage() {
  return (
    <PageHeaderActions>
      <NewSkillMenu />
    </PageHeaderActions>
  );
}
