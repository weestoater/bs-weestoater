import { useEffect, useState } from "react";
import { getCategoryPages } from "../utils/categoryPages";

export function useArticleCategories() {
  const [categories, setCategories] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    getCategoryPages(true).then((pages) => {
      if (!cancelled) setCategories(pages.map((page) => page.name));
    }).catch((err) => {
      if (!cancelled) setError(err instanceof Error ? err.message : "Failed to load article categories");
    }).finally(() => {
      if (!cancelled) setLoading(false);
    });
    return () => { cancelled = true; };
  }, []);

  return { categories, loading, error };
}
