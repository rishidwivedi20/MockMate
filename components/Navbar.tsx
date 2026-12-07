import Link from 'next/link';
import { Show, SignInButton, UserButton } from '@clerk/nextjs';
import { Mic } from 'lucide-react';
import NavLinks from './NavLinks';

export default function Navbar() {
  return (
    <header className="border-b border-line bg-paper/90 backdrop-blur supports-[backdrop-filter]:bg-paper/75 sticky top-0 z-30">
      <nav className="container-page flex h-16 items-center justify-between gap-4">
        <Link href="/" className="flex shrink-0 items-center gap-2">
          <span className="flex size-8 items-center justify-center rounded-lg border-2 border-ink bg-accent">
            <Mic className="size-4" strokeWidth={2.5} />
          </span>
          <span className="font-display text-lg font-bold sm:text-xl">MockMate</span>
        </Link>

        <NavLinks />

        <div className="flex items-center gap-3">
          <Show when="signed-in">
            <Link href="/interviews" className="btn-primary hidden py-2 sm:inline-flex">
              Start practising
            </Link>
            <UserButton />
          </Show>
          <Show when="signed-out">
            <SignInButton mode="modal">
              <button type="button" className="btn-primary py-2">
                Sign in
              </button>
            </SignInButton>
          </Show>
        </div>
      </nav>
      <NavLinks variant="tabs" />
    </header>
  );
}
