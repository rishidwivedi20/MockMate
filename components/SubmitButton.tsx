'use client';

import { useFormStatus } from 'react-dom';
import { Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';

export default function SubmitButton({
  children,
  pendingText,
  className,
}: {
  children: React.ReactNode;
  pendingText?: string;
  className?: string;
}) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} className={cn('btn-primary', className)}>
      {pending ? (
        <>
          <Loader2 className="size-4 animate-spin" /> {pendingText ?? 'Working…'}
        </>
      ) : (
        children
      )}
    </button>
  );
}
