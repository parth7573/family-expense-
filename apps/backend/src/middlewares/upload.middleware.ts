import multer from 'multer';
import type { Request, RequestHandler } from 'express';
import { AppError } from '../utils/AppError';
import { uploadCloudinaryAsset, type StoredCloudinaryAsset } from '../config/cloudinary';

const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const MAX_PDF_BYTES = 10 * 1024 * 1024;

const parser = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_UPLOAD_BYTES, files: 1 },
  fileFilter: (_request, file, callback) => {
    if (
      ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'].includes(file.mimetype)
    ) {
      callback(null, true);
      return;
    }
    callback(new AppError('Choose a JPEG, PNG, WebP image, or PDF file.', 400));
  },
}).single('file');

export const receiveUpload: RequestHandler = (request, response, next) => {
  parser(request, response, (error: unknown) => {
    if (!error) {
      next();
      return;
    }
    if (error instanceof multer.MulterError) {
      const tooLarge = error.code === 'LIMIT_FILE_SIZE';
      next(
        new AppError(
          tooLarge ? 'Files must be 10 MB or smaller.' : 'The uploaded file is invalid.',
          tooLarge ? 413 : 400,
        ),
      );
      return;
    }
    next(error);
  });
};

export interface VerifiedUpload {
  buffer: Buffer;
  mimeType: string;
  format: string;
  resourceType: 'image' | 'raw';
  size: number;
}

export function uploadMemoryFile(
  file: VerifiedUpload,
  folder: string,
): Promise<StoredCloudinaryAsset> {
  return uploadCloudinaryAsset(file.buffer, folder, file.resourceType, file.format).then(
    (asset) => ({ ...asset, format: file.format }),
  );
}

export function validateDocumentUpload(request: Request): VerifiedUpload {
  const file = request.file;
  if (!file) throw new AppError('Choose a document file to upload.', 400);
  const detected = detectFileType(file.buffer);
  const mimeType = detected === 'pdf' ? 'application/pdf' : `image/${detected}`;
  if (!detected || mimeType !== file.mimetype) {
    throw new AppError('This file does not match a supported image or PDF type.', 400);
  }
  const maxBytes = detected === 'pdf' ? MAX_PDF_BYTES : MAX_IMAGE_BYTES;
  if (file.size > maxBytes) {
    throw new AppError(detected === 'pdf' ? 'PDF files must be 10 MB or smaller.' : 'Images must be 5 MB or smaller.', 413);
  }
  return {
    buffer: file.buffer,
    mimeType,
    format: normalizeFormat(detected),
    resourceType: detected === 'pdf' ? 'raw' : 'image',
    size: file.size,
  };
}

export function validateImageUpload(request: Request): VerifiedUpload {
  const file = request.file;
  if (!file) throw new AppError('Choose a receipt image to upload.', 400);
  const detected = detectFileType(file.buffer);
  if (!detected || detected === 'pdf' || `image/${detected}` !== file.mimetype) {
    throw new AppError('Receipts must be JPEG, PNG, or WebP images.', 400);
  }
  if (file.size > MAX_IMAGE_BYTES) {
    throw new AppError('Images must be 5 MB or smaller.', 413);
  }
  return {
    buffer: file.buffer,
    mimeType: file.mimetype,
    format: normalizeFormat(detected),
    resourceType: 'image',
    size: file.size,
  };
}

function normalizeFormat(format: 'jpeg' | 'png' | 'webp' | 'pdf'): string {
  return format === 'jpeg' ? 'jpg' : format;
}

function detectFileType(buffer: Buffer): 'jpeg' | 'png' | 'webp' | 'pdf' | null {
  if (
    buffer.length >= 3 &&
    buffer[0] === 0xff &&
    buffer[1] === 0xd8 &&
    buffer[2] === 0xff
  ) {
    return 'jpeg';
  }
  if (buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) {
    return 'png';
  }
  if (
    buffer.length >= 12 &&
    buffer.toString('ascii', 0, 4) === 'RIFF' &&
    buffer.toString('ascii', 8, 12) === 'WEBP'
  ) {
    return 'webp';
  }
  if (buffer.subarray(0, 4).toString('ascii') === '%PDF') return 'pdf';
  return null;
}
