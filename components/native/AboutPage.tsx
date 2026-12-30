import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { CopyBody } from "./CopyBody";
import { SectionTable } from "./SectionTable";
import type { NativeRouteProps } from "./registry";

/**
 * /about/ — the entity-hub trust page: who runs the site, what it is and is
 * not, the independence statement and the FAQ. Same family as the legal
 * pages: one reading column under the shared header and footer, the approved
 * copy rendered as written, with the hero calls to action under the lede.
 */
export function AboutPage({ content, config, route }: NativeRouteProps) {
  const { sections = [], faq = [], ctas = [] } = content;
  return (
    <>
      <SiteHeader config={config} route={route} />
      <main id="main" className="nb-page">
        <div className="nb-container nb-doc">
          <h1>{content.h1}</h1>
          {content.updatedAt ? (
            <p className="nb-updated">
              Last updated: <time dateTime={content.updatedAt}>{new Date(`${content.updatedAt}T00:00:00`).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })}</time>
            </p>
          ) : null}
          <CopyBody text={content.heroText} className="nb-hero-lede" />
          {ctas.length ? (
            <>
              {ctas.map((cta) => (
                <a
                  key={cta.href}
                  href={cta.href}
                  className={cta.primary ? "btn btn-primary" : "btn"}
                >
                  {cta.label}
                </a>
              ))}
            </>
          ) : null}
          {sections.map((section) => (
            <section key={section.id} className="nb-section" id={section.id}>
              <h2>{section.title}</h2>
              <CopyBody text={section.body} />
              <SectionTable table={section.table ?? null} />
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
