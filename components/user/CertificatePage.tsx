'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Typography, buttonVariants } from '@heroui/react';
import { HugeiconsIcon } from '@hugeicons/react';
import { ArrowLeft01Icon, PrinterIcon } from '@hugeicons/core-free-icons';
import AppCard from '@/components/ui/AppCard';
import UserPageShell, { PageHeader } from '@/components/layout/UserPageShell';
import type { ModuleBadge } from '@/lib/moduleBadges';

type CertificateData = {
  earned: boolean;
  slug: string;
  title: string;
  badge: ModuleBadge;
  holderName: string;
  earnedAt: string | null;
  certificateKey: string | null;
  chapters: Array<{ position: number; title: string; completed: boolean }>;
};

function certificateDate(value: string | null) {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return {
    label: date.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' }),
    year: String(date.getFullYear()),
  };
}

function starPath(cx: number, cy: number, radius: number) {
  const points = Array.from({ length: 10 }, (_, index) => {
    const distance = index % 2 === 0 ? radius : radius * 0.42;
    const angle = -Math.PI / 2 + (index * Math.PI) / 5;
    return `${cx + Math.cos(angle) * distance},${cy + Math.sin(angle) * distance}`;
  });
  return `M${points.join('L')}Z`;
}

function CertificateFrame() {
  const corners = [
    'translate(8 8)',
    'translate(289 8) scale(-1 1)',
    'translate(8 202) scale(1 -1)',
    'translate(289 202) scale(-1 -1)',
  ];

  return (
    <svg className="certificate-frame" viewBox="0 0 297 210" aria-hidden>
      <rect x="5.5" y="5.5" width="286" height="199" fill="none" stroke="currentColor" strokeWidth="2.2" />
      <rect x="9.5" y="9.5" width="278" height="191" fill="none" stroke="currentColor" strokeWidth="0.45" />
      <rect x="13" y="13" width="271" height="184" fill="none" stroke="currentColor" strokeWidth="0.7" />
      {corners.map((transform) => (
        <g key={transform} transform={transform} fill="currentColor" stroke="currentColor" strokeLinejoin="round">
          <path d="M2 24C2 10 10 2 24 2" fill="none" strokeWidth="1.15" />
          <path d="M6 28C6 14 14 6 28 6" fill="none" strokeWidth="0.4" />
          <path d="M18 3c1.4 4.2.4 7.4-2 9.6 3.2-.4 6.2.2 8.8 2.4C21.2 12.6 19 8.8 18 3z" stroke="none" />
          <path d="M3 18c4.2 1.4 7.4.4 9.6-2 .4 3.2-.2 6.2-2.4 8.8C12.6 21.2 8.8 19 3 18z" stroke="none" />
          <path d="M11 11c2.2 1.2 3.6 3 4.2 5.2-2.2-.6-4-.6-5.2.6 1.2-2.2 1.2-4 1-5.8z" stroke="none" />
          <circle cx="16.5" cy="16.5" r="0.85" stroke="none" />
        </g>
      ))}
      <g fill="none" stroke="currentColor" strokeWidth="0.55" strokeLinecap="round">
        <path d="M118 16h18" />
        <path d="M161 16h18" />
        <path d="M148.5 12.2l3.3 3.8 3.3-3.8-3.3-3.6z" fill="currentColor" />
        <path d="M136 16c2-2.4 4.2-2.4 6.2 0" />
        <path d="M154.8 16c2-2.4 4.2-2.4 6.2 0" />
        <path d="M118 194h18" />
        <path d="M161 194h18" />
        <path d="M148.5 197.8l3.3-3.8 3.3 3.8-3.3 3.6z" fill="currentColor" />
        <path d="M136 194c2 2.4 4.2 2.4 6.2 0" />
        <path d="M154.8 194c2 2.4 4.2 2.4 6.2 0" />
      </g>
    </svg>
  );
}

function CertificateSeal({ year }: { year: string }) {
  return (
    <svg className="certificate-seal" viewBox="0 0 96 96" aria-hidden>
      <circle cx="48" cy="48" r="45" fill="none" stroke="currentColor" strokeWidth="1.4" />
      <circle cx="48" cy="48" r="40" fill="none" stroke="currentColor" strokeWidth="0.45" />
      {Array.from({ length: 12 }, (_, index) => {
        const angle = (index / 12) * Math.PI * 2 - Math.PI / 2;
        return (
          <path
            key={index}
            d={starPath(48 + Math.cos(angle) * 42.4, 48 + Math.sin(angle) * 42.4, 2.15)}
            fill="currentColor"
          />
        );
      })}
      <circle cx="48" cy="48" r="28" fill="currentColor" />
      <circle cx="48" cy="48" r="24.5" fill="none" stroke="#f4efe6" strokeWidth="0.6" />
      <text x="48" y="44" textAnchor="middle" fill="#f7f3ea" fontSize="6.2" letterSpacing="1.1">
        AWARDED
      </text>
      <text x="48" y="56" textAnchor="middle" fill="#f7f3ea" fontSize="9.5">
        {year}
      </text>
    </svg>
  );
}

export default function CertificatePage({ certificateKey }: { certificateKey: string }) {
  const [data, setData] = useState<CertificateData | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    void fetch(`/api/user/certificates/${encodeURIComponent(certificateKey)}`, { signal: controller.signal })
      .then(async (response) => {
        const body = await response.json().catch(() => ({}));
        if (!response.ok) {
          throw new Error(typeof body.error === 'string' ? body.error : 'Could not load this certificate.');
        }
        setData(body as CertificateData);
      })
      .catch((err) => {
        if (err instanceof Error && err.name === 'AbortError') return;
        setError(err instanceof Error ? err.message : 'Could not load this certificate.');
      });
    return () => controller.abort();
  }, [certificateKey]);

  const earnedOn = certificateDate(data?.earnedAt ?? null);
  const remaining = data?.chapters.filter((chapter) => !chapter.completed).length ?? 0;

  const printButton = data?.earned ? (
    <button
      type="button"
      onClick={() => window.print()}
      className={`${buttonVariants({ size: 'sm', variant: 'primary' })} w-fit`}
    >
      <HugeiconsIcon icon={PrinterIcon} size={16} strokeWidth={1.75} />
      Print certificate
    </button>
  ) : null;

  return (
    <UserPageShell wide="75">
      <div className="certificate-print-hide flex flex-col gap-6">
        <Link
          href="/profile/certificates"
          className="flex w-fit items-center gap-1 text-sm text-muted transition-opacity hover:opacity-60"
        >
          <HugeiconsIcon icon={ArrowLeft01Icon} size={18} strokeWidth={1.5} />
          Certificates
        </Link>
        <PageHeader
          title={data?.title ?? 'Certificate'}
          subtitle={
            data?.earned
              ? `Awarded to ${data.holderName}${earnedOn ? ` on ${earnedOn.label}` : ''}.`
              : 'A record of a finished module.'
          }
          actions={printButton}
        />
        {data?.earned ? (
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted">
            <span>{data.certificateKey}</span>
            <Link href={`/modules/${data.slug}`} className="text-brand hover:opacity-70">
              Open module
            </Link>
          </div>
        ) : null}
      </div>

      {error ? <Typography type="body-sm">{error}</Typography> : null}

      {data && !data.earned ? (
        <AppCard className="flex flex-col items-start gap-3 p-5">
          <Typography type="h4" weight="normal">
            Certificate not ready
          </Typography>
          <Typography type="body-sm" color="muted">
            {remaining > 0
              ? `${remaining} ${remaining === 1 ? 'chapter' : 'chapters'} still to complete in ${data.title}.`
              : `This certificate is ready after every chapter in ${data.title} is complete.`}
          </Typography>
          <Link href={`/modules/${data.slug}`} className={`${buttonVariants({ size: 'sm', variant: 'outline' })} w-fit`}>
            Open module
          </Link>
        </AppCard>
      ) : null}

      {data?.earned ? (
        <article className="certificate-sheet">
          <CertificateFrame />
          <div className="certificate-body">
            <div className="certificate-intro">
              <p className="certificate-kicker">QHRT</p>
              <h1 className="certificate-heading">Certificate of completion</h1>
              <svg className="certificate-divider" viewBox="0 0 220 16" aria-hidden>
                <path d="M4 8h78" />
                <path d="M138 8h78" />
                <path d="M82 8c8-7 14-7 22 0" />
                <path d="M116 8c8-7 14-7 22 0" />
                <path d="M110 3.2l4 4.8 4-4.8-4-4.4z" fill="currentColor" />
                <path d="M96 8c3 2.6 5 2.6 8 0" />
                <path d="M116 8c3 2.6 5 2.6 8 0" />
              </svg>
            </div>
            <div className="certificate-copy">
              <p>This is to certify that</p>
              <p className="certificate-name">{data.holderName}</p>
              <p>
                completed the <strong>{data.title}</strong> module.
              </p>
              <p>A self-paced educational wellness program.</p>
              {data.chapters.length > 0 ? (
                <p className="certificate-chapters">{data.chapters.map((chapter) => chapter.title).join('  ·  ')}</p>
              ) : null}
            </div>
            <div className="certificate-foot">
              <div className="certificate-meta certificate-meta-start">
                <p className="certificate-meta-label">Certificate ID</p>
                <p>{data.certificateKey ?? ''}</p>
              </div>
              <CertificateSeal year={earnedOn?.year ?? ''} />
              <div className="certificate-meta certificate-meta-end">
                <p className="certificate-meta-label">Awarded on</p>
                <p>{earnedOn?.label ?? 'Module complete'}</p>
              </div>
            </div>
          </div>
        </article>
      ) : null}
    </UserPageShell>
  );
}
