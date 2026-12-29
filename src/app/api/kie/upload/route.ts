import { NextRequest, NextResponse } from "next/server";

const KIE_UPLOAD_URL = "https://kieai.redpandaai.co/api/file-stream-upload";

export async function POST(req: NextRequest) {
  const apiKey = req.headers.get("x-kie-api-key")?.trim();
  if (!apiKey) {
    return NextResponse.json({ error: "Missing x-kie-api-key header." }, { status: 400 });
  }

  try {
    const incoming = await req.formData();
    const file = incoming.get("file");
    if (!(file instanceof File)) {
      return NextResponse.json({ error: "No video file provided." }, { status: 400 });
    }

    const forward = new FormData();
    forward.append("file", file, file.name);
    forward.append("uploadPath", "angle-edit-studio");
    const requestedName = incoming.get("fileName");
    if (typeof requestedName === "string" && requestedName.trim()) {
      forward.append("fileName", requestedName.trim());
    }

    const upstream = await fetch(KIE_UPLOAD_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
      },
      body: forward,
    });

    const data = await upstream.json().catch(() => ({}));
    const downloadUrl = data?.data?.downloadUrl;
    if (!upstream.ok || !downloadUrl) {
      return NextResponse.json(
        { error: data?.msg || data?.message || `Kie.ai upload returned HTTP ${upstream.status}.` },
        { status: upstream.ok ? 502 : upstream.status }
      );
    }

    return NextResponse.json({
      downloadUrl,
      fileSize: data?.data?.fileSize,
      mimeType: data?.data?.mimeType,
    });
  } catch {
    return NextResponse.json({ error: "Failed to stream file to Kie.ai." }, { status: 502 });
  }
}
