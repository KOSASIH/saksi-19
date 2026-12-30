export interface CompressedPhotoResult {
  dataUrl: string;
  width: number;
  height: number;
  bytesApprox: number;
}

/**
 * Re-encodes any uploaded photo via HTML5 Canvas to:
 * 1. Resize down to max 1280px longest edge for low-bandwidth archiving
 * 2. Completely strip EXIF / GPS / camera metadata for Pioneer privacy
 */
export async function compressAndStripExif(
  file: File,
  maxDimension = 1280,
  quality = 0.82,
): Promise<CompressedPhotoResult> {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
    throw new Error('Please choose a JPEG, PNG, or WebP photograph.');
  }
  if (file.size > 15 * 1024 * 1024) {
    throw new Error('Source image exceeds 15 MB limit.');
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Could not decode selected image.'));
      el.src = objectUrl;
    });

    const scale = Math.min(1, maxDimension / Math.max(img.width, img.height));
    const width = Math.max(1, Math.round(img.width * scale));
    const height = Math.max(1, Math.round(img.height * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Canvas compression unavailable in this browser.');
    }

    ctx.drawImage(img, 0, 0, width, height);
    const dataUrl = canvas.toDataURL('image/jpeg', quality);
    const base64Length = dataUrl.split(',')[1]?.length ?? 0;
    const bytesApprox = Math.round((base64Length * 3) / 4);

    if (bytesApprox > 1_300_000) {
      const fallbackUrl = canvas.toDataURL('image/jpeg', 0.65);
      return {
        dataUrl: fallbackUrl,
        width,
        height,
        bytesApprox: Math.round(((fallbackUrl.split(',')[1]?.length ?? 0) * 3) / 4),
      };
    }

    return { dataUrl, width, height, bytesApprox };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
