// The words the site's own code writes, in every language the site serves.
//
// Page copy lives in content/*.json. Everything else a visitor reads comes
// from here: a tool's labels, buttons, placeholders, progress and result
// states, error messages and their fixes, aria-labels, the header's and the
// footer's own words. A component never writes a sentence inline.

/** Every string the site's code uses, in the primary language. */
const primary = {
  // Tool chrome
  toolModeLabel: "What do you want to do?",
  toolModeGenerate: "Generate from text",
  toolModeEdit: "Edit an image",
  promptLabel: "Describe the image you want",
  promptPlaceholder: "A slice of banana bread on a yellow plate, morning light, top view",
  promptLabelEdit: "Describe the change to make",
  promptPlaceholderEdit: "Make the sky sunset orange and add soft clouds",
  referenceLabel: "Add a reference image (optional)",
  referenceButton: "Choose image",
  referenceHint: "PNG, JPEG or WebP up to 8 MB — the model uses it as a starting point",
  referenceRemove: "Remove",
  generateButton: "Generate image",
  generateButtonEdit: "Apply this edit",
  generateNotReady: "Describe the image first",
  generateNotReadyEdit: "Add an image and describe the change",
  workingLabel: "Generating your image…",
  workingLabelEdit: "Editing your image…",
  resultLabel: "Your image",
  downloadButton: "Download PNG",
  downloadWorking: "Preparing download…",
  againButton: "Start another",
  useAsReference: "Use as reference for an edit",
  allowLine: "Free: 1 image a day, no account. Signed in: 30 a month.",
  connectedFalse: "Image generation is not connected yet. The site's owner is wiring up the model — check back soon.",
  errorEmptyPrompt: "Type what you want to see, then press Generate image.",
  errorNoImage: "Pick an image to edit first.",
  errorTooLarge: "That file is over 8 MB. Choose a smaller image.",
  errorBadType: "That file is not a PNG, JPEG or WebP image.",
  errorQuota: "You have used today's free image. Sign in free for 30 a month, or come back tomorrow.",
  errorServer: "The model did not return an image. Try again in a moment.",
  errorNotConnected: "Not connected: the model's key is not set yet. Nothing was used from your allowance.",
  costLabel: "Cost",
  costFree: "Free",
  creditsLabel: "credits left",
  anonymousLabel: "today's free image",
  remainingLabel: "You have {n} of {m} images left today.",
  // Mode toggle a11y
  modeGroupLabel: "Tool mode",
  // Footer / header
  closingLead: "The tool is right at the top of this page —",
  closingLink: "generate an image now",
  navHome: "Nano Banana",
  navPricing: "Pricing",
  footerRights: "Independent tool site — not affiliated with Google.",
};

/** The image editor tool's own words (tool spec "image-editor"). */
const imageEditor = {
  generateLabel: "Generate from text",
  editLabel: "Edit an image",
  promptLabel: "Describe the image you want",
  promptPlaceholder: "A slice of banana bread on a yellow plate, morning light, top view",
  referenceLabel: "Add a reference image (optional)",
  referenceHint: "PNG, JPEG or WebP up to 8 MB — the model uses it as a starting point",
  editImageLabel: "Your image",
  editImageHint: "PNG, JPEG or WebP up to 8 MB",
  editInstructionLabel: "Describe the change to make",
  editInstructionPlaceholder: "Make the sky sunset orange and add soft clouds",
  generateAction: "Generate image",
  editAction: "Apply this edit",
  notReadyGenerate: "Describe the image you want first",
  notReadyEdit: "Add an image and describe the change",
  workingGenerate: "Generating your image…",
  workingEdit: "Editing your image…",
  emptyPromptError: "Type what you want to see, then press Generate image.",
  emptyInstructionError: "Describe the change to make, then press Apply this edit.",
  missingImageError: "Pick an image to edit first.",
  notConnected: "Image generation is not connected yet. The site's owner is wiring up the model — check back soon.",
  loginRequired: "You have used your {freeToday}. Sign in free for {monthly}, or come back tomorrow.",
  signIn: "Sign in",
  quotaExhausted: "You have used this month's images. {plan} keeps them coming — or wait for your allowance to reset.",
  quotaResets: "You have used your allowance. It resets {when}.",
  siteDailyCap: "The site's free quota for today is used up — come back tomorrow.",
  quotaUnavailable: "The allowance service is not answering, so generation is paused. Try again in a moment.",
  requestFailed: "The model did not return an image. Try again in a moment.",
  readFailed: "That file could not be read. Try another image.",
  resultLabel: "Your image",
  download: "Download PNG",
  startOver: "Start another",
  allowanceToday: "{remaining} of {limit} images left today.",
  allowanceMonth: "{remaining} of {limit} images left this month.",
  allowanceLine: "{line}",
  seePlans: "See plans",
  generatedFromPrompt: "Generated from your description",
  editedImage: "Edited image",
  sourcePreview: "Your original image",
  resultAlt: "Generated image",
  storageKey: "nano-banana:last-prompt",
  tryExample: "Try an example",
  examplePrompt:
    "A red bicycle leaning against a sunlit yellow wall, late-afternoon light, warm film grain, shallow depth of field",
  exampleInstruction: "Turn the sky into a golden sunset and add soft warm light on the whole scene",
  exampleCredit: "Example prompt written for this site — use it freely (CC0)",
};

/** The image editor's strings for one language (primary fills any gap). */
export function imageEditorStrings(_language: string): typeof imageEditor {
  return imageEditor;
}

export type UiStringKey = keyof typeof primary;
export type UiStrings = Record<UiStringKey, string>;

/** Each secondary language, keyed by its locale code ("es", "pt"). Written
 * for that market, not translated word for word: its examples, units and
 * genres are the ones its visitors know. A key left out shows the primary
 * text, which QA reports on that locale's pages. */
const translations: Record<string, Partial<UiStrings>> = {
};

/** The strings of one language, the primary text filling any key it lacks. */
export function uiStringsFor(language: string): UiStrings {
  const code = (language || "").trim().toLowerCase();
  const own = translations[code] ?? translations[code.split("-")[0]] ?? {};
  return { ...primary, ...own } as UiStrings;
}

/** Fill "{name}" slots: formatMessage(t.toolErrorTooLarge, { limit: "50 MB" }). */
export function formatMessage(template: string, values: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (slot, name: string) => (name in values ? String(values[name]) : slot));
}

/** A number as this language writes it (1,234.5 or 1.234,5). */
export function formatNumber(value: number, language: string, options?: Intl.NumberFormatOptions): string {
  return new Intl.NumberFormat(language || "en", options).format(value);
}

/** A price in its own currency, as this language writes it (R$ 29,90, 9,99 €). */
export function formatPrice(amount: number, currency: string, language: string): string {
  return new Intl.NumberFormat(language || "en", { style: "currency", currency }).format(amount);
}
