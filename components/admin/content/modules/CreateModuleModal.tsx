'use client';

import { ModuleWizardModal } from './ModuleWizardModal';

export function CreateModuleModal({
  isOpen,
  onClose,
  onFinish,
}: {
  isOpen: boolean;
  onClose: () => void;
  onFinish: (moduleId: string) => void;
}) {
  return (
    <ModuleWizardModal mode="create" isOpen={isOpen} onClose={onClose} onFinish={onFinish} />
  );
}
