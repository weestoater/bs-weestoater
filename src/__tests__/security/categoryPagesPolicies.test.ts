import { afterAll, beforeAll, beforeEach, describe, expect, test } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const db = new PGlite();
const admin = "00000000-0000-0000-0000-000000000001";
const other = "00000000-0000-0000-0000-000000000002";
const sql = readFileSync(resolve(process.cwd(), "supabase/migrations/20261121140000_navigation_categories.sql"), "utf8");

beforeAll(async () => {
  await db.exec(`
    create role anon;
    create role authenticated;
    create schema auth;
    create function public.is_strava_admin() returns boolean language sql stable as $$
      select current_setting('request.jwt.claim.sub', true) = '${admin}'
    $$;
    create table public.navigation_items (
      id uuid primary key default gen_random_uuid(), label text not null, path text not null,
      parent_id uuid references public.navigation_items(id) on delete cascade,
      order_index integer default 0, visible boolean default true,
      created_at timestamptz default now()
    );
    alter table public.navigation_items enable row level security;
    create policy public_read on public.navigation_items for select using (visible);
    create policy admin_all on public.navigation_items for all to authenticated
      using (public.is_strava_admin()) with check (public.is_strava_admin());
    grant usage on schema public to anon, authenticated;
    grant select on public.navigation_items to anon, authenticated;
    grant insert, update, delete on public.navigation_items to authenticated;
    insert into public.navigation_items(label, path) values ('Home', '/home'), ('React', '/react');
  `);
  await db.exec(sql);
});

beforeEach(async () => {
  await db.exec("reset role; set request.jwt.claim.sub = ''");
});

afterAll(async () => { await db.close(); });

describe("category page migration", () => {
  test("organizes existing links and preserves their URLs", async () => {
    const result = await db.query<{ label: string; path: string; parent: string | null }>(`
      select n.label, n.path, p.label as parent from public.navigation_items n
      left join public.navigation_items p on p.id = n.parent_id
      where n.path in ('/home', '/react', '/strava') order by n.path
    `);
    expect(result.rows).toEqual([
      { label: "Home", path: "/home", parent: null },
      { label: "React", path: "/react", parent: "Tech" },
      { label: "Strava", path: "/strava", parent: "Play" },
    ]);
  });

  test("hides draft and scheduled categories and their links from public users", async () => {
    await db.exec(`set role authenticated; set request.jwt.claim.sub = '${admin}'`);
    await db.query("select public.create_category_page('Testing', 'testing', 'Testing', '', false, null, null)");
    await db.query("insert into public.navigation_items(label, path) values ('Manual link', '/topics/testing')");
    expect((await db.query("select name from public.get_published_article_categories() where name = 'Testing'")).rows).toEqual([]);
    await db.exec("reset role; set role anon; set request.jwt.claim.sub = ''");
    expect((await db.query("select name from public.article_categories where name = 'Testing'")).rows).toEqual([]);
    expect((await db.query("select path from public.navigation_items where path = '/topics/testing'")).rows).toEqual([]);

    await db.exec(`reset role; set role authenticated; set request.jwt.claim.sub = '${admin}'`);
    await db.query("update public.article_categories set published = true, publish_at = '2999-01-01' where name = 'Testing'");
    expect((await db.query("select name from public.get_published_article_categories() where name = 'Testing'")).rows).toEqual([]);
    await db.exec("reset role; set role anon; set request.jwt.claim.sub = ''");
    expect((await db.query("select path from public.navigation_items where path = '/topics/testing'")).rows).toEqual([]);

    await db.exec(`reset role; set role authenticated; set request.jwt.claim.sub = '${admin}'`);
    await db.query("update public.article_categories set publish_at = null where name = 'Testing'");
    await db.exec("reset role; set role anon; set request.jwt.claim.sub = ''");
    expect((await db.query("select path from public.navigation_items where path = '/topics/testing'")).rows).toEqual([
      { path: "/topics/testing" }, { path: "/topics/testing" },
    ]);
  });

  test("prevents non-admin creation and invalid parents", async () => {
    await db.exec(`set role authenticated; set request.jwt.claim.sub = '${other}'`);
    await expect(db.query("select public.create_category_page('Denied', 'denied', 'Denied', '', true, null, null)")).rejects.toThrow();
    await db.exec(`set request.jwt.claim.sub = '${admin}'`);
    await expect(db.query(`select public.create_category_page('Bad', 'bad', 'Bad', '', true, null,
      (select id from public.navigation_items where path = '/home' limit 1))`)).rejects.toThrow();
    expect((await db.query("select name from public.article_categories where name in ('Denied', 'Bad')")).rows).toEqual([]);
  });

  test("reapplying the migration does not undo navigation edits", async () => {
    await db.query("update public.navigation_items set parent_id = null where path = '/react'");
    await db.exec(sql);
    expect((await db.query("select parent_id from public.navigation_items where path = '/react'")).rows).toEqual([{ parent_id: null }]);
  });
});
