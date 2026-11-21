import { afterAll, beforeAll, expect, test } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { DEFAULT_FOOTER_TEXT } from "../../../backend/index.js";

const db = new PGlite();
const sql = readFileSync(resolve(process.cwd(), "supabase/migrations/20261121141500_footer_defaults.sql"), "utf8");

beforeAll(async () => {
  await db.exec(`
    create table public.site_config (id integer primary key, footer_text text);
    insert into public.site_config values
      (1, null),
      (2, ''),
      (3, '© 2026 Ian Burrett. Built with React, TypeScript, and Supabase.'),
      (4, 'My customized footer');
  `);
  await db.exec(sql);
});

afterAll(async () => { await db.close(); });

test("sets the default without overwriting customized footer content", async () => {
  await db.exec("insert into public.site_config (id) values (5)");
  const result = await db.query<{ id: number; footer_text: string }>(
    "select id, footer_text from public.site_config order by id",
  );
  expect(result.rows).toEqual([
    { id: 1, footer_text: DEFAULT_FOOTER_TEXT },
    { id: 2, footer_text: DEFAULT_FOOTER_TEXT },
    { id: 3, footer_text: DEFAULT_FOOTER_TEXT },
    { id: 4, footer_text: "My customized footer" },
    { id: 5, footer_text: DEFAULT_FOOTER_TEXT },
  ]);
});
