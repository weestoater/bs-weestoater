-- Preserve customized footer text while replacing the previous seed value.
alter table public.site_config
  alter column footer_text set default '© 2002 - {{year}} · All rights reserved · weestoater v.{{version}}{{build}}';

update public.site_config
set footer_text = '© 2002 - {{year}} · All rights reserved · weestoater v.{{version}}{{build}}'
where footer_text is null
   or btrim(footer_text) = ''
   or footer_text = '© 2026 Ian Burrett. Built with React, TypeScript, and Supabase.';
