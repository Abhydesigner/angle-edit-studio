"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ArrowRight, Check, ChevronDown, Menu, Minus } from "lucide-react";
import { VIDEO_MODELS, formatUsd } from "@/lib/models";
import { ANGLE_PRESETS } from "@/lib/presets";
import styles from "@/app/home.module.css";

const SHOWCASE_IDS = [
  "close-up",
  "three-quarter",
  "side-shot",
  "top-down",
  "behind-shoulder",
  "low-angle",
];

const SHOWCASE_PRESETS = SHOWCASE_IDS.map(
  (id) => ANGLE_PRESETS.find((p) => p.id === id) ?? ANGLE_PRESETS[0]
);

const MOCK_ANGLES = ANGLE_PRESETS.slice(0, 6);

const CAN_DO = [
  {
    title: "Edit only the seconds you reframe",
    detail: "Mark 4-second angle cuts on a timeline instead of regenerating an entire 30-second video.",
  },
  {
    title: "Run digital punch-ins at $0",
    detail: "Close-up, Extreme close-up, and Dutch angle default to local FFmpeg crop and tilt with live playback preview.",
  },
  {
    title: "Use 10 camera angle presets",
    detail: "Includes Top down, Three-quarter, Side shot, Low angle, High angle, Wide, and Behind the shoulder.",
  },
  {
    title: "Bring your own Kie.ai key",
    detail: "Zero markup. Your key stays in localStorage or sessionStorage and forwards through a stateless CORS relay.",
  },
  {
    title: "Compare real model rates before generating",
    detail: "Switch between Muse Video 2.0, HappyWan, MAGI-2, Gemini Omni 1.2 Flash, Seedance 2.0 Mini, or any custom slug.",
  },
  {
    title: "Inspect exact API JSON and FFmpeg commands",
    detail: "Copy the payload sent to Kie.ai or grab ready-to-run FFmpeg trim and audio-merge commands.",
  },
];

const CANNOT_DO = [
  {
    title: "No automatic in-browser video stitching yet",
    detail: "AngleCut returns downloadable MP4 files per cut and FFmpeg commands to splice them with your original audio.",
  },
  {
    title: "Not built for handheld or multi-person shots",
    detail: "Works reliably on static, single-speaker talking-head clips filmed from one locked camera spot.",
  },
  {
    title: "No cloud accounts or saved project history",
    detail: "Phase 1 stores only your key and model choice in the browser. Reloading clears the timeline.",
  },
  {
    title: "Provider render times are outside our control",
    detail: "Depending on the model, a cut takes roughly 1 to 5 minutes at median latency (and up to 11 minutes on HappyWan).",
  },
  {
    title: "Lip-sync varies on reference-only models",
    detail: "MAGI-2 and Seedance 2.0 Mini run in reference mode, so timing can drift compared with native edit models.",
  },
  {
    title: "Uploaded clip links expire after 24 hours",
    detail: "Source videos uploaded to Kie.ai temporary storage are auto-deleted after 24 hours. Download finished cuts promptly.",
  },
];

const USERS = [
  {
    title: "Solo YouTubers",
    body: "Record on one tripod camera and add B-cam punch-ins, side cutaways, and top-down framing without buying a second body or lens.",
  },
  {
    title: "Podcast & short-form editors",
    body: "Break up long talking-head segments every 8 to 10 seconds while keeping the original clean microphone track untouched.",
  },
  {
    title: "Course & tutorial creators",
    body: "Test tighter framing for key explanations and use free digital crops first before spending credits on AI angles.",
  },
  {
    title: "Small studios & agencies",
    body: "Prototype camera blocking with real Kie.ai model rates on a client clip before committing to a full reshoot.",
  },
];

const FAQS = [
  {
    q: "Do I need an API key just to try the editor?",
    a: "No. You can open the studio, upload a local video, drag angle presets onto the timeline, preview free crop cuts live, inspect API JSON payloads, and copy FFmpeg commands without a key. A Kie.ai key is only required when submitting AI-rendered cuts.",
  },
  {
    q: "Where is my Kie.ai API key stored?",
    a: "Only in your browser, in either localStorage (remembered across tabs) or sessionStorage (this tab only). Requests pass through the stateless Next.js relay header to avoid browser CORS blocks and are not logged or stored on a server.",
  },
  {
    q: "Why are Close-up, Extreme close-up, and Dutch angle marked Free?",
    a: "Those three angles can be produced with digital crop or rotation on your original clip using FFmpeg instead of calling a video-generation model. They preview live on the player and cost $0 unless you manually switch them to AI Angle.",
  },
  {
    q: "How does AngleCut keep costs lower than regenerating the full clip?",
    a: "Instead of sending the full 30 seconds to a high-cost video model, you place short angle cuts (for example, two 4-second AI segments) and use free crops where possible. With Muse Video 2.0 at $0.03/s, 8 seconds of AI cuts costs about $0.24.",
  },
  {
    q: "Which resolutions does each model actually support?",
    a: "Muse Video 2.0 runs at 720p only. MAGI-2 runs at native 1080p only. Seedance 2.0 Mini supports 480p and 720p (max 15s). HappyWan and Gemini Omni 1.2 Flash support 480p, 720p, and 1080p. In the studio, unsupported resolutions are disabled so you never get a silent fallback.",
  },
  {
    q: "How do I put the finished cuts back into my video?",
    a: "Open Inspect API & FFmpeg in the studio. It generates the exact slice commands for each free crop and the final FFmpeg command to re-attach your original audio track after swapping in downloaded AI clips.",
  },
  {
    q: "How long do renders take, and what happens if a job fails?",
    a: "Median latency ranges from roughly 1 minute on Gemini Omni 1.2 Flash to 2 minutes on Muse Video 2.0 and 5 minutes on HappyWan. The studio polls for up to 12 minutes per job, and failed tasks on Kie.ai are not billed.",
  },
  {
    q: "Does this work for vertical 9:16 or handheld footage?",
    a: "The models receive adaptive or auto aspect ratio on supported slugs, so vertical talking heads can work if the camera is still. Handheld footage, heavy motion, or fast jump cuts inside one segment produce inconsistent results.",
  },
];

export function HomePage() {
  const [activeId, setActiveId] = useState<string>("three-quarter");
  const activePreset =
    SHOWCASE_PRESETS.find((p) => p.id === activeId) ?? SHOWCASE_PRESETS[0];

  const fourSecCost = activePreset.supportsFreeCrop ? "$0.00" : "$0.12";

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <div className={styles.headerInner}>
          <Link href="/" className={styles.brand} aria-label="AngleCut home">
            <span className={styles.brandMark} aria-hidden="true">
              <span />
              <span />
              <span />
              <span />
              <span />
              <span />
            </span>
            <span>AngleCut</span>
          </Link>

          <nav className={styles.navGroup} aria-label="Primary">
            <ul className={styles.navLinks}>
              <li>
                <a href="#how-it-works" className={styles.navLink}>
                  How it works
                </a>
              </li>
              <li>
                <a href="#capabilities" className={styles.navLink}>
                  Limits
                </a>
              </li>
              <li>
                <a href="#users" className={styles.navLink}>
                  Users
                </a>
              </li>
              <li>
                <a href="#faq" className={styles.navLink}>
                  FAQ
                </a>
              </li>
            </ul>

            <Link
              href="/studio"
              className={`${styles.headerCta} ${styles.headerCtaDesktop}`}
            >
              Open Studio
            </Link>

            <button
              type="button"
              className={styles.mobileMenuBtn}
              popoverTarget="home-mobile-menu"
              popoverTargetAction="toggle"
              aria-controls="home-mobile-menu"
            >
              <Menu size={16} aria-hidden="true" />
              <span>Menu</span>
            </button>

            <ul
              id="home-mobile-menu"
              className={styles.mobileMenu}
              {...({ popover: "auto" } as Record<string, string>)}
            >
              <li>
                <a href="#how-it-works">How it works</a>
              </li>
              <li>
                <a href="#capabilities">Capabilities &amp; limits</a>
              </li>
              <li>
                <a href="#users">Who it is for</a>
              </li>
              <li>
                <a href="#models">Models &amp; rates</a>
              </li>
              <li>
                <a href="#faq">FAQ</a>
              </li>
              <li className={styles.mobileMenuCta}>
                <Link href="/studio">Open Studio</Link>
              </li>
            </ul>
          </nav>
        </div>
      </header>

      <main>
        {/* Hero */}
        <section className={styles.hero}>
          <h1 className={styles.heroTitle}>
            Multi-angle cuts, from one still take.
          </h1>
          <p className={styles.heroSubtitle}>
            Upload a talking-head video, mark only the seconds you want to
            reframe, and generate those cuts with your own Kie.ai API key.
          </p>

          <div className={styles.heroActions}>
            <Link href="/studio" className={styles.primaryBtn}>
              Open Studio <ArrowRight size={16} aria-hidden="true" />
            </Link>
            <a href="#capabilities" className={styles.secondaryBtn}>
              Read what it can &amp; cannot do
            </a>
          </div>

          <div className={styles.angleShowcase}>
            <div
              className={styles.angleStrip}
              role="group"
              aria-label="Preview camera angles"
            >
              {SHOWCASE_PRESETS.map((preset) => {
                const isActive = preset.id === activeId;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    aria-pressed={isActive}
                    className={`${styles.angleStripBtn} ${
                      isActive ? styles.angleStripBtnActive : ""
                    }`}
                    onClick={() => setActiveId(preset.id)}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={preset.thumbnail}
                      alt=""
                      className={styles.angleStripThumb}
                    />
                    <span>{preset.label}</span>
                  </button>
                );
              })}
            </div>

            <figure className={styles.heroFrame}>
              <div className={styles.heroFrameMedia}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={activePreset.thumbnail}
                  alt={`${activePreset.label} example camera angle`}
                  className={styles.heroFrameImg}
                />
              </div>
              <figcaption className={styles.heroFrameMeta}>
                <div className={styles.heroFrameTitle}>
                  <strong>{activePreset.label}</strong>
                  <span>{activePreset.shortHint}</span>
                </div>
                <div className={styles.heroFrameStats}>
                  <span
                    className={
                      activePreset.supportsFreeCrop
                        ? styles.modeTextFree
                        : styles.modeTextAi
                    }
                  >
                    {activePreset.supportsFreeCrop
                      ? "Free FFmpeg crop"
                      : "AI re-angle cut"}
                  </span>
                  <span>{fourSecCost} / 4s cut</span>
                </div>
              </figcaption>
            </figure>
          </div>
        </section>

        {/* How it works */}
        <section
          id="how-it-works"
          className={`${styles.section} ${styles.sectionDivider}`}
        >
          <div className={styles.sectionHead}>
            <p className={styles.sectionEyebrow}>Workflow</p>
            <h2 className={styles.sectionTitle}>
              Built around short cuts, not full-clip re-renders.
            </h2>
          </div>

          <div className={styles.stepsGrid}>
            <div className={styles.stepCell}>
              <span className={styles.stepNumber}>01</span>
              <h3>Drop one talking-head video</h3>
              <p>
                MP4, MOV, or WebM filmed from a locked position, up to 30
                seconds works best. Your clip stays local until you click
                Generate.
              </p>
            </div>
            <div className={styles.stepCell}>
              <span className={styles.stepNumber}>02</span>
              <h3>Place cuts on the timeline</h3>
              <p>
                Drag any of 10 angle presets onto the bar. Resize start and end
                points, keep digital punch-ins free, and inspect the exact cost
                before spending a credit.
              </p>
            </div>
            <div className={styles.stepCell}>
              <span className={styles.stepNumber}>03</span>
              <h3>Generate and keep your audio</h3>
              <p>
                Submit only the AI cuts through your own Kie.ai key, download
                each MP4, and splice them back onto your original audio with the
                built-in FFmpeg commands.
              </p>
            </div>
          </div>
        </section>

        {/* What it can do / cannot do (Ambi sage wash) */}
        <section id="capabilities" className={styles.sageBand}>
          <div className={styles.section}>
            <div className={styles.capLayout}>
              <div className={styles.capIntro}>
                <p className={styles.sectionEyebrow}>Honest scope</p>
                <h2 className={styles.sectionTitle}>
                  What AngleCut does, and where it stops.
                </h2>
                <p>
                  This tool handles one narrow editing job: adding B-cam angle
                  changes to a static talking-head recording without paying to
                  regenerate footage you already like.
                </p>
              </div>

              <div className={styles.capListGrid}>
                <div className={styles.capColumn}>
                  <h3>What it can do</h3>
                  <ul className={styles.capList}>
                    {CAN_DO.map((item) => (
                      <li key={item.title}>
                        <Check
                          size={15}
                          className={styles.capMarkDo}
                          aria-hidden="true"
                        />
                        <div>
                          <strong>{item.title}</strong>
                          <span className={styles.capDetail}>{item.detail}</span>
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className={styles.capColumn}>
                  <h3>What it cannot do</h3>
                  <ul className={styles.capList}>
                    {CANNOT_DO.map((item) => (
                      <li key={item.title}>
                        <Minus
                          size={15}
                          className={styles.capMarkNo}
                          aria-hidden="true"
                        />
                        <div>
                          <strong>{item.title}</strong>
                          <span className={styles.capDetail}>{item.detail}</span>
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Models & Real Rates table (baked.design style) */}
        <section id="models" className={styles.section}>
          <div className={styles.sectionHead}>
            <p className={styles.sectionEyebrow}>Supported models</p>
            <h2 className={styles.sectionTitle}>
              Real per-second pricing, passed straight through.
            </h2>
            <p className={styles.sectionLead}>
              Rates below match the cost calculator inside the studio. You pay
              Kie.ai directly with your own API key.
            </p>
          </div>

          <div className={styles.tableWrap}>
            <table className={styles.compareTable}>
              <thead>
                <tr>
                  <th>Model</th>
                  <th>Starting rate</th>
                  <th>Resolutions</th>
                  <th>Billing &amp; notes</th>
                </tr>
              </thead>
              <tbody>
                {VIDEO_MODELS.filter((m) => m.id !== "custom").map((model) => {
                  const minRate = Math.min(
                    ...model.supportedResolutions.map((r) => model.ratePerSec[r])
                  );
                  return (
                    <tr key={model.id}>
                      <td>{model.name}</td>
                      <td>{formatUsd(minRate)}/s</td>
                      <td>{model.supportedResolutions.join(", ")}</td>
                      <td>
                        {model.billingNote} Median render:{" "}
                        {model.p50LatencyLabel}.
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        {/* Who it is for */}
        <section
          id="users"
          className={`${styles.section} ${styles.sectionDivider}`}
        >
          <div className={styles.sectionHead}>
            <p className={styles.sectionEyebrow}>Who uses it</p>
            <h2 className={styles.sectionTitle}>
              Made for people editing one-camera speech.
            </h2>
          </div>

          <div className={styles.usersGrid}>
            {USERS.map((user) => (
              <div key={user.title} className={styles.userCell}>
                <h3>{user.title}</h3>
                <p>{user.body}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Studio Preview Showcase (Wabi wash band) */}
        <section className={styles.washBand}>
          <div className={`${styles.section} ${styles.showcaseCenter}`}>
            <div className={styles.sectionHead}>
              <p className={styles.sectionEyebrow}>Workspace</p>
              <h2 className={styles.sectionTitle}>
                A quiet editor built for the cut, not the chrome.
              </h2>
              <p className={styles.sectionLead}>
                All 10 camera angles sit in a compact two-column rail beside the
                stage, timeline, and truthful model controls.
              </p>
            </div>

            <div className={styles.studioMockup} aria-hidden="true">
              <div className={styles.mockTopBar}>
                <span>
                  <strong>AngleCut</strong> / Studio
                </span>
                <span>1 Upload clip · 2 Place cuts · 3 Generate</span>
                <span>API Key · BYOK</span>
              </div>
              <div className={styles.mockBody}>
                <div className={styles.mockSidebar}>
                  {MOCK_ANGLES.map((angle) => (
                    <div key={angle.id} className={styles.mockAngleTile}>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={angle.thumbnail} alt="" />
                      <span>{angle.label}</span>
                    </div>
                  ))}
                </div>
                <div className={styles.mockStage}>
                  <div className={styles.mockPlayer}>
                    <div>
                      <strong>Drop a talking-head video</strong>
                      <div>Static camera, single speaker, up to 30s</div>
                    </div>
                  </div>
                  <div className={styles.mockTimeline}>
                    <div className={styles.mockCutFree}>
                      Close-up
                      <span>4.0s · Free crop</span>
                    </div>
                    <div className={styles.mockCutAi}>
                      Three-quarter
                      <span>4.0s · AI ($0.12)</span>
                    </div>
                    <div className={styles.mockCutAi}>
                      Side shot
                      <span>4.0s · AI ($0.12)</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div className={styles.showcaseCta}>
              <Link href="/studio" className={styles.primaryBtn}>
                Open Studio <ArrowRight size={16} aria-hidden="true" />
              </Link>
            </div>
          </div>
        </section>

        {/* Customer FAQ (Ghost hairline accordion) */}
        <section id="faq" className={styles.faqSection} aria-labelledby="faq-heading">
          <div className={styles.faqHeader}>
            <p className={styles.sectionEyebrow}>FAQ</p>
            <h2 id="faq-heading" className={styles.sectionTitle}>
              Frequently asked questions
            </h2>
          </div>

          <div className={styles.faqList}>
            {FAQS.map((item) => (
              <details key={item.q} className={styles.faqItem}>
                <summary className={styles.faqSummary}>
                  <span>{item.q}</span>
                  <ChevronDown
                    size={17}
                    className={styles.faqChevron}
                    aria-hidden="true"
                  />
                </summary>
                <p className={styles.faqAnswer}>{item.a}</p>
              </details>
            ))}
          </div>
        </section>
      </main>

      <footer className={styles.footer}>
        <div className={styles.footerInner}>
          <h2 className={styles.footerTitle}>
            Ready to place your first cut?
          </h2>
          <p className={styles.footerSub}>
            Open the studio to preview free crop angles immediately, or add your
            Kie.ai key to render new camera views.
          </p>
          <Link href="/studio" className={styles.footerCta}>
            Open Studio <ArrowRight size={16} aria-hidden="true" />
          </Link>
        </div>

        <div className={styles.footerBottom}>
          <span>AngleCut</span>
          <div className={styles.footerLinks}>
            <a href="#how-it-works">How it works</a>
            <a href="#capabilities">Limits</a>
            <a href="#models">Models</a>
            <a href="#faq">FAQ</a>
            <Link href="/studio">Studio</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
