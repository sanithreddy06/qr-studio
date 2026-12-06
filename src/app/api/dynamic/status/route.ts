import { connection } from "next/server";
import { isDynamicConfigured } from "@/lib/server/env";
import { json } from "@/lib/server/http";

/** Lets the UI know whether the dynamic QR backend is connected. */
export async function GET() {
  await connection(); // evaluate at request time so env changes apply without a rebuild
  return json({ configured: isDynamicConfigured() });
}
