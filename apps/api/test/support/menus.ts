import {
  listLineSchema,
  menuDishSchema,
  menuSchema,
  recipeSchema,
  storeSchema,
  type ListLine,
  type ProductLine,
  type Product,
  type Recipe,
  type Store,
} from '@grocery-planner/shared';
import type { Agent } from './household-session';

export type Ingredient = [product: Product, amount?: number, unit?: string];

const ingredientsInput = (ingredients: ReadonlyArray<Ingredient>) =>
  ingredients.map(([product, amount, unit]) => ({
    productId: product.id,
    quantity: amount === undefined ? null : { amount, unit },
  }));

const recipeInput = (name: string, portions: number, ingredients: ReadonlyArray<Ingredient>) => ({
  name,
  portions,
  sourceUrl: null,
  note: null,
  ingredients: ingredientsInput(ingredients),
});

export const addedRecipe = async (
  agent: Agent,
  name: string,
  portions: number,
  ingredients: ReadonlyArray<Ingredient>,
): Promise<Recipe> => {
  const response = await agent.post('/api/recipes').send(recipeInput(name, portions, ingredients));
  return recipeSchema.parse(response.body);
};

export const editRecipe = (
  agent: Agent,
  recipe: Recipe,
  portions: number,
  ingredients: ReadonlyArray<Ingredient>,
): Promise<unknown> =>
  agent
    .put(`/api/recipes/${recipe.id}`)
    .send(recipeInput(recipe.name, portions, ingredients))
    .expect(200);

export const addedStore = async (agent: Agent, name: string): Promise<Store> =>
  storeSchema.parse((await agent.post('/api/stores').send({ name })).body);

export const addedMenuId = async (agent: Agent): Promise<string> => {
  const response = await agent
    .post('/api/menus')
    .send({ startDate: '2098-12-24', endDate: '2098-12-31' });
  return menuSchema.parse(response.body).id;
};

export const addedDishId = async (
  agent: Agent,
  menuId: string,
  recipe: Recipe,
  portions?: number,
): Promise<string> => {
  const response = await agent.post(`/api/menus/${menuId}/dishes`).send({ recipeId: recipe.id });
  const { id } = menuDishSchema.parse(response.body);
  if (portions !== undefined) {
    await agent.patch(`/api/menus/${menuId}/dishes/${id}`).send({ portions }).expect(200);
  }
  return id;
};

export const linesOf = async (agent: Agent, menuId: string): Promise<Array<ListLine>> =>
  listLineSchema.array().parse((await agent.get(`/api/menus/${menuId}/list`)).body);

export const asProductLine = (line: ListLine): ProductLine => {
  if (line.kind !== 'product') {
    throw new Error(`${line.name} is an extra`);
  }
  return line;
};

export const dayIn = (timeZone: string, daysFromToday = 0): string =>
  new Intl.DateTimeFormat('en-CA', { timeZone }).format(
    Date.now() + daysFromToday * 24 * 60 * 60 * 1000,
  );
