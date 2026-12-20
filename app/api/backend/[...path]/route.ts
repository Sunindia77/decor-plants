import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";

function backendUrl(request: NextRequest, path: string[]): string {
  const base = (process.env.PYTHON_BACKEND_URL ?? "http://127.0.0.1:8000").replace(/\/$/, "");
  const suffix = path.map((segment) => encodeURIComponent(segment)).join("/");
  const apiPrefix = suffix.startsWith("api/") ? "" : "api/";
  return `${base}/${apiPrefix}${suffix}${request.nextUrl.search}`;
}

async function proxy(request: NextRequest, path: string[], method: "GET" | "POST"): Promise<NextResponse> {
  try {
    const headers = new Headers();
    for (const name of ["authorization", "cookie", "content-type", "x-razorpay-signature"]) {
      const value = request.headers.get(name);
      if (value) headers.set(name, value);
    }

    const response = await fetch(backendUrl(request, path), {
      method,
      headers,
      body: method === "POST" ? await request.text() : undefined,
      cache: "no-store",
    });

    return new NextResponse(await response.text(), {
      status: response.status,
      headers: { "Content-Type": response.headers.get("content-type") ?? "application/json" },
    });
  } catch {
    return NextResponse.json(
      { success: false, error: "The Python API service is unavailable." },
      { status: 503 },
    );
  }
}

export async function GET(request: NextRequest, context: { params: Promise<{ path: string[] }> }) {
  const { path } = await context.params;
  return proxy(request, path, "GET");
}

export async function POST(request: NextRequest, context: { params: Promise<{ path: string[] }> }) {
  const { path } = await context.params;
  return proxy(request, path, "POST");
}
