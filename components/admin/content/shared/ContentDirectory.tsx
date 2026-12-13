import type { ReactNode } from 'react';

export function CatalogTitle({
  title,
  detail,
  onOpen,
}: {
  title: string;
  detail?: string;
  /** Omit when the title already sits inside a link. */
  onOpen?: () => void;
}) {
  const body = (
    <>
      <span className="block text-foreground">{title}</span>
      {detail ? <span className="mt-0.5 block truncate text-xs text-muted">{detail}</span> : null}
    </>
  );
  if (!onOpen) return <span className="block max-w-md text-left">{body}</span>;
  return (
    <button type="button" onClick={onOpen} className="max-w-md text-left transition-opacity hover:opacity-70">
      {body}
    </button>
  );
}

export function CatalogBar({ search, action }: { search: ReactNode; action?: ReactNode }) {
  return (
    <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center">
      <div className="min-w-0 flex-1">{search}</div>
      {action}
    </div>
  );
}

export function ContentDirectory({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={['content-directory', className].filter(Boolean).join(' ')}>
      <style>{`
        .content-directory .table-root { background: transparent; padding: 0; }
        .content-directory .table__header,
        .content-directory .table__column,
        .content-directory .table__footer { background: transparent; }
        .content-directory .table__column::after { display: none; }
      `}</style>
      {children}
    </div>
  );
}
