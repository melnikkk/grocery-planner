import { useState } from 'react';
import { useSession } from '@/auth/session-context';
import { AddMemberForm } from './add-member-form';
import { MemberList } from './member-list';

export const MembersSection = () => {
  const { me } = useSession();
  const [announcement, setAnnouncement] = useState('');

  return (
    <section className="space-y-4">
      <MemberList
        me={me}
        onRemoved={(member) => {
          setAnnouncement(`${member.displayName} was removed`);
        }}
      />
      <AddMemberForm
        onAdded={(member) => {
          setAnnouncement(`${member.displayName} was added`);
        }}
      />
      <output className="sr-only">{announcement}</output>
    </section>
  );
};
