import express from 'express';
import request from 'supertest';
import { authRateLimit } from '../routes/auth.routes';
import {
  createApiRateLimiter,
  apiRateLimitKeyGenerator,
} from '../middlewares/apiRateLimit.middleware';
import { identifyFirebaseTokenIfPresent } from '../middlewares/auth.middleware';
jest.mock('../config/env', () => ({ env: { CORS_ORIGINS: [] } }));
jest.mock('../config/firebase', () => ({
  firebaseAdminAuth: {
    verifyIdToken: jest.fn(async (token: string) => ({ uid: token })),
  },
}));

describe('API rate limits', () => {
  it('does not throttle normal unread-count polling', async () => {
    const app = express();
    app.use(identifyFirebaseTokenIfPresent, createApiRateLimiter());
    app.get('/api/v1/notifications/unread-count', (_request, response) => {
      response.json({ unreadCount: 0 });
    });

    for (let poll = 0; poll < 120; poll += 1) {
      const response = await request(app)
        .get('/api/v1/notifications/unread-count')
        .set('Authorization', 'Bearer polling-user');
      expect(response.status).toBe(200);
    }
  });

  it('applies the general limit independently to each authenticated user', async () => {
    const app = express();
    app.use(identifyFirebaseTokenIfPresent, createApiRateLimiter(2));
    app.get('/api', (_request, response) => response.sendStatus(200));

    const first = (user: string) =>
      request(app).get('/api').set('Authorization', `Bearer ${user}`);

    expect((await first('user-a')).status).toBe(200);
    expect((await first('user-a')).status).toBe(200);
    expect((await first('user-a')).status).toBe(429);
    expect((await first('user-b')).status).toBe(200);
  });

  it('keeps the strict authentication limit', async () => {
    const app = express();
    app.use(authRateLimit, (_request, response) => response.sendStatus(200));
    for (let attempt = 0; attempt < 10; attempt += 1) {
      const response = await request(app).get('/');
      expect(response.status).toBe(200);
    }
    const limited = await request(app).get('/');
    expect(limited.status).toBe(429);
  });

  it('keys requests by authenticated user identity when available', () => {
    const requestWithIdentity = {
      user: { _id: 'database-user' },
      firebaseIdentity: { uid: 'firebase-user' },
      ip: '192.0.2.1',
    } as unknown as Parameters<typeof apiRateLimitKeyGenerator>[0];
    const requestWithTokenOnly = {
      firebaseIdentity: { uid: 'firebase-user' },
      ip: '192.0.2.1',
    } as unknown as Parameters<typeof apiRateLimitKeyGenerator>[0];
    const requestByIp = {
      ip: '192.0.2.1',
      socket: { remoteAddress: '192.0.2.2' },
    } as unknown as Parameters<typeof apiRateLimitKeyGenerator>[0];

    expect(apiRateLimitKeyGenerator(requestWithIdentity)).toBe('user:database-user');
    expect(apiRateLimitKeyGenerator(requestWithTokenOnly)).toBe('user:firebase-user');
    expect(apiRateLimitKeyGenerator(requestByIp)).toBe('ip:192.0.2.1');
  });
});
