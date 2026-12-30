import type { Product, ProductInput } from '@grocery-planner/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { Button } from '@/shared/ui/button';
import { ErrorMessage } from '@/shared/ui/error-message';
import { Field } from '@/shared/ui/field';
import { Input } from '@/shared/ui/input';
import { Select } from '@/shared/ui/select';
import { UnitOptions } from '@/shared/ui/unit-options';
import { emptyProduct, productFormSchema, type ProductFormValues } from '../product-form-values';
import { showProductSaveFailure } from '../product-save-failure';

interface QuickProductFormProps {
  initialName: string;
  save: (input: ProductInput) => Promise<Product>;
  onSaved: (product: Product) => void;
  onCancel: () => void;
}

export const QuickProductForm = ({
  initialName,
  save,
  onSaved,
  onCancel,
}: QuickProductFormProps) => {
  const {
    register,
    handleSubmit,
    setError,
    setFocus,
    formState: { errors, isSubmitting },
  } = useForm<ProductFormValues, unknown, ProductInput>({
    resolver: zodResolver(productFormSchema),
    defaultValues: { ...emptyProduct, name: initialName },
  });

  useEffect(() => {
    setFocus('name');
  }, [setFocus]);

  const submit = handleSubmit(async (input) => {
    try {
      onSaved(await save(input));
    } catch (error) {
      showProductSaveFailure(error, setError);
    }
  });

  return (
    <form noValidate className="space-y-5" onSubmit={(event) => void submit(event)}>
      <Field label="Name" error={errors.name?.message}>
        {(control) => <Input autoComplete="off" required {...control} {...register('name')} />}
      </Field>
      <Field label="Usual unit" error={errors.unit?.message}>
        {(control) => (
          <Select required {...control} {...register('unit')}>
            <UnitOptions />
          </Select>
        )}
      </Field>
      {errors.root !== undefined && <ErrorMessage>{errors.root.message}</ErrorMessage>}
      <div className="flex gap-3">
        <Button type="submit" disabled={isSubmitting}>
          Create
        </Button>
        <Button type="button" variant="outline" disabled={isSubmitting} onClick={onCancel}>
          Back
        </Button>
      </div>
    </form>
  );
};
