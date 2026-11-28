import type { ReactNode } from "react";

import { Sidebar, type AppModuleName } from "./Sidebar";
import { Topbar, type TopbarAuthUser } from "./Topbar";

type AppShellProps = {
  children: ReactNode;
  topbarTitle: string;
  topbarSubtitle?: string;
  roleLabel?: string;
  activeModule?: AppModuleName;
  authUser?: TopbarAuthUser;
};

export function AppShell({
  children,
  topbarTitle,
  topbarSubtitle,
  roleLabel,
  activeModule,
  authUser,
}: AppShellProps) {
  return (
    <div className="min-h-screen bg-zinc-50 text-slate-900">
      <div className="mx-auto flex min-h-screen w-full">
        <Sidebar
          systemName="EduGrade Flow"
          activeModule={activeModule}
          authenticatedRole={authUser?.role}
        />

        <div className="flex min-w-0 flex-1 flex-col">
          <Topbar
            title={topbarTitle}
            subtitle={topbarSubtitle}
            roleLabel={roleLabel}
            authUser={authUser}
          />
          <main className="flex-1 p-8">{children}</main>
        </div>
      </div>
    </div>
  );
}
