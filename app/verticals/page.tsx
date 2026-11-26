import type { Metadata } from "next";
import { BriefBanner } from "@/components/services/brief-banner";
import { ServiceGrid } from "@/components/services/service-grid";
import { Container, PageHeader } from "@/components/ui";
import { ENQUIRY_HREF } from "@/lib/navigation";

export const metadata: Metadata = { title: "Our Services" };

export default function VerticalsPage() {
  return (
    <>
      <div className="pt-4 md:pt-8">
        <PageHeader title="Our Services">
          <p>Find the right service for your next campaign.</p>
        </PageHeader>
      </div>

      <Container className="pb-12 md:pb-16">
        <ServiceGrid />
      </Container>

      <BriefBanner href={ENQUIRY_HREF} />
    </>
  );
}
