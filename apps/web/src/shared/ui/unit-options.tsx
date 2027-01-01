import { units, type Unit } from '@grocery-planner/shared';

interface UnitOptionsProps {
  offered?: ReadonlyArray<Unit>;
}

export const UnitOptions = ({ offered = units }: UnitOptionsProps) =>
  offered.map((unit) => (
    <option key={unit} value={unit}>
      {unit}
    </option>
  ));
