import request from 'supertest';

jest.mock('../config/firebase', () => ({
  firebaseAdminAuth: {
    verifyIdToken: jest.fn(),
    deleteUser: jest.fn(),
  },
}));

jest.mock('../models/User.model', () => ({
  UserModel: {
    findOne: jest.fn(),
    create: jest.fn(),
    find: jest.fn(),
    updateOne: jest.fn(),
  },
}));

jest.mock('../models/Family.model', () => ({
  FamilyModel: {
    findOne: jest.fn(),
    updateOne: jest.fn(),
  },
}));

jest.mock('../models/FamilyMember.model', () => ({
  FamilyMemberModel: {
    findOne: jest.fn(),
    find: jest.fn(),
    exists: jest.fn(),
    countDocuments: jest.fn(),
    updateOne: jest.fn(),
  },
}));

jest.mock('../models/DeviceToken.model', () => ({
  DeviceTokenModel: {
    find: jest.fn(() => ({ lean: jest.fn().mockResolvedValue([]) })),
    findOne: jest.fn(),
    findOneAndUpdate: jest.fn(),
    deleteMany: jest.fn(),
    insertMany: jest.fn(),
  },
}));
jest.mock('../models/Notification.model', () => ({
  NotificationModel: {
    find: jest.fn(() => ({ lean: jest.fn().mockResolvedValue([]) })),
    deleteMany: jest.fn(),
    insertMany: jest.fn(),
  },
}));
jest.mock('../models/NotificationSettings.model', () => ({
  NotificationSettingsModel: {
    findOne: jest.fn(() => ({ lean: jest.fn().mockResolvedValue(null) })),
    deleteOne: jest.fn(),
    insertMany: jest.fn(),
  },
}));

jest.mock('../models/AuditLog.model', () => ({
  AuditLogModel: {
    create: jest.fn(),
  },
}));
jest.mock('../utils/mongoTransaction', () => ({
  runAtomic: jest.fn(async (operation: (session?: undefined) => Promise<unknown>) => operation()),
}));

import { app } from '../app';

const { firebaseAdminAuth } = jest.requireMock('../config/firebase') as {
  firebaseAdminAuth: { verifyIdToken: jest.Mock; deleteUser: jest.Mock };
};
const { UserModel } = jest.requireMock('../models/User.model') as {
  UserModel: {
    findOne: jest.Mock;
    create: jest.Mock;
    find: jest.Mock;
    updateOne: jest.Mock;
  };
};
const { FamilyModel } = jest.requireMock('../models/Family.model') as {
  FamilyModel: { findOne: jest.Mock; updateOne: jest.Mock };
};
const { FamilyMemberModel } = jest.requireMock('../models/FamilyMember.model') as {
  FamilyMemberModel: {
    findOne: jest.Mock;
    find: jest.Mock;
    exists: jest.Mock;
    countDocuments: jest.Mock;
  };
};
const { AuditLogModel } = jest.requireMock('../models/AuditLog.model') as {
  AuditLogModel: { create: jest.Mock };
};
const { DeviceTokenModel } = jest.requireMock('../models/DeviceToken.model') as {
  DeviceTokenModel: Record<string, jest.Mock>;
};
const { NotificationModel } = jest.requireMock('../models/Notification.model') as {
  NotificationModel: Record<string, jest.Mock>;
};
const { NotificationSettingsModel } = jest.requireMock('../models/NotificationSettings.model') as {
  NotificationSettingsModel: Record<string, jest.Mock>;
};

const userA = {
  _id: 'aaaaaaaaaaaaaaaaaaaaaaaa',
  firebaseUid: 'firebase-user-a',
  displayName: 'Member A',
  email: 'a@example.com',
  language: 'en',
  isActive: true,
};
const familyA = {
  _id: '111111111111111111111111',
  name: 'Family A',
  inviteCode: 'ABCDEFG2',
  currency: 'INR',
  isDeleted: false,
};
const membershipA = {
  _id: '222222222222222222222222',
  userId: userA._id,
  familyId: familyA._id,
  role: 'admin',
  status: 'active',
  joinedAt: new Date('2026-01-01T00:00:00.000Z'),
};

function withAuth(path: string) {
  return request(app).get(path).set('Authorization', 'Bearer test-firebase-token');
}

function postWithAuth(path: string, body: object) {
  return request(app)
    .post(path)
    .set('Authorization', 'Bearer test-firebase-token')
    .send(body);
}

beforeEach(() => {
  firebaseAdminAuth.verifyIdToken.mockResolvedValue({
    uid: userA.firebaseUid,
    email: userA.email,
    name: userA.displayName,
  });
  UserModel.findOne.mockResolvedValue(userA);
  FamilyModel.findOne.mockResolvedValue(familyA);
});

describe('Phase 2 auth and family endpoints', () => {
  it('rejects unverified password tokens with EMAIL_NOT_VERIFIED', async () => {
    firebaseAdminAuth.verifyIdToken.mockResolvedValue({
      uid: userA.firebaseUid,
      email: userA.email,
      email_verified: false,
      firebase: { sign_in_provider: 'password' },
    });
    const response = await withAuth('/api/v1/users/me');
    expect(response.status).toBe(403);
    expect(response.body.code).toBe('EMAIL_NOT_VERIFIED');
    expect(UserModel.findOne).not.toHaveBeenCalled();
  });

  it('accepts verified password tokens and Google tokens', async () => {
    firebaseAdminAuth.verifyIdToken
      .mockResolvedValueOnce({
        uid: userA.firebaseUid,
        email: userA.email,
        email_verified: true,
        firebase: { sign_in_provider: 'password' },
      })
      .mockResolvedValueOnce({
        uid: userA.firebaseUid,
        email: userA.email,
        email_verified: true,
        firebase: { sign_in_provider: 'google.com' },
      });
    const verified = await withAuth('/api/v1/users/me');
    const google = await withAuth('/api/v1/users/me');
    expect(verified.status).toBe(200);
    expect(google.status).toBe(200);
  });

  it('rejects unverified password tokens on register-profile before creating a user', async () => {
    firebaseAdminAuth.verifyIdToken.mockResolvedValue({
      uid: userA.firebaseUid,
      email: userA.email,
      email_verified: false,
      firebase: { sign_in_provider: 'password' },
    });
    const response = await request(app)
      .post('/api/v1/auth/register-profile')
      .set('Authorization', 'Bearer test-firebase-token')
      .send({ name: 'Member A', email: userA.email, language: 'en' });
    expect(response.status).toBe(403);
    expect(response.body.code).toBe('EMAIL_NOT_VERIFIED');
    expect(UserModel.create).not.toHaveBeenCalled();
  });

  it('requires auth and validates device registration payloads', async () => {
    FamilyMemberModel.findOne.mockResolvedValue(membershipA);
    const unauthenticated = await request(app)
      .post('/api/v1/notifications/devices')
      .send({ token: 'fcm-token', platform: 'android' });
    const invalid = await postWithAuth('/api/v1/notifications/devices', {
      token: '',
      platform: 'android',
    });

    expect(unauthenticated.status).toBe(401);
    expect(invalid.status).toBe(400);
  });

  it('upserts a device token for the authenticated user', async () => {
    const { DeviceTokenModel } = jest.requireMock('../models/DeviceToken.model') as {
      DeviceTokenModel: { findOne: jest.Mock; findOneAndUpdate: jest.Mock };
    };
    FamilyMemberModel.findOne.mockResolvedValue(membershipA);
    DeviceTokenModel.findOne.mockResolvedValue(null);
    DeviceTokenModel.findOneAndUpdate.mockResolvedValue({
      _id: { toString: () => '333333333333333333333333' },
      platform: 'android',
    });

    const response = await postWithAuth('/api/v1/notifications/devices', {
      token: 'fcm-token',
      platform: 'android',
    });

    expect(response.status).toBe(200);
    expect(DeviceTokenModel.findOneAndUpdate).toHaveBeenCalledWith(
      { userId: userA._id, token: 'fcm-token' },
      { $set: { platform: 'android' } },
      expect.objectContaining({ upsert: true }),
    );
  });
  it('serves public account-deletion and privacy information pages', async () => {
    const deletion = await request(app).get('/account-deletion');
    const privacy = await request(app).get('/privacy');

    expect(deletion.status).toBe(200);
    expect(deletion.headers['content-type']).toContain('text/html');
    expect(deletion.text).toContain('Delete your Spendoc account');
    expect(privacy.status).toBe(200);
    expect(privacy.headers['content-type']).toContain('text/html');
    expect(privacy.text).toContain('Spendoc privacy policy');
  });

  it('creates a MongoDB user from a verified Firebase token when no profile exists', async () => {
    UserModel.findOne.mockResolvedValueOnce(null);
    UserModel.create.mockResolvedValue(userA);
    FamilyMemberModel.findOne.mockResolvedValue(null);

    const response = await withAuth('/api/v1/users/me');

    expect(response.status).toBe(200);
    expect(UserModel.create).toHaveBeenCalledWith({
      firebaseUid: userA.firebaseUid,
      displayName: userA.displayName,
      email: userA.email,
      language: 'en',
      isActive: true,
    });
  });

  it('returns an existing profile when profile registration is repeated', async () => {
    UserModel.findOne.mockResolvedValue(userA);

    const response = await request(app)
      .post('/api/v1/auth/register-profile')
      .set('Authorization', 'Bearer test-firebase-token')
      .send({ name: 'Updated name', email: userA.email, language: 'en' });

    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.data.name).toBe('Member A');
    expect(UserModel.create).not.toHaveBeenCalled();
  });

  it('only returns the signed-in user’s active family members', async () => {
    FamilyMemberModel.findOne.mockResolvedValue(membershipA);
    FamilyMemberModel.find.mockResolvedValue([membershipA]);
    UserModel.find.mockResolvedValue([userA]);

    const response = await withAuth('/api/v1/families/me');

    expect(response.status).toBe(200);
    expect(response.body.data.family.id).toBe(familyA._id);
    expect(response.body.data.members).toHaveLength(1);
    expect(response.body.data.members[0].name).toBe('Member A');
    expect(FamilyMemberModel.find).toHaveBeenCalledWith({
      familyId: familyA._id,
      status: 'active',
    });

    const attemptedOtherFamily = await withAuth(
      `/api/v1/families/me?familyId=333333333333333333333333`,
    );
    expect(attemptedOtherFamily.status).toBe(400);
  });

  it('rejects an invalid family invite code', async () => {
    FamilyMemberModel.exists.mockResolvedValue(false);
    FamilyModel.findOne.mockResolvedValue(null);

    const response = await request(app)
      .post('/api/v1/families/join')
      .set('Authorization', 'Bearer test-firebase-token')
      .send({ inviteCode: 'ABCDEFG2' });

    expect(response.status).toBe(404);
    expect(response.body.success).toBe(false);
    expect(FamilyMemberModel.findOne).not.toHaveBeenCalled();
  });

  it('prevents the last admin from leaving while other family members remain', async () => {
    FamilyMemberModel.findOne.mockResolvedValue(membershipA);
    FamilyMemberModel.countDocuments.mockResolvedValueOnce(2).mockResolvedValueOnce(1);

    const response = await request(app)
      .post('/api/v1/families/me/leave')
      .set('Authorization', 'Bearer test-firebase-token')
      .send({});

    expect(response.status).toBe(409);
    expect(response.body.message).toBe(
      'Transfer admin access to another family member before leaving.',
    );
    expect(FamilyMemberModel.countDocuments).toHaveBeenNthCalledWith(2, {
      familyId: familyA._id,
      status: 'active',
      role: 'admin',
    });
    expect(AuditLogModel.create).not.toHaveBeenCalled();
  });

  it('deletes Firebase identity and removes device tokens and notifications on account deletion', async () => {
    firebaseAdminAuth.deleteUser.mockResolvedValue(undefined);
    FamilyMemberModel.findOne.mockResolvedValue(membershipA);
    FamilyMemberModel.countDocuments.mockResolvedValue(1);
    DeviceTokenModel.find.mockReturnValue({ lean: jest.fn().mockResolvedValue([]) });
    NotificationModel.find.mockReturnValue({ lean: jest.fn().mockResolvedValue([]) });
    NotificationSettingsModel.findOne.mockReturnValue({ lean: jest.fn().mockResolvedValue(null) });

    const response = await request(app)
      .delete('/api/v1/users/me')
      .set('Authorization', 'Bearer test-firebase-token')
      .send({});

    expect(response.status).toBe(200);
    expect(firebaseAdminAuth.deleteUser).toHaveBeenCalledWith(userA.firebaseUid);
    expect(DeviceTokenModel.deleteMany).toHaveBeenCalledWith({ userId: userA._id }, {});
    expect(NotificationModel.deleteMany).toHaveBeenCalledWith({ userId: userA._id }, {});
    expect(NotificationSettingsModel.deleteOne).toHaveBeenCalledWith({ userId: userA._id }, {});
  });
});
