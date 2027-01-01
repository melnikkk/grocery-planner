import {
  canHavePackSize,
  packSizeUnits,
  type Product,
  type ProductInput,
  type Store,
} from '@grocery-planner/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm, useWatch } from 'react-hook-form';
import { Button } from '@/shared/ui/button';
import { ErrorMessage } from '@/shared/ui/error-message';
import { Field } from '@/shared/ui/field';
import { Input } from '@/shared/ui/input';
import { Select } from '@/shared/ui/select';
import { UnitOptions } from '@/shared/ui/unit-options';
import { productFormSchema, type ProductFormValues } from '../product-form-values';
import { showProductSaveFailure } from '../product-save-failure';
import { ProductSwitch } from './product-switch';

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
    control: formControl,
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<ProductFormValues, unknown, ProductInput>({
    resolver: zodResolver(productFormSchema),
    defaultValues: initialValues,
  });

  const showsPackSize = canHavePackSize(useWatch({ control: formControl, name: 'unit' }));

  const submit = handleSubmit(async (input) => {
    // The chosen store can be deleted while the form is open. The field then shows "No store".
    const storeExists = stores.some((store) => store.id === input.storeId);
    try {
      onSaved(await save({ ...input, storeId: storeExists ? input.storeId : null }));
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
      <div>
        <ProductSwitch {...register('buyFresh')}>Buy fresh, on small trips nearby</ProductSwitch>
        <ProductSwitch {...register('buyOften')}>Buy often, to add again quickly</ProductSwitch>
      </div>
      {showsPackSize && (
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
                <UnitOptions offered={packSizeUnits} />
              </Select>
            )}
          </Field>
        </div>
      )}
      <Field
        label="Brand note (optional)"
        hint="For example “Caputo, blue pack”."
        error={errors.brandNote?.message}
      >
        {(control) => <Input autoComplete="off" {...control} {...register('brandNote')} />}
      </Field>
      {errors.root !== undefined && <ErrorMessage>{errors.root.message}</ErrorMessage>}
      <div className="flex justify-end gap-3">
        <Button type="button" variant="outline" disabled={isSubmitting} onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" disabled={isSubmitting}>
          Save
        </Button>
      </div>
    </form>
  );
};
