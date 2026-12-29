import { NextRequest, NextResponse } from "next/server";

const KIE_STATUS_URL = "https://api.kie.ai/api/v1/jobs/recordInfo";

export async function GET(req: NextRequest) {
  const apiKey = req.headers.get("x-kie-api-key")?.trim();
  const taskId = req.nextUrl.searchParams.get("taskId")?.trim();

  if (!apiKey) {
    return NextResponse.json({ error: "Missing x-kie-api-key header." }, { status: 400 });
  }
  if (!taskId) {
    return NextResponse.json({ error: "Missing taskId query parameter." }, { status: 400 });
  }

  try {
    const upstream = await fetch(`${KIE_STATUS_URL}?taskId=${encodeURIComponent(taskId)}`, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${apiKey}`,
      },
      cache: "no-store",
    });

    const data = await upstream.json().catch(() => ({}));
    if (!upstream.ok || !data?.data) {
      return NextResponse.json(
        { state: "fail", error: data?.msg || `Kie.ai returned HTTP ${upstream.status}.` },
        { status: upstream.ok ? 400 : upstream.status }
      );
    }

    const record = data.data;
    let resultUrl: string | undefined;
    if (record.resultJson) {
      try {
        const parsed = typeof record.resultJson === "string" ? JSON.parse(record.resultJson) : record.resultJson;
        const urls = parsed?.resultUrls;
        if (Array.isArray(urls) && typeof urls[0] === "string") {
          resultUrl = urls[0];
        } else if (typeof parsed?.videoUrl === "string") {
          resultUrl = parsed.videoUrl;
        }
      } catch {
        // Ignore unparseable resultJson while task is in progress
      }
    }

    return NextResponse.json({
      state: record.state || "waiting",
      resultUrl,
      error: record.failMsg || undefined,
    });
  } catch {
    return NextResponse.json({ state: "fail", error: "Could not reach Kie.ai status endpoint." }, { status: 502 });
  }
}
