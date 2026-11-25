import Image from "next/image";
import Link from "next/link";
import { BackToTop } from "@/components/footer-back-to-top";
import { FooterReveal } from "@/components/footer-reveal";
import { FooterYear } from "@/components/footer-year";
import { ReviewNotesToggle } from "@/components/review-notes";
import { contact, social } from "@/config/site";
import { photos } from "@/lib/images";
import { safeHttpUrl, safeMailto, safeTel } from "@/lib/links";
import { mainNav } from "@/lib/navigation";
import "./footer.css";

const icons: Record<string, React.ReactNode> = {
  LinkedIn: (
    <path d="M20.45 20.45h-3.56v-5.57c0-1.33-.03-3.04-1.85-3.04-1.85 0-2.14 1.45-2.14 2.94v5.67H9.35V9h3.41v1.56h.05c.48-.9 1.64-1.85 3.37-1.85 3.6 0 4.27 2.37 4.27 5.46v6.28zM5.34 7.43a2.06 2.06 0 1 1 0-4.12 2.06 2.06 0 0 1 0 4.12zM7.12 20.45H3.56V9h3.56v11.45z" />
  ),
  Instagram: (
    <>
      <rect x="3.5" y="3.5" width="17" height="17" rx="5" fill="none" stroke="currentColor" strokeWidth="1.8" />
      <circle cx="12" cy="12" r="4" fill="none" stroke="currentColor" strokeWidth="1.8" />
      <circle cx="17.2" cy="6.8" r="1.1" />
    </>
  ),
  Facebook: (
    <path d="M13.5 21v-8h2.7l.4-3.2h-3.1V7.8c0-.9.25-1.5 1.55-1.5h1.65V3.45C16.4 3.4 15.4 3.3 14.3 3.3c-2.4 0-4 1.45-4 4.1v2.4H7.6V13h2.7v8h3.2z" />
  ),
  YouTube: (
    <path d="M21.6 7.2a2.5 2.5 0 0 0-1.75-1.77C18.3 5 12 5 12 5s-6.3 0-7.85.43A2.5 2.5 0 0 0 2.4 7.2C2 8.76 2 12 2 12s0 3.24.4 4.8a2.5 2.5 0 0 0 1.75 1.77C5.7 19 12 19 12 19s6.3 0 7.85-.43a2.5 2.5 0 0 0 1.75-1.77C22 15.24 22 12 22 12s0-3.24-.4-4.8zM10 15V9l5.2 3L10 15z" />
  ),
};

/**
 * Footer: an illustrative scene in black and white. Colour shows only inside a soft circle that follows the mouse (a CSS mask over
 * a second, colour copy of the picture); it is all colour on touch screens and while keyboard focus is inside. The text above never changes. The
 * background is a generated illustration, not a photograph of Adinn's premises. All styles are scoped with `.ft-`.
 */
export function Footer() {
  const email = safeMailto(contact.email);
  const phone = safeTel(contact.phone);
  const socials = social.flatMap((s) => {
    const url = safeHttpUrl(s.url);
    return url && icons[s.label] ? [{ label: s.label, url }] : [];
  });

  return (
    <footer className="ft">
      <div className="ft-bg" aria-hidden="true">
        <Image src="/footer/footer-bg.webp" alt="" fill sizes="100vw" quality={75} className="ft-img ft-gray" />
        <div className="ft-color">
          <Image src="/footer/footer-bg.webp" alt="" fill sizes="100vw" quality={75} className="ft-img" />
        </div>
      </div>
      <FooterReveal />
      <div className="ft-shade" aria-hidden="true" />

      <div className="ft-inner">
        <div className="ft-cols">
          <div className="ft-brand">
            <Link href="/" aria-label="ADINN Advertising Services Ltd., home" className="ft-logo">
              <Image src="/Adinn-dark-bg.png" alt="" width={2064} height={804} sizes="140px" />
            </Link>
            <h2 className="ft-h">
              Ideas that
              <br />
              reach people.
            </h2>
            <p className="ft-copy">Outdoor, roadshows, events, signage, fixtures, print, wall advertising and digital.</p>
            <p className="ft-copy">One brief. One connected team.</p>
          </div>

          <nav aria-label="Footer" className="ft-nav">
            <ul>
              {mainNav.map((item) => (
                <li key={item.href}>
                  <Link href={item.href}>{item.label}</Link>
                </li>
              ))}
            </ul>
          </nav>

          <div className="ft-touch">
            <p className="ft-k">Get in touch</p>
            <Link href="/#enquiry" className="ft-cta">
              Start a conversation <span aria-hidden="true">↗</span>
            </Link>
            <ul className="ft-lines">
              {email && (
                <li>
                  <a href={email}>{contact.email}</a>
                </li>
              )}
              {phone && (
                <li>
                  <a href={phone}>{contact.phone}</a>
                </li>
              )}
            </ul>
            <p className="ft-places">
              Madurai · Chennai
              <br />
              Bangalore · Coimbatore
            </p>
            {socials.length > 0 && (
              <ul className="ft-social">
                {socials.map((s) => (
                  <li key={s.label}>
                    <a href={s.url} aria-label={s.label} target="_blank" rel="noopener noreferrer">
                      <svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor" aria-hidden="true">
                        {icons[s.label]}
                      </svg>
                    </a>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        <p className="ft-word" aria-hidden="true">
          ADINN
        </p>

        <div className="ft-bar">
          <p>
            © <FooterYear /> Adinn Advertising Services Ltd.
          </p>
          <div className="ft-bar-links">
            <Link href="/privacy">Privacy Policy</Link>
            <BackToTop className="ft-top" />
          </div>
        </div>

        <div className="ft-meta">
          <p>Internal review prototype. Content is draft until approved.</p>
          <details>
            <summary>Photo credits</summary>
            <p>Photographs elsewhere on the site are illustrative and are not Adinn projects. Via Wikimedia Commons:</p>
            <ul>
              {Object.entries(photos).map(([key, p]) => (
                <li key={key}>
                  <a href={p.credit.page}>{p.subject}</a>, {p.credit.author}, {p.credit.license}
                </li>
              ))}
            </ul>
          </details>
          <ReviewNotesToggle />
        </div>
      </div>
    </footer>
  );
}
