'use client';

import { useState } from 'react';
import { FiPlus } from 'react-icons/fi';

import { Button, Modal } from '@/shared/ui';

import { LeadCreateForm } from './LeadCreateForm';

export function LeadCreateButton({
  companies,
}: {
  companies: readonly { id: string; name: string }[];
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button leadingIcon={<FiPlus aria-hidden />} onClick={() => setOpen(true)}>
        Новая заявка
      </Button>
      <Modal open={open} onOpenChange={setOpen} title="Новая заявка">
        <LeadCreateForm companies={companies} />
      </Modal>
    </>
  );
}
