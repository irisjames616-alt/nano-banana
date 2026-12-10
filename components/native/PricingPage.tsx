import { SiteHeader, SiteFooter } from "@/components/site/SiteChrome";
import { CopyBody } from "./CopyBody";
import { PlanGrid } from "./PlanGridClient";
import type { NativeRouteProps } from "./registry";

/**
 * /pricing/ — a conventional pricing page: the lead, the three tiers and two
 * credit packs side by side, one comparison table, the per-image cost table
 * (its third-party rows link their sources), and the pricing FAQ. The
 * interactive half (billing toggle, checkout links) lives in PlanGridClient;
 * both billing sets stay in this page's HTML.
 */

type TableData = NonNullable<
  NativeRouteProps["content"]["sections"][number]["table"]
> | null;

function SectionTable({ table }: { table: TableData }) {
  if (!table) return null;
  return (
    <figure className="nb-table-figure">
      <div className="nb-table-wrap">
        <table className="nb-table">
          {table.caption ? <caption className="nb-visually-hidden">{table.caption}</caption> : null}
          <thead>
            <tr>
              {(table.columns ?? []).map((h: string) => (
                <th key={h} scope="col">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {table.rows.map((row: { cells: string[]; sourceUrl?: string; observedAt?: string }) => (
              <tr key={row.cells[0]}>
                {row.cells.map((cell: string, j: number) =>
                  j === 0 ? (
                    <th key={j} scope="row">
                      {row.sourceUrl ? (
                        <a href={row.sourceUrl} rel="nofollow noopener" target="_blank">{cell}</a>
                      ) : (
                        cell
                      )}
                    </th>
                  ) : (
                    <td key={j}>{cell}</td>
                  ),
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {table.lastCheckedAt ? (
        <p className="nb-table-checked">
          Prices checked <time dateTime={String(table.lastCheckedAt)}>{String(table.lastCheckedAt)}</time>
        </p>
      ) : null}
    </figure>
  );
}

export function PricingPage({ content, config }: NativeRouteProps) {
  const byId = (id: string) => content.sections.find((s) => s.id === id);
  const faq = content.faq ?? [];
  const plans = byId("plans");
  const rest = content.sections.filter(
    (s) => s.id !== "plans" && s.id !== "faq" && s.table,
  );

  return (
    <>
      <SiteHeader config={config} />
      <main id="main">
        <div className="nb-container nb-page-head">
          <h1>{content.h1 || content.title}</h1>
          <div className="nb-page-lede"><CopyBody text={content.heroText ?? ""} /></div>
        </div>

        <section className="nb-section" id="plans" aria-labelledby="nb-pricing-plans-h">
          <div className="nb-container">
            <h2 id="nb-pricing-plans-h">{plans?.title ?? "Plans"}</h2>
            {plans?.body ? <div className="nb-prose"><CopyBody text={plans.body} /></div> : null}
            <PlanGrid />
            <p className="nb-checkout-note">
              Paid plans are coming soon. Free use needs no account.
            </p>
          </div>
        </section>

        {rest.map((sec) => (
          <section
            key={sec.id}
            id={sec.id}
            className={sec.id === "comparison" ? "nb-section nb-section-alt" : "nb-section"}
            aria-labelledby={`nb-pricing-${sec.id}-h`}
          >
            <div className="nb-container">
              <h2 id={`nb-pricing-${sec.id}-h`}>{sec.title}</h2>
              {sec.body ? (
                <div className="nb-prose"><CopyBody text={sec.body} /></div>
              ) : null}
              <SectionTable table={sec.table ?? null} />
              {sec.id === "per-image-cost" ? (
                <figure className="nb-section-media">
                  <img
                    src="/images/pricing-calculator.png"
                    alt="A flat illustration of a calculator, a notebook with tally lines and a pen"
                    width={1200}
                    height={630}
                    loading="lazy"
                  />
                  <figcaption>
                    Working the numbers out before you pay: every plan&apos;s price divides
                    cleanly into its images.
                  </figcaption>
                </figure>
              ) : null}
            </div>
          </section>
        ))}

        {(() => {
          const faqSec = byId("faq");
          if (!faqSec || faq.length === 0) return null;
          return (
            <section className="nb-section" id="faq" aria-labelledby="nb-pricing-faq-h">
              <div className="nb-container nb-faq">
                <h2 id="nb-pricing-faq-h">{faqSec.title}</h2>
                {faqSec.body ? <p className="nb-hint">{faqSec.body}</p> : null}
                {faq.map((item) => (
                  <details key={item.question} className="nb-faq-item">
                    <summary>{item.question}</summary>
                    <CopyBody text={item.answer} />
                  </details>
                ))}
              </div>
            </section>
          );
        })()}
      </main>
      <SiteFooter config={config} />
    </>
  );
}
