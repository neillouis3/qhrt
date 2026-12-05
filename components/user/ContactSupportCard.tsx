'use client';

import Link from 'next/link';
import { Card, Typography, buttonVariants } from '@heroui/react';
import { surfaceClass } from '@/components/ui/AppCard';
import AskSupportForm from '@/components/user/AskSupportForm';
import { useSession } from '@/hooks/useSession';

export default function ContactSupportCard() {
  const { session, loading } = useSession();

  if (loading) return null;

  if (!session) {
    return (
      <Card variant="transparent" className={`${surfaceClass} max-w-2xl p-6`}>
        <div className="flex flex-col gap-3">
          <Typography type="body" className="font-medium">
            Ask a person
          </Typography>
          <Typography type="body-sm" color="muted">
            Sign in to send a message directly to the QHRT team and see your past notes.
          </Typography>
          <div className="pt-1">
            <Link href="/login" className={buttonVariants({ size: 'sm', variant: 'primary' })}>
              Sign in to message us
            </Link>
          </div>
        </div>
      </Card>
    );
  }

  return (
    <Card variant="transparent" className={`${surfaceClass} max-w-2xl p-6`}>
      <AskSupportForm />
    </Card>
  );
}
