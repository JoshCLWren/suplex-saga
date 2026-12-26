/**
 * A picture for drawing from, never handed to the graphics chip. Phaser's loader uploads everything it
 * loads, which for the layers wrestlers are built from is more memory than a phone has.
 */
export async function loadImage(url: string, tries = 3): Promise<HTMLImageElement> {
  try {
    const response = await fetch(url);
    if (!response.ok) throw new Error(`${response.status} ${url}`);
    const blobUrl = URL.createObjectURL(await response.blob());
    try {
      const image = new Image();
      await new Promise<void>((resolve, reject) => {
        image.onload = () => resolve();
        image.onerror = () => reject(new Error(`cannot read ${url}`));
        image.src = blobUrl;
      });
      return image;
    } finally {
      URL.revokeObjectURL(blobUrl);
    }
  } catch (error) {
    if (tries <= 1) throw error;
    return loadImage(url, tries - 1);
  }
}
