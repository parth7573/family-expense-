import { randomUUID } from 'node:crypto';
import { v2 as cloudinary } from 'cloudinary';
import { env } from './env';

cloudinary.config({
  cloud_name: env.CLOUDINARY_CLOUD_NAME,
  api_key: env.CLOUDINARY_API_KEY,
  api_secret: env.CLOUDINARY_API_SECRET,
  secure: true,
});

export interface StoredCloudinaryAsset {
  publicId: string;
  resourceType: 'image' | 'raw';
  format: string;
  bytes: number;
}

export async function uploadCloudinaryAsset(
  buffer: Buffer,
  folder: string,
  resourceType: 'image' | 'raw',
  format?: string,
): Promise<StoredCloudinaryAsset> {
  const validatedFormat = normalizeFormat(format);
  const rawPublicId =
    resourceType === 'raw' && validatedFormat
      ? `${randomUUID()}.${validatedFormat}`
      : undefined;
  const uploaded = await new Promise<{
    public_id?: string;
    resource_type: string;
    format?: string;
    bytes?: number;
  }>((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder,
        resource_type: resourceType,
        ...(rawPublicId ? { public_id: rawPublicId } : {}),
        ...(resourceType === 'raw' && validatedFormat ? { format: validatedFormat } : {}),
        type: 'authenticated',
        overwrite: false,
        unique_filename: !rawPublicId,
      },
      (error, result) => {
        if (error) {
          reject(error);
          return;
        }
        if (!result) {
          reject(new Error('Cloudinary returned no upload result.'));
          return;
        }
        resolve(result);
      },
    );
    stream.end(buffer);
  });

  if (uploaded.resource_type !== resourceType) {
    throw new Error('Cloudinary returned an unexpected resource type.');
  }
  const storedFormat = validatedFormat ?? normalizeFormat(uploaded.format);
  if (!storedFormat) throw new Error('Cloudinary returned no asset format.');
  const returnedPublicId =
    uploaded.public_id ?? (rawPublicId ? `${folder}/${rawPublicId}` : undefined);
  if (!returnedPublicId) throw new Error('Cloudinary returned no asset public ID.');
  const publicId =
    resourceType === 'raw' && !returnedPublicId.toLowerCase().endsWith(`.${storedFormat}`)
      ? `${returnedPublicId}.${storedFormat}`
      : returnedPublicId;

  return {
    publicId,
    resourceType: uploaded.resource_type,
    format: storedFormat,
    bytes: uploaded.bytes && uploaded.bytes > 0 ? uploaded.bytes : buffer.length,
  };
}

export function getSignedAssetUrl(
  asset: StoredCloudinaryAsset,
  thumbnail = false,
): string {
  const expiresAt = Math.floor(Date.now() / 1000) + 10 * 60;
  return cloudinary.utils.private_download_url(asset.publicId, asset.format, {
    resource_type: asset.resourceType,
    type: 'authenticated',
    expires_at: expiresAt,
    ...(thumbnail && asset.resourceType === 'image'
      ? {
          transformation: [
            { width: 640, height: 480, crop: 'limit', quality: 'auto', fetch_format: 'auto' },
          ],
        }
      : {}),
  });
}

export async function deleteCloudinaryAsset(asset: StoredCloudinaryAsset): Promise<void> {
  const result = await cloudinary.uploader.destroy(asset.publicId, {
    resource_type: asset.resourceType,
    type: 'authenticated',
    invalidate: true,
  });
  if (result.result !== 'ok' && result.result !== 'not found') {
    throw new Error('Cloudinary could not delete the private asset.');
  }
}

function normalizeFormat(format?: string): string | undefined {
  if (!format) return undefined;
  const normalized = format.toLowerCase();
  return normalized === 'jpeg' ? 'jpg' : normalized;
}
