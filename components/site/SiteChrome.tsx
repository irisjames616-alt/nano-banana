"use client";

import { usePathname } from "next/navigation";
import { Header, Footer, HEADER_LINKS_MAX } from "@/components/Layout";
import type { SiteConfig } from "@/lib/site-config";
import type { Route } from "@/lib/site-config";

/**
 * Nano Banana's chrome: peel-yellow ground, ink text, the peel-crescent brand mark.
 * SiteHeader/SiteFooter are what every page renders; the account area (Google sign-in,
 * plan badge) sits at the right end of the header row after the nav links.
 */

function normalize(path: string): string {
  const p = path.endsWith("/") && path !== "/" ? path.slice(0, -1) : path;
  return p || "/";
}

function brandMark(logo: string | null | undefined) {
  return (
    <span className="nb-brand">
      {logo ? (
        <img src={logo} alt="" width={30} height={30} className="nb-brand-img" />
      ) : (
        <span className="crescent" aria-hidden="true" />
      )}
      <span className="nb-brand-word">Nano Banana</span>
    </span>
  );
}

export function SiteHeader({ config, route, currentPath }: { config: SiteConfig; route?: Route; currentPath?: string }) {
  const pathname = usePathname();
  const current = normalize(currentPath ?? pathname ?? route?.path ?? "");
  const links = (config.nav ?? []).map((item) => {
    const isCurrent = normalize(item.href) === current;
    return (
      <a key={item.href} href={item.href} aria-current={isCurrent ? "page" : undefined}>
        {item.label}
      </a>
    );
  });
  return (
    <>
      <a className="nb-skip" href="#main">Skip to main content</a>
      <Header
      brand={<a href="/" className="nb-brand-link" aria-label="Nano Banana home">{brandMark(config.brandLogo)}</a>}
      links={links}
      actions={null}
      menuLabel="Menu"
    />
    </>
  );
}

export function SiteFooter({ config }: { config: SiteConfig }) {
  const groups = config.footerGroups ?? [];
  return (
    <Footer
      smallprint={
        <>
          {config.footerNote ? <p className="nb-footer-note">{config.footerNote}</p> : null}
          <p>© {new Date().getFullYear()} Nano Banana. All rights reserved.</p>
        </>
      }
    >
      {groups.map((group) => (
        <section key={group.title}>
          <h3>{group.title}</h3>
          {group.links.map((link) => (
            <a key={link.href} href={link.href}>
              {link.label}
            </a>
          ))}
        </section>
      ))}
    </Footer>
  );
}

void HEADER_LINKS_MAX;
