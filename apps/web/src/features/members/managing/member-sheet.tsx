import type { Member } from '@grocery-planner/shared';
import type { RefObject } from 'react';
import { Dialog } from '@/shared/ui/dialog';
import { DialogTrigger } from '@/shared/ui/dialog-trigger';
import { SheetActions } from '@/shared/ui/sheet-actions';

interface MemberSheetProps {
  member: Member;
  isYou: boolean;
  fallbackFocusRef: RefObject<HTMLElement | null>;
  onRemove: () => void;
  onCancel: () => void;
}

export const MemberSheet = ({
  member,
  isYou,
  fallbackFocusRef,
  onRemove,
  onCancel,
}: MemberSheetProps) => (
  <Dialog
    title={member.displayName}
    placement="bottom"
    busy={false}
    fallbackFocusRef={fallbackFocusRef}
    onCancel={onCancel}
  >
    {member.displayName !== member.email && (
      <p className="break-words text-muted-foreground">{member.email}</p>
    )}
    <SheetActions busy={false} onCancel={onCancel}>
      <DialogTrigger variant="destructiveOutline" onClick={onRemove}>
        {isYou ? 'Leave household' : 'Remove from household'}
      </DialogTrigger>
    </SheetActions>
  </Dialog>
);
