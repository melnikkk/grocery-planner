import { Router, type RequestHandler } from 'express';
import { z } from 'zod';
import { bulkProductChangeSchema, productInputSchema } from '@grocery-planner/shared';
import { accessOf } from '../../auth/access';
import type { ChangeDependencies } from '../../db/change-household';
import type { Database } from '../../db/client';
import { validate } from '../../platform/http/errors';
import { addProduct, changeProducts, deleteProduct, listProducts, updateProduct } from './service';

const productParamsSchema = z.object({ id: z.uuid() });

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
    const { id } = validate(productParamsSchema, req.params);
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
    const { id } = validate(productParamsSchema, req.params);
    await deleteProduct(dependencies, accessOf(res).householdId, id);
    res.status(204).end();
  };

export const productRoutes = (dependencies: ChangeDependencies): Router => {
  const router = Router();
  router.get('/products', listProductsHandler(dependencies.database));
  router.post('/products', addProductHandler(dependencies));
  router.patch('/products/bulk', changeProductsHandler(dependencies));
  router.put('/products/:id', updateProductHandler(dependencies));
  router.delete('/products/:id', deleteProductHandler(dependencies));
  return router;
};
