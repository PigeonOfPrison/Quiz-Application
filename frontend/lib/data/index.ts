import { springDataSource } from "./spring";
import type { DataSource } from "./types";

// NEXT_PUBLIC_DATA_SOURCE picks the backend. Only "spring" exists today; the
// static + Supabase "product" adapter for the GATE site will slot in here.
const sources: Record<string, DataSource> = {
  spring: springDataSource,
};

export const data: DataSource = sources[process.env.NEXT_PUBLIC_DATA_SOURCE ?? "spring"] ?? springDataSource;

export * from "./types";
export { ApiError } from "./http";
