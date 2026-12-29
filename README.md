# AngleCut — AI Video Angle Editor (Phase 1 · BYOK)

A cost-effective Next.js talking-head camera-angle editor inspired by Orbis Studio's Angle Edit workflow. Built so users bring their own **Kie.ai** API key (Phase 1) and designed with a clean `VideoProvider` adapter so Phase 2 paid credits/backend can drop right in without rewriting the UI.

## Features (Phase 1)
- **3-step studio workspace**: Upload talking-head clip (up to 30s) → drag any of 10 angle presets onto the timeline → pick resolution & generate.
- **10 cohesive angle presets** (`Top down`, `Three-quarter`, `Side shot`, `Low angle`, `High angle`, `Close-up`, `Wide`, `Behind the shoulder`, `Dutch angle`, `Extreme close-up`) with `Low / Eye level / High` elevation toggle and lightbox preview.
- **Live cost savings engine**: Compares **Muse Video 2.0** (default, \$0.03/s 720p), **HappyWan**, **MAGI-2** (1080p), **Gemini Omni 1.2 Flash**, **Seedance 2.0 Mini**, and **Custom Model IDs** against a full-30s Seedance 2.5 baseline.
- **Free digital cuts (\$0)**: `Close-up`, `Extreme close-up`, and `Dutch angle` default to zero-cost local FFmpeg crop/rotate (with live CSS preview during video playback).
- **BYOK API Key Modal**: Store your key in `localStorage` or `sessionStorage`, test credits live, pick default model, or paste any custom Kie.ai model slug.
- **Stateless Kie.ai CORS Relay (`/api/kie/*`)**: Forwards `x-kie-api-key` directly to `api.kie.ai` / `kieai.redpandaai.co` with zero logging or database storage.

## Local Development
```bash
npm install
npm run dev
```

## Phase 2 Roadmap (Drop-in Upgrade)
1. Replace `KieByokProvider` in `src/lib/provider.ts` with a `ManagedSaasProvider` pointing at your backend routes.
2. Add Auth + Postgres (user accounts, credit ledger, task records) + Stripe/Razorpay top-ups.
3. Move `KIE_API_KEY` to server env, upload source clips to Cloudflare R2/S3, and attach Kie.ai HMAC-verified `callBackUrl` webhooks (plus automatic refunds on failed tasks).
4. Run FFmpeg trimming/splicing server-side (and optionally chain `Kie Video Upscaler` at \$0.0075/s).
