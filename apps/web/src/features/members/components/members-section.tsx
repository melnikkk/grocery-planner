import { useRef, useState } from 'react';
import { useSession } from '@/auth/session-context';
import { useAnnouncer } from '@/shared/hooks/use-announcer';
import { AddRow } from '@/shared/ui/add-row';
import { AddMemberDialog } from '../adding/add-member-dialog';
import { MemberList } from '../managing/member-list';

export const MembersSection = () => {
  const { me } = useSession();
  const headingRef = useRef<HTMLHeadingElement>(null);
  const [adding, setAdding] = useState(false);
  const { announce, liveRegion } = useAnnouncer();
  const close = (): void => {
    setAdding(false);
  };

  return (
    <section className="space-y-4">
      <MemberList
        me={me}
        headingRef={headingRef}
        onRemoved={(member) => {
          announce(`${member.displayName} was removed`);
        }}
      />
      <AddRow
        label="Add a person"
        onOpen={() => {
          setAdding(true);
        }}
      />
      {adding && (
        <AddMemberDialog
          fallbackFocusRef={headingRef}
          onAdded={(member) => {
            close();
            announce(`${member.displayName} was added`);
          }}
          onCancel={close}
        />
      )}
      {liveRegion}
    </section>
  );
};
