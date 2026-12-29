import type { Metadata } from "next";
import { StudioApp } from "@/components/StudioApp";

export const metadata: Metadata = {
  title: "Studio — AngleCut",
  description:
    "Upload a static talking-head video, place camera angle cuts on the timeline, and generate only the edited segments with your own Kie.ai API key.",
};

export default function StudioPage() {
  return <StudioApp />;
}
