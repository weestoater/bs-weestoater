import { afterAll, beforeAll, beforeEach, describe, expect, test } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const adminId = "00000000-0000-0000-0000-000000000001";
const userId = "00000000-0000-0000-0000-000000000002";
const db = new PGlite();

const migration = (name: string) =>
  readFileSync(resolve(process.cwd(), "supabase/migrations", name), "utf8");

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
    insert into auth.users values ('${adminId}'), ('${userId}');
    create table public.garmin_activities (id integer primary key);
    create table public.daily_steps (id integer primary key);
    create table public.articles (
      id integer primary key, published boolean, publish_at timestamptz
    );
    create table storage.objects (id integer primary key, bucket_id text);
    alter table public.garmin_activities enable row level security;
    alter table public.daily_steps enable row level security;
    alter table public.articles enable row level security;
    alter table storage.objects enable row level security;
    create policy legacy_all on public.garmin_activities for all using (true) with check (true);
    create policy legacy_all on public.daily_steps for all using (true) with check (true);
    create policy legacy_all on public.articles for all using (true) with check (true);
    create policy legacy_all on storage.objects for all using (true) with check (true);
    insert into public.garmin_activities values (1);
    insert into public.daily_steps values (1);
    insert into public.articles values (1, true, null), (2, false, null), (3, true, '2999-01-01');
    insert into storage.objects values (1, 'images'), (2, 'other');
    grant usage on schema public to anon, authenticated, service_role;
    grant all on public.garmin_activities, public.daily_steps, public.articles, storage.objects
      to anon, authenticated, service_role;
  `);
  await db.exec(migration("20261116000000_strava_sync.sql"));
  await db.exec(`insert into public.admins values ('${adminId}')`);
  await db.exec(migration("20261121130000_admin_security.sql"));
  await db.exec(migration("20261121130000_admin_security.sql"));
});

beforeEach(async () => {
  await db.exec("reset role; set request.jwt.claim.sub = ''");
});

afterAll(async () => {
  await db.close();
});

describe("admin security migration", () => {
  test.each(["garmin_activities", "daily_steps"])(
    "blocks anonymous writes to %s despite permissive legacy policies",
    async (table) => {
      await db.exec("set role anon");
      await expect(db.query(`insert into public.${table} values (2)`)).rejects.toThrow();
      expect((await db.query(`update public.${table} set id = 3 returning id`)).rows).toEqual([]);
      expect((await db.query(`delete from public.${table} returning id`)).rows).toEqual([]);
      expect((await db.query(`select id from public.${table}`)).rows).toEqual([{ id: 1 }]);
    },
  );

  test("restricts non-admin users, drafts and scheduled articles", async () => {
    await db.exec(`set role authenticated; set request.jwt.claim.sub = '${userId}'`);
    expect((await db.query("select id from public.articles order by id")).rows).toEqual([{ id: 1 }]);
    await expect(db.query("insert into public.articles values (4, true, null)")).rejects.toThrow();
    expect((await db.query("delete from public.articles returning id")).rows).toEqual([]);
    await expect(db.query("insert into storage.objects values (3, 'images')")).rejects.toThrow();
    await expect(db.query("update storage.objects set bucket_id = 'images' where id = 2")).rejects.toThrow();
    expect((await db.query("delete from storage.objects where id = 1 returning id")).rows).toEqual([]);
    expect((await db.query("delete from storage.objects where id = 2 returning id")).rows).toEqual([{ id: 2 }]);
  });

  test("allows allowlisted admins and service-role syncs", async () => {
    await db.exec(`set role authenticated; set request.jwt.claim.sub = '${adminId}'`);
    expect((await db.query("select id from public.articles order by id")).rows).toEqual([
      { id: 1 }, { id: 2 }, { id: 3 },
    ]);
    await db.query("insert into public.daily_steps values (2)");
    await db.query("insert into storage.objects values (4, 'images')");
    await db.exec("reset role; set role service_role; set request.jwt.claim.sub = ''");
    await db.query("insert into public.garmin_activities values (5)");
  });
});
