'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { cn } from '@/lib/utils';

const LINKS = [
  { href: '/interviews', label: 'Interviews' },
  { href: '/dashboard', label: 'Dashboard' },
  { href: '/resumes', label: 'Resumes' },
];

/** `bar`: inline links in the header (tablet and up). `tabs`: full-width row under the header on phones. */
export default function NavLinks({ variant = 'bar' }: { variant?: 'bar' | 'tabs' }) {
  const pathname = usePathname();
  return (
    <ul
      className={cn(
        variant === 'bar'
          ? 'hidden items-center gap-1 md:flex'
          : 'container-page grid grid-cols-3 gap-1 border-t border-line py-2 md:hidden'
      )}
    >
      {LINKS.map(link => {
        const active = pathname === link.href || pathname.startsWith(`${link.href}/`);
        return (
          <li key={link.href}>
            <Link
              href={link.href}
              aria-current={active ? 'page' : undefined}
              className={cn(
                'block rounded-full px-4 py-1.5 text-center text-sm font-semibold transition-colors',
                active ? 'bg-ink text-paper' : 'text-muted hover:text-ink'
              )}
            >
              {link.label}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
