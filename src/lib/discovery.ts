import { z } from "zod";

export type DiscoveryFilters = { search: string; location: string };

/** Only database UUIDs can be restored as account-action destinations. */
export function accountActionTarget(workerId: unknown, jobId: unknown): { kind: "worker" | "job"; id: string } | null {
  const worker = z.string().uuid().safeParse(workerId);
  if (worker.success) return { kind: "worker", id: worker.data };
  const job = z.string().uuid().safeParse(jobId);
  return job.success ? { kind: "job", id: job.data } : null;
}

/** A location supplied separately takes precedence over "profession in town". */
export function splitQuery(filters: DiscoveryFilters): DiscoveryFilters {
  const match = !filters.location.trim() && filters.search.match(/^(.*\S)\s+in\s+(\S.*)$/i);
  if (!match || !match[1] || !match[2]) return filters;
  return { search: match[1].trim(), location: match[2].trim() };
}

export function validateWork(description: string, file: { size: number; type: string } | null): string {
  if (description.trim().length < 2) return "Please say what you did.";
  if (description.trim().length > 1000) return "Keep the description under 1,000 characters.";
  if (file && file.size > 20 * 1024 * 1024) return "File is too big (max 20 MB).";
  if (file && !["image/jpeg", "image/png", "image/webp", "image/heic", "video/mp4", "video/quicktime", "video/webm"].includes(file.type)) {
    return "Use a JPG, PNG, WebP or HEIC photo, or an MP4, MOV or WebM video.";
  }
  return "";
}