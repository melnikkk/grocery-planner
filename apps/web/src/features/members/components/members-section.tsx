import { useSession } from '@/auth/session-context';
import { useAnnouncer } from '@/shared/hooks/use-announcer';
import { AddMemberForm } from './add-member-form';
import { MemberList } from './member-list';

export const MembersSection = () => {
  const { me } = useSession();
  const { announce, liveRegion } = useAnnouncer();

  return (
    <section className="space-y-4">
      <MemberList
        me={me}
        onRemoved={(member) => {
          announce(`${member.displayName} was removed`);
        }}
      />
      <AddMemberForm
        onAdded={(member) => {
          announce(`${member.displayName} was added`);
        }}
      />
      {liveRegion}
    </section>
  );
};
