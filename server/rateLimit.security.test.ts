import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import express, { type Request, type Response } from 'express';
import { apiRouter, createAuthLimiter, rateLimitKeyGenerator } from './routes/api.ts';

async function withServer(
  setup: (app: express.Express) => void,
  fn: (baseUrl: string) => Promise<void>
): Promise<void> {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '64kb' }));
  setup(app);

  const server = http.createServer(app);
  await new Promise<void>((resolve) => {
    server.listen(0, '127.0.0.1', () => resolve());
  });

  const address = server.address();
  if (!address || typeof address === 'string') {
    server.close();
    throw new Error('Failed to bind test server port.');
  }

  const baseUrl = `http://127.0.0.1:${address.port}`;
  try {
    await fn(baseUrl);
  } finally {
    await new Promise<void>((resolve, reject) => {
      server.close((err) => (err ? reject(err) : resolve()));
    });
  }
}

describe('Rate Limiting & Proxy Security Verification', () => {
  it('1. Confirms server.ts sets trust proxy = 1 (not false or true)', () => {
    const serverSource = fs.readFileSync(path.resolve(process.cwd(), 'server.ts'), 'utf-8');
    assert.match(serverSource, /app\.set\(\s*['"]trust proxy['"]\s*,\s*1\s*\)/);
    assert.doesNotMatch(serverSource, /app\.set\(\s*['"]trust proxy['"]\s*,\s*true\s*\)/);
  });

  it('2. Resolves req.ip from the rightmost single trusted proxy hop and ignores client-spoofed left X-Forwarded-For entries', async () => {
    await withServer(
      (app) => {
        app.get('/__test-ip', (req: Request, res: Response) => {
          res.json({ ip: req.ip, key: rateLimitKeyGenerator(req) });
        });
      },
      async (baseUrl) => {
        // Single proxy hop
        const singleRes = await fetch(`${baseUrl}/__test-ip`, {
          headers: { 'X-Forwarded-For': '198.51.100.10' },
        });
        assert.equal(singleRes.status, 200);
        const singleBody = (await singleRes.json()) as { ip: string; key: string };
        assert.equal(singleBody.ip, '198.51.100.10');
        assert.equal(singleBody.key, '198.51.100.10');

        // Client injects fake leftmost IP before the 1 trusted proxy appends the real client IP
        const spoofedXffRes = await fetch(`${baseUrl}/__test-ip`, {
          headers: { 'X-Forwarded-For': '1.2.3.4, 198.51.100.10' },
        });
        assert.equal(spoofedXffRes.status, 200);
        const spoofedXffBody = (await spoofedXffRes.json()) as { ip: string; key: string };
        assert.equal(spoofedXffBody.ip, '198.51.100.10');
        assert.equal(spoofedXffBody.key, '198.51.100.10');
      }
    );
  });

  it('3. Blocks IP spoofing via custom Forwarded headers behind reverse proxy (authLimiter enforces 30-request limit)', async () => {
    await withServer(
      (app) => {
        app.use('/api', apiRouter);
      },
      async (baseUrl) => {
        // 30 requests from same real client IP (198.51.100.20) with rotating spoofed Forwarded headers
        for (let i = 1; i <= 30; i += 1) {
          const res = await fetch(`${baseUrl}/api/auth/forgot-password`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'X-Forwarded-For': '198.51.100.20',
              Forwarded: `for=10.0.0.${i};proto=https`,
            },
            body: JSON.stringify({ email: 'student@example.com' }),
          });
          assert.equal(res.status, 200, `Expected 200 on request #${i}`);
          assert.equal(res.headers.get('ratelimit-limit'), '30');
          assert.equal(res.headers.get('x-ratelimit-limit'), null);
        }

        // 31st request with yet another spoofed Forwarded header MUST be rate-limited (429)
        const blockedRes = await fetch(`${baseUrl}/api/auth/forgot-password`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-Forwarded-For': '198.51.100.20',
            Forwarded: 'for="[2001:db8::99]:4711";proto=https',
          },
          body: JSON.stringify({ email: 'student@example.com' }),
        });
        assert.equal(blockedRes.status, 429);
        const blockedBody = (await blockedRes.json()) as { error: string };
        assert.equal(
          blockedBody.error,
          'Too many authentication attempts, please try again later.'
        );

        // Different legitimate client IP is NOT affected
        const otherClientRes = await fetch(`${baseUrl}/api/auth/forgot-password`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-Forwarded-For': '198.51.100.21',
            Forwarded: 'for=198.51.100.21;proto=https',
          },
          body: JSON.stringify({ email: 'other@example.com' }),
        });
        assert.equal(otherClientRes.status, 200);
      }
    );
  });

  it('4. Blocks IP spoofing via custom Forwarded headers on direct connections (no X-Forwarded-For) without ValidationError', async () => {
    const errors: unknown[] = [];
    const originalConsoleError = console.error;
    console.error = (...args: unknown[]) => {
      errors.push(args);
    };

    try {
      await withServer(
        (app) => {
          const isolatedLimiter = createAuthLimiter();
          app.post('/api/auth/test-direct', isolatedLimiter, (_req: Request, res: Response) => {
            res.json({ ok: true });
          });
        },
        async (baseUrl) => {
          for (let i = 1; i <= 30; i += 1) {
            const res = await fetch(`${baseUrl}/api/auth/test-direct`, {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                Forwarded: `for=203.0.113.${i};proto=http`,
              },
              body: JSON.stringify({}),
            });
            assert.equal(res.status, 200, `Expected 200 on direct request #${i}`);
          }

          const blockedRes = await fetch(`${baseUrl}/api/auth/test-direct`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Forwarded: 'for=203.0.113.250;proto=http',
            },
            body: JSON.stringify({}),
          });
          assert.equal(blockedRes.status, 429);
        }
      );
    } finally {
      console.error = originalConsoleError;
    }

    assert.equal(
      errors.length,
      0,
      `Expected no express-rate-limit ValidationErrors, got: ${JSON.stringify(errors)}`
    );
  });

  it('5. Handles IPv4, IPv4-mapped IPv6, IPv6 /56 subnetting, and invalid IP fallback via ipKeyGenerator', async () => {
    // Unit-level verification of rateLimitKeyGenerator
    assert.equal(
      rateLimitKeyGenerator({ ip: '203.0.113.5', headers: { forwarded: 'for=1.1.1.1' } } as unknown as Request),
      '203.0.113.5'
    );
    assert.equal(
      rateLimitKeyGenerator({ ip: '::ffff:203.0.113.5', headers: {} } as unknown as Request),
      '203.0.113.5'
    );
    assert.equal(
      rateLimitKeyGenerator({ ip: '2001:db8:abcd:ef00::1', headers: {} } as unknown as Request),
      '2001:db8:abcd:ef00::/56'
    );
    assert.equal(
      rateLimitKeyGenerator({ ip: '2001:db8:abcd:ef99::2', headers: {} } as unknown as Request),
      '2001:db8:abcd:ef00::/56'
    );
    assert.equal(
      rateLimitKeyGenerator({ ip: 'not-an-ip', headers: {}, socket: {} } as unknown as Request),
      'unknown'
    );

    // End-to-end HTTP verification: IPv6 /56 subnet shares rate-limit bucket, and IPv4-mapped IPv6 shares bucket with IPv4
    await withServer(
      (app) => {
        const isolatedLimiter = createAuthLimiter();
        app.post('/api/auth/test-ip-norm', isolatedLimiter, (_req: Request, res: Response) => {
          res.json({ ok: true });
        });
      },
      async (baseUrl) => {
        // 15 requests from first IPv6 address in /56 + 15 from second IPv6 address in same /56
        for (let i = 0; i < 15; i += 1) {
          const r1 = await fetch(`${baseUrl}/api/auth/test-ip-norm`, {
            method: 'POST',
            headers: { 'X-Forwarded-For': '2001:db8:abcd:ef01::1' },
          });
          assert.equal(r1.status, 200);
          const r2 = await fetch(`${baseUrl}/api/auth/test-ip-norm`, {
            method: 'POST',
            headers: { 'X-Forwarded-For': '2001:db8:abcd:ef7f::99' },
          });
          assert.equal(r2.status, 200);
        }

        // 31st request from another host in the same /56 MUST be blocked
        const blockedV6 = await fetch(`${baseUrl}/api/auth/test-ip-norm`, {
          method: 'POST',
          headers: { 'X-Forwarded-For': '2001:db8:abcd:efaa::42' },
        });
        assert.equal(blockedV6.status, 429);

        // 30 requests via IPv4-mapped IPv6, then 31st via plain IPv4 MUST share bucket and return 429
        for (let i = 0; i < 30; i += 1) {
          const rMapped = await fetch(`${baseUrl}/api/auth/test-ip-norm`, {
            method: 'POST',
            headers: { 'X-Forwarded-For': '::ffff:203.0.113.8' },
          });
          assert.equal(rMapped.status, 200);
        }
        const blockedMapped = await fetch(`${baseUrl}/api/auth/test-ip-norm`, {
          method: 'POST',
          headers: { 'X-Forwarded-For': '203.0.113.8' },
        });
        assert.equal(blockedMapped.status, 429);
      }
    );
  });

  it('6. Preserves existing auth API routes and rate-limiting rules across /register, /login, /forgot-password, and /logout', async () => {
    await withServer(
      (app) => {
        app.use('/api', apiRouter);
      },
      async (baseUrl) => {
        // Test shared authLimiter across /register, /login, and /forgot-password for IP 198.51.100.55
        for (let i = 0; i < 10; i += 1) {
          const r1 = await fetch(`${baseUrl}/api/auth/forgot-password`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'X-Forwarded-For': '198.51.100.55',
            },
            body: JSON.stringify({ email: 'a@example.com' }),
          });
          assert.notEqual(r1.status, 429);

          const r2 = await fetch(`${baseUrl}/api/auth/login`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'X-Forwarded-For': '198.51.100.55',
            },
            body: JSON.stringify({ email: 'a@example.com', password: 'pw' }),
          });
          assert.notEqual(r2.status, 429);

          const r3 = await fetch(`${baseUrl}/api/auth/register`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'X-Forwarded-For': '198.51.100.55',
            },
            body: JSON.stringify({}),
          });
          assert.notEqual(r3.status, 429);
        }

        // 31st request on /login must be rate-limited (429)
        const blockedLogin = await fetch(`${baseUrl}/api/auth/login`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-Forwarded-For': '198.51.100.55',
          },
          body: JSON.stringify({ email: 'a@example.com', password: 'pw' }),
        });
        assert.equal(blockedLogin.status, 429);

        // /logout remains unaffected by authLimiter
        const logoutRes = await fetch(`${baseUrl}/api/auth/logout`, {
          method: 'POST',
          headers: { 'X-Forwarded-For': '198.51.100.55' },
        });
        assert.equal(logoutRes.status, 200);
        const logoutBody = (await logoutRes.json()) as { success: boolean };
        assert.equal(logoutBody.success, true);
      }
    );
  });
});
