import { ESTIMATION_CONSTANTS } from '@/config/constants';

export interface FileValidationResult {
  isValid: boolean;
  error?: string;
  warnings?: string[];
}

export interface FileMetadata {
  name: string;
  size: number;
  type: string;
  lastModified: number;
}

/**
 * Comprehensive file validation for uploads
 */
export const validateFile = (file: File, _context: 'feed' | 'general' = 'general'): FileValidationResult => {
  const warnings: string[] = [];
  
  // Check file type
  if (!ESTIMATION_CONSTANTS.UI_CONFIG.supportedImageFormats.includes(file.type as any)) {
    return {
      isValid: false,
      error: `Invalid file type. Supported formats: ${ESTIMATION_CONSTANTS.UI_CONFIG.supportedImageFormats.join(', ')}`
    };
  }

  // Check file size
  const maxSizeBytes = ESTIMATION_CONSTANTS.UI_CONFIG.maxFileSizeMB * 1024 * 1024;
  if (file.size > maxSizeBytes) {
    return {
      isValid: false,
      error: `File size exceeds maximum allowed size of ${ESTIMATION_CONSTANTS.UI_CONFIG.maxFileSizeMB}MB`
    };
  }

  // Warnings for potentially problematic files
  if (file.size > 1024 * 1024) { // > 1MB
    warnings.push('Large file detected. Consider compressing the image for better performance.');
  }

  if (file.name.length > 100) {
    warnings.push('Very long filename detected. Consider shortening the filename.');
  }

  // Check for common malicious file patterns in filename
  const suspiciousPatterns = [
    /\.(exe|bat|cmd|scr|pif|com|js|vbs|jar)$/i,
    /(script|macro|payload|exploit|malware|virus)/i
  ];

  for (const pattern of suspiciousPatterns) {
    if (pattern.test(file.name)) {
      return {
        isValid: false,
        error: 'Suspicious filename detected. File upload rejected for security reasons.'
      };
    }
  }

  return {
    isValid: true,
    warnings: warnings.length > 0 ? warnings : undefined
  };
};

/**
 * Extract file metadata for logging and analysis
 */
export const extractFileMetadata = (file: File): FileMetadata => ({
  name: file.name,
  size: file.size,
  type: file.type,
  lastModified: file.lastModified
});

/**
 * Sanitize filename to prevent path traversal and injection attacks
 */
export const sanitizeFilename = (filename: string): string => {
  return filename
    .replace(/[<>:"/\\|?*]/g, '_') // Replace invalid characters
    .replace(/\.\./g, '_') // Prevent path traversal
    .substring(0, 100) // Limit length
    .trim();
};

/**
 * Check if file appears to be a valid image based on magic bytes
 * This is a basic check - more thorough validation would require server-side processing
 */
export const validateImageSignature = async (file: File): Promise<boolean> => {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const arrayBuffer = e.target?.result as ArrayBuffer;
      const uint8Array = new Uint8Array(arrayBuffer);
      
      // Check common image signatures
      const signatures = [
        [0xFF, 0xD8, 0xFF], // JPEG
        [0x89, 0x50, 0x4E, 0x47], // PNG
        [0x52, 0x49, 0x46, 0x46], // WebP (RIFF)
        [0x47, 0x49, 0x46, 0x38] // GIF
      ];

      const isValid = signatures.some(signature => 
        signature.every((byte, index) => uint8Array[index] === byte)
      );

      resolve(isValid);
    };
    
    reader.onerror = () => resolve(false);
    reader.readAsArrayBuffer(file.slice(0, 12)); // Read first 12 bytes for signature
  });
};

/**
 * Comprehensive file validation with security checks
 */
export const comprehensiveFileValidation = async (
  file: File, 
  context: 'feed' | 'general' = 'general'
): Promise<FileValidationResult> => {
  // Basic validation
  const basicValidation = validateFile(file, context);
  if (!basicValidation.isValid) {
    return basicValidation;
  }

  // Image signature validation
  const isValidImage = await validateImageSignature(file);
  if (!isValidImage) {
    return {
      isValid: false,
      error: 'File does not appear to be a valid image. Please upload a valid image file.'
    };
  }

  return basicValidation;
};