import { units } from '@grocery-planner/shared';

export const UnitOptions = () =>
  units.map((unit) => (
    <option key={unit} value={unit}>
      {unit}
    </option>
  ));
