import { NextResponse, type NextRequest } from "next/server";
import { buildContentSecurityPolicy, createNonce, withSecurityHeaders } from "@/lib/security/csp";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { updateSupabaseSession } from "@/lib/supabase/proxy";

export async function proxy(request: NextRequest) {
  const nonce = createNonce();
  const csp = buildContentSecurityPolicy(nonce, { isDev: process.env.NODE_ENV === "development", supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL });
  const requestHeaders = () => withSecurityHeaders(request.headers, nonce, csp);
  const response = isSupabaseConfigured()
    ? await updateSupabaseSession(request, requestHeaders)
    : NextResponse.next({ request: { headers: requestHeaders() } });
  response.headers.set("Content-Security-Policy", csp);
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)"],
};
