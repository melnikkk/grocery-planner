import { vi } from 'vitest';

export interface GoogleIdentity {
  sub: string;
  email: string;
  emailVerified: boolean | string;
  name: string;
  picture?: string;
}

const googleTokenUrl = 'https://oauth2.googleapis.com/token';

const base64Url = (value: unknown): string =>
  Buffer.from(JSON.stringify(value)).toString('base64url');

const idTokenFor = (identity: GoogleIdentity): string => {
  const now = Math.floor(Date.now() / 1000);
  const claims = {
    iss: 'https://accounts.google.com',
    aud: 'stand-in-client-id',
    sub: identity.sub,
    email: identity.email,
    email_verified: identity.emailVerified,
    name: identity.name,
    picture: identity.picture,
    iat: now,
    exp: now + 3_600,
  };
  return `${base64Url({ alg: 'RS256', typ: 'JWT' })}.${base64Url(claims)}.stand-in-signature`;
};

const requestUrl = (input: Parameters<typeof fetch>[0]): string =>
  input instanceof Request ? input.url : String(input);

export interface GoogleStandIn {
  respondWith: (identity: GoogleIdentity) => void;
  tokenRequests: () => number;
  unexpectedCalls: () => Array<string>;
  restore: () => void;
}

export const installGoogleStandIn = (): GoogleStandIn => {
  const realFetch = globalThis.fetch;
  const unexpected: Array<string> = [];
  let identity: GoogleIdentity | undefined;
  let tokenRequests = 0;

  const standInFetch: typeof fetch = (input, init) => {
    const url = requestUrl(input);
    if (url === googleTokenUrl) {
      tokenRequests += 1;
      if (identity === undefined) {
        return Promise.resolve(new Response('{"error":"invalid_grant"}', { status: 400 }));
      }
      return Promise.resolve(
        Response.json({
          access_token: 'stand-in-access-token',
          token_type: 'Bearer',
          expires_in: 3_600,
          scope: 'openid email profile',
          id_token: idTokenFor(identity),
        }),
      );
    }
    if (
      new URL(url).hostname.endsWith('google.com') ||
      new URL(url).hostname.endsWith('googleapis.com')
    ) {
      unexpected.push(url);
      return Promise.reject(new Error('Unexpected call to Google'));
    }
    return realFetch(input, init);
  };

  vi.stubGlobal('fetch', standInFetch);
  return {
    respondWith: (next) => {
      identity = next;
    },
    tokenRequests: () => tokenRequests,
    unexpectedCalls: () => unexpected,
    restore: () => vi.unstubAllGlobals(),
  };
};
