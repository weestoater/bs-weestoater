import { useEffect, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { createNavigationService, getSupabaseClient } from "../../../backend/index.js";
import { AdminPageHeader } from "../../components/admin/AdminPageHeader";
import type { NavigationItem } from "../../types/weecms";
import { getCategoryPages, type CategoryPage } from "../../utils/categoryPages";
import { useSEO } from "../../utils/useSEO";
import { notifyNavigationChanged } from "../../utils/navigationEvents";

const emptyForm = {
  id: "", name: "", slug: "", title: "", description: "",
  published: false, publishAt: "", parentId: "",
};

function localDateTime(value: string | null): string {
  if (!value) return "";
  const date = new Date(value);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}

export const CategoryPagesManager = () => {
  useSEO({ title: "Manage Category Pages", description: "Create and publish article-category pages" });
  const [pages, setPages] = useState<CategoryPage[]>([]);
  const [groups, setGroups] = useState<NavigationItem[]>([]);
  const [form, setForm] = useState(emptyForm);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  async function load() {
    const [categories, navigation] = await Promise.all([
      getCategoryPages(true),
      createNavigationService(getSupabaseClient()).getNavigationItems({ includeHidden: true }),
    ]);
    setPages(categories);
    setGroups(navigation.filter((item) => item.is_group && !item.parent_id));
  }

  useEffect(() => {
    load().catch((err) => setError(err instanceof Error ? err.message : "Failed to load category pages"))
      .finally(() => setLoading(false));
  }, []);

  const edit = (page: CategoryPage) => {
    setForm({
      id: page.id, name: page.name, slug: page.slug, title: page.title,
      description: page.description, published: page.published,
      publishAt: localDateTime(page.publish_at), parentId: "",
    });
    setMessage(null);
    setError(null);
  };

  const save = async (event: FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setError(null);
    setMessage(null);
    let saved = false;
    try {
      const publishAt = form.publishAt ? new Date(form.publishAt).toISOString() : null;
      const client = getSupabaseClient();
      if (form.id) {
        const { error: updateError } = await client.from("article_categories").update({
          title: form.title.trim(), description: form.description.trim(),
          published: form.published, publish_at: publishAt,
        }).eq("id", form.id).select("id").single();
        if (updateError) throw updateError;
      } else {
        const { error: createError } = await client.rpc("create_category_page", {
          category_name: form.name.trim(), page_slug: form.slug.trim(),
          page_title: form.title.trim(), page_description: form.description.trim(),
          page_published: form.published, page_publish_at: publishAt,
          nav_parent_id: form.parentId || null,
        });
        if (createError) throw createError;
      }
      saved = true;
      notifyNavigationChanged();
      setForm(emptyForm);
      await load();
      setMessage("Category page saved.");
    } catch (err) {
      setError(saved
        ? "The page was saved, but the list could not be refreshed. Reload the page."
        : err instanceof Error ? err.message : "Failed to save category page");
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <p role="status">Loading category pages...</p>;

  return (
    <div className="container mt-4 mb-5">
      <AdminPageHeader title="Category Pages" icon="bi-collection" description="Create article categories and their pages"
        backLink="/admin" backLabel="Dashboard" />
      {error && <p role="alert" className="alert alert-danger">{error}</p>}
      {message && <p role="status" className="alert alert-success">{message}</p>}
      <section aria-labelledby="category-form-heading" className="card mb-4">
        <div className="card-body">
          <h2 id="category-form-heading">{form.id ? "Edit category page" : "Create category page"}</h2>
          <form onSubmit={save}>
            <div className="mb-3">
              <label htmlFor="category-name" className="form-label">Article category name</label>
              <input id="category-name" className="form-control" required value={form.name} disabled={!!form.id}
                onChange={(e) => setForm({ ...form, name: e.target.value })} />
            </div>
            <div className="mb-3">
              <label htmlFor="category-slug" className="form-label">URL slug</label>
              <input id="category-slug" className="form-control" required pattern="[a-z0-9]+(-[a-z0-9]+)*"
                title="Use lowercase letters, numbers and single hyphens" value={form.slug} disabled={!!form.id}
                onChange={(e) => setForm({ ...form, slug: e.target.value })} />
              <small>Page address: /#/topics/{form.slug || "your-slug"}</small>
            </div>
            <div className="mb-3">
              <label htmlFor="category-title" className="form-label">Page title</label>
              <input id="category-title" className="form-control" required value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })} />
            </div>
            <div className="mb-3">
              <label htmlFor="category-description" className="form-label">Description</label>
              <textarea id="category-description" className="form-control" value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })} />
            </div>
            {!form.id && <div className="mb-3">
              <label htmlFor="category-group" className="form-label">Navigation group</label>
              <select id="category-group" className="form-select" value={form.parentId}
                onChange={(e) => setForm({ ...form, parentId: e.target.value })}>
                <option value="">Top level</option>
                {groups.map((group) => <option key={group.id} value={group.id}>{group.label}</option>)}
              </select>
            </div>}
            <div className="form-check mb-3">
              <input id="category-published" type="checkbox" className="form-check-input" checked={form.published}
                onChange={(e) => setForm({ ...form, published: e.target.checked })} />
              <label htmlFor="category-published" className="form-check-label">Publish page</label>
            </div>
            <div className="mb-3">
              <label htmlFor="category-publish-at" className="form-label">Publish at (optional, local time)</label>
              <input id="category-publish-at" type="datetime-local" className="form-control" value={form.publishAt}
                onChange={(e) => setForm({ ...form, publishAt: e.target.value })} />
              <small>The page appears only when published and this time has arrived.</small>
            </div>
            <button type="submit" className="btn btn-primary me-2" disabled={saving}>Save page</button>
            {form.id && <button type="button" className="btn btn-outline-secondary" onClick={() => setForm(emptyForm)}>Cancel editing</button>}
          </form>
        </div>
      </section>
      <section aria-labelledby="category-pages-heading">
        <h2 id="category-pages-heading">Your category pages</h2>
        {pages.some((page) => page.is_builtin) && (
          <p>Existing pages keep their original layouts and URLs. Manage their content in{" "}
            <Link to="/admin/articles">Articles</Link> and their links in{" "}
            <Link to="/admin/navigation">Navigation</Link>.
          </p>
        )}
        {pages.length === 0 ? <p>No category pages created yet.</p> : (
          <ul className="list-group">
            {pages.map((page) => (
              <li key={page.id} className="list-group-item d-flex justify-content-between align-items-center">
                {page.is_builtin ? (
                  <p className="mb-0"><strong>{page.name}</strong> — Existing page</p>
                ) : (
                  <>
                    <p className="mb-0"><strong>{page.title}</strong> — {page.name} — {
                      !page.published ? "Draft" : page.publish_at && new Date(page.publish_at) > new Date() ? "Scheduled" : "Published"
                    }</p>
                    <button type="button" className="btn btn-outline-primary" onClick={() => edit(page)}
                      aria-label={`Edit ${page.title}`}>Edit</button>
                  </>
                )}
              </li>
            ))}
          </ul>
        )}
        <p className="mt-3">To move, rename or hide a page link, use Navigation Manager.</p>
      </section>
    </div>
  );
};
