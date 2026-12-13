'use client';

import { useState } from 'react';
import { Typography } from '@heroui/react';
import { HugeiconsIcon } from '@hugeicons/react';
import { ArrowDown01Icon, Undo02Icon } from '@hugeicons/core-free-icons';
import { fieldClass } from '@/components/admin/platform/PlatformUi';
import type {
  ContentItem,
  ContentValue,
  Field,
  ItemsField,
  StringsField,
  TextField,
} from '@/lib/siteContentSchema';

function TextInput({
  field,
  value,
  onChange,
}: {
  field: TextField;
  value: string;
  onChange: (value: string) => void;
}) {
  if (field.kind === 'longtext') {
    const rows = Math.min(10, Math.max(3, Math.ceil(value.length / 80) + (value.split('\n').length - 1)));
    return (
      <textarea
        rows={rows}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className={`${fieldClass} resize-y`}
      />
    );
  }
  return <input type="text" value={value} onChange={(event) => onChange(event.target.value)} className={fieldClass} />;
}

function StringsInput({
  field,
  value,
  onChange,
}: {
  field: StringsField;
  value: string[];
  onChange: (value: string[]) => void;
}) {
  return (
    <div className="flex flex-col gap-2">
      {value.map((entry, index) => (
        <div key={index} className="flex items-start gap-2">
          <span className="w-6 shrink-0 pt-2.5 text-right text-xs tabular-nums text-muted">{index + 1}</span>
          {field.long ? (
            <textarea
              rows={2}
              value={entry}
              onChange={(event) => onChange(value.map((current, at) => (at === index ? event.target.value : current)))}
              className={`${fieldClass} resize-y`}
            />
          ) : (
            <input
              type="text"
              value={entry}
              onChange={(event) => onChange(value.map((current, at) => (at === index ? event.target.value : current)))}
              className={fieldClass}
            />
          )}
        </div>
      ))}
    </div>
  );
}

function defaultFor(field: Field): ContentValue {
  return field.kind === 'text' || field.kind === 'longtext' ? '' : [];
}

function ItemCard({
  field,
  item,
  index,
  onChange,
}: {
  field: ItemsField;
  item: ContentItem;
  index: number;
  onChange: (item: ContentItem) => void;
}) {
  const [open, setOpen] = useState(false);
  const title = typeof item[field.titleKey] === 'string' ? (item[field.titleKey] as string) : '';

  return (
    <div className="rounded-xl bg-default/25">
      <button
        type="button"
        onClick={() => setOpen((current) => !current)}
        aria-expanded={open}
        className="flex w-full min-w-0 items-center gap-3 px-3.5 py-3 text-left"
      >
        <span className="w-5 shrink-0 text-xs tabular-nums text-muted">{index + 1}</span>
        <span className="min-w-0 flex-1 truncate text-sm">{title || field.itemLabel}</span>
        <span className={`shrink-0 text-muted transition-transform ${open ? 'rotate-180' : ''}`}>
          <HugeiconsIcon icon={ArrowDown01Icon} size={16} strokeWidth={1.75} />
        </span>
      </button>
      {open ? (
        <div className="flex flex-col gap-4 px-3.5 pt-1 pb-4">
          {field.fields.map((sub) => (
            <LabeledField
              key={sub.key}
              field={sub}
              value={item[sub.key] ?? defaultFor(sub)}
              onChange={(value) => onChange({ ...item, [sub.key]: value })}
            />
          ))}
        </div>
      ) : null}
    </div>
  );
}

function ItemsInput({
  field,
  value,
  onChange,
}: {
  field: ItemsField;
  value: ContentItem[];
  onChange: (value: ContentItem[]) => void;
}) {
  return (
    <div className="flex flex-col gap-2">
      {value.map((item, index) => (
        <ItemCard
          key={index}
          field={field}
          item={item}
          index={index}
          onChange={(next) => onChange(value.map((current, at) => (at === index ? next : current)))}
        />
      ))}
    </div>
  );
}

/** One input of any kind, without a label. */
export function ValueInput({
  field,
  value,
  onChange,
}: {
  field: Field;
  value: ContentValue;
  onChange: (value: ContentValue) => void;
}) {
  switch (field.kind) {
    case 'text':
    case 'longtext':
      return <TextInput field={field} value={typeof value === 'string' ? value : ''} onChange={onChange} />;
    case 'strings':
      return (
        <StringsInput
          field={field}
          value={Array.isArray(value) ? (value.filter((entry) => typeof entry === 'string') as string[]) : []}
          onChange={onChange}
        />
      );
    case 'items':
      return (
        <ItemsInput
          field={field}
          value={Array.isArray(value) ? (value.filter((entry) => typeof entry === 'object') as ContentItem[]) : []}
          onChange={onChange}
        />
      );
  }
}

/** A field with its label and hint, used inside list entries. */
function LabeledField({
  field,
  value,
  onChange,
}: {
  field: Field;
  value: ContentValue;
  onChange: (value: ContentValue) => void;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-sm">
        {field.label}
        {(field.kind === 'text' || field.kind === 'longtext') && field.optional ? (
          <span className="text-muted"> (optional)</span>
        ) : null}
      </span>
      <ValueInput field={field} value={value} onChange={onChange} />
      {field.hint ? <span className="text-xs text-muted">{field.hint}</span> : null}
    </div>
  );
}

/** A top-level field with a reset-to-default control. */
export function FieldRow({
  field,
  value,
  edited,
  onChange,
  onReset,
}: {
  field: Field;
  value: ContentValue;
  edited: boolean;
  onChange: (value: ContentValue) => void;
  onReset: () => void;
}) {
  const emptyRequired =
    (field.kind === 'text' || field.kind === 'longtext') && !field.optional && typeof value === 'string' && !value.trim();

  return (
    <div className="flex flex-col gap-1.5 py-4">
      <div className="flex items-center justify-between gap-3">
        <span className="flex items-center gap-2 text-sm">
          {field.label}
          {(field.kind === 'text' || field.kind === 'longtext') && field.optional ? (
            <span className="text-xs text-muted">optional</span>
          ) : null}
          {edited ? <span className="size-1.5 rounded-full bg-primary" aria-label="Edited" title="Edited" /> : null}
        </span>
        {edited ? (
          <button
            type="button"
            onClick={onReset}
            className="flex items-center gap-1 text-xs text-muted transition-colors hover:text-foreground"
          >
            <HugeiconsIcon icon={Undo02Icon} size={14} strokeWidth={1.75} />
            Reset to default
          </button>
        ) : null}
      </div>
      <ValueInput field={field} value={value} onChange={onChange} />
      {emptyRequired ? (
        <Typography type="body-xs" color="muted">
          Left empty, this goes back to the default text.
        </Typography>
      ) : field.hint ? (
        <Typography type="body-xs" color="muted">
          {field.hint}
        </Typography>
      ) : null}
    </div>
  );
}
