'use client';

import type { LearningModule } from '@/lib/modules';
import { ModuleWizardModal } from './ModuleWizardModal';

export function EditModuleModal({
  isOpen,
  module,
  onClose,
  onSaved,
}: {
  isOpen: boolean;
  module: LearningModule | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  return (
    <ModuleWizardModal
      mode="edit"
      isOpen={isOpen}
      module={module}
      onClose={onClose}
      onFinish={() => {
        onSaved();
        onClose();
      }}
    />
  );
}
