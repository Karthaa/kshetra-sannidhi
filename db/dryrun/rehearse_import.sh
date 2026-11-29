#!/bin/bash
# Rehearses the research import on a throwaway database. Nothing here touches staging or production:
# it needs only a local PostgreSQL 16 and this repository.
#
#   sudo pg_ctlcluster 16 main start            (once)
#   bash db/dryrun/rehearse_import.sh           (as root; it runs psql as the postgres user)
#
# Part A, a clean run:
#   1. builds the schema from the migrations and loads the last full-replace import, which is what
#      staging held before the first merge import;
#   2. applies the merge built from the first round only, and expects it to change nothing;
#   3. previews the full merge (it must undo itself), applies it, and applies it again expecting no change.
# Part B, people at work:
#   4. rebuilds, lets a pretend editor edit a statement, rewrite a research note, hold a resource and
#      register a source by hand, applies the full merge and checks each of those was left alone;
#   5. lets the editor remove a link, applies the merge again and checks the link stays removed.
# Part C, the dates round, from what staging holds since 2026-11-28 (the baseline, then the merge file of APPLIED):
#   6. previews and applies the round-4 merge, checks the Malayalam names and festival dates, applies it again
#      expecting no change;
#   7. lets an editor change one festival date, applies again and checks the date was left alone.
# The script stops at the first check that fails.
set -e
HERE="$(cd "$(dirname "$0")" && pwd)"
REPO="$(dirname "$(dirname "$HERE")")"
DB=ksdry
BASELINE=f1dbf94    # the commit whose db/seed/research_import.sql is the last full-replace import
APPLIED=bad834f     # the commit whose db/seed/research_import.sql was applied to staging on 2026-11-28
WORK="$(mktemp -d)"
trap 'rm -rf "$WORK"' EXIT
EDITOR_ID=00000000-0000-4000-8000-00000000000e

sql() { runuser -u postgres -- psql -X -q -At -v ON_ERROR_STOP=1 -v VERBOSITY=terse -d $DB "$@"; }
one() { sql -c "$1"; }
check() {  # check <what> <got> <wanted>
  if [ "$2" = "$3" ]; then echo "  ok    $1: $2"; else echo "  FAIL  $1: got '$2', wanted '$3'"; exit 1; fi
}
# Runs a file the way the staging inbox does: the whole text in one call, one transaction, empty search path.
apply() {
  { echo "create temp table _b (t text);"; echo "copy _b from stdin;"; base64 -w0 "$1"; echo; echo '\.';
    echo "select public._rehearse_apply(convert_from(decode((select t from _b), 'base64'), 'UTF8'));"; } | sql 2>&1
}
summary() { one "select value -> '$1' from public.app_settings where key = 'last_research_import'"; }
counts() { one "select (select count(*) from public.sacred_sites) || ' records, ' || (select count(*) from public.claims) || ' statements, ' || (select count(*) from public.claim_evidence) || ' evidence, ' || (select count(*) from public.sources) || ' sources, ' || (select count(*) from public.external_resources) || ' resources, ' || (select count(*) from public.site_resources) || ' links'"; }
# Everything the import writes, apart from its own summary row and the change log. Two equal prints mean nothing moved.
print_of() {
  one "select md5(string_agg(t, '|' order by t)) from (
         select 'sites' || md5(string_agg(s.id::text || s.slug || s.status || coalesce(s.origin_detail, '') || s.known_gaps::text || s.updated_at::text, ',' order by s.id)) as t from public.sacred_sites s
         union all select 'claims' || md5(string_agg(c.id::text || c.statement || c.status || coalesce(c.conflict_note, '') || c.updated_at::text, ',' order by c.id)) from public.claims c
         union all select 'evidence' || md5(string_agg(e.id::text || e.summary || e.supports::text, ',' order by e.id)) from public.claim_evidence e
         union all select 'sources' || md5(string_agg(x.id::text || x.title || coalesce(x.research_notes, '') || x.updated_at::text, ',' order by x.id)) from public.sources x
         union all select 'notes' || md5(string_agg(r.site_id::text || coalesce(r.research_notes, ''), ',' order by r.site_id)) from public.site_research r
         union all select 'names' || md5(string_agg(n.id::text || n.name || n.kind, ',' order by n.id)) from public.site_names n
         union all select 'resources' || coalesce(md5(string_agg(x.id::text || x.title || x.review_state || x.updated_at::text, ',' order by x.id)), '') from public.external_resources x
         union all select 'links' || coalesce(md5(string_agg(l.site_id::text || l.resource_id::text, ',' order by l.site_id, l.resource_id)), '') from public.site_resources l
         union all select 'others' || (select count(*) from public.site_locations) || '/' || (select count(*) from public.site_deities) || '/' || (select count(*) from public.site_festivals) || '/' || (select count(*) from public.site_texts) || '/' || (select count(*) from public.media_assets) || '/' || (select count(*) from public.organizations) || '/' || (select count(*) from public.deities) || '/' || (select count(*) from public.claim_translations)
       ) q"
}
log_rows() { one "select count(*) from public.audit_log where table_name <> 'app_settings'"; }

fresh() {
  KS_DRY_SCHEMA_ONLY=1 bash "$HERE/build.sh" > /dev/null
  sql > /dev/null <<'SQL'
create function public._rehearse_apply(p_sql text) returns text language plpgsql set search_path = '' as $f$
begin
  if length(p_sql) > 3000000 then raise exception 'over the staging inbox limit of 3,000,000 characters'; end if;
  execute p_sql;
  return 'applied (' || length(p_sql) || ' characters)';
end $f$;
SQL
  git -C "$REPO" show "$BASELINE:db/seed/research_import.sql" | sql > /dev/null
}

cd "$REPO"
python3 scripts/build_research_import.py --rounds 1 --out "$WORK/r1" > /dev/null
python3 scripts/build_research_import.py --rounds 3 --out "$WORK/r3" | sed 's/^/  /'
python3 scripts/build_research_import.py --rounds 4 --out "$WORK/r4" | sed 's/^/  /'

echo "== Part A: a clean run =="
fresh
check "server encoding" "$(one 'show server_encoding')" "UTF8"
echo "  start   $(counts)"
check "start is what staging held" "$(one "select (select count(*) from public.sacred_sites) || ' records, ' || (select count(*) from public.claims) || ' statements, ' || (select count(*) from public.sources) || ' sources'")" "152 records, 442 statements, 206 sources"
P0="$(print_of)"; A0="$(log_rows)"
check "first round only: applied" "$(apply "$WORK/r1/research_import.sql" | grep -c '^applied')" "1"
check "first round only: changes" "$(summary changes)" "{}"
check "first round only: left alone" "$(summary not_touched)" "{}"
check "first round only: nothing moved" "$(print_of)" "$P0"
check "first round only: change-log rows written" "$(( $(log_rows) - A0 ))" "0"

OUT="$(apply "$WORK/r3/research_import_preview.sql" || true)"
check "preview: stops with its report" "$(echo "$OUT" | grep -c 'KSIMPORT')" "1"
check "preview: nothing moved" "$(print_of)" "$P0"
echo "  preview $(echo "$OUT" | grep -o 'KSIMPORT.*' | cut -c1-2400)"

check "full merge: applied" "$(apply "$WORK/r3/research_import.sql" | grep -c '^applied')" "1"
echo "  after   $(counts)"
echo "  changes $(summary changes)"
check "full merge: left alone" "$(summary not_touched)" "{}"
echo "  records by status   $(one "select string_agg(status || ' ' || n, ', ' order by status) from (select status::text, count(*) n from public.sacred_sites group by 1) q")"
echo "  statements by status $(one "select string_agg(status || ' ' || n, ', ' order by status) from (select status::text, count(*) n from public.claims group by 1) q")"
check "no statement is marked verified" "$(one "select count(*) from public.claims where status = 'verified'")" "0"
check "every resource is pending and undecided" "$(one "select count(*) from public.external_resources where review_state <> 'pending' or reviewed_by is not null")" "0"
check "every restricted resource carries its reason" "$(one "select count(*) from public.external_resources r left join public.resource_notes n on n.resource_id = r.id where r.sensitivity = 'restricted' and n.sensitivity_note is null")" "0"
check "held records are hidden" "$(one "select string_agg(slug || '=' || status, ', ' order by slug) from public.sacred_sites where slug in ('kaliyattakkavu-moonniyur-thalappara', 'valliyankavu-devi-temple-peruvanthanam-idukki', 'tulur-vanam-kekulom-panathur-kasaragod', 'valiyakoikal-temple-pandalam')")" "kaliyattakkavu-moonniyur-thalappara=in_research, tulur-vanam-kekulom-panathur-kasaragod=in_research, valiyakoikal-temple-pandalam=in_research, valliyankavu-devi-temple-peruvanthanam-idukki=in_research"
check "held statements are hidden" "$(one "select count(*) from public.claims where status <> 'unverified' and (statement like 'The Federal reported in 2025 that the Tamil Nadu government had declared%' or statement like 'Kerala Tourism says the temple is believed to be the family temple of%' or statement like 'The Hindu reported that two youths were taken into custody%')")" "0"
check "a promoted lead kept its identity" "$(one "select count(*) from public.sacred_sites s where s.slug = 'vizhinjam-rock-cut-cave-temple' and s.site_type = 'cave_temple' and exists (select 1 from public.audit_log a where a.table_name = 'sacred_sites' and a.row_pk = s.id::text and a.action = 'INSERT' and a.new_data ->> 'slug' = 'vizhinjam-rock-cut-cave-thiruvananthapuram')")" "1"
check "no record has two main names in one language" "$(one "select count(*) from (select site_id, language_code from public.site_names where kind = 'primary' group by 1, 2 having count(*) > 1) q")" "0"
check "every statement of a shown record has evidence or is hidden" "$(one "select count(*) from public.claims c where c.status in ('single_source', 'multi_source') and not exists (select 1 from public.claim_evidence e where e.claim_id = c.id and e.supports)")" "0"

P1="$(print_of)"; A1="$(log_rows)"
check "second run: applied" "$(apply "$WORK/r3/research_import.sql" | grep -c '^applied')" "1"
check "second run: changes" "$(summary changes)" "{}"
check "second run: nothing moved" "$(print_of)" "$P1"
check "second run: change-log rows written" "$(( $(log_rows) - A1 ))" "0"

echo "== Part B: people at work =="
fresh
apply "$WORK/r1/research_import.sql" > /dev/null
YT="$(grep -o "https://www.youtube.com/watch?v=[A-Za-z0-9_-]\{11\}" "$WORK/r3/research_import.sql" | head -1)"
SRC_URL="$(python3 -c 'import json, sys; print(next(s["url"] for s in json.load(open(sys.argv[1], encoding="utf-8"))["sources"] if s["ref"] == "J-S1"))' "$REPO/research/leads-round/out/group_J.json")"
sql > /dev/null <<SQL
insert into auth.users (id, email) values ('$EDITOR_ID', 'editor@example.test');
update public.profiles set role = 'editor' where id = '$EDITOR_ID';
select set_config('request.jwt.claim.sub', '$EDITOR_ID', false);
-- 1. an editor corrects a statement on a record the media round adds to
update public.claims set statement = statement || ' (corrected by hand)'
 where id = (select c.id from public.claims c join public.sacred_sites s on s.id = c.site_id
              where s.slug = 'tali-shiva-temple-kozhikode' order by c.sort_order, c.id limit 1);
-- 2. somebody rewrites a research note (research notes are not in the change log)
update public.site_research set research_notes = 'A note rewritten by a person.'
 where site_id = (select id from public.sacred_sites where slug = 'thirunelli-temple-wayanad');
-- 3. an editor enters by hand a video the import also brings, and puts it on hold
insert into public.external_resources (id, kind, url, provider, provider_ref, title)
values ('20000000-0000-4000-8000-000000000001', 'video', '$YT', 'youtube', substring('$YT' from '.{11}\$'), 'Entered by hand');
insert into public.resource_decisions (resource_id, decision, reason) values ('20000000-0000-4000-8000-000000000001', 'on_hold', 'Waiting for the temple to confirm.');
update public.external_resources set review_state = 'on_hold' where id = '20000000-0000-4000-8000-000000000001';
-- 4. an editor registers a source that the second round also found
insert into public.sources (id, code, title, url, category, origin)
values ('30000000-0000-4000-8000-000000000001', 'KS-SRC-9001', 'Registered by hand', '$SRC_URL', 'government', 'human_research');
select set_config('request.jwt.claim.sub', '', false);
SQL
TALI_BEFORE="$(one "select count(*) || ' statements, ' || count(*) filter (where statement like '%(corrected by hand)') || ' corrected' from public.claims where site_id = (select id from public.sacred_sites where slug = 'tali-shiva-temple-kozhikode')")"
check "full merge beside people: applied" "$(apply "$WORK/r3/research_import.sql" | grep -c '^applied')" "1"
echo "  left alone $(summary not_touched)"
check "the edited record is listed as left alone" "$(summary left_alone)" '["tali-shiva-temple-kozhikode"]'
check "the edited record was not touched" "$(one "select count(*) || ' statements, ' || count(*) filter (where statement like '%(corrected by hand)') || ' corrected' from public.claims where site_id = (select id from public.sacred_sites where slug = 'tali-shiva-temple-kozhikode')")" "$TALI_BEFORE"
check "the edited record got no map position" "$(one "select count(*) from public.site_locations where site_id = (select id from public.sacred_sites where slug = 'tali-shiva-temple-kozhikode')")" "0"
check "the rewritten note was kept" "$(one "select research_notes from public.site_research where site_id = (select id from public.sacred_sites where slug = 'thirunelli-temple-wayanad')")" "A note rewritten by a person."
check "the rest of that record was still updated" "$(one "select count(*) from public.site_locations where site_id = (select id from public.sacred_sites where slug = 'thirunelli-temple-wayanad')")" "1"
check "the hand-entered video kept its title and state" "$(one "select title || ' / ' || review_state from public.external_resources where id = '20000000-0000-4000-8000-000000000001'")" "Entered by hand / on_hold"
check "the import made no second copy of that video" "$(one "select count(*) from public.external_resources where lower(url) = lower('$YT')")" "1"
check "the held video was linked to nothing" "$(one "select count(*) from public.site_resources where resource_id = '20000000-0000-4000-8000-000000000001'")" "0"
check "the hand-registered source kept its title" "$(one "select title from public.sources where id = '30000000-0000-4000-8000-000000000001'")" "Registered by hand"
check "the import made no second copy of that source" "$(one "select count(*) from public.sources where lower(url) = lower('$SRC_URL')")" "1"
check "evidence was attached to the hand-registered source" "$(one "select count(*) > 0 from public.claim_evidence where source_id = '30000000-0000-4000-8000-000000000001'")" "t"

LINK="$(one "select site_id || ' ' || resource_id from public.site_resources order by site_id, resource_id limit 1")"
sql > /dev/null <<SQL
select set_config('request.jwt.claim.sub', '$EDITOR_ID', false);
delete from public.site_resources where site_id = '${LINK% *}' and resource_id = '${LINK#* }';
select set_config('request.jwt.claim.sub', '', false);
SQL
P2="$(print_of)"
check "second run beside people: applied" "$(apply "$WORK/r3/research_import.sql" | grep -c '^applied')" "1"
check "second run beside people: changes" "$(summary changes)" "{}"
check "second run beside people: nothing moved" "$(print_of)" "$P2"
check "the removed link stayed removed" "$(one "select count(*) from public.site_resources where site_id = '${LINK% *}' and resource_id = '${LINK#* }'")" "0"
echo "  left alone $(summary not_touched)"
echo "== Part C: the dates round =="
fresh
git -C "$REPO" show "$APPLIED:db/seed/research_import.sql" > "$WORK/applied.sql"
check "staging's current import: applied" "$(apply "$WORK/applied.sql" | grep -c '^applied')" "1"
echo "  start   $(counts)"
check "start is what staging holds" "$(one "select (select count(*) from public.sacred_sites) || ' records, ' || (select count(*) from public.claims) || ' statements, ' || (select count(*) from public.sources) || ' sources, ' || (select count(*) from public.site_festivals) || ' festivals'")" "154 records, 848 statements, 360 sources, 152 festivals"
ML0="$(one "select count(distinct site_id) from public.site_names where language_code = 'ml'")"
F0="$(one "select count(*) from public.site_festivals where name_local ? 'ml'")"
OUT="$(apply "$WORK/r4/research_import_preview.sql" || true)"
check "dates preview: stops with its report" "$(echo "$OUT" | grep -c 'KSIMPORT')" "1"
check "dates preview: nothing moved" "$(one "select count(*) from public.festival_occurrences")" "0"
echo "  preview $(echo "$OUT" | grep -o 'KSIMPORT.*' | cut -c1-2400)"
check "dates merge: applied" "$(apply "$WORK/r4/research_import.sql" | grep -c '^applied')" "1"
echo "  after   $(counts)"
echo "  changes $(summary changes)"
check "dates merge: left alone" "$(summary not_touched)" "{}"
check "records with a Malayalam name" "$(one "select count(distinct site_id) from public.site_names where language_code = 'ml'")" "$(( ML0 + 10 ))"
check "no record has two main names in one language" "$(one "select count(*) from (select site_id, language_code from public.site_names where kind = 'primary' group by 1, 2 having count(*) > 1) q")" "0"
check "Malayalam names kept their joiners" "$(one "select count(*) from public.site_names n join public.sacred_sites s on s.id = n.site_id where n.language_code = 'ml' and strpos(n.name, chr(8205)) > 0 and s.slug in ('parassinikadavu-muthappan-madappura-kannur', 'kodumon-chilanthiyambalam-palliyara-bhagavathy-temple', 'kottiyoor-mahadeva-temple-akkare-ikkare-kottiyoor', 'sree-kurumba-bhagavathy-temple-kodungallur')")" "4"
check "festival dates by status" "$(one "select string_agg(status || ' ' || n, ', ' order by status) from (select status::text, count(*) n from public.festival_occurrences group by 1) q")" "expected 15, source_documented 8"
check "no festival date is marked confirmed" "$(one "select count(*) from public.festival_occurrences where status = 'authority_confirmed' or reviewed_by is not null")" "0"
check "every expected date names its approximate calendar" "$(one "select count(*) from public.festival_occurrences o join public.sources s on s.id = o.source_id where o.status = 'expected' and s.url not like '%digital-event-calendar-2026-27%'")" "0"
check "festivals given a Malayalam name" "$(one "select count(*) from public.site_festivals where name_local ? 'ml'")" "$(( F0 + 8 ))"
check "festival added at Thirunavaya" "$(one "select count(*) from public.site_festivals where name_en = 'Kerala Kumbh Mela'")" "1"
echo "  festival dates: $(one "select count(*) from public.festival_occurrences") rows, $(one "select count(*) from public.festival_occurrences where starts_on is not null") with a day"
P3="$(print_of)"; O3="$(one "select md5(string_agg(o.id::text || coalesce(o.starts_on::text, '') || coalesce(o.date_text, '') || o.status || o.updated_at::text, ',' order by o.id)) from public.festival_occurrences o")"; A3="$(log_rows)"
check "dates second run: applied" "$(apply "$WORK/r4/research_import.sql" | grep -c '^applied')" "1"
check "dates second run: changes" "$(summary changes)" "{}"
check "dates second run: nothing moved" "$(print_of)" "$P3"
check "dates second run: festival dates unchanged" "$(one "select md5(string_agg(o.id::text || coalesce(o.starts_on::text, '') || coalesce(o.date_text, '') || o.status || o.updated_at::text, ',' order by o.id)) from public.festival_occurrences o")" "$O3"
check "dates second run: change-log rows written" "$(( $(log_rows) - A3 ))" "0"

sql > /dev/null <<SQL
insert into auth.users (id, email) values ('$EDITOR_ID', 'editor@example.test');
update public.profiles set role = 'editor' where id = '$EDITOR_ID';
select set_config('request.jwt.claim.sub', '$EDITOR_ID', false);
update public.festival_occurrences set starts_on = '2026-12-02', status_note = 'Moved by hand'
 where site_id = (select id from public.sacred_sites where slug = 'vaikom-mahadeva-temple-kottayam');
select set_config('request.jwt.claim.sub', '', false);
SQL
check "dates beside people: applied" "$(apply "$WORK/r4/research_import.sql" | grep -c '^applied')" "1"
check "the hand-moved date was left alone" "$(one "select starts_on || ' / ' || status_note from public.festival_occurrences where site_id = (select id from public.sacred_sites where slug = 'vaikom-mahadeva-temple-kottayam')")" "2026-12-02 / Moved by hand"
check "the import made no second copy of that date" "$(one "select count(*) from public.festival_occurrences where site_id = (select id from public.sacred_sites where slug = 'vaikom-mahadeva-temple-kottayam')")" "1"
echo "  left alone $(summary not_touched)"
echo "== all checks passed =="
