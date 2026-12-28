import { act } from '@testing-library/react';
import { vi } from 'vitest';
import {
  normalGroupOf,
  placedLine,
  type Eater,
  type GroupTarget,
  type LineChange,
  type ListGroup,
  type ListLine,
  type ListedStore,
  type Menu,
  type Product,
  type ProductLine,
} from '@grocery-planner/shared';
import { apiError, json } from './api-responses';
import { menu } from './shopping-list';

export const market: ListedStore = {
  id: '11111111-1111-4111-8111-111111111111',
  name: 'Store A',
  productCount: 0,
};

export const discounter: ListedStore = {
  id: '33333333-3333-4333-8333-333333333333',
  name: 'Store B',
  productCount: 0,
};

const stores = [market, discounter];

export const listPath = `/api/menus/${menu.id}/list`;

export interface Write {
  request: string;
  body: unknown;
}

interface ListServer {
  menu: Menu;
  lines: Array<ListLine>;
  products: Array<Product>;
  eaters: Array<Eater>;
  writes: Array<Write>;
  answerWrite: (write: Write, signal: AbortSignal) => Response | Promise<Response>;
}

export const listServer: ListServer = {
  menu,
  lines: [],
  products: [],
  eaters: [],
  writes: [],
  answerWrite: () => apiError(500, 'INTERNAL_ERROR'),
};

// Answers reads from the lines, and writes as the test says. Writes fail unless it does.
export const serveList = (lines: Array<ListLine>): void => {
  listServer.menu = menu;
  listServer.lines = lines;
  listServer.products = [];
  listServer.eaters = [];
  listServer.writes = [];
  listServer.answerWrite = () => apiError(500, 'INTERNAL_ERROR');
  vi.stubGlobal('fetch', async (path: string, init: RequestInit) => {
    if (init.method !== 'GET') {
      const write = {
        request: `${init.method} ${path}`,
        body: init.body ? JSON.parse(await new Response(init.body).text()) : undefined,
      };
      listServer.writes.push(write);
      return listServer.answerWrite(write, init.signal ?? new AbortController().signal);
    }
    if (path === '/api/products') {
      return json(200, listServer.products);
    }
    if (path === '/api/people') {
      return json(200, listServer.eaters);
    }
    if (path === '/api/stores') {
      return json(200, stores);
    }
    if (path === listPath) {
      return json(200, listServer.lines);
    }
    return path === `/api/menus/${menu.id}` ? json(200, listServer.menu) : json(200, []);
  });
};

export const save = (line: ListLine): Response => {
  listServer.lines = listServer.lines.some(({ id }) => id === line.id)
    ? listServer.lines.map((other) => (other.id === line.id ? line : other))
    : [...listServer.lines, line];
  return json(200, line);
};

const writtenLine = (write: Write): ListLine => {
  const line = listServer.lines.find(({ id }) => write.request.endsWith(id));
  if (line === undefined) {
    throw new Error(`No line for ${write.request}`);
  }
  return line;
};

export const saveStatus = (write: Write): Response => {
  const line = writtenLine(write);
  const { status }: { status: ProductLine['status'] } = Object(write.body);
  if (line.kind === 'product') {
    return save({ ...line, status });
  }
  if (status === 'at_home') {
    throw new Error('An extra cannot be at home');
  }
  return save({ ...line, status });
};

const savedGroup = (target: GroupTarget): ListGroup => {
  if (target.kind !== 'store') {
    return target;
  }
  const store = stores.find(({ id }) => id === target.storeId);
  if (store === undefined) {
    throw new Error(`No store ${target.storeId}`);
  }
  return { kind: 'store', store: { id: store.id, name: store.name } };
};

// Saves a move or a status, whichever was written.
export const saveChange = (write: Write): Response => {
  const change: LineChange = Object(write.body);
  if (!('group' in change)) {
    return saveStatus(write);
  }
  const line = writtenLine(write);
  if (line.status === 'taken') {
    return apiError(409, 'LINE_TAKEN');
  }
  return save({ ...line, ...placedLine(normalGroupOf(line), savedGroup(change.group)) });
};

export const holdWrites = () => {
  const held: Array<{ write: Write; answer: (response: Response) => void }> = [];
  listServer.answerWrite = (write) =>
    new Promise<Response>((answer) => {
      held.push({ write, answer });
    });
  return held;
};

// Makes the 5 second limit of a status change pass when the test says so.
export const controlStatusTimeout = () => {
  const timeout = new AbortController();
  const timeoutOf = AbortSignal.timeout.bind(AbortSignal);
  const requested = vi
    .spyOn(AbortSignal, 'timeout')
    .mockImplementation((ms) => (ms === 5_000 ? timeout.signal : timeoutOf(ms)));
  listServer.answerWrite = (_write, signal) =>
    new Promise<Response>((_answer, reject) => {
      signal.addEventListener('abort', () => reject(new Error('aborted')));
    });
  return {
    expire: () =>
      act(async () => {
        timeout.abort();
      }),
    restore: () => requested.mockRestore(),
  };
};

// React Query tells the components in a later task.
export const settle = (): Promise<void> =>
  act(() => new Promise<void>((resolve) => setTimeout(resolve)));
