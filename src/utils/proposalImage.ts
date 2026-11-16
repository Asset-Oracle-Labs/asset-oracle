/**
 * Pictures attached to a market proposal. The browser shrinks the picture to a small thumbnail and the
 * proposal carries it as a data link, so there is no separate upload. The server accepts the same limits.
 */

/** The most characters one picture may use. Matches the server limit. */
export const MAX_IMAGE_CHARS = 28_000;
/** The largest file we will even try to read. */
const MAX_FILE_BYTES = 10 * 1024 * 1024;

const SAFE_IMAGE = /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/;

/** True only for a small PNG, JPEG or WebP picture sent as a data link. Anything else is never shown. */
export function isUploadedImage(value: unknown): value is string {
  return typeof value === "string" && value.length <= 30_000 && SAFE_IMAGE.test(value);
}

type Drawable = { source: CanvasImageSource; width: number; height: number; release: () => void };

async function decode(file: File): Promise<Drawable> {
  if (typeof createImageBitmap === "function") {
    try {
      const bitmap = await createImageBitmap(file);
      return { source: bitmap, width: bitmap.width, height: bitmap.height, release: () => bitmap.close() };
    } catch {
      // Fall through to the image element, which understands a few more formats.
    }
  }
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.decoding = "async";
    image.src = url;
    await image.decode();
    return { source: image, width: image.naturalWidth, height: image.naturalHeight, release: () => URL.revokeObjectURL(url) };
  } catch {
    URL.revokeObjectURL(url);
    throw new Error("That picture could not be read. Choose a PNG, JPEG or WebP image.");
  }
}

function draw(drawable: Drawable, longestSide: number, background?: string): HTMLCanvasElement {
  const scale = Math.min(1, longestSide / Math.max(drawable.width, drawable.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(drawable.width * scale));
  canvas.height = Math.max(1, Math.round(drawable.height * scale));
  const context = canvas.getContext("2d");
  if (!context) throw new Error("This browser cannot prepare pictures.");
  if (background) {
    context.fillStyle = background;
    context.fillRect(0, 0, canvas.width, canvas.height);
  }
  context.drawImage(drawable.source, 0, 0, canvas.width, canvas.height);
  return canvas;
}

/** Turns a chosen file into a small picture that fits the limit, or explains why it cannot. */
export async function prepareProposalImage(file: File): Promise<string> {
  if (!file.type.startsWith("image/")) throw new Error("Choose a picture file.");
  if (file.size > MAX_FILE_BYTES) throw new Error("That picture is too large. Choose one under 10 MB.");
  const drawable = await decode(file);
  try {
    for (const side of [192, 160, 128, 96, 64]) {
      const canvas = draw(drawable, side);
      // WebP keeps transparent logos small; some browsers cannot make it, and then hand back PNG instead.
      for (const quality of [0.85, 0.7, 0.55]) {
        const webp = canvas.toDataURL("image/webp", quality);
        if (webp.startsWith("data:image/webp") && webp.length <= MAX_IMAGE_CHARS) return webp;
      }
      const png = canvas.toDataURL("image/png");
      if (png.length <= MAX_IMAGE_CHARS) return png;
      // A photo is smaller as JPEG. JPEG has no transparency, so it is drawn on white.
      const jpeg = draw(drawable, side, "#ffffff").toDataURL("image/jpeg", 0.8);
      if (jpeg.length <= MAX_IMAGE_CHARS) return jpeg;
    }
  } finally {
    drawable.release();
  }
  throw new Error("That picture is too detailed to shrink. Try a simpler one.");
}
