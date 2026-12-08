'use client';

import { useEffect, useState } from 'react';

/**
 * Debounced search input for admin content tabs.
 * Emits the debounced value via `onSearch` (~300ms after the user stops typing).
 */
export function SearchBox({
  placeholder = 'Search…',
  onSearch,
}: {
  placeholder?: string;
  onSearch: (value: string) => void;
}) {
  const [value, setValue] = useState('');

  useEffect(() => {
    const timer = setTimeout(() => onSearch(value), 300);
    return () => clearTimeout(timer);
  }, [value, onSearch]);

  return (
    <label className="flex h-10 w-full min-w-0 items-center rounded-xl bg-default/40 px-3">
      <span className="sr-only">{placeholder}</span>
      <input
        type="text"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        placeholder={placeholder}
        aria-label={placeholder}
        className="min-w-0 flex-1 bg-transparent text-sm text-foreground outline-none placeholder:text-muted"
      />
    </label>
  );
}
