'use client';

import Link from 'next/link';
import { Accordion, Typography } from '@heroui/react';

export type FaqCopyItem = { question: string; answer: string; linkLabel: string; linkHref: string };

export default function FaqList({ items }: { items: FaqCopyItem[] }) {
  return (
    <Accordion>
      {items.map((item, index) => (
        <Accordion.Item key={`${index}-${item.question}`} id={`faq-${index}`}>
          <Accordion.Heading>
            <Accordion.Trigger className="px-0 py-5 font-normal tracking-tight hover:bg-transparent data-[hovered=true]:bg-transparent">
              <Typography type="body" className="font-normal tracking-tight">
                {item.question}
              </Typography>
              <Accordion.Indicator />
            </Accordion.Trigger>
          </Accordion.Heading>
          <Accordion.Panel>
            <Accordion.Body className="max-w-xl px-0 pb-5">
              <Typography type="body-sm" color="muted" className="whitespace-pre-line">
                {item.answer}
                {item.linkLabel && item.linkHref ? (
                  <>
                    {' '}
                    <Link href={item.linkHref} className="text-brand hover:opacity-80">
                      {item.linkLabel}
                    </Link>
                  </>
                ) : null}
              </Typography>
            </Accordion.Body>
          </Accordion.Panel>
        </Accordion.Item>
      ))}
    </Accordion>
  );
}
