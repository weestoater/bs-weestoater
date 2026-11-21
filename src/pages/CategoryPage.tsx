import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { createDatabaseService, getSupabaseClient } from "../../backend/index.js";
import { ArticleCard } from "../components/articles/ArticleCard";
import { BackToTop } from "../components/global/BackToTop";
import { PageTitleH1 } from "../components/global/pageTitleHeading";
import type { Article } from "../interfaces/Article";
import { getPublishedCategoryPage, type CategoryPage as Category } from "../utils/categoryPages";
import { NotFoundPage } from "./NotFound";

export const CategoryPage = () => {
  const { slug = "" } = useParams();
  const [page, setPage] = useState<Category | null>(null);
  const [articles, setArticles] = useState<Article[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      setError(null);
      setPage(null);
      try {
        const category = await getPublishedCategoryPage(slug);
        const results = category
          ? await createDatabaseService(getSupabaseClient()).getArticles({ category: category.name })
          : [];
        if (!cancelled) {
          setPage(category);
          setArticles(results);
        }
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : "Failed to load this page");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    load();
    return () => { cancelled = true; };
  }, [slug]);

  if (loading) return <p role="status">Loading page...</p>;
  if (error) return <p role="alert" className="alert alert-danger">{error}</p>;
  if (!page || page.is_builtin) return <NotFoundPage />;
  return (
    <>
      <PageTitleH1 title={page.title} description={page.description} />
      {page.description && <p>{page.description}</p>}
      {articles.length === 0 ? <p>No articles published yet.</p> : (
        <div className="row">
          {articles.map((article) => (
            <div key={article.id} className="col-xxl-3 col-xl-4 col-lg-4 col-md-6 col-sm-6 mb-4">
              <ArticleCard article={article} />
            </div>
          ))}
        </div>
      )}
      <BackToTop />
    </>
  );
};
