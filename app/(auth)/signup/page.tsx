import type { Metadata } from 'next';
import { Suspense } from 'react';
import AuthScreen from '@/components/auth/AuthScreen';

export const metadata: Metadata = {
  title: 'Create an account',
  description: 'Create a Living with Deliberate Intention account',
};

export default function SignupPage() {
  return (
    <Suspense fallback={null}>
      <AuthScreen mode="signup" />
    </Suspense>
  );
}
