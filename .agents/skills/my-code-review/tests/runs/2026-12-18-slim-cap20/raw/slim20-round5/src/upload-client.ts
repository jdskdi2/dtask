export interface UploadResult {
  fileId: string;
}

const MAX_BYTES = 10 * 1024 * 1024;
const ALLOWED = [".jpg", ".jpeg", ".png", ".pdf"];

export function isAllowed(file: File): boolean {
  const name = file.name.toLowerCase();
  return ALLOWED.some((ext) => name.endsWith(ext)) && file.size < MAX_BYTES;
}

export async function upload(file: File): Promise<string> {
  const form = new FormData();
  form.append("file", file);
  const res = await fetch("/api/upload", { method: "POST", body: form });
  const result = (await res.json()) as UploadResult;
  return result.fileId;
}

export async function uploadAll(files: File[], onDone: (count: number) => void): Promise<void> {
  let done = 0;
  files.forEach(async (f) => {
    await upload(f);
    done++;
    onDone(done);
  });
}
