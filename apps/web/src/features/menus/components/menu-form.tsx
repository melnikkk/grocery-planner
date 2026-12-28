import { menuInputSchema, type Menu, type MenuInput } from '@grocery-planner/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { saveFailureMessage } from '@/shared/api/save-failure-message';
import { Button } from '@/shared/ui/button';
import { ErrorMessage } from '@/shared/ui/error-message';
import { Field } from '@/shared/ui/field';
import { Input } from '@/shared/ui/input';

interface MenuFormProps {
  initialValues: MenuInput;
  save: (input: MenuInput) => Promise<Menu>;
  onSaved: (menu: Menu) => void;
  onCancel: () => void;
}

export const MenuForm = ({ initialValues, save, onSaved, onCancel }: MenuFormProps) => {
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<MenuInput>({
    resolver: zodResolver(menuInputSchema),
    defaultValues: initialValues,
  });

  const submit = handleSubmit(async (input) => {
    try {
      onSaved(await save(input));
    } catch (error) {
      setError('root', {
        message: saveFailureMessage(error, { NOT_FOUND: 'Not saved. This menu was deleted.' }),
      });
    }
  });

  return (
    <form noValidate className="space-y-5" onSubmit={(event) => void submit(event)}>
      <Field label="Start date" error={errors.startDate?.message}>
        {(field) => <Input type="date" required {...field} {...register('startDate')} />}
      </Field>
      <Field label="End date" error={errors.endDate?.message}>
        {(field) => <Input type="date" required {...field} {...register('endDate')} />}
      </Field>
      {errors.root !== undefined && <ErrorMessage>{errors.root.message}</ErrorMessage>}
      <div className="flex gap-3">
        <Button type="submit" disabled={isSubmitting}>
          Save
        </Button>
        <Button type="button" variant="outline" onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </form>
  );
};
