"use client";

import { useState } from "react";

/** The contact form: posts to the site's own Worker, which stores the message
 * in D1 and answers what happened; the status line says which. */
export function ContactForm() {
  const [state, setState] = useState<"idle" | "sending" | "sent" | "error">("idle");
  const [status, setStatus] = useState("");

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    setState("sending");
    setStatus("");
    try {
      const body = new FormData(form);
      const res = await fetch("/api/_site/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: String(body.get("name") ?? ""),
          email: String(body.get("email") ?? ""),
          message: String(body.get("message") ?? ""),
          path: window.location.pathname,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { stored?: boolean; ok?: boolean; error?: string };
      if (res.ok && (data.stored || data.ok)) {
        setState("sent");
        setStatus("Your message is stored — we reply by email, usually within two working days.");
        form.reset();
      } else {
        setState("error");
        setStatus(
          data.error === "invalid_email"
            ? "That email address does not look right — check it and send again."
            : data.error === "rate_limited"
              ? "Too many messages from here this hour — please try again later."
              : "The message could not be stored. Try again in a moment."
        );
      }
    } catch {
      setState("error");
      setStatus("The message could not be sent. Check your connection and try again.");
    }
  }

  return (
    <form className="nb-contact-form" data-shipsite-contact onSubmit={onSubmit} noValidate>
      <label className="field-label" htmlFor="contact-name">
        Your name
      </label>
      <input
        id="contact-name"
        className="field"
        type="text"
        name="name"
        autoComplete="name"
        placeholder="Your name"
      />
      <label className="field-label" htmlFor="contact-email">
        Your email
      </label>
      <input
        id="contact-email"
        className="field"
        type="email"
        name="email"
        autoComplete="email"
        required
        placeholder="you@example.com"
      />
      <label className="field-label" htmlFor="contact-message">
        Your message
      </label>
      <textarea
        id="contact-message"
        className="field"
        name="message"
        rows={6}
        required
        placeholder="What can we help with?"
      />
      <button type="submit" className="btn btn-primary" aria-busy={state === "sending"}>
        {state === "sending" ? "Sending…" : "Send message"}
      </button>
      <p data-shipsite-status role="status" aria-live="polite" className="nb-contact-status">
        {status}
      </p>
    </form>
  );
}
