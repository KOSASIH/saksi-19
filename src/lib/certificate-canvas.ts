/**
 * Converts a server-rendered SVG certificate URL into a high-resolution
 * downloadable PNG using the browser's native SVG rasterizer.
 */
export async function downloadCertificateAsPng(
  svgUrl: string,
  filename: string,
  width = 1600,
  height = 1120,
): Promise<void> {
  const resp = await fetch(svgUrl);
  if (!resp.ok) {
    throw new Error('Unable to fetch certificate artwork.');
  }
  const svgText = await resp.text();
  const svgBlob = new Blob([svgText], { type: 'image/svg+xml;charset=utf-8' });
  const blobUrl = URL.createObjectURL(svgBlob);

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Failed to rasterize certificate SVG.'));
      el.src = blobUrl;
    });

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas unavailable.');

    ctx.fillStyle = '#FCFBF7';
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(img, 0, 0, width, height);

    const pngBlob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, 'image/png'),
    );
    if (!pngBlob) throw new Error('Failed to encode PNG certificate.');

    const pngUrl = URL.createObjectURL(pngBlob);
    const link = document.createElement('a');
    link.href = pngUrl;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(pngUrl);
  } finally {
    URL.revokeObjectURL(blobUrl);
  }
}
