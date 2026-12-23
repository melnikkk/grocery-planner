import type { Express } from 'express';

export interface DiscoveredRoute {
  method: string;
  path: string;
}

interface RouterLayer {
  rawPath: string;
  slash: boolean;
  route?: { path: unknown; methods: Record<string, boolean> };
  handle: { stack?: Array<RouterLayer> };
}

const isRouterLayerList = (value: unknown): value is Array<RouterLayer> => Array.isArray(value);

const stackOf = (router: unknown): Array<RouterLayer> => {
  if (
    (typeof router === 'object' || typeof router === 'function') &&
    router !== null &&
    'stack' in router
  ) {
    if (isRouterLayerList(router.stack)) {
      return router.stack;
    }
  }
  throw new Error('Express router has no stack');
};

const walk = (layers: Array<RouterLayer>, prefix: string, found: Array<DiscoveredRoute>): void => {
  for (const layer of layers) {
    if (layer.route !== undefined) {
      if (typeof layer.route.path !== 'string') {
        throw new Error('Route discovery only supports string paths');
      }
      for (const method of Object.keys(layer.route.methods)) {
        found.push({ method: method.toUpperCase(), path: prefix + layer.route.path });
      }
    } else if (isRouterLayerList(layer.handle.stack)) {
      walk(layer.handle.stack, prefix + (layer.slash ? '' : layer.rawPath), found);
    }
  }
};

export const discoverRoutes = (app: Express): Array<DiscoveredRoute> => {
  const found: Array<DiscoveredRoute> = [];
  walk(stackOf(app.router), '', found);
  return found;
};
