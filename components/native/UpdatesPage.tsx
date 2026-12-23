import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { CopyBody } from "./CopyBody";
import { SectionTable } from "./SectionTable";
import type { NativeRouteProps } from "./registry";

/**
 * /updates/ — the model-release guide: which Nano Banana version the editor
 * runs today, what each update changed, the release log and the FAQ. Same
 * family as the other guide pages: shared header/footer, one reading column,
 * the approved copy rendered as written, with the hero calls to action under
 * the lede and the copy's own cross-links kept (the second CTA and the prose
 * point back to /pricing/).
 */
export function UpdatesPage({ content, config, route }: NativeRouteProps) {
  const { sections = [], faq = [], ctas = [] } = content;
  return (
    <>
      <SiteHeader config={config} route={route} />
      <main id="main" className="nb-page">
        <div className="nb-container nb-doc">
          <h1>{content.h1}</h1>
          <CopyBody text={content.heroText} className="nb-hero-lede" />
          {ctas.map((cta) => (
            <a
              key={cta.href}
              href={cta.href}
              className={cta.primary ? "btn btn-primary" : "btn"}
            >
              {cta.label}
            </a>
          ))}
          {content.updatedAt ? (
            <p className="nb-updated">
              Last updated: <time dateTime={content.updatedAt}>{new Date(`${content.updatedAt}T00:00:00`).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })}</time>
            </p>
          ) : null}
          {sections.map((section) => (
            <section key={section.id} className="nb-section" id={section.id}>
              <h2>{section.title}</h2>
              {section.body ? <CopyBody text={section.body} /> : null}
              <SectionTable table={section.table ?? null} />
              {"items" in section && section.items ? (
                <ul className="nb-doc-items">
                  {section.items.map((item, i) => (
                    <li key={i}>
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
