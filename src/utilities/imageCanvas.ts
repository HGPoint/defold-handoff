/**
 * Converts between PNG bytes and RGBA pixel images in the plugin UI, where a canvas is available.
 * @packageDocumentation
 */

/**
 * Decodes PNG bytes into an RGBA pixel image.
 * @param bytes - The PNG bytes.
 * @returns The pixel image.
 */
export async function decodePNG(bytes: Uint8Array): Promise<PixelImage> {
  const payload = bytes.slice().buffer;
  const blob = new Blob([ payload ], { type: "image/png" });
  const bitmap = await createImageBitmap(blob);
  const canvas = document.createElement("canvas");
  canvas.width = bitmap.width;
  canvas.height = bitmap.height;
  const context = canvas.getContext("2d");
  let image: PixelImage = { width: 0, height: 0, data: new Uint8ClampedArray(0) };
  if (context) {
    context.drawImage(bitmap, 0, 0);
    const imageData = context.getImageData(0, 0, bitmap.width, bitmap.height);
    image = { width: imageData.width, height: imageData.height, data: imageData.data };
  }
  return image;
}

/**
 * Draws the pixel image on a new canvas.
 * @param image - The pixel image.
 * @returns The canvas.
 */
function drawPixelImage(image: PixelImage): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, image.width);
  canvas.height = Math.max(1, image.height);
  const context = canvas.getContext("2d");
  if (context && image.width && image.height) {
    const imageData = new ImageData(new Uint8ClampedArray(image.data), image.width, image.height);
    context.putImageData(imageData, 0, 0);
  }
  return canvas;
}

/**
 * Encodes the pixel image as PNG bytes.
 * @param image - The pixel image.
 * @returns The PNG bytes.
 */
export async function encodePNG(image: PixelImage): Promise<Uint8Array> {
  const canvas = drawPixelImage(image);
  const blob = await new Promise<WithNull<Blob>>(resolve => { canvas.toBlob(resolve, "image/png"); });
  const buffer = blob ? await blob.arrayBuffer() : new ArrayBuffer(0);
  return new Uint8Array(buffer);
}

/**
 * Creates a data URL showing the pixel image, for previews.
 * @param image - The pixel image.
 * @returns The data URL.
 */
export function createPixelImageURL(image: PixelImage): string {
  const canvas = drawPixelImage(image);
  return canvas.toDataURL("image/png");
}
