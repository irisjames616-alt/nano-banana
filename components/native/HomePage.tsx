import type { NativeRouteProps } from "./registry";
import type { PageContent } from "@/lib/content";
import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { CopyBody } from "./CopyBody";
import { SectionTable } from "./SectionTable";
import { uiStringsFor, imageEditorStrings } from "@/lib/ui-strings";
import { ImageEditorTool } from "./ImageEditorTool";
import { BrandedFigure } from "./BrandedFigure";

/** Inline links in approved copy, e.g. "[pricing page](/pricing/)". */

function linkify(text: string): React.ReactNode[] {
  const parts: React.ReactNode[] = [];
  const re = /\[([^\]]+)\]\(([^)]+)\)/g;
  let last = 0;
  let m: RegExpExecArray | null;
  let k = 0;
  while ((m = re.exec(text))) {
    if (m.index > last) parts.push(text.slice(last, m.index));
    parts.push(
      <a key={k++} href={m[2]}>
        {m[1]}
      </a>,
    );
    last = m.index + m[0].length;
  }
  if (last < text.length) parts.push(text.slice(last));
  return parts;
}

function Faq({ faq }: { faq: PageContent["faq"] }) {
  if (!faq?.length) return null;
  return (
    <div className="nb-faq">
      {faq.map((item) => (
        <details key={item.question}>
          <summary>{item.question}</summary>
          <CopyBody text={item.answer} />
        </details>
      ))}
    </div>
  );
}

export function HomePage({ content, config }: NativeRouteProps) {
  const strings = uiStringsFor(config.language ?? "en");
  const sections = content.sections ?? [];
  const pricingHref = "/pricing/";
  return (
    <>
      <SiteHeader config={config} route={undefined} />
      <main id="main">
        <div className="container">
          <section className="nb-hero" id="tool">
            <h1 className="nb-hero-title">{content.title}</h1>
            <div className="nb-hero-lede"><CopyBody text={content.heroText} /></div>
            {content.updatedAt ? (
              <p className="nb-updated">
                Last updated: <time dateTime={content.updatedAt}>{new Date(`${content.updatedAt}T00:00:00`).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" })}</time>
              </p>
            ) : null}
            <div className="nb-tool-wrap">
              <ImageEditorTool s={imageEditorStrings(config.language ?? "en")} pricingHref={pricingHref} />
            </div>
          </section>

          <BrandedFigure
            src="/images/slots/home-hero.png"
            alt="The Nano Banana editor: a one-line prompt and an uploaded photo becoming a finished image"
          />

          {sections
            .filter((section) => section.id !== "faq")
            .map((section) => (
            <section key={section.id} className="nb-section" id={section.id}>
              <h2>{section.title}</h2>
              <div className="nb-prose">
                <CopyBody text={section.body} />
              </div>
              <SectionTable table={section.table ?? null} />
              {section.items?.length ? (
                section.id === "capabilities" ? (
                  <ol className="nb-steps">
                    {section.items.map((item) => (
                      <li key={item.title}>
                        <h3>{item.title}</h3>
                        <CopyBody text={item.body} />
                      </li>
                    ))}
                  </ol>
                ) : (
                  <div className="nb-cards">
                    {section.items.map((item) => (
                      <article key={item.title} className="nb-card">
                        <h3>{item.title}</h3>
                        <CopyBody text={item.body} />
                      </article>
                    ))}
                  </div>
                )
              ) : null}
            </section>
            ))}

          <section className="nb-section" id="faq">
            <h2>{sections.find((s) => s.id === "faq")?.title}</h2>
            <div className="nb-prose">
              <CopyBody text={sections.find((s) => s.id === "faq")?.body ?? ""} />
            </div>
            <Faq faq={content.faq} />
          </section>

          <section className="nb-closing">
            <h2>{strings.promptLabel}</h2>
            <p>
              {strings.closingLead} <a href="#tool">{strings.closingLink}</a>.
            </p>
          </section>
        </div>
      </main>
      <SiteFooter config={config} />
    </>
  );
}
