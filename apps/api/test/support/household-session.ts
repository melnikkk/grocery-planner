import type { Express } from 'express';
import type request from 'supertest';
import {
  apiErrorSchema,
  demoUser,
  meResponseSchema,
  type MeResponse,
} from '@grocery-planner/shared';
import type { EventBus } from '../../src/platform/event-bus';
import { signInWithPassword } from './auth-flow';

export type Agent = ReturnType<typeof request.agent>;

export const benEmail = 'ben@example.com';
export const cleoEmail = 'cleo@example.com';
export const unknownId = '3f9d7c1e-3c33-4b8b-8f0a-0d1c2b3a4e5f';

export const signInAs = async (app: Express, email: string): Promise<Agent> => {
  const { agent, response } = await signInWithPassword(app, email, demoUser.password);
  if (response.status !== 200) {
    throw new Error(`Could not sign in as ${email}: ${response.status}`);
  }
  return agent;
};

export const loadMe = async (agent: Agent): Promise<MeResponse> =>
  meResponseSchema.parse((await agent.get('/api/me')).body);

export const deleteThrough = (agent: Agent, path: string) =>
  agent.delete(path).set('Content-Type', 'application/json').send();

export const codeOf = (response: { body: unknown }): string =>
  apiErrorSchema.parse(response.body).error.code;

export const changedFrame = (topic: string): string =>
  `event: changed\ndata: {"topic":"${topic}"}\n\n`;

export const watchEvents = async (app: Express, events: EventBus, email: string) => {
  const me = await loadMe(await signInAs(app, email));
  const frames: Array<string> = [];
  const state = { ended: false };
  events.connect(
    { userId: me.user.id, householdId: me.household.id, sessionId: 'watched' },
    {
      write: (frame) => {
        frames.push(frame);
        return true;
      },
      end: () => {
        state.ended = true;
      },
      destroy: () => undefined,
      writableLength: 0,
    },
  );
  return { frames, state };
};
