import { BadRequestException } from '@nestjs/common';
import * as path from 'path';

interface AllowedType {
  extensions: string[];
  storedExtension: string;
  magic: number[];
}

const ALLOWED_TYPES: Record<string, AllowedType> = {
  'application/pdf': { extensions: ['.pdf'], storedExtension: '.pdf', magic: [0x25, 0x50, 0x44, 0x46] },
  'image/jpeg': { extensions: ['.jpg', '.jpeg'], storedExtension: '.jpg', magic: [0xff, 0xd8, 0xff] },
  'image/png': { extensions: ['.png'], storedExtension: '.png', magic: [0x89, 0x50, 0x4e, 0x47] },
};

const INVALID_TYPE_MESSAGE = 'Invalid file type. Only PDF, JPG, JPEG and PNG files are allowed.';

function findAllowedType(file: Express.Multer.File): AllowedType | undefined {
  if (!Object.prototype.hasOwnProperty.call(ALLOWED_TYPES, file.mimetype)) return undefined;
  const type = ALLOWED_TYPES[file.mimetype];
  return type.extensions.includes(path.extname(file.originalname).toLowerCase()) ? type : undefined;
}

/** Multer fileFilter: checks the declared MIME type and the file extension. */
export function documentFileFilter(
  _req: unknown,
  file: Express.Multer.File,
  callback: (error: Error | null, acceptFile: boolean) => void,
) {
  if (!findAllowedType(file)) return callback(new BadRequestException(INVALID_TYPE_MESSAGE), false);
  callback(null, true);
}

/**
 * Checks the magic bytes of an in-memory file (the buffer is not available inside fileFilter).
 * Returns the extension to use when storing the file.
 */
export function validateFileContent(file: Express.Multer.File): string {
  const type = findAllowedType(file);
  if (!type) throw new BadRequestException(INVALID_TYPE_MESSAGE);
  if (!type.magic.every((byte, index) => file.buffer[index] === byte)) {
    throw new BadRequestException('File content does not match its type. Only real PDF, JPG, JPEG and PNG files are allowed.');
  }
  return type.storedExtension;
}
