import { NextRequest, NextResponse } from "next/server";

const KIE_CREATE_TASK_URL = "https://api.kie.ai/api/v1/jobs/createTask";

export async function POST(req: NextRequest) {
  const apiKey = req.headers.get("x-kie-api-key")?.trim();
  if (!apiKey) {
    return NextResponse.json({ error: "Missing x-kie-api-key header." }, { status: 400 });
  }

  try {
    const body = await req.json();
    if (!body?.model || typeof body.model !== "string" || !body?.input || typeof body.input !== "object") {
      return NextResponse.json({ error: "Invalid createTask payload (requires model & input)." }, { status: 400 });
    }

    const upstream = await fetch(KIE_CREATE_TASK_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    });

    const data = await upstream.json().catch(() => ({}));
    const taskId = data?.data?.taskId;
    if (!upstream.ok || !taskId) {
      return NextResponse.json(
        {
          error: data?.msg || data?.message || `Kie.ai returned HTTP ${upstream.status}.`,
          code: data?.code,
        },
        { status: upstream.ok ? 400 : upstream.status }
      );
    }

    return NextResponse.json({ taskId });
  } catch {
    return NextResponse.json({ error: "Could not reach Kie.ai createTask endpoint." }, { status: 502 });
  }
}
