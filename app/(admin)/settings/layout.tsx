'use client';
import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

// Settings sections live as horizontal top tabs inside Settings (the
// sidebar only links to Settings itself). Danger zone is kept as a tab
// so the page stays reachable. Legal pages is unlinked from Settings
// (owner order) — the route still works at /settings/legal if opened
// directly; it just has no tab any more.
const TABS = [
  { label: 'General', href: '/settings/general' },
  { label: 'Email', href: '/settings/email' },
  { label: 'Limits and retention', href: '/settings/limits' },
  { label: 'Danger zone', href: '/settings/danger' },
];

export default function SettingsLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  return (
    <div>
      <div className="mb-4 flex flex-wrap gap-1 rounded-[12px] border border-line bg-surface p-1" role="tablist" aria-label="Settings sections">
        {TABS.map(t => {
          const active = pathname === t.href;
          return (
            <Link key={t.href} href={t.href} aria-current={active ? 'page' : undefined}
              className={`rounded-[8px] px-3 py-2 text-sm font-medium transition-colors ${active ? 'bg-primary text-white' : 'text-muted hover:bg-soft hover:text-ink'}`}>
              {t.label}
            </Link>
          );
        })}
      </div>
      {children}
    </div>
  );
}
