'use client';

import { createContext, useContext, useState } from 'react';
import { Typography } from '@heroui/react';
import Modal from '@/components/ui/Modal';
import PricingPlans from '@/components/billing/PricingPlans';

const PricingModalContext = createContext<(() => void) | null>(null);

export function usePricingModal() {
  return useContext(PricingModalContext);
}

export function PricingModalProvider({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState(false);

  return (
    <PricingModalContext.Provider value={() => setOpen(true)}>
      {children}
      <Modal
        isOpen={open}
        onClose={() => setOpen(false)}
        title="Explore plans"
        size="lg"
        className="w-[min(76rem,calc(100vw-2rem))]! max-w-none!"
      >
        <div className="flex max-h-[min(78vh,48rem)] flex-col gap-6 overflow-y-auto">
          <Typography type="body-sm" color="muted" className="max-w-xl">
            Start free with Foundation. Add one module, or open all of them with one payment.
          </Typography>
          <PricingPlans layout="modal" onLeave={() => setOpen(false)} />
        </div>
      </Modal>
    </PricingModalContext.Provider>
  );
}
