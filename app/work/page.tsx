import type { Metadata } from "next";
import Image from "next/image";
import { CaseFilm } from "@/components/home/case-film";
import { CtaLink } from "@/components/cta-link";
import { BriefBanner } from "@/components/services/brief-banner";
import { Container, PageHeader } from "@/components/ui";
import { cases } from "@/lib/cases";
import { ENQUIRY_HREF } from "@/lib/navigation";
import "./work.css";

export const metadata: Metadata = {
  title: "Our Work",
  description: "Campaign films from Adinn clients including SPR India, Dalmia Cement, Hatsun and Havells.",
};

export default function WorkPage() {
  return (
    <div className="work-page">
      <header className="work-page-intro">
        <PageHeader title="Work we’ve delivered.">
          <p>A closer look at our client campaigns.</p>
        </PageHeader>
      </header>
      <Container className="pb-9 md:pb-14">
        <ul className="grid auto-rows-fr gap-6 md:grid-cols-2">
          {cases.map((c) => (
            <li key={c.id} id={c.id} className="work-card">
              <div className="work-card-logo">
                {c.logo && (
                  <Image
                    src={`/clients/${c.logo.file}.webp`}
                    alt=""
                    width={c.logo.w}
                    height={c.logo.h}
                    sizes="160px"
                    className="work-card-brand"
                  />
                )}
              </div>
              <h2>{c.client}</h2>
              {c.note && <p className="work-card-note">{c.note}</p>}
              <div className="work-card-actions">
                <CaseFilm src={c.video} client={c.client} />
                <CtaLink href={ENQUIRY_HREF} label={`work_${c.id}`} className="work-card-enquiry">
                  Discuss a similar project
                </CtaLink>
              </div>
            </li>
          ))}
        </ul>
      </Container>
      <BriefBanner
        title="Have a project in mind?"
        text="Tell us what you want to achieve."
        buttonLabel="Discuss your project"
        href={ENQUIRY_HREF}
      />
    </div>
  );
}
