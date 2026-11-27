import { createServerClient, type CookieMethodsServer } from "@supabase/ssr";
import { z } from "zod";
import type { Database } from "./database.types";

const config = z.object({
  url: z.url({ protocol: /^https?$/ }),
  key: z.string().startsWith("sb_publishable_"),
});

export function createClient(cookies: CookieMethodsServer) {
  const { NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY } =
    process.env;
  const settings = config.safeParse({
    url: NEXT_PUBLIC_SUPABASE_URL,
    key: NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  });
  if (!settings.success) {
    throw new Error(
      "Configure the Supabase URL and publishable key as described in README.md.",
    );
  }
  return createServerClient<Database>(settings.data.url, settings.data.key, {
    cookies,
    cookieOptions: {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
    },
  });
}
