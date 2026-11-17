import { redirect } from 'next/navigation';

import { getAuthenticatedSession } from '@/services/auth/session';
import { AppShell } from '@/shared/components/app-shell/AppShell';
import { getCompanyModuleCards } from '@/modules/company-automation/server/queries';

import { getProfileViewModel } from './get-profile-view-model';
import { ProfileWorkspace } from './ProfileWorkspace';

export async function ProfilePage() {
  const session = await getAuthenticatedSession();
  if (!session) redirect('/login');
  const profile = await getProfileViewModel(session);
  const automationModules = await getCompanyModuleCards();

  return (
    <AppShell breadcrumbs={[{ label: 'СУПА ПРО', href: '/' }, { label: 'Профиль' }]}>
      <section aria-labelledby="profile-page-title" className="grid min-w-0 gap-5 p-4 sm:p-6">
        <ProfileWorkspace profile={profile} automationModules={automationModules} />
      </section>
    </AppShell>
  );
}
