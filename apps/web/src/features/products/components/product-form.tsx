import { units, type Product, type ProductInput, type Store } from '@grocery-planner/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { ApiClientError } from '@/shared/api/api-client-error';
import { saveFailureMessage } from '@/shared/api/save-failure-message';
import { Button } from '@/shared/ui/button';
import { Field } from '@/shared/ui/field';
import { Input } from '@/shared/ui/input';
import { Select } from '@/shared/ui/select';
import { productFormSchema, type ProductFormValues } from '../product-form-values';

const unitOptions = units.map((unit) => (
  <option key={unit} value={unit}>
    {unit}
  </option>
));

interface ProductFormProps {
  initialValues: ProductFormValues;
  stores: ReadonlyArray<Store>;
  save: (input: ProductInput) => Promise<Product>;
  onSaved: (product: Product) => void;
  onCancel: () => void;
}

export const ProductForm = ({
  initialValues,
  stores,
  save,
  onSaved,
  onCancel,
}: ProductFormProps) => {
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<ProductFormValues, unknown, ProductInput>({
    resolver: zodResolver(productFormSchema),
    defaultValues: initialValues,
  });

  const submit = handleSubmit(async (input) => {
    // The chosen store can be deleted while the form is open. The field then shows "No store".
    const storeExists = stores.some((store) => store.id === input.storeId);
    try {
      onSaved(await save({ ...input, storeId: storeExists ? input.storeId : null }));
    } catch (error) {
      if (error instanceof ApiClientError && error.code === 'PRODUCT_NAME_TAKEN') {
        setError(
          'name',
          { message: 'Another product already has this name.' },
          { shouldFocus: true },
        );
        return;
      }
      setError('root', {
        message: saveFailureMessage(error, {
          STORE_NOT_FOUND: 'Not saved. The store was deleted. Choose another one.',
          NOT_FOUND: 'Not saved. This product was deleted.',
        }),
      });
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
            {unitOptions}
          </Select>
        )}
      </Field>
      <Field label="Usual store (optional)" error={errors.storeId?.message}>
        {(control) => (
          <Select {...control} {...register('storeId')}>
            <option value="">No store</option>
            {stores.map((store) => (
              <option key={store.id} value={store.id}>
                {store.name}
              </option>
            ))}
          </Select>
        )}
      </Field>
      <label className="flex min-h-11 items-center gap-3 font-medium">
        <input type="checkbox" className="size-5 accent-foreground" {...register('buyFresh')} />
        Buy fresh, on small trips nearby
      </label>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Pack size (optional)" error={errors.pack?.amount?.message}>
          {(control) => (
            <Input
              inputMode="decimal"
              autoComplete="off"
              {...control}
              {...register('pack.amount')}
            />
          )}
        </Field>
        <Field label="Pack unit" error={errors.pack?.unit?.message}>
          {(control) => (
            <Select {...control} {...register('pack.unit')}>
              {unitOptions}
            </Select>
          )}
        </Field>
      </div>
      <Field
        label="Brand note (optional)"
        hint="For example “Caputo, blue pack”."
        error={errors.brandNote?.message}
      >
        {(control) => <Input autoComplete="off" {...control} {...register('brandNote')} />}
      </Field>
      {errors.root !== undefined && <p role="alert">{errors.root.message}</p>}
      <div className="flex gap-3">
        <Button type="submit" disabled={isSubmitting}>
          Save
        </Button>
        <Button type="button" variant="outline" disabled={isSubmitting} onClick={onCancel}>
          Cancel
        </Button>
      </div>
    </form>
  );
};
