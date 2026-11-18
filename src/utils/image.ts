import { open } from "@tauri-apps/plugin-dialog";
import { readFile } from "@tauri-apps/plugin-fs";

const IMAGE_EXTENSIONS = ["png", "jpg", "jpeg", "gif", "webp", "bmp", "svg"];

async function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

export async function resizeImage(
  dataUrl: string,
  maxSize = 256,
  mime = "image/png",
  quality = 0.92,
): Promise<string> {
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error("invalid image"));
    el.src = dataUrl;
  });
  if (!img.width || !img.height) return dataUrl;
  const scale = Math.min(1, maxSize / Math.max(img.width, img.height));
  const w = Math.max(1, Math.round(img.width * scale));
  const h = Math.max(1, Math.round(img.height * scale));
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  canvas.getContext("2d")!.drawImage(img, 0, 0, w, h);
  try {
    return canvas.toDataURL(mime, quality);
  } catch {
    return canvas.toDataURL("image/png");
  }
}

export async function pickImageDataUrl(
  opts: { maxSize?: number; mime?: string; quality?: number } = {},
): Promise<string | null> {
  const selected = await open({
    multiple: false,
    filters: [{ name: "Imagen", extensions: IMAGE_EXTENSIONS }],
  });
  if (!selected || Array.isArray(selected)) return null;
  const bytes = await readFile(selected);
  const raw = await blobToDataUrl(new Blob([bytes]));
  try {
    return await resizeImage(raw, opts.maxSize ?? 256, opts.mime, opts.quality);
  } catch {
    return raw;
  }
}
