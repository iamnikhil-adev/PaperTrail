// Password lock for the whole app, including the API routes.
//
// Set APP_PASSWORD to turn it on. The browser asks for it once per session; the
// user name can be anything. A deployed (production) app refuses all requests
// until a password is set, so it is never left open by accident. To
// deliberately run an open app, set APP_OPEN=true (the daily limits still apply).
import { NextResponse, type NextRequest } from "next/server";

function sameText(a: string, b: string) {
  // Compare every character, so response time does not reveal a partial match.
  let difference = a.length ^ b.length;
  for (let i = 0; i < a.length; i++) {
    difference |= a.charCodeAt(i) ^ b.charCodeAt(i % (b.length || 1));
  }
  return difference === 0;
}

function suppliedPassword(request: NextRequest) {
  const [scheme, encoded] = (
    request.headers.get("authorization") || ""
  ).split(" ");
  if (scheme !== "Basic" || !encoded) return null;

  try {
    const bytes = Uint8Array.from(atob(encoded), (c) => c.charCodeAt(0));
    const decoded = new TextDecoder().decode(bytes);
    return decoded.slice(decoded.indexOf(":") + 1);
  } catch {
    return null;
  }
}

export function proxy(request: NextRequest) {
  if (process.env.APP_OPEN === "true") return NextResponse.next();

  // Owner link: opening ?owner=<OWNER_ACCESS_TOKEN> once lets this browser skip the password.
  const owner = process.env.OWNER_ACCESS_TOKEN;
  if (owner) {
    const link = request.nextUrl.searchParams.get("owner");
    if (link !== null && sameText(link, owner)) {
      const url = request.nextUrl.clone();
      url.searchParams.delete("owner");
      const response = NextResponse.redirect(url);
      response.cookies.set("owner", owner, {
        httpOnly: true,
        secure: url.protocol === "https:",
        sameSite: "lax",
        maxAge: 60 * 60 * 24 * 365,
      });
      return response;
    }
    if (sameText(request.cookies.get("owner")?.value ?? "", owner)) {
      return NextResponse.next();
    }
  }

  const password = process.env.APP_PASSWORD;

  if (!password) {
    if (process.env.NODE_ENV !== "production") return NextResponse.next();
    return new NextResponse(
      "This app is locked. Set the APP_PASSWORD environment variable.",
      { status: 503 },
    );
  }

  const supplied = suppliedPassword(request);
  if (supplied !== null && sameText(supplied, password)) {
    return NextResponse.next();
  }

  return new NextResponse("Password required.", {
    status: 401,
    headers: { "WWW-Authenticate": 'Basic realm="PaperTrail"' },
  });
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|icon.svg).*)"],
};
