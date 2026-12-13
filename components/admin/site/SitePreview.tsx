'use client';

import { useEffect, useRef, useState } from 'react';
import { Typography } from '@heroui/react';
import { sendJson } from '@/components/admin/platform/PlatformUi';
import type { ContentOverrides } from '@/lib/siteContentSchema';

const DEVICES = {
  desktop: { label: 'Desktop', width: 1280 },
  phone: { label: 'Phone', width: 390 },
} as const;

type Device = keyof typeof DEVICES;

/**
 * The real public page in a frame, showing the wording as it is being edited (unsaved too).
 * Edits are sent to the server a moment after typing stops, then the frame reloads.
 */
export default function SitePreview({ path, draft }: { path: string; draft: ContentOverrides }) {
  const [device, setDevice] = useState<Device>('desktop');
  const [ready, setReady] = useState(false);
  const [status, setStatus] = useState<'updating' | 'ready' | 'error'>('updating');
  const [error, setError] = useState<string | null>(null);
  const [box, setBox] = useState({ width: 0, height: 0 });
  const frame = useRef<HTMLIFrameElement>(null);
  const holder = useRef<HTMLDivElement>(null);
  const readyRef = useRef(false);
  const pathRef = useRef(path);
  const payload = JSON.stringify(draft);

  useEffect(() => {
    const node = holder.current;
    if (!node) return;
    const observer = new ResizeObserver(([entry]) => {
      if (entry) setBox({ width: entry.contentRect.width, height: entry.contentRect.height });
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    setStatus('updating');
    const first = !readyRef.current;
    const timer = window.setTimeout(
      () => {
        void sendJson('/api/admin/site-content/preview', 'PUT', { overrides: JSON.parse(payload) })
          .then(() => {
            setError(null);
            setStatus('ready');
            if (!readyRef.current) {
              readyRef.current = true;
              setReady(true);
            } else if (pathRef.current === path) {
              frame.current?.contentWindow?.location.reload();
            }
            pathRef.current = path;
          })
          .catch((err) => {
            setStatus('error');
            setError(err instanceof Error ? err.message : 'Could not update the preview.');
          });
      },
      first ? 0 : 600
    );
    return () => window.clearTimeout(timer);
  }, [payload, path]);

  const designWidth = DEVICES[device].width;
  const scale = box.width > 0 ? Math.min(1, box.width / designWidth) : 1;

  return (
    <div className="flex h-full min-h-0 flex-col gap-3">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-1.5">
          {(Object.keys(DEVICES) as Device[]).map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => setDevice(key)}
              className={`rounded-full px-3 py-1.5 text-xs transition-colors ${
                device === key ? 'bg-foreground text-background' : 'bg-default/40 text-muted hover:text-foreground'
              }`}
            >
              {DEVICES[key].label}
            </button>
          ))}
        </div>
        <Typography type="body-xs" color={status === 'error' ? undefined : 'muted'} className={status === 'error' ? 'text-danger' : ''}>
          {status === 'updating' ? 'Updating…' : status === 'error' ? error : 'Shows your unsaved changes'}
        </Typography>
      </div>

      <div ref={holder} className="relative min-h-0 flex-1 overflow-hidden rounded-2xl border border-border bg-default/20">
        {ready ? (
          <div
            className="absolute top-0 origin-top-left"
            style={{
              width: designWidth,
              height: box.height / scale,
              transform: `scale(${scale})`,
              left: Math.max(0, (box.width - designWidth * scale) / 2),
            }}
          >
            <iframe
              ref={frame}
              key={`${path}-${device}`}
              src={path}
              title="Page preview"
              className="size-full border-0 bg-background"
            />
          </div>
        ) : (
          <div className="grid size-full place-items-center">
            <Typography type="body-sm" color="muted">
              {status === 'error' ? error : 'Loading preview…'}
            </Typography>
          </div>
        )}
      </div>
    </div>
  );
}
