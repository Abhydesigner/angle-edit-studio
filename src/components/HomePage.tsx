"use client";

import React, { useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight, Check, ChevronDown, Menu, Minus } from "lucide-react";
import { VIDEO_MODELS, formatUsd } from "@/lib/models";
import { ANGLE_PRESETS, HERO_CAMERA_ICON } from "@/lib/presets";
import styles from "@/app/home.module.css";

const WORKFLOW_STEPS = [
  {
    num: "01",
    title: "Upload a single static clip",
    body: "Drop an MP4, MOV, or WebM filmed from one locked spot in 16:9 horizontal or 9:16 vertical.",
    image: ANGLE_PRESETS.find((p) => p.id === "wide")?.thumbnail ?? ANGLE_PRESETS[0].thumbnail,
    alt: "Wide talking-head studio frame",
  },
  {
    num: "02",
    title: "Place 8-second angle cuts on the timeline",
    body: "Filter all 10 camera angles by Low, Eye, or High height, drag cuts onto the bar, and keep digital crops free.",
    image:
      ANGLE_PRESETS.find((p) => p.id === "three-quarter")?.thumbnail ?? ANGLE_PRESETS[0].thumbnail,
    alt: "Three-quarter angle cutaway preview",
  },
  {
    num: "03",
    title: "Generate and splice with your audio",
    body: "Submit only the marked cuts through your own Kie.ai key, then run the generated FFmpeg command to keep original sound.",
    image: ANGLE_PRESETS.find((p) => p.id === "side-shot")?.thumbnail ?? ANGLE_PRESETS[0].thumbnail,
    alt: "Side profile talking-head frame",
  },
];

const CAN_DO = [
  {
    title: "8-second angle generation across all 10 shots",
    detail: "Place 8s cuts for any camera preset instead of paying to re-render the full 30-second recording.",
  },
  {
    title: "Free digital crop and tilt presets ($0)",
    detail: "Close-up, Extreme close-up, and Dutch angle preview live and render locally via FFmpeg.",
  },
  {
    title: "Horizontal 16:9 and vertical 9:16 framing",
    detail: "Switch orientation inside the studio and pass the chosen aspect ratio straight into API payloads.",
  },
  {
    title: "Direct BYOK relay with zero markup",
    detail: "Your Kie.ai key stays in localStorage or sessionStorage. Rates match the provider directly.",
  },
  {
    title: "Inspect exact API JSON & FFmpeg commands",
    detail: "Review every parameter before generating and copy ready-to-run slice and audio-merge commands.",
  },
];

const CANNOT_DO = [
  {
    title: "No automatic in-browser stitching yet",
    detail: "Downloads return separate MP4 clips per cut along with FFmpeg commands to merge them with original audio.",
  },
  {
    title: "Not meant for handheld or multi-speaker footage",
    detail: "Works reliably on static, single-speaker talking-head clips filmed from one locked camera spot.",
  },
  {
    title: "No cloud accounts or saved video history",
    detail: "Only your project name, orientation, and API key settings are saved locally in your browser.",
  },
  {
    title: "Provider queue times vary by model",
    detail: "Expect 1 to 5 minutes at median latency (and up to 11 minutes on HappyWan during peak load).",
  },
  {
    title: "Temporary upload links expire after 24 hours",
    detail: "Source videos uploaded to Kie.ai temporary storage auto-delete after 24 hours. Save finished cuts promptly.",
  },
];

const USERS = [
  {
    index: "01",
    title: "Solo YouTubers",
    body: "Record on one tripod camera and add punch-ins, side cutaways, and overhead views without a second camera body.",
  },
  {
    index: "02",
    title: "Podcast & clip editors",
    body: "Break up long talking-head segments every 8 seconds while preserving the clean original microphone track.",
  },
  {
    index: "03",
    title: "Course & tutorial makers",
    body: "Use zero-cost digital crops for key points and reserve AI angle cuts for moments that need a true camera shift.",
  },
  {
    index: "04",
    title: "Small studios & agencies",
    body: "Test framing ideas on a real client take with transparent per-second Kie.ai rates before scheduling a reshoot.",
  },
];

const FAQS = [
  {
    q: "Do I need an API key just to explore the studio?",
    a: "No. Open the studio to rename your project, toggle 16:9 or 9:16, filter angles by elevation, upload a local clip, preview free crops live, and copy FFmpeg commands without a key. You only need a Kie.ai key to run AI generation.",
  },
  {
    q: "Where is my Kie.ai API key stored?",
    a: "Only inside your browser (localStorage or sessionStorage). On server-hosted deployments, requests pass through a stateless CORS relay header and are never logged or stored.",
  },
  {
    q: "How much does an 8-second angle cut cost?",
    a: "Free crop angles (Close-up, Extreme close-up, Dutch angle) cost $0.00 via local FFmpeg. On the default Muse Video 2.0 model at $0.03/s, an 8-second AI cut costs about $0.24.",
  },
  {
    q: "Why are some resolutions disabled in the studio?",
    a: "Each video model supports its own resolution set. Muse Video 2.0 outputs 720p only, MAGI-2 outputs 1080p only, and Seedance 2.0 Mini outputs 480p or 720p. Disabling unsupported buttons avoids silent fallbacks.",
  },
  {
    q: "Can I edit vertical 9:16 Reels or Shorts?",
    a: "Yes. Switch the studio orientation toggle to 9:16 before exporting or inspecting your payload. Both the preview stage and the generated API request update to 9:16.",
  },
  {
    q: "How do I merge the finished cuts back onto my video?",
    a: "Click API & FFmpeg in the studio toolbar to copy the exact slice commands for free crops and the final command that re-attaches your original crisp audio track.",
  },
  {
    q: "How long do renders take, and what if a task fails?",
    a: "Median render times range from roughly 1 minute (Gemini Omni 1.2 Flash) to 2 minutes (Muse Video 2.0) and 5 minutes (HappyWan). Failed tasks cost $0 on Kie.ai.",
  },
];

export function HomePage() {
  const mainRef = useRef<HTMLElement>(null);
  const rafRef = useRef<number | null>(null);
  const [activeId, setActiveId] = useState<string>("three-quarter");

  const activePreset = ANGLE_PRESETS.find((p) => p.id === activeId) ?? ANGLE_PRESETS[0];
  const eightSecCost = activePreset.supportsFreeCrop ? "$0.00" : "$0.24";

  const handlePointerMove = (e: React.PointerEvent<HTMLElement>) => {
    const el = mainRef.current;
    if (!el || e.pointerType === "touch") return;
    const rect = el.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const nx = ((e.clientX - window.innerWidth / 2) / (window.innerWidth / 2)) || 0;
    const ny = ((e.clientY - Math.min(window.innerHeight, 900) / 2) / (Math.min(window.innerHeight, 900) / 2)) || 0;
    const clampedNx = Math.max(-1, Math.min(1, nx));
    const clampedNy = Math.max(-1, Math.min(1, ny));

    if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    rafRef.current = requestAnimationFrame(() => {
      el.style.setProperty("--mx", `${x.toFixed(1)}px`);
      el.style.setProperty("--my", `${y.toFixed(1)}px`);
      el.style.setProperty("--nx", clampedNx.toFixed(3));
      el.style.setProperty("--ny", clampedNy.toFixed(3));
    });
  };

  const handlePointerLeave = () => {
    const el = mainRef.current;
    if (!el) return;
    if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    el.style.setProperty("--nx", "0");
    el.style.setProperty("--ny", "0");
  };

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
                <a href="#models" className={styles.navLink}>
                  Models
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

            <Link href="/studio" className={`${styles.headerCta} ${styles.headerCtaDesktop}`}>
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
                <a href="#models">Models &amp; rates</a>
              </li>
              <li>
                <a href="#users">Who it is for</a>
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

      <main
        ref={mainRef}
        className={styles.mainInteractive}
        onPointerMove={handlePointerMove}
        onPointerLeave={handlePointerLeave}
      >
        {/* Full-width Hero with mouse-reactive dot grid, 3D cinema icon, and 8s angle selector */}
        <div className={styles.heroWrap}>
          <div className={styles.heroDotGrid} aria-hidden="true" />
          <div className={styles.heroGlow} aria-hidden="true" />

          <section className={styles.hero}>
            <div className={styles.hero3dIconWrap} aria-hidden="true">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={HERO_CAMERA_ICON} alt="" className={styles.hero3dIcon} />
            </div>

            <h1 className={styles.heroTitle}>Multi-angle cuts, from one still take.</h1>
            <p className={styles.heroSubtitle}>
              Upload a talking-head video in 16:9 or 9:16, place 8-second camera cuts on the
              timeline, and pay only for those seconds with your own Kie.ai API key.
            </p>

            <div className={styles.heroActions}>
              <Link href="/studio" className={styles.primaryBtn}>
                Open Studio <ArrowRight size={16} aria-hidden="true" />
              </Link>
              <a href="#capabilities" className={styles.secondaryBtn}>
                Capabilities &amp; limits
              </a>
            </div>

            <div className={styles.angleShowcase}>
              <div
                className={styles.angleStrip}
                role="group"
                aria-label="Preview all 10 camera angles"
              >
                {ANGLE_PRESETS.map((preset) => {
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
                      <img src={preset.thumbnail} alt="" className={styles.angleStripThumb} />
                      <span>{preset.label}</span>
                    </button>
                  );
                })}
              </div>

              <div className={styles.heroFrameStage}>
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
                          activePreset.supportsFreeCrop ? styles.modeTextFree : styles.modeTextAi
                        }
                      >
                        {activePreset.supportsFreeCrop
                          ? "8s Free FFmpeg crop"
                          : "8s AI video generation"}
                      </span>
                      <span>{eightSecCost} / 8s shot</span>
                    </div>
                  </figcaption>
                </figure>
              </div>
            </div>
          </section>
        </div>

        {/* Visual 3-Step Workflow */}
        <section id="how-it-works" className={styles.section}>
          <div className={styles.sectionHeadRow}>
            <div className={styles.sectionHead}>
              <p className={styles.sectionEyebrow}>Workflow</p>
              <h2 className={styles.sectionTitle}>Three steps from one camera to multi-cam.</h2>
            </div>
            <Link href="/studio" className={styles.secondaryBtn}>
              Try in Studio <ArrowRight size={15} aria-hidden="true" />
            </Link>
          </div>

          <div className={styles.stepsGrid}>
            {WORKFLOW_STEPS.map((step) => (
              <article key={step.num} className={styles.stepCard}>
                <div className={styles.stepVisual}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={step.image} alt={step.alt} />
                </div>
                <div className={styles.stepBody}>
                  <span className={styles.stepNumber}>{step.num}</span>
                  <h3>{step.title}</h3>
                  <p>{step.body}</p>
                </div>
              </article>
            ))}
          </div>
        </section>

        {/* Redesigned Capabilities vs Limitations band */}
        <section id="capabilities" className={styles.stoneBand}>
          <div className={styles.section}>
            <div className={styles.sectionHeadRow}>
              <div className={styles.sectionHead}>
                <p className={styles.sectionEyebrow}>Honest scope</p>
                <h2 className={styles.sectionTitle}>What it handles well, and where it stops.</h2>
                <p className={styles.sectionLead}>
                  Built for one specific job: reframing static talking-head clips without paying to
                  regenerate footage that already works.
                </p>
              </div>
            </div>

            <div className={styles.capCardsGrid}>
              <div className={styles.capPanelDo}>
                <div className={styles.capPanelHeader}>
                  <h3>Built for</h3>
                  <span className={styles.capCount}>{CAN_DO.length} items</span>
                </div>
                <ul className={styles.capList}>
                  {CAN_DO.map((item) => (
                    <li key={item.title}>
                      <Check size={16} className={styles.capMarkDo} aria-hidden="true" />
                      <div>
                        <strong>{item.title}</strong>
                        <span className={styles.capDetail}>{item.detail}</span>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>

              <div className={styles.capPanelNo}>
                <div className={styles.capPanelHeader}>
                  <h3>Not built for</h3>
                  <span className={styles.capCount}>{CANNOT_DO.length} limits</span>
                </div>
                <ul className={styles.capList}>
                  {CANNOT_DO.map((item) => (
                    <li key={item.title}>
                      <Minus size={16} className={styles.capMarkNo} aria-hidden="true" />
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
        </section>

        {/* Model Rates Cards (full-width 5-column row) */}
        <section id="models" className={styles.section}>
          <div className={styles.sectionHeadRow}>
            <div className={styles.sectionHead}>
              <p className={styles.sectionEyebrow}>Supported models</p>
              <h2 className={styles.sectionTitle}>Direct per-second rates from Kie.ai.</h2>
              <p className={styles.sectionLead}>
                Every rate below feeds the live calculator inside the studio. Estimated 8s cost
                includes input-video billing where applicable.
              </p>
            </div>
          </div>

          <div className={styles.modelsGrid}>
            {VIDEO_MODELS.filter((m) => m.id !== "custom").map((model) => {
              const minRate = Math.min(...model.supportedResolutions.map((r) => model.ratePerSec[r]));
              const mult = model.billsInputVideo ? 2 : 1;
              const est8s = minRate * 8 * mult;
              const isDefault = model.id === "muse/video-2-0";
              return (
                <article
                  key={model.id}
                  className={`${styles.modelCard} ${isDefault ? styles.modelCardDefault : ""}`}
                >
                  <div className={styles.modelCardTop}>
                    <div className={styles.modelNameRow}>
                      <h3>{model.name}</h3>
                      {isDefault && <span className={styles.modelDefaultLabel}>Default</span>}
                    </div>
                    <div className={styles.modelRate}>
                      {formatUsd(minRate)}
                      <span>/s</span>
                    </div>
                    <span className={styles.modelEightSec}>
                      ~{formatUsd(est8s)} per 8s shot{model.billsInputVideo ? " (in+out)" : ""}
                    </span>
                  </div>
                  <p className={styles.modelMeta}>
                    {model.supportedResolutions.join(", ")} · Median {model.p50LatencyLabel} · Max{" "}
                    {model.maxDurationSec}s
                  </p>
                </article>
              );
            })}
          </div>
        </section>

        {/* 4-Column Users Section */}
        <section id="users" className={`${styles.section} ${styles.sectionDivider}`}>
          <div className={styles.sectionHeadRow}>
            <div className={styles.sectionHead}>
              <p className={styles.sectionEyebrow}>Who uses it</p>
              <h2 className={styles.sectionTitle}>Made for single-camera speaking video.</h2>
            </div>
          </div>

          <div className={styles.usersGrid}>
            {USERS.map((user) => (
              <article key={user.title} className={styles.userCard}>
                <span className={styles.userIndex}>{user.index}</span>
                <h3>{user.title}</h3>
                <p>{user.body}</p>
              </article>
            ))}
          </div>
        </section>

        {/* Workspace Preview Band */}
        <section className={styles.washBand}>
          <div className={`${styles.section} ${styles.showcaseCenter}`}>
            <div className={styles.sectionHead}>
              <p className={styles.sectionEyebrow}>Studio</p>
              <h2 className={styles.sectionTitle}>Everything sits on one calm screen.</h2>
              <p className={styles.sectionLead}>
                Rename projects inline, filter camera angles by height, switch between 16:9 and
                9:16, and check real model costs before rendering.
              </p>
            </div>

            <div className={styles.studioMockup} aria-hidden="true">
              <div className={styles.mockTopBar}>
                <span>
                  <strong>AngleCut</strong> / My podcast episode
                </span>
                <span>1 Upload clip · 2 Place cuts · 3 Generate</span>
                <span>16:9 · 9:16</span>
              </div>
              <div className={styles.mockBody}>
                <div className={styles.mockSidebar}>
                  {ANGLE_PRESETS.slice(0, 6).map((angle) => (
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
                      <div>16:9 horizontal or 9:16 vertical · Up to 30s</div>
                    </div>
                  </div>
                  <div className={styles.mockTimeline}>
                    <div className={styles.mockCutFree}>
                      Close-up
                      <span>8.0s · Free crop</span>
                    </div>
                    <div className={styles.mockCutAi}>
                      Three-quarter
                      <span>8.0s · AI ($0.24)</span>
                    </div>
                    <div className={styles.mockCutAi}>
                      Side shot
                      <span>8.0s · AI ($0.24)</span>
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

        {/* FAQ */}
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
                  <ChevronDown size={17} className={styles.faqChevron} aria-hidden="true" />
                </summary>
                <p className={styles.faqAnswer}>{item.a}</p>
              </details>
            ))}
          </div>
        </section>
      </main>

      {/* Multi-Column Standard Website Footer */}
      <footer className={styles.footer}>
        <div className={styles.footerMain}>
          <div className={styles.footerBrandBlock}>
            <Link href="/" className={styles.footerBrand}>
              <span className={styles.footerBrandMark} aria-hidden="true">
                <span />
                <span />
                <span />
                <span />
                <span />
                <span />
              </span>
              <span>AngleCut</span>
            </Link>
            <p className={styles.footerBrandDesc}>
              Multi-angle talking-head editor built for short 8-second cuts with bring-your-own
              Kie.ai API keys.
            </p>
            <Link href="/studio" className={styles.footerCta}>
              Open Studio <ArrowRight size={15} aria-hidden="true" />
            </Link>
          </div>

          <div className={styles.footerCol}>
            <h3>Product</h3>
            <ul>
              <li>
                <Link href="/studio">Open Studio</Link>
              </li>
              <li>
                <a href="#how-it-works">How it works</a>
              </li>
              <li>
                <a href="#capabilities">Capabilities &amp; limits</a>
              </li>
              <li>
                <a href="#models">Models &amp; rates</a>
              </li>
            </ul>
          </div>

          <div className={styles.footerCol}>
            <h3>Camera Angles</h3>
            <ul>
              <li>
                <Link href="/studio">Close-up (Free)</Link>
              </li>
              <li>
                <Link href="/studio">Three-quarter</Link>
              </li>
              <li>
                <Link href="/studio">Side shot</Link>
              </li>
              <li>
                <Link href="/studio">Top down</Link>
              </li>
              <li>
                <Link href="/studio">Behind the shoulder</Link>
              </li>
            </ul>
          </div>

          <div className={styles.footerCol}>
            <h3>Resources</h3>
            <ul>
              <li>
                <a href="#faq">FAQ</a>
              </li>
              <li>
                <a href="#users">Who it is for</a>
              </li>
              <li>
                <a href="https://kie.ai/api-key" target="_blank" rel="noopener noreferrer">
                  Get a Kie.ai key
                </a>
              </li>
              <li>
                <a
                  href="https://github.com/Abhydesigner/angle-edit-studio"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  GitHub repository
                </a>
              </li>
            </ul>
          </div>
        </div>

        <div className={styles.footerBottom}>
          <span className={styles.footerCredit}>
            made with love{" "}
            <a href="https://github.com/Abhydesigner" target="_blank" rel="noopener noreferrer">
              @abhydesigner
            </a>
          </span>
          <span>© 2026 AngleCut · Bring Your Own Key (BYOK)</span>
        </div>
      </footer>
    </div>
  );
}
