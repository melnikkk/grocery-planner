import { Minus, Plus } from 'lucide-react';
import { StepButton } from './step-button';

interface PortionsStepperProps {
  portions: number;
  onChange: (portions: number) => void;
}

export const PortionsStepper = ({ portions, onChange }: PortionsStepperProps) => (
  <fieldset className="min-w-0">
    <legend className="mb-2 font-medium">Portions</legend>
    <div className="flex items-center gap-3">
      <StepButton label="Fewer portions" icon={Minus} next={portions - 1} onChange={onChange} />
      <output className="min-w-12 text-center text-lg font-semibold">{portions}</output>
      <StepButton label="More portions" icon={Plus} next={portions + 1} onChange={onChange} />
    </div>
  </fieldset>
);
