import { Input } from './input';

interface NameSearchFieldProps {
  noun: string;
  search: string;
  onSearchChange: (search: string) => void;
}

export const NameSearchField = ({ noun, search, onSearchChange }: NameSearchFieldProps) => (
  <Input
    type="search"
    autoComplete="off"
    aria-label={`Search ${noun}s`}
    placeholder={`Search ${noun}s`}
    value={search}
    onChange={(event) => {
      onSearchChange(event.target.value);
    }}
  />
);
