import type { Product, Recipe, RecipeInput } from '@grocery-planner/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { useRef, useState } from 'react';
import { useFieldArray, useForm } from 'react-hook-form';
import { Button } from '@/shared/ui/button';
import { DialogTrigger } from '@/shared/ui/dialog-trigger';
import { ErrorMessage } from '@/shared/ui/error-message';
import { Field } from '@/shared/ui/field';
import { Input } from '@/shared/ui/input';
import { Textarea } from '@/shared/ui/textarea';
import { recipeFormSchema, type RecipeFormValues } from '../recipe-form-values';
import { showRecipeSaveFailure } from '../recipe-save-failure';
import { AddIngredientDialog } from './add-ingredient-dialog';
import { IngredientRow } from './ingredient-row';

interface RecipeFormProps {
  initialValues: RecipeFormValues;
  save: (input: RecipeInput) => Promise<Recipe>;
  onSaved: (recipe: Recipe) => void;
  onCancel: () => void;
}

export const RecipeForm = ({ initialValues, save, onSaved, onCancel }: RecipeFormProps) => {
  const {
    register,
    control,
    handleSubmit,
    getValues,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<RecipeFormValues, unknown, RecipeInput>({
    resolver: zodResolver(recipeFormSchema),
    defaultValues: initialValues,
  });
  const { fields, append, remove } = useFieldArray({ control, name: 'ingredients' });
  const [adding, setAdding] = useState(false);
  const addButtonRef = useRef<HTMLButtonElement>(null);
  const ingredientsError = errors.ingredients?.root?.message ?? errors.ingredients?.message;

  const submit = handleSubmit(async (input) => {
    try {
      onSaved(await save(input));
    } catch (error) {
      showRecipeSaveFailure(error, getValues, setError);
    }
  });

  const addIngredient = ({ id, name, unit }: Product): void => {
    setAdding(false);
    // Focuses the amount of the new row, after the dialog has closed.
    append({ productId: id, name, quantity: { amount: '', unit } });
  };

  return (
    <>
      <form noValidate className="space-y-5" onSubmit={(event) => void submit(event)}>
        <Field label="Name" error={errors.name?.message}>
          {(field) => <Input autoComplete="off" required {...field} {...register('name')} />}
        </Field>
        <Field label="Portions" error={errors.portions?.message}>
          {(field) => (
            <Input
              inputMode="numeric"
              autoComplete="off"
              required
              {...field}
              {...register('portions')}
            />
          )}
        </Field>
        <section className="space-y-3">
          <h2 className="font-medium">Ingredients</h2>
          <p className="text-sm text-muted-foreground">Leave an amount empty for “to taste”.</p>
          <ul className="divide-y border-y empty:hidden">
            {fields.map((ingredient, index) => (
              <IngredientRow
                key={ingredient.id}
                index={index}
                name={ingredient.name}
                errors={errors}
                register={register}
                onRemove={() => {
                  addButtonRef.current?.focus();
                  remove(index);
                }}
              />
            ))}
          </ul>
          {ingredientsError !== undefined && <ErrorMessage>{ingredientsError}</ErrorMessage>}
          <DialogTrigger
            ref={addButtonRef}
            variant="outline"
            onClick={() => {
              setAdding(true);
            }}
          >
            Add ingredient
          </DialogTrigger>
        </section>
        <Field label="Source link (optional)" error={errors.sourceUrl?.message}>
          {(field) => <Input type="url" autoComplete="off" {...field} {...register('sourceUrl')} />}
        </Field>
        <Field label="Note (optional)" error={errors.note?.message}>
          {(field) => <Textarea {...field} {...register('note')} />}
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
      {adding && (
        <AddIngredientDialog
          addedIds={new Set(fields.map((ingredient) => ingredient.productId))}
          fallbackFocusRef={addButtonRef}
          onPick={addIngredient}
          onCancel={() => {
            setAdding(false);
          }}
        />
      )}
    </>
  );
};
