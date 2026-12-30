import type { NativeRouteProps } from "./registry";

/** One table rendered the same way on every page. PricingPage owned the
 * markup first; the doc, contact, updates and about pages now share it so
 * long prose runs always have a figure for the eye to land on. */
export type SectionTableData = NonNullable<
  NativeRouteProps["content"]["sections"][number]["table"]
>;

export function SectionTable({ table }: { table: SectionTableData | null }) {
  if (!table) return null;
  return (
    <figure className="nb-table-figure">
      <div className="nb-table-wrap" tabIndex={0}>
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
