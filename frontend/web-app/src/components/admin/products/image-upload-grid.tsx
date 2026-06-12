'use client';

import { useState, useCallback } from 'react';
import Image from 'next/image';
import { useDropzone } from 'react-dropzone';
import { useTranslations } from 'next-intl';
import {
  ImagePlus,
  Loader2,
  Star,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';
import { api } from '@/lib/api/client';
import { validateProductImage } from '@/lib/validations/file-upload';

// --- Types ---

interface ProductImage {
  url: string;
  altText?: string;
  sortOrder: number;
  primary: boolean;
}

interface ImageUploadGridProps {
  images: ProductImage[];
  onImagesChange: (images: ProductImage[]) => void;
  token?: string;
  maxImages?: number;
}

// --- Presigned URL API ---

interface PresignedUrlResponse {
  uploadUrl: string;
  publicUrl: string;
  key: string;
}

async function getPresignedUrl(
  fileName: string,
  contentType: string,
  fileSize: number,
  token?: string
): Promise<PresignedUrlResponse> {
  return api.post<PresignedUrlResponse>(
    '/api/v1/upload/presign',
    { fileName, contentType, fileSize },
    { token }
  );
}

async function uploadFileToS3(file: File, uploadUrl: string): Promise<void> {
  // Use Next.js upload proxy for LocalStack CORS workaround
  const proxyUrl = `/api/upload?url=${encodeURIComponent(uploadUrl)}`;
  const response = await fetch(proxyUrl, {
    method: 'PUT',
    headers: { 'Content-Type': file.type },
    body: file,
  });
  if (!response.ok) {
    throw new Error(`Upload failed: ${response.status}`);
  }
}

// --- Image Slot ---

function ImageSlot({
  image,
  isMainSlot,
  onRemove,
  onSetPrimary,
  t,
}: {
  image?: ProductImage;
  isMainSlot: boolean;
  onRemove: () => void;
  onSetPrimary: () => void;
  t: (key: string) => string;
}) {
  const [imgError, setImgError] = useState(false);
  const hasImage = image?.url && !imgError;

  return (
    <div
      className={cn(
        'group relative rounded-lg border-2 overflow-hidden transition-colors aspect-square',
        hasImage
          ? image.primary
            ? 'border-primary ring-2 ring-primary/20'
            : 'border-transparent hover:border-muted-foreground/40'
          : 'border-dashed border-muted-foreground/25'
      )}
    >
      {hasImage ? (
        <>
          <Image
            src={image.url}
            alt={image.altText || ''}
            fill
            sizes={isMainSlot ? '33vw' : '12vw'}
            className="object-cover"
            unoptimized
            onError={() => setImgError(true)}
          />
          <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-1.5">
            <button
              type="button"
              onClick={(e) => { e.stopPropagation(); onSetPrimary(); }}
              className="rounded-full bg-white/90 p-1.5 hover:bg-white transition-colors"
              title={t('images.primaryImage')}
            >
              <Star className={cn('h-3.5 w-3.5', image.primary ? 'fill-amber-500 text-amber-500' : 'text-gray-600')} />
            </button>
            <button
              type="button"
              onClick={(e) => { e.stopPropagation(); onRemove(); }}
              className="rounded-full bg-white/90 p-1.5 hover:bg-white transition-colors"
              title={t('images.remove')}
            >
              <X className="h-3.5 w-3.5 text-red-600" />
            </button>
          </div>
          {image.primary && (
            <span className="absolute top-1 left-1 rounded bg-primary px-1.5 py-0.5 text-[10px] font-medium text-primary-foreground">
              {t('images.primaryImage')}
            </span>
          )}
        </>
      ) : (
        <div className="flex flex-col items-center justify-center h-full gap-1.5">
          <ImagePlus className={cn('text-muted-foreground/30', isMainSlot ? 'h-8 w-8' : 'h-5 w-5')} />
        </div>
      )}
    </div>
  );
}

// --- Main Component ---

export function ImageUploadGrid({
  images,
  onImagesChange,
  token,
  maxImages = 9,
}: ImageUploadGridProps) {
  const t = useTranslations('admin.products.form');
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState('');

  const handleUploadFiles = useCallback(async (files: File[]) => {
    if (uploading) return;

    const remaining = maxImages - (images?.length || 0);
    const filesToUpload = files.slice(0, remaining);
    if (filesToUpload.length === 0) {
      toast.error(t('images.maxReached'));
      return;
    }

    setUploading(true);
    const newImages: ProductImage[] = [];

    for (let i = 0; i < filesToUpload.length; i++) {
      const file = filesToUpload[i];
      setUploadProgress(`${i + 1}/${filesToUpload.length}`);

      // Validate with magic bytes
      const validation = await validateProductImage(file, 10 * 1024 * 1024);
      if (!validation.isValid) {
        toast.error(`${file.name}: ${validation.error}`);
        continue;
      }

      try {
        // Get presigned URL from backend
        const presigned = await getPresignedUrl(file.name, file.type, file.size, token);
        // Upload to S3 via proxy
        await uploadFileToS3(file, presigned.uploadUrl);
        // Add to list
        newImages.push({
          url: presigned.publicUrl,
          altText: '',
          sortOrder: (images?.length || 0) + newImages.length,
          primary: (images?.length || 0) === 0 && newImages.length === 0,
        });
      } catch (error) {
        console.error(`Failed to upload ${file.name}:`, error);
        toast.error(`${file.name}: upload failed`);
      }
    }

    if (newImages.length > 0) {
      onImagesChange([...(images || []), ...newImages]);
      toast.success(t('images.uploadSuccess', { count: newImages.length }));
    }

    setUploading(false);
    setUploadProgress('');
  }, [images, onImagesChange, token, maxImages, uploading, t]);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop: handleUploadFiles,
    accept: { 'image/*': ['.jpeg', '.jpg', '.png', '.webp', '.gif'] },
    maxSize: 10 * 1024 * 1024,
    disabled: uploading,
    noClick: true,
  });

  const handleRemoveImage = useCallback((index: number) => {
    const updated = [...(images || [])];
    const wasPrimary = updated[index]?.primary;
    updated.splice(index, 1);
    if (wasPrimary && updated.length > 0) {
      updated[0].primary = true;
    }
    onImagesChange(updated);
  }, [images, onImagesChange]);

  const handleSetPrimary = useCallback((index: number) => {
    const updated = (images || []).map((img, i) => ({
      ...img,
      primary: i === index,
    }));
    onImagesChange(updated);
  }, [images, onImagesChange]);

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <label className="text-sm font-medium">
          {t('sections.images')}
        </label>
        <span className="text-xs text-muted-foreground">
          {images?.length || 0}/{maxImages} · {t('images.gridHint')}
        </span>
      </div>

      <div {...getRootProps({ onClick: (e) => e.stopPropagation() })}>
        <input {...getInputProps()} />

        {/* Drag overlay */}
        {isDragActive && (
          <div className="absolute inset-0 z-10 flex items-center justify-center rounded-lg border-2 border-dashed border-primary bg-primary/5">
            <p className="text-sm font-medium">{t('images.dropHere')}</p>
          </div>
        )}

        {/* Image grid: always show 1 large + 8 small = 9 slots */}
        <div className="relative flex gap-3 rounded-lg p-3">
          {/* Main image slot — larger */}
          <div
            className="w-1/3 shrink-0 cursor-pointer"
            onClick={() => {
              if (!images?.[0] && !uploading) {
                const input = document.createElement('input');
                input.type = 'file';
                input.accept = 'image/jpeg,image/png,image/webp,image/gif';
                input.multiple = true;
                input.onchange = (e) => {
                  const files = Array.from((e.target as HTMLInputElement).files || []);
                  if (files.length > 0) handleUploadFiles(files);
                };
                input.click();
              }
            }}
          >
            <ImageSlot
              image={images?.[0]}
              isMainSlot
              onRemove={() => handleRemoveImage(0)}
              onSetPrimary={() => handleSetPrimary(0)}
              t={t}
            />
          </div>
          {/* Secondary image slots — 4×2 grid */}
          <div className="grid grid-cols-4 gap-2 flex-1">
            {Array.from({ length: 8 }).map((_, i) => {
              const slotIndex = i + 1;
              const image = images?.[slotIndex];
              return (
                <div
                  key={slotIndex}
                  className={cn(!image && 'cursor-pointer')}
                  onClick={() => {
                    if (!image && !uploading) {
                      const input = document.createElement('input');
                      input.type = 'file';
                      input.accept = 'image/jpeg,image/png,image/webp,image/gif';
                      input.multiple = true;
                      input.onchange = (e) => {
                        const files = Array.from((e.target as HTMLInputElement).files || []);
                        if (files.length > 0) handleUploadFiles(files);
                      };
                      input.click();
                    }
                  }}
                >
                  <ImageSlot
                    image={image}
                    isMainSlot={false}
                    onRemove={() => handleRemoveImage(slotIndex)}
                    onSetPrimary={() => handleSetPrimary(slotIndex)}
                    t={t}
                  />
                </div>
              );
            })}
          </div>
        </div>

        {/* Upload indicator */}
        {uploading && (
          <div className="flex items-center justify-center gap-2 py-2 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" />
            {uploadProgress}
          </div>
        )}
      </div>
    </div>
  );
}
