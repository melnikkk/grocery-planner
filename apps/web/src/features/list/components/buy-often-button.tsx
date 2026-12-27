import { useState } from 'react';
import { DialogTrigger } from '@/shared/ui/dialog-trigger';
import { BuyOftenDialog, type BuyOftenDialogProps } from './buy-often-dialog';

export const BuyOftenButton = (props: Omit<BuyOftenDialogProps, 'onClose'>) => {
  const [open, setOpen] = useState(false);

  return (
    <>
      <DialogTrigger
        variant="outline"
        onClick={() => {
          setOpen(true);
        }}
      >
        Buy often
      </DialogTrigger>
      {open && (
        <BuyOftenDialog
          {...props}
          onClose={() => {
            setOpen(false);
          }}
        />
      )}
    </>
  );
};
