import type { Store } from '@grocery-planner/shared';
import { Link } from 'react-router';
import { FilterChip } from '@/shared/ui/filter-chip';
import { noStore } from '../use-store-filter';

interface StoreFilterProps {
  stores: ReadonlyArray<Store>;
  chosen: string | null;
}

export const StoreFilter = ({ stores, chosen }: StoreFilterProps) => (
  <div className="space-y-1">
    {stores.length > 0 && (
      <nav aria-label="Store">
        <ul className="flex flex-wrap gap-2">
          <FilterChip label="All" search="" chosen={chosen === null} />
          {stores.map((store) => (
            <FilterChip
              key={store.id}
              label={store.name}
              search={`?store=${store.id}`}
              chosen={chosen === store.id}
            />
          ))}
          <FilterChip label="No store" search={`?store=${noStore}`} chosen={chosen === noStore} />
        </ul>
      </nav>
    )}
    <Link
      to="/products/stores"
      className="inline-flex min-h-11 items-center underline underline-offset-4"
    >
      Edit stores
    </Link>
  </div>
);
