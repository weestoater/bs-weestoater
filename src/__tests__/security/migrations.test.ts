import { afterAll, beforeAll, describe, expect, test } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { readFileSync, readdirSync } from "node:fs";
import { resolve } from "node:path";

const migrationsDirectory = resolve(process.cwd(), "supabase/migrations");
const migrationFiles = readdirSync(migrationsDirectory)
  .filter((name) => name.endsWith(".sql"))
  .sort();
const db = new PGlite();

beforeAll(async () => {
  await db.exec(`
    create role anon;
    create role authenticated;
    create role service_role bypassrls;
    create schema auth;
    create schema storage;
    create table auth.users (id uuid primary key);
    create function auth.uid() returns uuid language sql stable as $$
      select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
    $$;
    grant usage on schema auth, storage to anon, authenticated, service_role;
    grant execute on function auth.uid() to anon, authenticated, service_role;
    create table storage.objects (id integer primary key, bucket_id text);
    create table public.navigation_items (
      id uuid primary key default gen_random_uuid(),
      label text not null,
      path text not null,
      parent_id uuid references public.navigation_items(id) on delete cascade,
      order_index integer not null default 0,
      visible boolean not null default true,
      is_group boolean not null default false,
      created_at timestamptz not null default now()
    );
    create table public.site_config (id integer primary key, footer_text text);
    grant usage on schema public to anon, authenticated, service_role;
    grant all on public.navigation_items, public.site_config, storage.objects
      to anon, authenticated, service_role;
  `);
});

afterAll(async () => {
  await db.close();
});

describe("Supabase migration sequence", () => {
  test("applies every migration in timestamp order and is safe to rerun", async () => {
    expect(migrationFiles).toEqual([...migrationFiles].sort());
    expect(migrationFiles.length).toBeGreaterThan(0);

    for (const name of migrationFiles) {
      const sql = readFileSync(resolve(migrationsDirectory, name), "utf8");
      await db.exec(sql);
      await db.exec(sql);
    }

    expect(
      (
        await db.query<{ name: string }>(
          "select name from public.article_categories order by name",
        )
      ).rows,
    ).toHaveLength(4);
    expect(
      (
        await db.query<{ relrowsecurity: boolean }>(
          "select relrowsecurity from pg_class where oid = 'public.strava_activities'::regclass",
        )
      ).rows,
    ).toEqual([{ relrowsecurity: true }]);
  });
});
