import type { Metadata } from "next";
import { CapabilitiesStory } from "@/components/story/capabilities-story";
import { CtaBanner } from "@/components/ui";
import { ENQUIRY_HREF } from "@/lib/navigation";

export const metadata: Metadata = { title: "Explore Adinn" };

export default function ExplorePage() {
  return (
    <>
      <CapabilitiesStory />

      <CtaBanner
        title="Have a brief?"
        text="Tell us what you need."
        primary={{ href: ENQUIRY_HREF, label: "Discuss Your Project" }}
      />
    </>
  );
}
