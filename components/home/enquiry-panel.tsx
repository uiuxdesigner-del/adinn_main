import { Instrument_Serif } from "next/font/google";
import { TrackedAnchor } from "@/components/cta-link";
import { EnquiryForm } from "@/components/enquiry-form";
import { contact } from "@/config/site";
import { safeMailto, safeTel } from "@/lib/links";
import "./enquiry-panel.css";

/** The display serif is used only for the large "Let's talk business." headline. */
const serif = Instrument_Serif({ subsets: ["latin"], weight: "400", style: ["normal", "italic"], display: "swap" });

/**
 * Homepage enquiry section (anchor #enquiry): a warm-grey panel on a charcoal ground, contact details at the upper left, the
 * enquiry form at the upper right and an oversized headline along the bottom. The charcoal shading is plain CSS gradients
 * behind the content. The form is the site's one EnquiryForm (same endpoint, validation and spam protection).
 */
export function EnquiryPanel() {
  const tel = safeTel(contact.phone);
  const mail = safeMailto(contact.email);
  const wa =
    contact.whatsapp && /^\d{8,15}$/.test(contact.whatsapp)
      ? `https://wa.me/${contact.whatsapp}?text=${encodeURIComponent("Hello Adinn, I would like to discuss a marketing requirement.")}`
      : null;

  return (
    <section id="enquiry" aria-labelledby="final-heading" className="eq-section">
      <div className="eq-panel">
        <div className="eq-shade" aria-hidden="true" />
        <div className="eq-top">
          <div className="eq-contact">
            <div className="eq-intro">
              <p className="eq-intro-h">Your next campaign starts here.</p>
              <p className="eq-intro-p">Tell us what you have in mind. We’ll help you find the right team.</p>
            </div>
            {(tel || wa) && (
              <div className="eq-group">
                <p className="eq-k">Talk to us</p>
                {tel && (
                  <TrackedAnchor event="phone_click" label="phone" href={tel} className="eq-big">
                    {contact.phone}
                  </TrackedAnchor>
                )}
                {wa && (
                  <TrackedAnchor event="whatsapp_click" label="whatsapp" href={wa} className="eq-line" target="_blank" rel="noopener noreferrer">
                    WhatsApp us <span aria-hidden="true">↗</span>
                    <span className="sr-only"> (opens in a new tab)</span>
                  </TrackedAnchor>
                )}
              </div>
            )}
            {mail && contact.email && (
              <div className="eq-group">
                <p className="eq-k">Email</p>
                <TrackedAnchor event="email_click" label="email" href={mail} className="eq-big">
                  {contact.email}
                </TrackedAnchor>
              </div>
            )}
          </div>
          <div className="eq-formwrap">
            <h2 id="final-heading" className="eq-title">
              Tell us what your business needs to achieve.
            </h2>
            <EnquiryForm source="home" variant="panel" />
          </div>
        </div>
        <p className={`eq-word ${serif.className}`}>
          Let’s talk <em>business.</em>
        </p>
      </div>
    </section>
  );
}
