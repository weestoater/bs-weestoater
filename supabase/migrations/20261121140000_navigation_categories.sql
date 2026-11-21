-- Requires the weeCMS navigation table and the admin-security migration.
create table if not exists public.article_categories (
  id uuid primary key default gen_random_uuid(),
  name text not null unique check (length(trim(name)) > 0),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  title text not null check (length(trim(title)) > 0),
  description text not null default '',
  published boolean not null default false,
  publish_at timestamptz,
  is_builtin boolean not null default false,
  created_at timestamptz not null default now()
);

alter table public.article_categories enable row level security;
grant select on public.article_categories to anon, authenticated;
grant insert, update, delete on public.article_categories to authenticated;

drop policy if exists "Public can read published categories" on public.article_categories;
create policy "Public can read published categories" on public.article_categories
  for select using (published and (publish_at is null or publish_at <= now()));
drop policy if exists "Admins manage categories" on public.article_categories;
create policy "Admins manage categories" on public.article_categories
  for all to authenticated using (public.is_strava_admin())
  with check (public.is_strava_admin());

create or replace function public.get_published_article_categories()
returns setof public.article_categories
language sql stable security invoker
set search_path = public
as $$
  select * from public.article_categories
  where published and (publish_at is null or publish_at <= now());
$$;
grant execute on function public.get_published_article_categories() to anon, authenticated;

alter table public.navigation_items
  add column if not exists is_group boolean not null default false,
  add column if not exists category_page_id uuid references public.article_categories(id) on delete cascade;

-- A category page's link cannot reveal a draft or scheduled page.
drop policy if exists "Restrict unpublished category links" on public.navigation_items;
create policy "Restrict unpublished category links" on public.navigation_items
  as restrictive for select using (
    public.is_strava_admin() or (category_page_id is null and path not like '/topics/%') or exists (
      select 1 from public.article_categories c
      where (c.id = navigation_items.category_page_id
             or (navigation_items.category_page_id is null and navigation_items.path = '/topics/' || c.slug))
        and c.published and (c.publish_at is null or c.publish_at <= now())
    )
  );

insert into public.article_categories (name, slug, title, published, is_builtin)
values
  ('React', 'react', 'React', true, true),
  ('Agile', 'agile', 'Agile', true, true),
  ('Accessibility', 'accessibility', 'Accessibility', true, true),
  ('Landie', 'landie', 'Landie', true, true)
on conflict (name) do nothing;

-- Create a page and its navigation link atomically.
create or replace function public.create_category_page(
  category_name text, page_slug text, page_title text, page_description text,
  page_published boolean, page_publish_at timestamptz, nav_parent_id uuid
) returns uuid
language plpgsql
security invoker
set search_path = public
as $$
declare
  new_id uuid;
begin
  if not public.is_strava_admin() then
    raise exception 'Administrator access required' using errcode = '42501';
  end if;
  if nav_parent_id is not null and not exists (
    select 1 from public.navigation_items where id = nav_parent_id and is_group and parent_id is null
  ) then
    raise exception 'Navigation parent must be a top-level group';
  end if;
  insert into public.article_categories (name, slug, title, description, published, publish_at)
  values (trim(category_name), page_slug, trim(page_title), page_description, page_published, page_publish_at)
  returning id into new_id;
  insert into public.navigation_items (label, path, parent_id, visible, order_index, category_page_id)
  values (
    trim(page_title), '/topics/' || page_slug, nav_parent_id, true,
    coalesce((select max(order_index) + 1 from public.navigation_items where parent_id is not distinct from nav_parent_id), 0),
    new_id
  );
  return new_id;
end
$$;
revoke all on function public.create_category_page(text, text, text, text, boolean, timestamptz, uuid) from public;
grant execute on function public.create_category_page(text, text, text, text, boolean, timestamptz, uuid) to authenticated;

-- Retain all other existing items and preserve their URLs.
do $$
declare
  tech_id uuid;
  play_id uuid;
  entry record;
begin
  select id into tech_id from public.navigation_items
    where is_group and label = 'Tech' and parent_id is null order by created_at limit 1;
  select id into play_id from public.navigation_items
    where is_group and label = 'Play' and parent_id is null order by created_at limit 1;
  if tech_id is not null or play_id is not null then
    return;
  end if;
  if tech_id is null then
    insert into public.navigation_items (label, path, is_group, order_index)
    values ('Tech', '', true, 2) returning id into tech_id;
  end if;
  if play_id is null then
    insert into public.navigation_items (label, path, is_group, order_index)
    values ('Play', '', true, 3) returning id into play_id;
  end if;

  for entry in select * from (values
    ('Home', '/home', null::uuid, 0), ('About', '/about', null::uuid, 1),
    ('A11y', '/a11y', tech_id, 0), ('Agile', '/agile', tech_id, 1),
    ('Books', '/books', tech_id, 2), ('React', '/react', tech_id, 3),
    ('Football', '/football', play_id, 0), ('Landie', '/landie', play_id, 1),
    ('Strava', '/strava', play_id, 2), ('SW', '/sw', play_id, 3)
  ) as defaults(label, path, parent_id, position) loop
    if not exists (select 1 from public.navigation_items n where n.path = entry.path and not n.is_group) then
      insert into public.navigation_items (label, path, parent_id, order_index)
      values (entry.label, entry.path, entry.parent_id, entry.position);
    else
      update public.navigation_items set parent_id = entry.parent_id, order_index = entry.position
      where path = entry.path and not is_group;
    end if;
  end loop;
end
$$;
