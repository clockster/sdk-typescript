import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { test } from 'node:test';

import { DEFAULT_USER_AGENT } from '../src/version.ts';

// The sources import each other by the `.js` name they are published under; Node runs the `.ts`.
registerHooks({
  resolve(specifier, context, next) {
    try {
      return next(specifier, context);
    } catch (error) {
      if (!specifier.startsWith('.') || !specifier.endsWith('.js')) {
        throw error;
      }

      return next(`${specifier.slice(0, -3)}.ts`, context);
    }
  },
});

const { Clockster } = await import('../src/index.ts');

/** The User-Agent a client sends, given what the integration named itself. */
async function sentUserAgent(integrator?: string): Promise<string | null> {
  let sent: string | null = null;

  const fetch: typeof globalThis.fetch = async (input, init) => {
    sent = new Request(input, init).headers.get('user-agent');

    return Response.json({ data: { id: 1 } });
  };

  await new Clockster({ token: 'key', userAgent: integrator, fetch }).me({ throwOnError: true });

  return sent;
}

test('a request names the integration ahead of this sdk', async () => {
  assert.equal(await sentUserAgent(' acme-hr/1.4 '), `acme-hr/1.4 ${DEFAULT_USER_AGENT}`);
});

test('a request names this sdk alone when the integration names nothing', async () => {
  for (const integrator of [undefined, '', '  ']) {
    assert.equal(await sentUserAgent(integrator), DEFAULT_USER_AGENT, JSON.stringify(integrator));
  }
});

test('sends and reads back an event name this version does not know', async () => {
  const later: string = 'shift.created';
  let sent: { events?: unknown } = {};

  const fetch: typeof globalThis.fetch = async (input, init) => {
    sent = await new Request(input, init).json();

    return Response.json({ data: { id: 1, events: sent.events } }, { status: 201 });
  };

  const created = await new Clockster({ token: 'key', fetch }).webhooks.create({
    body: { url: 'https://example.com/hook', events: ['task.created', later], active: true },
    throwOnError: true,
  });

  assert.deepEqual(sent.events, ['task.created', 'shift.created']);
  assert.deepEqual(created.data.data.events, ['task.created', 'shift.created']);
});
