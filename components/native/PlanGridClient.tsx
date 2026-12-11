"use client";

import { useState, useEffect } from "react";
import { track } from "@/lib/events";

/**
 * The interactive half of the pricing page: the monthly/yearly toggle (both
 * sets of cards stay in the HTML), the credit packs, and the checkout CTAs.
 * Checkout buttons appear only once /api/pay/status reports bound payment
 * keys; before that each card shows a quiet note, so no checkout control is
 * offered that cannot actually charge.
 */

type PlanCard = {
  name: string;
  priceBig: string;
  priceNote: string | null;
  struck?: string | null;
  bullets: string[];
  tag?: string | null;
  cta?: { label: string; plan?: string } | null;
};

const FREE_CARD: PlanCard = {
  name: "Free",
  priceBig: "$0",
  priceNote: "no account needed",
  bullets: [
    "1 image generation a day without signing in",
    "30 image generations a month with Google sign-in",
    "Nano Banana model, 1K output",
    "Small watermark on downloads",
  ],
  cta: { label: "Start free" },
};

const PRO_MONTHLY: PlanCard = {
  name: "Pro",
  priceBig: "$4.99",
  struck: "$9.99",
  priceNote: "for your first month, then $9.99 a month",
  tag: "Most popular",
  bullets: [
    "90 image generations a month",
    "Nano Banana Pro model",
    "Up to 4K resolution",
    "No watermark on downloads",
  ],
  cta: { label: "Get Pro", plan: "pro_monthly" },
};

const PRO_ANNUAL: PlanCard = {
  name: "Pro yearly",
  priceBig: "$8.33",
  priceNote: "a month, billed $99.90 yearly — save 17%",
  bullets: PRO_MONTHLY.bullets,
  cta: { label: "Get Pro yearly", plan: "pro_annual" },
};

const STUDIO_MONTHLY: PlanCard = {
  name: "Studio",
  priceBig: "$29.99",
  priceNote: "a month",
  bullets: [
    "280 image generations a month",
    "Nano Banana Pro model",
    "Up to 4K resolution",
    "No watermark on downloads",
  ],
  cta: { label: "Get Studio", plan: "studio_monthly" },
};

const STUDIO_ANNUAL: PlanCard = {
  name: "Studio yearly",
  priceBig: "$24.99",
  priceNote: "a month, billed $299.90 yearly — save 17%",
  bullets: STUDIO_MONTHLY.bullets,
  cta: { label: "Get Studio yearly", plan: "studio_annual" },
};

const PACKS: PlanCard[] = [
  {
    name: "100 credits",
    priceBig: "$13.99",
    priceNote: "once — never expires",
    bullets: ["100 image generations, one-time purchase", "Nano Banana Pro, up to 4K, no watermark"],
    cta: { label: "Buy 100 credits", plan: "pack_100" },
  },
  {
    name: "250 credits",
    priceBig: "$33.48",
    priceNote: "once — never expires",
    bullets: ["250 image generations, one-time purchase", "The cheapest per image of any one-time option"],
    cta: { label: "Buy 250 credits", plan: "pack_250" },
  },
];

function CheckoutCta({ plan }: { plan: string }) {
  // Free-first launch: payments are not connected, so no checkout control is
  // offered anywhere — the paid cards stay as "coming soon" notes. The note
  // is shown once, on the grid, not on every card.
  void plan;
  return null;
}

export function PlanTile({ card }: { card: PlanCard }) {
  return (
    <article className="nb-plan">
      <header className="nb-plan-head">
        <h3>{card.name}</h3>
        {card.tag ? <span className="nb-plan-tag">{card.tag}</span> : null}
      </header>
      <p className="nb-plan-price">
        <strong>{card.priceBig}</strong>
        {card.struck ? <s className="nb-plan-struck">{card.struck}</s> : null}
      </p>
      {card.priceNote ? <p className="nb-plan-note">{card.priceNote}</p> : null}
      <ul className="nb-plan-bullets">
        {card.bullets.map((b) => (
          <li key={b}>{b}</li>
        ))}
      </ul>
      {card.cta ? (
        card.cta.plan ? (
          <CheckoutCta plan={card.cta.plan} />
        ) : (
          <a className="btn btn-secondary" href="/">
            {card.cta.label}
          </a>
        )
      ) : null}
    </article>
  );
}

export function PlanGrid() {
  const [billing, setBilling] = useState<"monthly" | "yearly">("monthly");
  const [recent, setRecent] = useState<number | null>(null);
  // The visitor has seen the prices: record price_view once the pricing
  // grid is on screen, not on page load of any other route.
  useEffect(() => {
    track("price_view");
  }, []);
  // The real-results line reads the Worker's read-only counter over the
  // generation_history table. It shows 0 honestly when nothing has been
  // generated; it never invents a number.
  useEffect(() => {
    fetch("/api/_site/stats")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        const n = d?.recentGenerations;
        setRecent(typeof n === "number" && n >= 0 ? n : null);
      })
      .catch(() => setRecent(null));
  }, []);
  return (
    <>
      <div className="nb-billing" role="group" aria-label="Billing period">
        <button
          type="button"
          className={billing === "monthly" ? "nb-billing-btn is-on" : "nb-billing-btn"}
          aria-pressed={billing === "monthly"}
          onClick={() => setBilling("monthly")}
        >
          Monthly
        </button>
        <button
          type="button"
          className={billing === "yearly" ? "nb-billing-btn is-on" : "nb-billing-btn"}
          aria-pressed={billing === "yearly"}
          onClick={() => setBilling("yearly")}
        >
          Yearly
        </button>
      </div>

      <div className="nb-plans" hidden={billing !== "monthly"}>
        <PlanTile card={FREE_CARD} />
        <PlanTile card={PRO_MONTHLY} />
        <PlanTile card={STUDIO_MONTHLY} />
      </div>
      <div className="nb-plans" hidden={billing !== "yearly"}>
        <PlanTile card={FREE_CARD} />
        <PlanTile card={PRO_ANNUAL} />
        <PlanTile card={STUDIO_ANNUAL} />
      </div>

      <p className="nb-checkout-note">
        Paid plans are coming soon. Free use needs no account.
      </p>
      <p className="nb-plan-trust">
        Cancellation: subscriptions can be cancelled at any time and no further
        charges apply after cancelling. The details are on the{" "}
        <a href="/refund/">refund policy</a> page.
      </p>
      <p className="nb-plan-stats" aria-live="polite">
        {recent === null
          ? "Real generations completed in the last 7 days: —"
          : `${recent} real generations completed in the last 7 days.`}
      </p>

      <div className="nb-packs">
        {PACKS.map((p) => (
          <PlanTile key={p.name} card={p} />
        ))}
      </div>
    </>
  );
}
