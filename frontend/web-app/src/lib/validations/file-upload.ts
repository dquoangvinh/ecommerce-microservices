/**
 * File Upload Validation Utility
 *
 * Security-first file validation using magic bytes (file signatures)
 * instead of trusting file extensions or MIME types.
 *
 * Best practices 2025-2026:
 * - Validate magic bytes, not just extensions
 * - Use whitelist approach
 * - Check for spoofing (extension mismatch)
 * - Validate file size
 * - Always validate server-side as well
 *
 * @see https://en.wikipedia.org/wiki/List_of_file_signatures
 */

// ============================================================================
// Types
// ============================================================================

export type FileCategory =
  | 'image'
  | 'document'
  | 'video'
  | 'audio'
  | 'archive'
  | 'executable'
  | 'unknown';

export type ConfidenceLevel = 'high' | 'medium' | 'low' | 'none';

export interface FileTypeInfo {
  mimeType: string;
  extensions: string[];
  category: FileCategory;
  magicBytes: number[];
  offset?: number; // Byte offset for magic bytes check
}

export interface FileValidationResult {
  isValid: boolean;
  mimeType: string | null;
  detectedType: string | null;
  extension: string | null;
  category: FileCategory;
  confidence: ConfidenceLevel;
  isSpoofed: boolean;
  error?: string;
  magicBytesHex?: string;
}

export interface FileValidationOptions {
  /** Maximum file size in bytes */
  maxSize?: number;
  /** Allowed MIME types (whitelist) */
  allowedTypes?: string[];
  /** Allowed categories */
  allowedCategories?: FileCategory[];
  /** Check if extension matches content */
  checkSpoofing?: boolean;
  /** Custom error messages */
  messages?: {
    fileTooLarge?: string;
    typeNotAllowed?: string;
    categoryNotAllowed?: string;
    spoofedFile?: string;
    invalidFile?: string;
  };
}

// ============================================================================
// Magic Bytes Database
// ============================================================================

/**
 * File signatures (magic bytes) for common file types.
 * These are the first few bytes that identify the real file format.
 */
const FILE_SIGNATURES: FileTypeInfo[] = [
  // Images
  {
    mimeType: 'image/jpeg',
    extensions: ['jpg', 'jpeg'],
    category: 'image',
    magicBytes: [0xff, 0xd8, 0xff],
  },
  {
    mimeType: 'image/png',
    extensions: ['png'],
    category: 'image',
    magicBytes: [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a],
  },
  {
    mimeType: 'image/gif',
    extensions: ['gif'],
    category: 'image',
    magicBytes: [0x47, 0x49, 0x46, 0x38], // GIF8
  },
  {
    mimeType: 'image/webp',
    extensions: ['webp'],
    category: 'image',
    magicBytes: [0x52, 0x49, 0x46, 0x46], // RIFF (needs additional check)
  },
  {
    mimeType: 'image/bmp',
    extensions: ['bmp'],
    category: 'image',
    magicBytes: [0x42, 0x4d], // BM
  },
  {
    mimeType: 'image/tiff',
    extensions: ['tiff', 'tif'],
    category: 'image',
    magicBytes: [0x49, 0x49, 0x2a, 0x00], // Little endian
  },
  {
    mimeType: 'image/x-icon',
    extensions: ['ico'],
    category: 'image',
    magicBytes: [0x00, 0x00, 0x01, 0x00],
  },
  {
    mimeType: 'image/svg+xml',
    extensions: ['svg'],
    category: 'image',
    magicBytes: [0x3c, 0x73, 0x76, 0x67], // <svg (partial)
  },
  {
    mimeType: 'image/avif',
    extensions: ['avif'],
    category: 'image',
    magicBytes: [0x00, 0x00, 0x00], // ftyp box (needs offset check)
  },

  // Documents
  {
    mimeType: 'application/pdf',
    extensions: ['pdf'],
    category: 'document',
    magicBytes: [0x25, 0x50, 0x44, 0x46], // %PDF
  },
  {
    mimeType: 'application/zip',
    extensions: ['zip', 'docx', 'xlsx', 'pptx', 'odt'],
    category: 'archive',
    magicBytes: [0x50, 0x4b, 0x03, 0x04], // PK
  },
  {
    mimeType: 'application/msword',
    extensions: ['doc'],
    category: 'document',
    magicBytes: [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1], // OLE
  },

  // Audio
  {
    mimeType: 'audio/mpeg',
    extensions: ['mp3'],
    category: 'audio',
    magicBytes: [0xff, 0xfb], // MP3 frame sync (or ID3 tag)
  },
  {
    mimeType: 'audio/wav',
    extensions: ['wav'],
    category: 'audio',
    magicBytes: [0x52, 0x49, 0x46, 0x46], // RIFF
  },
  {
    mimeType: 'audio/ogg',
    extensions: ['ogg'],
    category: 'audio',
    magicBytes: [0x4f, 0x67, 0x67, 0x53], // OggS
  },
  {
    mimeType: 'audio/flac',
    extensions: ['flac'],
    category: 'audio',
    magicBytes: [0x66, 0x4c, 0x61, 0x43], // fLaC
  },

  // Video
  {
    mimeType: 'video/mp4',
    extensions: ['mp4', 'm4v'],
    category: 'video',
    magicBytes: [0x00, 0x00, 0x00], // ftyp box (variable offset)
  },
  {
    mimeType: 'video/webm',
    extensions: ['webm'],
    category: 'video',
    magicBytes: [0x1a, 0x45, 0xdf, 0xa3], // EBML
  },
  {
    mimeType: 'video/x-msvideo',
    extensions: ['avi'],
    category: 'video',
    magicBytes: [0x52, 0x49, 0x46, 0x46], // RIFF
  },

  // Archives
  {
    mimeType: 'application/x-rar-compressed',
    extensions: ['rar'],
    category: 'archive',
    magicBytes: [0x52, 0x61, 0x72, 0x21], // Rar!
  },
  {
    mimeType: 'application/x-7z-compressed',
    extensions: ['7z'],
    category: 'archive',
    magicBytes: [0x37, 0x7a, 0xbc, 0xaf, 0x27, 0x1c], // 7z
  },
  {
    mimeType: 'application/gzip',
    extensions: ['gz'],
    category: 'archive',
    magicBytes: [0x1f, 0x8b],
  },
  {
    mimeType: 'application/x-tar',
    extensions: ['tar'],
    category: 'archive',
    magicBytes: [0x75, 0x73, 0x74, 0x61, 0x72], // ustar (offset 257)
    offset: 257,
  },

  // Executables (DANGEROUS - should be blocked)
  {
    mimeType: 'application/x-msdownload',
    extensions: ['exe', 'dll'],
    category: 'executable',
    magicBytes: [0x4d, 0x5a], // MZ
  },
  {
    mimeType: 'application/x-executable',
    extensions: [],
    category: 'executable',
    magicBytes: [0x7f, 0x45, 0x4c, 0x46], // ELF
  },
];

// ============================================================================
// Helper Functions
// ============================================================================

/**
 * Read magic bytes from a File object.
 * Only reads the first N bytes needed for detection.
 */
async function readMagicBytes(
  file: File,
  bytesToRead: number = 16
): Promise<Uint8Array> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();

    reader.onload = (e) => {
      if (e.target?.result instanceof ArrayBuffer) {
        resolve(new Uint8Array(e.target.result));
      } else {
        reject(new Error('Failed to read file as ArrayBuffer'));
      }
    };

    reader.onerror = () => {
      reject(new Error('Error reading file'));
    };

    // Only read what we need
    reader.readAsArrayBuffer(file.slice(0, bytesToRead));
  });
}

/**
 * Convert bytes to hex string for debugging.
 */
function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0').toUpperCase())
    .join(' ');
}

/**
 * Check if bytes match a signature at a given offset.
 */
function matchesSignature(
  bytes: Uint8Array,
  signature: number[],
  offset: number = 0
): boolean {
  if (bytes.length < offset + signature.length) {
    return false;
  }

  for (let i = 0; i < signature.length; i++) {
    if (bytes[offset + i] !== signature[i]) {
      return false;
    }
  }

  return true;
}

/**
 * Get file extension from filename.
 */
function getFileExtension(filename: string): string {
  const parts = filename.toLowerCase().split('.');
  return parts.length > 1 ? parts[parts.length - 1] : '';
}

/**
 * Detect file type from magic bytes.
 */
function detectFileType(bytes: Uint8Array): FileTypeInfo | null {
  // Check for MP4/MOV/AVIF (ftyp box)
  if (bytes.length >= 12) {
    const ftypCheck = String.fromCharCode(bytes[4], bytes[5], bytes[6], bytes[7]);
    if (ftypCheck === 'ftyp') {
      const brand = String.fromCharCode(bytes[8], bytes[9], bytes[10], bytes[11]);
      if (brand.startsWith('avif')) {
        return FILE_SIGNATURES.find((s) => s.mimeType === 'image/avif') || null;
      }
      if (['isom', 'mp41', 'mp42', 'M4V '].some((b) => brand.startsWith(b))) {
        return FILE_SIGNATURES.find((s) => s.mimeType === 'video/mp4') || null;
      }
    }
  }

  // Check for WebP (RIFF....WEBP)
  if (bytes.length >= 12) {
    if (
      matchesSignature(bytes, [0x52, 0x49, 0x46, 0x46]) && // RIFF
      String.fromCharCode(bytes[8], bytes[9], bytes[10], bytes[11]) === 'WEBP'
    ) {
      return FILE_SIGNATURES.find((s) => s.mimeType === 'image/webp') || null;
    }
  }

  // Check for WAV (RIFF....WAVE)
  if (bytes.length >= 12) {
    if (
      matchesSignature(bytes, [0x52, 0x49, 0x46, 0x46]) && // RIFF
      String.fromCharCode(bytes[8], bytes[9], bytes[10], bytes[11]) === 'WAVE'
    ) {
      return FILE_SIGNATURES.find((s) => s.mimeType === 'audio/wav') || null;
    }
  }

  // Check for AVI (RIFF....AVI )
  if (bytes.length >= 12) {
    if (
      matchesSignature(bytes, [0x52, 0x49, 0x46, 0x46]) && // RIFF
      String.fromCharCode(bytes[8], bytes[9], bytes[10], bytes[11]) === 'AVI '
    ) {
      return FILE_SIGNATURES.find((s) => s.mimeType === 'video/x-msvideo') || null;
    }
  }

  // Check ID3 tag for MP3
  if (bytes.length >= 3) {
    if (String.fromCharCode(bytes[0], bytes[1], bytes[2]) === 'ID3') {
      return FILE_SIGNATURES.find((s) => s.mimeType === 'audio/mpeg') || null;
    }
  }

  // Standard signature matching
  for (const sig of FILE_SIGNATURES) {
    const offset = sig.offset || 0;
    if (matchesSignature(bytes, sig.magicBytes, offset)) {
      return sig;
    }
  }

  return null;
}

// ============================================================================
// Main Validation Functions
// ============================================================================

/**
 * Validate a file using magic bytes detection.
 *
 * @example
 * ```ts
 * const result = await validateFile(file, {
 *   maxSize: 5 * 1024 * 1024, // 5MB
 *   allowedTypes: ['image/jpeg', 'image/png', 'application/pdf'],
 *   checkSpoofing: true,
 * });
 *
 * if (!result.isValid) {
 *   console.error(result.error);
 * }
 * ```
 */
export async function validateFile(
  file: File,
  options: FileValidationOptions = {}
): Promise<FileValidationResult> {
  const {
    maxSize,
    allowedTypes,
    allowedCategories,
    checkSpoofing = true,
    messages = {},
  } = options;

  const defaultMessages = {
    fileTooLarge: 'File quá lớn',
    typeNotAllowed: 'Loại file không được phép',
    categoryNotAllowed: 'Danh mục file không được phép',
    spoofedFile: 'File extension không khớp với nội dung thực tế',
    invalidFile: 'Không thể đọc file',
  };

  const msg = { ...defaultMessages, ...messages };

  // Get file extension
  const extension = getFileExtension(file.name);

  try {
    // 1. Check file size first (fastest check)
    if (maxSize && file.size > maxSize) {
      return {
        isValid: false,
        mimeType: null,
        detectedType: null,
        extension,
        category: 'unknown',
        confidence: 'none',
        isSpoofed: false,
        error: msg.fileTooLarge,
      };
    }

    // 2. Read magic bytes
    const bytes = await readMagicBytes(file, 512);
    const magicBytesHex = bytesToHex(bytes.slice(0, 16));

    // 3. Detect actual file type
    const detected = detectFileType(bytes);

    if (!detected) {
      return {
        isValid: false,
        mimeType: file.type || null,
        detectedType: null,
        extension,
        category: 'unknown',
        confidence: 'none',
        isSpoofed: false,
        error: 'Không thể xác định loại file',
        magicBytesHex,
      };
    }

    // 4. Check for spoofing (extension mismatch)
    const isSpoofed =
      checkSpoofing &&
      extension !== '' &&
      !detected.extensions.includes(extension);

    if (isSpoofed) {
      return {
        isValid: false,
        mimeType: detected.mimeType,
        detectedType: detected.mimeType,
        extension,
        category: detected.category,
        confidence: 'high',
        isSpoofed: true,
        error: msg.spoofedFile,
        magicBytesHex,
      };
    }

    // 5. Check allowed types (whitelist)
    if (allowedTypes && !allowedTypes.includes(detected.mimeType)) {
      return {
        isValid: false,
        mimeType: detected.mimeType,
        detectedType: detected.mimeType,
        extension,
        category: detected.category,
        confidence: 'high',
        isSpoofed: false,
        error: msg.typeNotAllowed,
        magicBytesHex,
      };
    }

    // 6. Check allowed categories
    if (allowedCategories && !allowedCategories.includes(detected.category)) {
      return {
        isValid: false,
        mimeType: detected.mimeType,
        detectedType: detected.mimeType,
        extension,
        category: detected.category,
        confidence: 'high',
        isSpoofed: false,
        error: msg.categoryNotAllowed,
        magicBytesHex,
      };
    }

    // 7. Block executables by default (security)
    if (detected.category === 'executable') {
      return {
        isValid: false,
        mimeType: detected.mimeType,
        detectedType: detected.mimeType,
        extension,
        category: detected.category,
        confidence: 'high',
        isSpoofed: false,
        error: 'File thực thi không được phép',
        magicBytesHex,
      };
    }

    // File is valid
    return {
      isValid: true,
      mimeType: detected.mimeType,
      detectedType: detected.mimeType,
      extension,
      category: detected.category,
      confidence: 'high',
      isSpoofed: false,
      magicBytesHex,
    };
  } catch {
    return {
      isValid: false,
      mimeType: null,
      detectedType: null,
      extension,
      category: 'unknown',
      confidence: 'none',
      isSpoofed: false,
      error: msg.invalidFile,
    };
  }
}

/**
 * Quick check if file is a specific MIME type.
 */
export async function isFileType(file: File, mimeType: string): Promise<boolean> {
  const result = await validateFile(file);
  return result.mimeType === mimeType;
}

/**
 * Quick check if file belongs to a category.
 */
export async function isFileCategory(
  file: File,
  category: FileCategory
): Promise<boolean> {
  const result = await validateFile(file);
  return result.category === category;
}

/**
 * Validate against a whitelist of allowed types.
 */
export async function validateWhitelist(
  file: File,
  allowedTypes: string[],
  maxSize?: number
): Promise<FileValidationResult> {
  return validateFile(file, { allowedTypes, maxSize });
}

// ============================================================================
// Preset Validators
// ============================================================================

/**
 * Validate image file (JPEG, PNG, GIF, WebP, AVIF).
 */
export async function validateImageFile(
  file: File,
  maxSize: number = 10 * 1024 * 1024 // 10MB default
): Promise<FileValidationResult> {
  return validateFile(file, {
    maxSize,
    allowedTypes: [
      'image/jpeg',
      'image/png',
      'image/gif',
      'image/webp',
      'image/avif',
      'image/bmp',
    ],
    allowedCategories: ['image'],
    checkSpoofing: true,
    messages: {
      fileTooLarge: 'Hình ảnh phải nhỏ hơn 10MB',
      typeNotAllowed: 'Chỉ chấp nhận file hình ảnh (JPEG, PNG, GIF, WebP)',
    },
  });
}

/**
 * Validate avatar/profile image (JPEG, PNG only, smaller size).
 */
export async function validateAvatarFile(
  file: File,
  maxSize: number = 2 * 1024 * 1024 // 2MB default
): Promise<FileValidationResult> {
  return validateFile(file, {
    maxSize,
    allowedTypes: ['image/jpeg', 'image/png', 'image/webp'],
    checkSpoofing: true,
    messages: {
      fileTooLarge: 'Ảnh đại diện phải nhỏ hơn 2MB',
      typeNotAllowed: 'Chỉ chấp nhận file JPEG, PNG hoặc WebP',
    },
  });
}

/**
 * Validate document file (PDF, Word, Excel).
 */
export async function validateDocumentFile(
  file: File,
  maxSize: number = 25 * 1024 * 1024 // 25MB default
): Promise<FileValidationResult> {
  return validateFile(file, {
    maxSize,
    allowedTypes: [
      'application/pdf',
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'application/zip', // For DOCX, XLSX, etc.
    ],
    allowedCategories: ['document', 'archive'],
    checkSpoofing: true,
    messages: {
      fileTooLarge: 'Tài liệu phải nhỏ hơn 25MB',
      typeNotAllowed: 'Chỉ chấp nhận file PDF, Word hoặc Excel',
    },
  });
}

/**
 * Validate product image for e-commerce (stricter).
 */
export async function validateProductImage(
  file: File,
  maxSize: number = 5 * 1024 * 1024 // 5MB default
): Promise<FileValidationResult> {
  return validateFile(file, {
    maxSize,
    allowedTypes: ['image/jpeg', 'image/png', 'image/webp'],
    checkSpoofing: true,
    messages: {
      fileTooLarge: 'Ảnh sản phẩm phải nhỏ hơn 5MB',
      typeNotAllowed: 'Ảnh sản phẩm phải là JPEG, PNG hoặc WebP',
      spoofedFile: 'File không hợp lệ - vui lòng kiểm tra định dạng file',
    },
  });
}

// ============================================================================
// Size Helpers
// ============================================================================

/** 1 KB in bytes */
export const KB = 1024;
/** 1 MB in bytes */
export const MB = 1024 * 1024;
/** 1 GB in bytes */
export const GB = 1024 * 1024 * 1024;

/**
 * Format file size for display.
 */
export function formatFileSize(bytes: number): string {
  if (bytes < KB) return `${bytes} B`;
  if (bytes < MB) return `${(bytes / KB).toFixed(1)} KB`;
  if (bytes < GB) return `${(bytes / MB).toFixed(1)} MB`;
  return `${(bytes / GB).toFixed(1)} GB`;
}
