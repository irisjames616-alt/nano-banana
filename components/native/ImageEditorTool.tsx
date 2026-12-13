"use client";

/*
 * Nano Banana image editor (tool spec "image-editor", execution: server).
 * State machine: idle → working → success | error. The work runs in this
 * site's own backend route (/api/generate, /api/edit) with the owner's
 * provider key; nothing is computed or faked in the browser.
 */

import { useEffect, useRef, useState } from "react";
import type { ChangeEvent, FormEvent } from "react";
import { formatMessage } from "@/lib/ui-strings";
import { track } from "@/lib/events";

/** Every word the tool writes for a visitor; the page passes them from lib/ui-strings.ts. */
export type ImageEditorStrings = {
  generateLabel: string;
  editLabel: string;
  promptLabel: string;
  promptPlaceholder: string;
  referenceLabel: string;
  referenceHint: string;
  editImageLabel: string;
  editImageHint: string;
  editInstructionLabel: string;
  editInstructionPlaceholder: string;
  generateAction: string;
  editAction: string;
  notReadyGenerate: string;
  notReadyEdit: string;
  workingGenerate: string;
  workingEdit: string;
  emptyPromptError: string;
  emptyInstructionError: string;
  missingImageError: string;
  notConnected: string;
  loginRequired: string;
  signIn: string;
  quotaExhausted: string;
  quotaResets: string;
  siteDailyCap: string;
  quotaUnavailable: string;
  requestFailed: string;
  readFailed: string;
  resultLabel: string;
  download: string;
  startOver: string;
  allowanceToday: string;
  allowanceMonth: string;
  allowanceLine: string;
  seePlans: string;
  generatedFromPrompt: string;
  editedImage: string;
  sourcePreview: string;
  resultAlt: string;
  storageKey: string;
  tryExample: string;
  examplePrompt: string;
  exampleInstruction: string;
  exampleCredit: string;
};

type Mode = "generate" | "edit";
type Phase = "idle" | "working" | "success" | "error";

type ToolError = {
  code: string;
  message: string;
  // For quota_exhausted with an upgrade: name, price and where to go.
  upgrade?: { name: string; price: string; limit: string; period: string } | null;
  resetsAt?: string | null;
  signIn?: { tier?: string; limit?: number | string; period?: string } | null;
};

type Result = { url: string; watermarked: boolean | null; kind: Mode };

const POLL_MS = 400;

export function ImageEditorTool({ s, pricingHref }: { s: ImageEditorStrings; pricingHref: string }) {
  const [mode, setMode] = useState<Mode>("generate");
  const [prompt, setPrompt] = useState("");
  const [instruction, setInstruction] = useState("");
  const [reference, setReference] = useState<File | null>(null);
  const [editImage, setEditImage] = useState<File | null>(null);
  const [editPreview, setEditPreview] = useState<string | null>(null);
  const [phase, setPhase] = useState<Phase>("idle");
  const [error, setError] = useState<ToolError | null>(null);
  const [result, setResult] = useState<Result | null>(null);
  const [allowance, setAllowance] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const formRef = useRef<HTMLFormElement | null>(null);
  const promptRef = useRef<HTMLTextAreaElement | null>(null);
  const editImageRef = useRef<HTMLInputElement | null>(null);
  const resultRef = useRef<HTMLDivElement | null>(null);

  // Restore what a sign-in reload wiped (saved when the login_required state appeared).
  useEffect(() => {
    try {
      const saved = window.sessionStorage.getItem(s.storageKey);
      if (!saved) return;
      const parsed = JSON.parse(saved) as { prompt?: string; instruction?: string; mode?: Mode };
      if (parsed.prompt) setPrompt(parsed.prompt);
      if (parsed.instruction) setInstruction(parsed.instruction);
      if (parsed.mode === "edit" || parsed.mode === "generate") setMode(parsed.mode);
      window.sessionStorage.removeItem(s.storageKey);
    } catch {
      /* private mode: nothing to restore */
    }
  }, [s.storageKey]);

  const keepForSignIn = () => {
    try {
      window.sessionStorage.setItem(s.storageKey, JSON.stringify({ prompt, instruction, mode }));
    } catch {
      /* private mode */
    }
  };

  const notReady = mode === "generate" ? !prompt.trim() : !(editImage && instruction.trim());
  const busy = phase === "working";

  const readAsDataUrl = (file: File) =>
    new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(new Error("read"));
      reader.readAsDataURL(file);
    });

  const onPick = (which: "reference" | "edit-image") => (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0] ?? null;
    if (which === "reference") setReference(file);
    else {
      setEditImage(file);
      setEditPreview(file ? URL.createObjectURL(file) : null);
    }
  };

  const fail = (code: string, message: string, extra: Partial<ToolError> = {}) => {
    setError({ code, message, ...extra });
    setPhase("error");
    if (code === "login_required") keepForSignIn();
  };

  const applyHeaders = (headers: Headers) => {
    const remaining = headers.get("X-Allowance-Remaining");
    const limit = headers.get("X-Allowance-Limit");
    const period = headers.get("X-Allowance-Period");
    if (remaining && limit && period) {
      const line =
        period === "day"
          ? formatMessage(s.allowanceToday, { remaining, limit })
          : formatMessage(s.allowanceMonth, { remaining, limit });
      setAllowance(formatMessage(s.allowanceLine, { line }));
    }
  };

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (busy) return;
    setError(null);

    if (mode === "generate" && !prompt.trim()) {
      fail("empty_prompt", s.emptyPromptError);
      promptRef.current?.focus();
      return;
    }
    if (mode === "edit" && !editImage) {
      fail("missing_image", s.missingImageError);
      editImageRef.current?.click();
      return;
    }
    if (mode === "edit" && !instruction.trim()) {
      fail("empty_instruction", s.emptyInstructionError);
      return;
    }

    setPhase("working");
    track("task_start", { mode, prompt_length: (mode === "generate" ? prompt : instruction).trim().length, has_reference: mode === "generate" ? Boolean(reference) : Boolean(editImage) });
    setAllowance(null);
    try {
      let response: Response;
      if (mode === "generate") {
        const body: Record<string, unknown> = { prompt: prompt.trim() };
        if (reference) body.reference = await readAsDataUrl(reference);
        response = await fetch("/api/generate", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(body),
        });
      } else {
        response = await fetch("/api/edit", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ image: await readAsDataUrl(editImage as File), instruction: instruction.trim() }),
        });
      }

      if (response.ok) {
        const data = (await response.json()) as { image_url?: string; watermarked?: boolean };
        if (!data.image_url) throw new Error("no_image");
        applyHeaders(response.headers);
        setResult({ url: data.image_url, watermarked: data.watermarked ?? null, kind: mode });
        setError(null);
        setPhase("success");
        track("task_complete", { mode });
        window.setTimeout(() => resultRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" }), POLL_MS);
        return;
      }

      const data = (await response.json().catch(() => ({}))) as {
        error?: string;
        detail?: string;
        resets_at?: string;
        allowance?: { limit?: number; used?: number; remaining?: number; period?: string; resets_at?: string };
        sign_in?: { tier?: string; limit?: number; period?: string };
        upgrade?: { tier?: string; name?: string; price_usd?: number; limit?: number; period?: string } | null;
      };
      const upgrade =
        data.upgrade && data.upgrade.name
          ? {
              name: data.upgrade.name,
              price: `$${data.upgrade.price_usd}`,
              limit: data.upgrade.limit ? `${data.upgrade.limit}` : "",
              period: data.upgrade.period ?? "month",
            }
          : null;

      if (data.error === "login_required") {
        const freeToday = data.allowance ? `${data.allowance.limit} free today` : "1 free today";
        const monthly = data.sign_in ? `${data.sign_in.limit} a month` : "30 a month";
        fail("login_required", formatMessage(s.loginRequired, { freeToday, monthly }), { signIn: data.sign_in ?? null });
      } else if (data.error === "quota_exhausted") {
        const base = upgrade
          ? formatMessage(s.quotaExhausted, { plan: `${upgrade.name} — ${upgrade.price}` })
          : formatMessage(s.quotaResets, { when: data.allowance?.resets_at ?? "" });
        fail("quota_exhausted", base, { upgrade, resetsAt: data.allowance?.resets_at ?? null });
      } else if (data.error === "site_daily_cap") {
        fail("site_daily_cap", s.siteDailyCap, { upgrade });
      } else if (data.error === "quota_unavailable") {
        fail("quota_unavailable", s.quotaUnavailable);
      } else if (data.error === "api_key_missing" || data.error === "fal_ai_not_connected") {
        fail("api_key_missing", s.notConnected);
      } else {
        fail(data.error ?? "request_failed", data.detail || s.requestFailed);
      }
    } catch {
      fail("request_failed", s.requestFailed);
    }
  };

  const downloadResult = async (res: Result) => {
    track("export", { kind: res.kind });
    try {
      const resp = await fetch(res.url);
      const blob = await resp.blob();
      const objectUrl = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = objectUrl;
      a.download = `nano-banana-${res.kind}.png`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(objectUrl);
    } catch {
      window.open(res.url, "_blank", "noopener");
    }
  };

  const startOver = () => {
    setPhase("idle");
    setError(null);
    setResult(null);
    setAllowance(null);
    setReference(null);
    setEditImage(null);
    setEditPreview(null);
    if (mode === "generate") promptRef.current?.focus();
  };

  const stateText = busy ? (mode === "generate" ? s.workingGenerate : s.workingEdit) : "";

  return (
    <section
      className="nb-tool"
      data-capability="image-editor"
      data-operation="tool-spec"
      data-state={phase}
      data-task-reason={phase === "error" ? (error?.code ?? "error") : undefined}
      data-tool-blocker={error && ["api_key_missing", "login_required", "quota_exhausted", "site_daily_cap", "quota_unavailable"].includes(error.code) ? error.code : undefined}
      aria-label={mode === "generate" ? s.generateLabel : s.editLabel}
    >
      <form className="nb-tool-form" ref={formRef} noValidate onSubmit={onSubmit}>
        <fieldset className="nb-modes" disabled={busy}>
          <legend className="nb-visually-hidden">Mode</legend>
          <div className="nb-mode-toggle" role="radiogroup" aria-label={mode === "generate" ? s.generateLabel : s.editLabel} data-tool-input="mode">
            <label className="nb-mode">
              <input type="radio" name="mode" value="generate" checked={mode === "generate"} onChange={() => setMode("generate")} disabled={busy} />
              <span>{s.generateLabel}</span>
            </label>
            <label className="nb-mode">
              <input type="radio" name="mode" value="edit" checked={mode === "edit"} onChange={() => setMode("edit")} disabled={busy} />
              <span>{s.editLabel}</span>
            </label>
          </div>
        </fieldset>

        <div className={mode === "generate" ? "nb-field" : "nb-field nb-mode-hidden"}>
            <label className="nb-label" htmlFor="nb-prompt">{s.promptLabel}</label>
            <textarea
              id="nb-prompt"
              ref={promptRef}
              className="nb-input nb-prompt"
              data-tool-input="prompt"
              rows={3}
              value={prompt}
              placeholder={s.promptPlaceholder}
              onChange={(e) => setPrompt(e.target.value)}
              disabled={busy}
            />
            <details className="nb-more-options">
              <summary>More options</summary>
              <p className="nb-hint nb-example">
                <button type="button" className="nb-textlink" data-shipsite-example onClick={() => setPrompt(s.examplePrompt)}>
                  {s.tryExample}
                </button>
                <span data-shipsite-example-credit>{s.exampleCredit}</span>
              </p>
              <div
              className={"nb-drop" + (dragOver ? " is-over" : "")}
              onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
              onDragLeave={() => setDragOver(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragOver(false);
                const file = e.dataTransfer.files?.[0];
                if (file) setReference(file);
              }}
            >
              <label className="nb-drop-label" htmlFor="nb-reference">{s.referenceLabel}</label>
              <input
                id="nb-reference"
                className="nb-file-input"
                data-tool-input="reference"
                type="file"
                accept="image/*"
                onChange={onPick("reference")}
                disabled={busy}
              />
              <p className="nb-hint">{reference ? reference.name : s.referenceHint}</p>
              </div>
            </details>
          </div>
        <div className={mode === "edit" ? "nb-field" : "nb-field nb-mode-hidden"}>
            <div
              className={"nb-drop" + (dragOver ? " is-over" : "")}
              onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
              onDragLeave={() => setDragOver(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragOver(false);
                const file = e.dataTransfer.files?.[0];
                if (file) {
                  setEditImage(file);
                  setEditPreview(URL.createObjectURL(file));
                }
              }}
            >
              <label className="nb-drop-label" htmlFor="nb-edit-image">{s.editImageLabel}</label>
              <input
                id="nb-edit-image"
                ref={editImageRef}
                className="nb-file-input"
                data-tool-input="edit-image"
                type="file"
                accept="image/*"
                onChange={onPick("edit-image")}
                disabled={busy}
              />
              {editPreview ? (
                <img className="nb-edit-preview" src={editPreview} alt={s.sourcePreview} />
              ) : (
                <p className="nb-hint">{s.editImageHint}</p>
              )}
            </div>
            <label className="nb-label" htmlFor="nb-instruction">{s.editInstructionLabel}</label>
            <input
              id="nb-instruction"
              className="nb-input"
              data-tool-input="edit-instruction"
              type="text"
              value={instruction}
              placeholder={s.editInstructionPlaceholder}
              onChange={(e) => setInstruction(e.target.value)}
              disabled={busy}
            />
            <p className="nb-hint nb-example">
              <button type="button" className="nb-textlink" data-shipsite-example onClick={() => setInstruction(s.exampleInstruction)}>
                {s.tryExample}
              </button>
              <span data-shipsite-example-credit>{s.exampleCredit}</span>
            </p>
          </div>

        <div className="capability-actions">
          <button
            type="submit"
            className="nb-primary primary"
            data-jtbd-action={mode === "generate" ? "generate" : "edit"}
            onClick={(e) => {
              if ((notReady || busy) && phase !== "error") {
                e.preventDefault();
                fail("empty_prompt", mode === "generate" ? s.notReadyGenerate : s.notReadyEdit);
                if (mode === "generate") promptRef.current?.focus();
                else editImageRef.current?.click();
              }
            }}
          >
            {busy ? (mode === "generate" ? s.workingGenerate : s.workingEdit) : notReady ? (mode === "generate" ? s.notReadyGenerate : s.notReadyEdit) : mode === "generate" ? s.generateAction : s.editAction}
          </button>
        </div>

        {busy ? (
          <div className="nb-progress" role="status">
            <progress aria-label={stateText} />
            <span>{stateText}</span>
          </div>
        ) : null}

        {allowance && phase !== "error" ? <p className="nb-allowance">{allowance}</p> : null}

        {error ? (
          <div className="nb-error" role="alert">
            <p>{error.message}</p>
            {error.upgrade ? (
              <a className="nb-secondary" href={pricingHref}>{s.seePlans}</a>
            ) : null}
          </div>
        ) : null}

        <div className="nb-result" ref={resultRef} data-tool-output="">
          {phase === "success" && result ? (
            <figure className="nb-result-figure">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={result.url} alt={result.kind === "generate" ? s.generatedFromPrompt : s.editedImage} />
              <figcaption className="nb-result-caption">
                <span>{result.kind === "generate" ? s.generatedFromPrompt : s.editedImage}</span>
                <span className="nb-result-actions">
                  <button
                    type="button"
                    className="nb-secondary"
                    onClick={() => { void downloadResult(result); }}
                  >
                    {s.download}
                  </button>
                  <button type="button" className="nb-textlink" onClick={startOver}>{s.startOver}</button>
                </span>
              </figcaption>
            </figure>
          ) : null}
        </div>
      </form>
    </section>
  );
}
