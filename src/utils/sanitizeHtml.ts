import DOMPurify, { type Config } from "dompurify";

export function sanitizeHtml(html: string, config?: Config): string {
  return DOMPurify.sanitize(html, config);
}
