interface GroupProgressProps {
  taken: number;
  total: number;
}

export const GroupProgress = ({ taken, total }: GroupProgressProps) => (
  <span className="relative text-base font-normal text-primary">
    <span aria-hidden>
      {taken} of {total}
    </span>
    <span className="sr-only">
      {taken} of {total} taken
    </span>
  </span>
);
