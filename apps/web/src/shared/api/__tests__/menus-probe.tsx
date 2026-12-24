import { useQuery } from '@tanstack/react-query';
import { queryKeys } from '../query-keys';

export const MenusProbe = ({ load }: { load: () => Promise<string> }) => {
  useQuery({ queryKey: queryKeys.topic('menus'), queryFn: load });
  return null;
};
