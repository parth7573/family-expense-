jest.mock('../config/env', () => ({
  env: {
    CLOUDINARY_CLOUD_NAME: 'test-cloud',
    CLOUDINARY_API_KEY: 'test-key',
    CLOUDINARY_API_SECRET: 'test-secret',
  },
}));

jest.mock('cloudinary', () => ({
  v2: {
    config: jest.fn(),
    uploader: {
      upload_stream: jest.fn(),
      destroy: jest.fn(),
    },
    utils: {
      private_download_url: jest.fn(() => 'https://signed.test/asset'),
    },
  },
}));

import { deleteCloudinaryAsset, getSignedAssetUrl, uploadCloudinaryAsset } from '../config/cloudinary';

interface MockCloudinary {
  v2: {
    uploader: {
      upload_stream: jest.Mock;
      destroy: jest.Mock;
    };
    utils: {
      private_download_url: jest.Mock;
    };
  };
}

const cloudinary = jest.requireMock('cloudinary') as MockCloudinary;
let cloudinaryResult: Record<string, unknown>;

beforeEach(() => {
  jest.clearAllMocks();
  cloudinaryResult = { bytes: 16 };
  cloudinary.v2.uploader.destroy.mockResolvedValue({ result: 'ok' });
  cloudinary.v2.uploader.upload_stream.mockImplementation(
    (_options: unknown, callback: (error: Error | null, result?: unknown) => void) => ({
      end: (buffer: Buffer) =>
        callback(null, { ...cloudinaryResult, bytes: cloudinaryResult.bytes ?? buffer.length }),
    }),
  );
});

describe('Cloudinary asset metadata', () => {
  it('uses the validated PDF format when Cloudinary omits format and signs the raw asset', async () => {
    cloudinaryResult = {
      public_id: 'families/family-a/documents/policy.pdf',
      resource_type: 'raw',
      bytes: 16,
    };

    const asset = await uploadCloudinaryAsset(
      Buffer.from('%PDF-1.7\n'),
      'families/family-a/documents',
      'raw',
      'pdf',
    );

    expect(asset).toEqual({
      publicId: 'families/family-a/documents/policy.pdf',
      resourceType: 'raw',
      format: 'pdf',
      bytes: 16,
    });
    expect(cloudinary.v2.uploader.upload_stream).toHaveBeenCalledWith(
      expect.objectContaining({
        resource_type: 'raw',
        format: 'pdf',
        public_id: expect.stringMatching(/\.pdf$/),
      }),
      expect.any(Function),
    );
    expect(getSignedAssetUrl(asset)).toBe('https://signed.test/asset');
    expect(cloudinary.v2.utils.private_download_url).toHaveBeenCalledWith(
      asset.publicId,
      'pdf',
      expect.objectContaining({ resource_type: 'raw' }),
    );
    await deleteCloudinaryAsset(asset);
    expect(cloudinary.v2.uploader.destroy).toHaveBeenCalledWith(
      asset.publicId,
      expect.objectContaining({ resource_type: 'raw' }),
    );
  });

  it('uses the validated image format when Cloudinary omits format', async () => {
    cloudinaryResult = {
      public_id: 'families/family-a/receipts/receipt',
      resource_type: 'image',
      bytes: 16,
    };

    const asset = await uploadCloudinaryAsset(
      Buffer.from([0xff, 0xd8, 0xff]),
      'families/family-a/receipts',
      'image',
      'jpg',
    );

    expect(asset).toEqual({
      publicId: 'families/family-a/receipts/receipt',
      resourceType: 'image',
      format: 'jpg',
      bytes: 16,
    });
    expect(getSignedAssetUrl(asset)).toBe('https://signed.test/asset');
    expect(cloudinary.v2.utils.private_download_url).toHaveBeenCalledWith(
      asset.publicId,
      'jpg',
      expect.objectContaining({ resource_type: 'image' }),
    );
  });
});
