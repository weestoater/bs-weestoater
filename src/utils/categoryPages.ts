import { getSupabaseClient } from "../../backend/index.js";

export interface CategoryPage {
  id: string;
  name: string;
  slug: string;
  title: string;
  description: string;
  published: boolean;
  publish_at: string | null;
  is_builtin: boolean;
}

export async function getCategoryPages(includeUnpublished = false): Promise<CategoryPage[]> {
  const client = getSupabaseClient();
  const query = includeUnpublished
    ? client.from("article_categories").select("*").order("name")
    : client.rpc("get_published_article_categories").order("name");
  const { data, error } = await query;
  if (error) throw error;
  return data;
}

export async function getPublishedCategoryPage(slug: string): Promise<CategoryPage | null> {
  const { data, error } = await getSupabaseClient()
    .rpc("get_published_article_categories")
    .eq("slug", slug)
    .maybeSingle()
    .overrideTypes<CategoryPage, { merge: false }>();
  if (error) throw error;
  return data;
}
