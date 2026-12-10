import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { CopyBody } from "./CopyBody";
import { ContactForm } from "./ContactForm";
import type { NativeRouteProps } from "./registry";

/** Contact — the working form is where the eye lands; approved copy around it. */
export function ContactPage({ content, config, route }: NativeRouteProps) {
  const { sections = [], faq = [] } = content;
  return (
    <>
      <SiteHeader config={config} route={route} />
      <main id="main" className="nb-page">
        <div className="nb-container nb-doc">
          <h1>{content.title}</h1>
          <CopyBody text={content.heroText} className="nb-hero-lede" />
          <ContactForm />
          {sections.map((section) => (
            <section key={section.id} className="nb-section" id={section.id}>
              <h2>{section.title}</h2>
              <CopyBody text={section.body} />
              {section.id === "what-to-write" ? (
                <figure className="nb-section-media">
                  <img
                    src="/images/contact-note.png"
                    alt="A flat illustration of a written note beside an envelope"
                    width={1200}
                    height={630}
                    loading="lazy"
                  />
                </figure>
              ) : null}
            </section>
          ))}
          {faq.length ? (
            <section className="nb-section" id="faq">
              <h2>Frequently asked questions</h2>
              {faq.map((item) => (
                <details key={item.question} className="nb-faq-item">
                  <summary>{item.question}</summary>
                  <CopyBody text={item.answer} />
                </details>
              ))}
            </section>
          ) : null}
        </div>
      </main>
      <SiteFooter config={config} />
    </>
  );
}

