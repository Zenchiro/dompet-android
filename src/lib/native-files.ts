// File export helpers. On Android (Capacitor) files are written to Documents/Dompet/ and the
// native share sheet is opened; in the browser (dev) a regular download is triggered.
import { Capacitor } from "@capacitor/core";
import { Directory, Encoding, Filesystem } from "@capacitor/filesystem";
import { Share } from "@capacitor/share";

const FOLDER = "Dompet";

function browserDownload(filename: string, content: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

async function writeNative(filename: string, content: string): Promise<string> {
  try {
    const res = await Filesystem.writeFile({
      path: `${FOLDER}/${filename}`,
      data: content,
      directory: Directory.Documents,
      encoding: Encoding.UTF8,
      recursive: true,
    });
    return res.uri;
  } catch {
    // Fallback for devices where public Documents is not writable: app-private storage.
    const res = await Filesystem.writeFile({
      path: `${FOLDER}/${filename}`,
      data: content,
      directory: Directory.Data,
      encoding: Encoding.UTF8,
      recursive: true,
    });
    return res.uri;
  }
}

/** Save a file and offer to share it (Drive, WhatsApp, email...). Returns a human-readable location. */
export async function saveAndShare(filename: string, content: string, mimeType: string): Promise<string> {
  if (!Capacitor.isNativePlatform()) {
    browserDownload(filename, content, mimeType);
    return "Downloads";
  }
  const uri = await writeNative(filename, content);
  try {
    await Share.share({ title: filename, files: [uri], dialogTitle: "Save or share backup" });
  } catch {
    // User dismissed the share sheet; the file is already saved locally.
  }
  return `Documents/${FOLDER}/${filename}`;
}

/** Save a file without any UI (safety snapshots). In the browser this is a download. */
export async function saveSilently(filename: string, content: string, mimeType: string): Promise<string> {
  if (!Capacitor.isNativePlatform()) {
    browserDownload(filename, content, mimeType);
    return "Downloads";
  }
  await writeNative(filename, content);
  return `Documents/${FOLDER}/${filename}`;
}

export function fileStamp(date = new Date()): string {
  return date.toISOString().slice(0, 19).replace(/[T:]/g, "-");
}
