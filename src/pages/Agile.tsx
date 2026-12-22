import { useState, useEffect } from "react";
import { PageTitleH1 } from "../components/global/pageTitleHeading";
import { BackToTop } from "../components/global/BackToTop";
import { ErrorAlert } from "../components/global/ErrorAlert";
import { LoadingSpinner } from "../components/global/LoadingSpinner";
import { ArticleCard } from "../components/articles/ArticleCard";
import { getSupabaseClient } from "../../backend/index.js";
import type { Article } from "../interfaces/Article";

const { createDatabaseService } = await import("../../backend/index.js");

export const AgilePage = () => {
  const [articles, setArticles] = useState<Article[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const loadArticles = async () => {
      try {
        setLoading(true);
        const client = getSupabaseClient();
        const db = createDatabaseService(client);
        const data = await db.getArticles({ category: "Agile" });
        if (!cancelled) setArticles(data || []);
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error ? err.message : "Failed to load articles",
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    loadArticles();
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <>
      <PageTitleH1
        title="Agile"
        description="Insights and lessons learned from agile software development practices, including mob programming, sprint planning, and team collaboration."
        keywords="agile, scrum, mob programming, software development, team practices, agile methodology"
      />

      {loading && (
        <div className="text-center my-5">
          <LoadingSpinner />
        </div>
      )}

      {error && <ErrorAlert>{error}</ErrorAlert>}

      {!loading && !error && (
        <div className="row">
          {articles.map((article) => (
            <div
              key={article.id}
              className="col-xxl-3 col-xl-4 col-lg-4 col-md-6 col-sm-6 col-xs-12 mb-4"
            >
              <ArticleCard article={article} />
            </div>
          ))}
        </div>
      )}

      <BackToTop />
    </>
  );
};
