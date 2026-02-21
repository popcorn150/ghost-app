import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

const ROOT_HOST = "ghostplay.store";
const CANONICAL_HOST = `www.${ROOT_HOST}`;

function isLocalHost(hostname: string) {
  return hostname === "localhost" || hostname === "127.0.0.1";
}

export function middleware(request: NextRequest) {
  const url = request.nextUrl.clone();
  const hostname = url.hostname;

  if (isLocalHost(hostname)) {
    return NextResponse.next();
  }

  if (hostname === ROOT_HOST) {
    url.hostname = CANONICAL_HOST;
    return NextResponse.redirect(url, 308);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
