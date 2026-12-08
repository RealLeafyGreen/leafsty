"use client";

import { upload } from "@vercel/blob/client";

export async function uploadFileToVercelBlob(
  file: File,
  onProgress?: (pct: number) => void
): Promise<string> {
  const MAX_BYTES = 1024 * 1024 * 1024; // 1 GB
  if (file.size > MAX_BYTES) {
    throw new Error("File exceeds the 1 GB limit.");
  }

  const blob = await upload(file.name, file, {
    access: "public",
    handleUploadUrl: "/api/upload",
    multipart: true,
    onUploadProgress: ({ percentage }) => {
      onProgress?.(Math.round(percentage));
    },
  });

  if (!blob?.url) {
    throw new Error("Blob storage did not return a URL.");
  }
  return blob.url;
}
