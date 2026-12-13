import { createClient } from "@supabase/supabase-js";
const { VITE_SUPABASE_URL: url, VITE_SUPABASE_PUBLISHABLE_KEY: key } =
  import.meta.env;
export const client = url && key ? createClient(url, key) : null;
export type Row = Record<string, string>;
export type Catalog = Record<string, Row[]>;
