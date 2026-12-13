import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: {
    default: 'Living with Deliberate Intention Admin',
    template: '%s | Living with Deliberate Intention Admin',
  },
  description: 'Living with Deliberate Intention admin dashboard',
};

export default function AdminLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return children;
}
