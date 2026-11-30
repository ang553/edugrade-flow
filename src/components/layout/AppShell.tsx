"use client";

import { type ReactNode, useEffect, useState } from "react";
import { BRAND_CONFIG } from "@/config/brand";
import { Sidebar, type AppModuleName } from "./Sidebar";
import { Topbar, type TopbarAuthUser } from "./Topbar";

export type AppShellProps = {
  children: ReactNode;
  topbarTitle: string;
  topbarSubtitle?: string;
  periodLabel?: string;
  roleLabel?: string;
  activeModule?: AppModuleName;
  authUser?: TopbarAuthUser;
};

export function AppShell({
  children,
  topbarTitle,
  topbarSubtitle,
  periodLabel,
  roleLabel,
  activeModule,
  authUser,
}: AppShellProps) {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  useEffect(() => {
    if (!isMobileMenuOpen) {
      return;
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setIsMobileMenuOpen(false);
      }
    };

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isMobileMenuOpen]);

  return (
    <div className="min-h-screen bg-background text-foreground">
      <div className="mx-auto flex min-h-screen w-full">
        <Sidebar
          systemName={BRAND_CONFIG.name}
          activeModule={activeModule}
          authenticatedRole={authUser?.role}
          isMobileOpen={isMobileMenuOpen}
          onCloseMobile={() => setIsMobileMenuOpen(false)}
        />

        <div className="flex min-w-0 flex-1 flex-col">
          <Topbar
            title={topbarTitle}
            subtitle={topbarSubtitle}
            periodLabel={periodLabel}
            roleLabel={roleLabel}
            authUser={authUser}
            isMobileMenuOpen={isMobileMenuOpen}
            onOpenMobileMenu={() => setIsMobileMenuOpen(true)}
          />
          <main className="flex-1 px-5 py-4 sm:px-6 lg:px-7 lg:py-5">
            {children}
          </main>
        </div>
      </div>
    </div>
  );
}
