# Kshetra Sannidhi: Environment Audit

Phase 0 deliverable. Audit date: 28 November 2026. Nothing was created, changed or deleted in any system during this audit.

Every finding is labelled **[Verified]** (I ran the check and saw the result), **[Partly verified]** (checked, with a stated limit), or **[Assumption]** (not checked; reasoning only).

## 1. Summary

Kshetra Sannidhi is a greenfield project. The accounts and containers exist (a GitHub repository, two Supabase projects, an Orunbase project), but all of them are empty as far as I could see. There is no code, no schema, no data, no tests, no documentation and no deployment. Nothing is broken, because nothing has been built yet.

The main constraint today is access, not technology. My cloud workspace cannot reach GitHub (no account linked), Supabase or Orunbase (network policy). Everything I learned about those came through the browser pane on your PC, which is fine for looking but not suitable for building.

## 2. What was inspected and how

| Area | How inspected | Result |
|---|---|---|
| Cloud workspace (where I run code) | Shell | [Verified] Empty. `/home/user` has no files and is not a git repository. Node 22, npm, Python 3, git, gh and psql are installed. Supabase CLI and Wrangler are not installed. |
| Shared project files | Shell | [Verified] Empty before this audit. |
| Project memory | File listing | [Verified] Empty before this audit. |
| GitHub repo `Karthaa/kshetra-sannidhi` | Browser pane on your PC (signed in as you) | [Verified] Exists, private, completely empty: no commits, no branches, no README. GitHub shows the "Quick setup" page. |
| GitHub access from my workspace | `add_repo`, `list_repos`, `gh auth status` | [Verified] Not available. "No GitHub account linked". The workspace's GitHub token is invalid. I cannot clone or push. |
| Connectors (Supabase, Cloudflare, others) | Connector listing and directory search | [Verified] None installed. Supabase and Cloudflare Developer Platform connectors exist in the directory but are not connected. |
| Supabase staging `feolidpwxbxwpckuffuq` | Browser pane, publishable key, read-only GET requests | [Verified] Live. Details in section 4. |
| Supabase production `pdwuaxzflhzpfdpavygz` | Browser pane, one unauthenticated request | [Verified] Host responds (HTTP 401 without a key, which is the expected answer). Nothing else was queried, and the production key was not used. |
| Supabase and Orunbase from my workspace | `curl` | [Verified] Blocked by the cloud environment's network policy (Orunbase explicitly refused with 403; Supabase hosts did not connect). |
| Orunbase project | Browser pane, after you signed in | [Verified] Project page exists and is empty: 0 runs, 0 changes, 0 tasks, 0 epics, nothing in the catalog. I read the overview page only. |
| Your PC (KarthaPC, Windows) | Folder listing of `C:\claude` | [Partly verified] No Kshetra Sannidhi files. The folder holds a different project (`spacego-2`, plus patches and bundles). I did not open any of its files. The listing was capped at 2,000 entries, but the top level was complete. |
| Running commands on your PC | Device shell | [Verified] Not available. The device workspace failed to start because the PC has too little free disk space (it needs up to 17 GB). |
| Web research | Web search | [Verified] Works. Used for the naming check in section 7. |

## 3. What exists, works, is incomplete, broken or missing

**Exists**
- Private, empty GitHub repository.
- Supabase staging project and Supabase production project.
- Orunbase project, empty.
- The master brief.

**Works**
- Supabase staging auth service (GoTrue v2.199.0) answers health checks.
- Supabase staging storage and REST gateways answer.
- Web research and document creation from my side.

**Incomplete**
- Every container is provisioned but unused.

**Broken**
- Nothing in the project itself. Two environment problems: my workspace's GitHub token is invalid, and your PC is too short of disk space for me to run commands there.

**Missing**
- Frontend, backend, mobile app, database schema, migrations, RLS policies, seed data, tests, CI, deployment configuration, environment-variable definitions, documentation, design assets, research data, source registry.
- Any write-capable access for me to GitHub or Supabase.

## 4. Supabase details

**Staging (`feolidpwxbxwpckuffuq`)**, all read-only requests with the publishable key:
- [Verified] Auth: email sign-up is enabled, email confirmation is required (no auto-confirm), no social providers, no phone, no anonymous users, no passkeys.
- [Verified] Storage: zero buckets visible to the public role.
- [Verified] The schema listing endpoint refuses publishable keys ("Secret API key required"), so I cannot list tables.
- [Partly verified] I probed six likely table names (`temples`, `temple`, `sources`, `deities`, `districts`, `profiles`). None exist in the public schema. This suggests the database is empty, but it is not proof: tables with other names, or tables in non-public schemas, would not show.
- [Not inspected] Extensions (PostGIS, pg_trgm), RLS policies, database size, plan, region, backups, auth users.

**Production (`pdwuaxzflhzpfdpavygz`)**
- [Verified] Reachable. Nothing else checked, by design.
- [Assumption] Also empty, since staging appears empty and no application exists.

## 5. Technical architecture as found

There is none yet. No framework has been chosen in code. The only architectural signals are your choices of tools: Supabase (Postgres, Auth, Storage) with separate staging and production projects, GitHub, and Orunbase.

About Orunbase: [Verified from its own sign-in page] it describes itself as a delivery platform ("the open-source Vercel") by Sourceplane Technologies Private Limited, offering project "baselines" (starter templates) that deploy to Cloudflare, including Next.js-style apps, Supabase Auth, Postgres with Drizzle, and R2 uploads. [Assumption] You intend it to be the deployment pipeline. I have not verified how it connects to GitHub or Cloudflare, what it costs, or how mature it is.

## 6. Data readiness

None. No temple records, no sources, no schema. This is a good position for a provenance-first design, because there is no legacy data of unknown origin to clean up.

## 7. Naming check (findings, not legal conclusions)

Method: seven web searches in English and Malayalam on 28 November 2026. I read search result titles and links only. I did **not** search the Indian trademark registry (IP India), company registry (MCA), domain registrars or app stores directly. Absence of results here is not clearance.

- [Verified within that limit] No app, website, company or organisation named "Kshetra Sannidhi", "Kshethra Sannidhi" or "ക്ഷേത്ര സന്നിധി" appeared in any search.
- "Kshetra" alone is in commercial use in other sectors:
  - A food brand "Kshetra" and "Kshetra Wellvia", launched in Erode. Source: [Lokmat Times](https://www.lokmattimes.com/business/kshetra-and-kshetra-wellvia-successfully-launched-in-erode-marking-a-new-chapter-in-pure-traditional-and-conscious-food).
  - A trademark listing titled "Kshetra Ventures" (number 5143011 in the URL). I saw the listing title only and did not confirm its class or status. Source: [RegisterKaro](https://www.registerkaro.in/trademark-search/kshetra-ventures-5143011).
  - "Techkshetra Info Solutions Pvt. Ltd". Source: [Outlook India](https://www.outlookindia.com/hub4business/techkshetra-info-solutions-pvt-ltd).
  - "Kshethra Natural FPCL", a farmer producer company. Source: [NABARD](https://gbm.nabard.org/product-list-inner.aspx?id=197).
  - The domain `kshetra.space` is in use by someone. Source: [BuiltWith](https://builtwith.com/kshetra.space).
- "Sannidhanam" is used by religious institutions, for example [Sreedhara Swamy Sannidhanam](https://www.sreedharaswamikal.org/), and is strongly associated with Sabarimala in Kerala. [Assumption] "Sannidhi" is likewise a common word in temple and institution names.
- Both words are ordinary Sanskrit-derived terms ("kshetra": field, sacred place; see [Wisdom Library](https://www.wisdomlib.org/definition/kshetra)). [Assumption] Common descriptive words are generally harder to protect exclusively and easier for others to use nearby. A trademark professional should confirm.
- The category is crowded under other names: Sri Mandir, Templelinks, Devomsa, DevDham, Temple Dekho, a "Kerala Temples" iOS app, Thirukkoil (Tamil Nadu), and Kerala Tourism's own apps. Most are puja-booking or devotional apps, not source-backed knowledge platforms.

What a proper clearance still needs: IP India public search in classes 9, 41 and 42, an MCA company-name check, domain availability, and Play Store and App Store name searches.

## 8. Security observations

- [Verified] The two keys in the brief are publishable (client-side) keys. They are designed to be public, so sharing them was safe. All protection therefore rests on Row Level Security policies, which do not exist yet because no tables exist.
- [Verified] Staging allows public email sign-up. Harmless while empty; it should be a deliberate decision before any admin or contributor roles exist.
- [Verified] No secrets were requested, seen or stored. I did not open `.env` files on your PC (one exists in the unrelated `spacego-2` project; untouched).
- [Verified] The production key was never sent anywhere by me.
- [Assumption] Production currently has the same open defaults as staging.
- The browser pane on your PC is signed in to GitHub and Orunbase as you. I used it for reading only.

## 9. Risks and constraints

1. **Access gap.** Without GitHub linked and a Supabase connector, I can write documents but cannot commit code or apply and test migrations. This is the biggest limit on today's sprint.
2. **Network policy.** My workspace cannot reach `*.supabase.co` or `app.orunbase.com`. Any build-and-test against staging from the cloud needs those hosts allowed.
3. **PC disk space.** Too low for me to run commands on your PC.
4. **Orunbase is unverified.** I do not yet know its lock-in, cost or reliability. A plain Next.js app stays portable either way.
5. **Verification capacity.** The brief requires human review before publication. Who reviews, and how many hours they have, will cap published volume more than anything technical.
6. **Source licensing.** Wikipedia (CC BY-SA) and OpenStreetMap (ODbL) carry share-alike terms; government and Devaswom sites often state no licence. This shapes what can be stored and republished.
7. **Sensitivity.** Family temples, kavus on private land, disputed histories and caste-linked traditions need a written policy before data collection.
8. **Naming.** No exact conflict found, but the check was shallow and the words are common.

## 10. Recommended next steps

1. Founder grants access: link GitHub, add the Supabase connector (staging only to start).
2. Founder answers the decisions in the Founder Review Report.
3. On approval, proceed to Phase 1 and record decisions in `FOUNDER_DECISIONS.md`.

See `FOUNDER_REVIEW_REPORT.md` for the strategy, sequence and decisions.
