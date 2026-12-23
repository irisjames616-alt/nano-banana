import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { CopyBody } from "./CopyBody";
import { SectionTable } from "./SectionTable";
import { ContactForm } from "./ContactForm";
import { BrandedFigure } from "./BrandedFigure";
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
          {content.updatedAt ? (
            <p className="nb-updated">
              Last updated: <time dateTime={content.updatedAt}>{new Date(`${content.updatedAt}T00:00:00`).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })}</time>
            </p>
          ) : null}
          <ContactForm />
          <BrandedFigure
            src="/images/slots/contact-note.png"
            alt="A note and envelope on the studio's peel-yellow ground: how to reach the Nano Banana team"
          />
          {sections.map((section) => (
            <section key={section.id} className="nb-section" id={section.id}>
              <h2>{section.title}</h2>
              <CopyBody text={section.body} />
              <SectionTable table={section.table ?? null} />
              {(section.items ?? []).length ? (
                <ul className="nb-doc-items">
                  {section.items!.map((item) => (
                    <li key={item.title}>
                      <strong>{item.title}</strong>
                      <CopyBody text={item.body} />
                    </li>
                  ))}
                </ul>
              ) : null}
            </section>
          ))}
          {faq.length ? (
            <section className="nb-section" id="faq">
              <h2>Frequently asked questions</h2>
              {faq.map((item) => (
                <details key={item.question} className="nb-faq">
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

