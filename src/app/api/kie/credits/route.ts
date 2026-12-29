import { NextRequest, NextResponse } from "next/server";

const KIE_CREDITS_URL = "https://api.kie.ai/api/v1/chat/credit";

export async function GET(req: NextRequest) {
  const apiKey = req.headers.get("x-kie-api-key")?.trim();
  if (!apiKey) {
    return NextResponse.json({ error: "Missing x-kie-api-key header." }, { status: 400 });
  }

  try {
    const upstream = await fetch(KIE_CREDITS_URL, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${apiKey}`,
      },
      cache: "no-store",
    });

    const data = await upstream.json().catch(() => ({}));
    if (!upstream.ok || (typeof data?.code === "number" && data.code !== 200)) {
      return NextResponse.json(
        { error: data?.msg || data?.message || `Kie.ai returned HTTP ${upstream.status}.` },
        { status: upstream.ok ? 401 : upstream.status }
      );
    }

    return NextResponse.json({
      ok: true,
      credits: typeof data?.data === "number" ? data.data : undefined,
    });
  } catch {
    return NextResponse.json({ error: "Could not reach Kie.ai credit endpoint." }, { status: 502 });
  }
}
