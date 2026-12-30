import type { Member } from '@grocery-planner/shared';

interface MemberSummaryProps {
  member: Member;
  isYou: boolean;
}

export const MemberSummary = ({ member, isYou }: MemberSummaryProps) => (
  <>
    <span className="block font-medium">
      {member.displayName}
      {isYou && ' (you)'}
    </span>
    {member.displayName !== member.email && (
      <span className="block text-sm text-muted-foreground">{member.email}</span>
    )}
  </>
);
