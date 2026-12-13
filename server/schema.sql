-- منصة نظام المنافسات: سجل الاستخدام (يشغَّل مرة واحدة في Supabase > SQL Editor)
-- الجدول مغلق تماماً أمام المفاتيح العامة؛ لا يكتب فيه ولا يقرأ منه إلا خادم Render بمفتاح الخدمة.

create table if not exists public.gtpl_events (
  id      bigint generated always as identity primary key,
  ts      timestamptz not null default now(),
  vid     text not null,                 -- معرّف عشوائي للجهاز (لا اسم ولا عنوان IP)
  sid     text,                          -- معرّف الجلسة
  kind    text not null check (kind in ('visit','page','art','search','what','learn','test','act')),
  path    text,                          -- الصفحة (مثل /what)، أو مصدر الزيارة، أو الدرس/الاختبار/الإجراء
  ref     text,                          -- المادة (مثل law-13 أو reg-101)
  q       text,                          -- نص البحث أو سؤال «ماذا أفعل؟»
  matched text,                          -- الحالة المطابقة في «ماذا أفعل؟» إن وجدت
  hits    int,                           -- عدد النتائج
  device  text check (device in ('mobile','desktop'))
);
create index if not exists gtpl_events_ts_idx   on public.gtpl_events (ts desc);
create index if not exists gtpl_events_kind_idx on public.gtpl_events (kind, ts desc);

alter table public.gtpl_events enable row level security;
-- لا سياسات: لا وصول لمستخدمي anon أو authenticated
revoke all on public.gtpl_events from anon, authenticated, public;
grant select, insert on public.gtpl_events to service_role;

create or replace function public.gtpl_stats(days int default 30)
returns jsonb
language sql
stable
security invoker
set search_path = public
as $$
with e as (select * from public.gtpl_events where ts >= now() - make_interval(days => greatest(1, least(days, 365))))
select jsonb_build_object(
  'visits',    (select count(*) from e where kind = 'visit'),
  'visitors',  (select count(distinct vid) from e),
  'pageviews', (select count(*) from e where kind = 'page'),
  'searches',  (select count(*) from e where kind = 'search'),
  'questions', (select count(*) from e where kind = 'what'),
  'devices',   (select coalesce(jsonb_object_agg(device, n), '{}') from (select coalesce(device,'?') device, count(distinct vid) n from e group by 1) d),
  'daily',     (select coalesce(jsonb_agg(x order by x.d), '[]') from (
                  select (ts at time zone 'Asia/Riyadh')::date d, count(*) filter (where kind='visit') visits, count(distinct vid) visitors, count(*) filter (where kind='page') pages
                  from e group by 1) x),
  'pages',     (select coalesce(jsonb_agg(x), '[]') from (select path, count(*) n from e where kind='page' and path is not null group by path order by n desc limit 25) x),
  'arts',      (select coalesce(jsonb_agg(x), '[]') from (select ref, count(*) n, count(distinct vid) people from e where kind='art' and ref is not null group by ref order by n desc limit 30) x),
  'terms',     (select coalesce(jsonb_agg(x), '[]') from (select lower(trim(q)) q, count(*) n, min(hits) min_hits from e where kind='search' and q is not null group by 1 order by n desc limit 40) x),
  'noresult',  (select coalesce(jsonb_agg(x), '[]') from (select lower(trim(q)) q, count(*) n from e where kind='search' and hits = 0 group by 1 order by n desc limit 20) x),
  'newvis',   (select count(*) from (select vid from public.gtpl_events group by vid having min(ts) >= now() - make_interval(days => greatest(1, least(days, 365)))) x),
  'hours',    (select coalesce(jsonb_agg(x order by x.h), '[]') from (select extract(hour from ts at time zone 'Asia/Riyadh')::int h, count(*) n from e where kind in ('visit','page') group by 1) x),
  'weekdays', (select coalesce(jsonb_agg(x order by x.w), '[]') from (select extract(dow from ts at time zone 'Asia/Riyadh')::int w, count(distinct vid) n from e group by 1) x),
  'sources',  (select coalesce(jsonb_agg(x), '[]') from (select coalesce(path,'direct') src, count(*) n from e where kind='visit' group by 1 order by n desc limit 15) x),
  'sections', (select coalesce(jsonb_agg(x), '[]') from (select case when path='compare' then 'compare' else coalesce(nullif(split_part(path,'/',2),''),'home') end s, count(*) n, count(distinct vid) people from e where kind='page' group by 1 order by n desc) x),
  'learned',  (select coalesce(jsonb_agg(x), '[]') from (select path p, count(*) n from e where kind='learn' group by 1 order by n desc limit 30) x),
  'tested',   (select coalesce(jsonb_agg(x), '[]') from (select path p, count(*) n, count(distinct vid) people from e where kind='test' group by 1 order by n desc limit 30) x),
  'acts',     (select coalesce(jsonb_agg(x), '[]') from (select path p, count(*) n from e where kind='act' group by 1 order by n desc) x),
  'asks',      (select coalesce(jsonb_agg(x order by x.ts desc), '[]') from (select ts, q, matched, hits from e where kind='what' order by ts desc limit 200) x)
);
$$;
revoke execute on function public.gtpl_stats(int) from public, anon, authenticated;
grant execute on function public.gtpl_stats(int) to service_role;
