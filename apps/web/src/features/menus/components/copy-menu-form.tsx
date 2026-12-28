import { menuCopySchema, type Menu, type MenuCopy, type MenuDish } from '@grocery-planner/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { saveFailureMessage } from '@/shared/api/save-failure-message';
import { Button } from '@/shared/ui/button';
import { ErrorMessage } from '@/shared/ui/error-message';
import { Field } from '@/shared/ui/field';
import { Input } from '@/shared/ui/input';

interface CopyMenuFormProps {
  dishes: ReadonlyArray<MenuDish>;
  copy: (input: MenuCopy) => Promise<Menu>;
  onCopied: (menu: Menu) => void;
  onCancel: () => void;
}

export const CopyMenuForm = ({ dishes, copy, onCopied, onCancel }: CopyMenuFormProps) => {
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<MenuCopy>({
    resolver: zodResolver(menuCopySchema),
    defaultValues: { startDate: '' },
  });
  const leftOut = new Set(
    dishes.filter(({ recipe }) => recipe.deleted).map(({ recipe }) => recipe.name),
  );

  const submit = handleSubmit(async (input) => {
    try {
      onCopied(await copy(input));
    } catch (error) {
      setError('root', {
        message: saveFailureMessage(error, { NOT_FOUND: 'Not saved. This menu was deleted.' }),
      });
    }
  });

  return (
    <form noValidate className="space-y-5" onSubmit={(event) => void submit(event)}>
      <Field label="New start date" error={errors.startDate?.message}>
        {(field) => <Input type="date" required {...field} {...register('startDate')} />}
      </Field>
      {leftOut.size > 0 && (
        <output className="block break-words">
          Left out, because the recipe was deleted: {[...leftOut].join(', ')}.
        </output>
      )}
      {errors.root !== undefined && <ErrorMessage>{errors.root.message}</ErrorMessage>}
      <div className="flex gap-3">
        <Button type="submit" disabled={isSubmitting}>
          Copy
        </Button>
        <Button type="button" variant="outline" onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </form>
  );
};
