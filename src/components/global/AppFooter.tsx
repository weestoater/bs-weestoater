import { useEffect, useState } from "react";
import { createSiteConfigService, DEFAULT_FOOTER_TEXT, getSupabaseClient } from "../../../backend/index.js";
import { FOOTER_CHANGED_EVENT, footerTemplate, renderFooterText } from "../../utils/footer";

export const AppFooter = () => {
  const [text, setText] = useState(DEFAULT_FOOTER_TEXT);

  useEffect(() => {
    let cancelled = false;
    let requestId = 0;
    const loadFooter = async () => {
      const currentRequest = ++requestId;
      try {
        const config = await createSiteConfigService(getSupabaseClient()).getSiteConfig();
        if (!cancelled && currentRequest === requestId) {
          setText(footerTemplate(config?.footer_text));
        }
      } catch (error) {
        console.error("Failed to load footer settings:", error);
      }
    };
    const updateFooter = (event: Event) => {
      if (!(event instanceof CustomEvent) || typeof event.detail !== "string") {
        console.error("Invalid footer settings update");
        return;
      }
      requestId++;
      setText(footerTemplate(event.detail));
    };

    loadFooter();
    window.addEventListener(FOOTER_CHANGED_EVENT, updateFooter);
    return () => {
      cancelled = true;
      window.removeEventListener(FOOTER_CHANGED_EVENT, updateFooter);
    };
  }, []);

  return (
    <footer className="container-fluid py-2">
      <p className="text-center mb-0">
        <small dangerouslySetInnerHTML={{ __html: renderFooterText(text) }} />
      </p>
    </footer>
  );
};
