import { expect, type APIResponse, type Page, type TestInfo } from '@playwright/test';

interface RecipeAndMenu {
  recipe: string;
  recipeId: string;
  menuId: string;
  create: (path: string, data: object) => Promise<string>;
  deleteResource: (path: string) => Promise<APIResponse>;
}

// Makes a recipe and a one-day menu for a test, and deletes both afterwards. Both
// browsers share a household, so each one plans its own day.
export const withRecipeAndMenu = async (
  { page, baseURL }: { page: Page; baseURL: string | undefined },
  { project }: TestInfo,
  { name, days }: { name: string; days: Record<string, string> },
  run: (made: RecipeAndMenu) => Promise<void>,
): Promise<void> => {
  const day = days[project.name];
  if (day === undefined) {
    throw new Error(`No day for the project ${project.name}`);
  }
  const recipe = `${name} ${project.name}`;
  const headers = { Origin: baseURL ?? '' };
  const create = async (path: string, data: object): Promise<string> => {
    const response = await page.request.post(path, { data, headers });
    expect(response.status()).toBe(201);
    const { id }: { id: string } = await response.json();
    return id;
  };
  const deleteResource = (path: string): Promise<APIResponse> =>
    page.request.delete(path, { data: {}, headers });
  const products: Array<{ id: string }> = await (await page.request.get('/api/products')).json();
  const recipeId = await create('/api/recipes', {
    name: recipe,
    portions: 2,
    sourceUrl: '',
    note: '',
    ingredients: [{ productId: products[0]?.id, quantity: null }],
  });
  const menuId = await create('/api/menus', { startDate: day, endDate: day });
  try {
    await run({ recipe, recipeId, menuId, create, deleteResource });
  } finally {
    await deleteResource(`/api/menus/${menuId}`);
    await deleteResource(`/api/recipes/${recipeId}`);
  }
};
