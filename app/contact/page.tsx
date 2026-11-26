import type { Metadata } from "next";
import { whatsappHref } from "@/components/contact-options";
import { TrackedAnchor } from "@/components/cta-link";
import { EnquiryForm } from "@/components/enquiry-form";
import { Container } from "@/components/ui";
import { contact } from "@/config/site";
import { safeMailto, safeTel } from "@/lib/links";
import "@/components/enquiry-contact.css";

export const metadata: Metadata = {
  title: "Contact Adinn",
  description:
    "Tell Adinn about your business goal or requirement. Send an enquiry, call, WhatsApp or email the team.",
};

export default function ContactPage() {
  const email = safeMailto(contact.email);
  const phone = safeTel(contact.phone);
  const wa = whatsappHref();
  // "Madurai · Chennai" / "Bangalore · Coimbatore": the configured offices, two to a line
  const names = contact.offices.map((o) => o.name);
  const officeLines = Array.from({ length: Math.ceil(names.length / 2) }, (_, i) => names.slice(i * 2, i * 2 + 2).join(" · "));

  return (
    <div className="ct">
      <Container className="ct-wrap">
        <h1 className="ct-h1">
          Let’s <span className="ct-accent">talk.</span>
        </h1>
        <p className="ct-lead">Tell us what you need. We’ll help you find the right team.</p>

        <div className="ct-grid">
          <section id="enquiry" aria-label="Send an enquiry" className="scroll-mt-24">
            <EnquiryForm variant="contact" />
          </section>

          <aside aria-label="Contact details" className="ct-side">
            {(phone || email || wa) && (
              <section aria-labelledby="ct-contact-heading">
                <h2 id="ct-contact-heading">Contact</h2>
                <ul>
                  {phone && (
                    <li>
                      <TrackedAnchor event="phone_click" label="phone" href={phone}>
                        {contact.phone}
                      </TrackedAnchor>
                    </li>
                  )}
                  {email && (
                    <li>
                      <TrackedAnchor event="email_click" label="email" href={email}>
                        {contact.email}
                      </TrackedAnchor>
                    </li>
                  )}
                  {wa && (
                    <li>
                      <TrackedAnchor event="whatsapp_click" label="whatsapp" href={wa} target="_blank" rel="noopener noreferrer" className="ct-wa">
                        WhatsApp us <span aria-hidden="true">↗</span>
                        <span className="sr-only"> (opens in a new tab)</span>
                      </TrackedAnchor>
                    </li>
                  )}
                </ul>
              </section>
            )}
            {officeLines.length > 0 && (
              <section aria-labelledby="ct-offices-heading">
                <h2 id="ct-offices-heading">Our offices</h2>
                {officeLines.map((line) => (
                  <p key={line}>{line}</p>
                ))}
              </section>
            )}
          </aside>
        </div>
      </Container>
    </div>
  );
}
