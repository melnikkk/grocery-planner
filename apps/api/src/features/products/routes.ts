import { Router, type RequestHandler } from 'express';
import { z } from 'zod';
import {
  bulkProductChangeSchema,
  itemSaveSchema,
  oneOffInputSchema,
  productInputSchema,
} from '@grocery-planner/shared';
import { accessOf } from '../../auth/access';
import type { ChangeDependencies } from '../../db/change-household';
import type { Database } from '../../db/client';
import { validate } from '../../platform/http/errors';
import { addAndSaveProduct, saveItemAsProduct } from './save-item';
import { addProduct, changeProducts, deleteProduct, listProducts, updateProduct } from './service';

const idParamsSchema = z.object({ id: z.uuid() });

const listProductsHandler =
  (database: Database): RequestHandler =>
  async (_req, res) => {
    res.json(await listProducts(database, accessOf(res).householdId));
  };

const addProductHandler =
  (dependencies: ChangeDependencies): RequestHandler =>
  async (req, res) => {
    const input = validate(productInputSchema, req.body);
    res.status(201).json(await addProduct(dependencies, accessOf(res).householdId, input));
  };

const updateProductHandler =
  (dependencies: ChangeDependencies): RequestHandler =>
  async (req, res) => {
    const { id } = validate(idParamsSchema, req.params);
    const input = validate(productInputSchema, req.body);
    res.json(await updateProduct(dependencies, accessOf(res).householdId, id, input));
  };

const changeProductsHandler =
  (dependencies: ChangeDependencies): RequestHandler =>
  async (req, res) => {
    const change = validate(bulkProductChangeSchema, req.body);
    await changeProducts(dependencies, accessOf(res).householdId, change);
    res.status(204).end();
  };

const deleteProductHandler =
  (dependencies: ChangeDependencies): RequestHandler =>
  async (req, res) => {
    const { id } = validate(idParamsSchema, req.params);
    await deleteProduct(dependencies, accessOf(res).householdId, id);
    res.status(204).end();
  };

const saveItemHandler =
  (dependencies: ChangeDependencies): RequestHandler =>
  async (req, res) => {
    const { id } = validate(idParamsSchema, req.params);
    const save = validate(itemSaveSchema, req.body);
    res.json(await saveItemAsProduct(dependencies, accessOf(res).householdId, id, save));
  };

const addAndSaveHandler =
  (dependencies: ChangeDependencies): RequestHandler =>
  async (req, res) => {
    const { id } = validate(idParamsSchema, req.params);
    const input = validate(oneOffInputSchema, req.body);
    const line = await addAndSaveProduct(dependencies, accessOf(res).householdId, id, input);
    res.status(201).json(line);
  };

export const productRoutes = (dependencies: ChangeDependencies): Router => {
  const router = Router();
  router.get('/products', listProductsHandler(dependencies.database));
  router.post('/products', addProductHandler(dependencies));
  router.patch('/products/bulk', changeProductsHandler(dependencies));
  router.put('/products/:id', updateProductHandler(dependencies));
  router.delete('/products/:id', deleteProductHandler(dependencies));
  router.post('/list-items/:id/product', saveItemHandler(dependencies));
  router.post('/menus/:id/list/products', addAndSaveHandler(dependencies));
  return router;
};
