import type { BulkProductChange, Store } from '@grocery-planner/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { saveFailureMessage } from '@/shared/api/save-failure-message';
import { Button } from '@/shared/ui/button';
import { ErrorMessage } from '@/shared/ui/error-message';
import { Field } from '@/shared/ui/field';
import { Select } from '@/shared/ui/select';

type Change = Omit<BulkProductChange, 'productIds'>;

const switchSchema = z
  .enum(['keep', 'on', 'off'])
  .transform((choice) => (choice === 'keep' ? undefined : choice === 'on'));

const formSchema = z
  .object({
    storeId: z.string().transform((id) => (id === 'keep' ? undefined : id || null)),
    buyFresh: switchSchema,
    buyOften: switchSchema,
  })
  .refine((change) => Object.values(change).some((value) => value !== undefined), {
    path: ['root'],
    error: 'Choose something to change.',
  });

interface BulkChangeFormProps {
  stores: ReadonlyArray<Store>;
  save: (change: Change) => Promise<void>;
  onSaved: () => void;
  onCancel: () => void;
}

export const BulkChangeForm = ({ stores, save, onSaved, onCancel }: BulkChangeFormProps) => {
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<z.input<typeof formSchema>, unknown, Change>({
    resolver: zodResolver(formSchema),
    defaultValues: { storeId: 'keep', buyFresh: 'keep', buyOften: 'keep' },
  });

  const submit = handleSubmit(async (change) => {
    try {
      await save(change);
      onSaved();
    } catch (error) {
      setError('root', {
        message: saveFailureMessage(error, {
          STORE_NOT_FOUND: 'Not saved. The store was deleted. Choose another one.',
          NOT_FOUND: 'Not saved. One of the products was deleted. Try again.',
        }),
      });
    }
  });

  return (
    <form noValidate className="space-y-5" onSubmit={(event) => void submit(event)}>
      <Field label="Usual store" error={errors.storeId?.message}>
        {(control) => (
          <Select {...control} {...register('storeId')}>
            <option value="keep">Keep as it is</option>
            <option value="">No store</option>
            {stores.map((store) => (
              <option key={store.id} value={store.id}>
                {store.name}
              </option>
            ))}
          </Select>
        )}
      </Field>
      <Field label="Buy fresh" error={errors.buyFresh?.message}>
        {(control) => (
          <Select {...control} {...register('buyFresh')}>
            <option value="keep">Keep as it is</option>
            <option value="on">Yes, on small trips nearby</option>
            <option value="off">No</option>
          </Select>
        )}
      </Field>
      <Field label="Buy often" error={errors.buyOften?.message}>
        {(control) => (
          <Select {...control} {...register('buyOften')}>
            <option value="keep">Keep as it is</option>
            <option value="on">Yes, to add again quickly</option>
            <option value="off">No</option>
          </Select>
        )}
      </Field>
      {errors.root !== undefined && <ErrorMessage>{errors.root.message}</ErrorMessage>}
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
