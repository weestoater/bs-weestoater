import { DEFAULT_FOOTER_TEXT } from "../../backend/index.js";
import { sanitizeHtml } from "./sanitizeHtml";

export const FOOTER_CHANGED_EVENT = "weestoater:footer-changed";

export function notifyFooterChanged(value: string) {
  window.dispatchEvent(new CustomEvent(FOOTER_CHANGED_EVENT, { detail: value }));
}

export function footerTemplate(value: string | null | undefined): string {
  return value?.trim() ? value : DEFAULT_FOOTER_TEXT;
}

export function renderFooterText(value: string | null | undefined): string {
  const replacements = {
    year: String(new Date().getFullYear()),
    version: __APP_VERSION__,
    build: __BUILD_NUMBER__ ? ` · Build #${__BUILD_NUMBER__}` : "",
  };
  const html = footerTemplate(value).replace(
    /\{\{(year|version|build)\}\}/g,
    (_match, token: keyof typeof replacements) => replacements[token],
  );
  return sanitizeHtml(html, {
    ALLOWED_TAGS: ["a", "b", "br", "code", "em", "i", "s", "strong", "u"],
    ALLOWED_ATTR: ["href", "title", "aria-label"],
  });
}
