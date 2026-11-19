'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { cn } from '@/lib/utils';

const LINKS = [
  { href: '/interviews', label: 'Interviews' },
  { href: '/dashboard', label: 'Dashboard' },
  { href: '/resumes', label: 'Resumes' },
];

export default function NavLinks() {
  const pathname = usePathname();
  return (
    <ul className="hidden items-center gap-1 md:flex">
      {LINKS.map(link => {
        const active = pathname === link.href || pathname.startsWith(`${link.href}/`);
        return (
          <li key={link.href}>
            <Link
              href={link.href}
              className={cn(
                'rounded-full px-4 py-1.5 text-sm font-semibold transition-colors',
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
