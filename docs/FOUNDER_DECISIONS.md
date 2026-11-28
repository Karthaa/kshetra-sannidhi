# Kshetra Sannidhi: Founder Decisions

Status as of 28 November 2026. This file records what the founder decided, what the founder delegated, and what is still open. Where the founder did not answer a question directly, the entry says so and names the default that was applied. Nothing here should be read as a decision the founder made unless it is quoted or marked "decided by founder".

## 1. The go-ahead

After reading the Environment Audit and the Founder Review Report, the founder (Chaitanya) replied at about 12:38 PM IST on 28 November 2026:

> "I can't connect this with the connector. Can you please do it in the built-in browser given here? I log in everything in this built-in browser. You do everything and you just do it by yourself. That's better, I guess. And do it properly. I need the prototype that much perfect. That's what I needed, and I got it. I already given a prompt which I guided you. Based on that, please start working on that."

This was treated as:

1. Approval to move past the Phase 0 gate and start implementation under the master brief.
2. An instruction to work through the built-in browser on the founder's computer, where the founder is signed in, instead of through connectors.
3. Delegation of the open choices to the assistant's recommendations, within the non-negotiable rules of the brief.
4. A change of emphasis: a polished, working prototype matters to the founder today.

The message did not answer decisions B to E one by one. The defaults below were applied and remain open for the founder to confirm or change.

## 2. Decisions A to E from the Founder Review Report

| # | Question | Outcome | Who decided | Reversible? |
|---|---|---|---|---|
| A | Access | Work through the built-in browser on the founder's computer. The cloud workspace was also allowed to reach the staging database host. GitHub is still not linked to the workspace. | Founder (browser), founder approval of the network change | Yes |
| B | Is this greenfield? | Treated as greenfield. No earlier code was found in GitHub, Orunbase or the shared folder, and nothing existing was changed or deleted. The founder did not confirm this in words. | Default applied | Yes |
| C | Stack and hosting | Next.js, TypeScript, Tailwind and Supabase, as recommended. Nothing is deployed. The Orunbase "new product" setup screen was left untouched. Hosting remains open. | Delegated, recommendation applied | Yes |
| D | Emphasis for the day | Both. The data foundation was built first (schema, security rules, provenance model, sourced records), and a working bilingual prototype was built on top of it because the founder asked for one. The prototype shows only evidence-backed records and labels itself a research preview. | Founder asked for the prototype; sequencing delegated | Yes |
| E | Editorial boundaries | Defaults applied: no human reviewers exist yet, so no record is marked human-reviewed, verified or published; family temples and private shrines are not published without recorded authorisation (enforced in the database); Wikipedia, Wikidata, Wikimedia Commons descriptions and OpenStreetMap are used as leads only. | Default applied, needs founder confirmation | Yes |

## 3. Choices made under delegation

These were made by the assistant while the founder was away. Each can be undone.

| Choice | Why | How to undo |
|---|---|---|
| Staging runs in "research preview" mode, which shows source-supported records that no human has reviewed. | The founder wanted to see a working prototype today and there are no human reviewers yet. Every page carries a preview notice, every record says "awaiting human review", and preview pages tell search engines not to index them. | Set `public_min_record_status` to `"published"` in `app_settings`. That is already the default for any other environment, including production. |
| Migrations live in `db/migrations`, not `supabase/migrations`. | The staging project has a GitHub integration pointed at the repository root. Keeping migrations out of the folder it watches means a push cannot apply anything by surprise. | Move the files if the founder wants Supabase to apply migrations from GitHub. |
| A temporary "deploy inbox" was created on staging so that reviewed SQL could be applied without any password or secret key. | The workspace had no database credentials, and the brief forbids asking for them. Each script had to be run by hand in the Supabase SQL editor, pinned to its checksum. | It is removed at the end of the sprint. See the Security Plan. |
| The visual direction: warm paper background, laterite red, brass and grove green; Fraunces and Source Sans 3 for English; Noto Serif Malayalam and Anek Malayalam for Malayalam; search as the homepage hero and the map as a secondary page. | The brief asks for a credible, calm, heritage-appropriate product and says the map must not be the hero. | All design tokens are in one stylesheet and can be changed. |
| Research was done by parallel AI research workers under a written brief, paced to the tool's limit of 100 page fetches an hour. | The brief asks for parallel execution and forbids fabricated records. | Not applicable. Every record remains unreviewed and can be corrected or removed. |
| Malayalam interface text was drafted by the assistant. Malayalam versions of statements are stored and shown as "machine translation, not reviewed" with the English original beside them. | The brief makes Malayalam first-class and forbids silently replacing original text. | A Malayalam editor should review `apps/web/src/i18n/ml.ts` and the stored translations. |

## 4. What was deliberately not done

- Production was not queried or changed. Its dashboard settings were not inspected, because that access was declined by the workspace's safety controls.
- No service-role key, database password, GitHub token or Cloudflare token was requested, stored or used.
- Nothing was deployed, and nothing was published publicly.
- No domain, trademark, company or public announcement was touched.
- The Orunbase project setup was not started.
- No record was marked verified, human-reviewed or published.
- GitHub was not connected on the founder's behalf, because granting the workspace access to an account is the founder's action to take.

## 5. Open decisions for the founder

Ordered by how much they block.

1. **Getting the code into GitHub.** The workspace has no GitHub link. Options are described in the Handover: connect GitHub to Claude, or allow a session on the founder's computer to push using the founder's own Git sign-in.
2. **Where the preview should live.** A public address, even an unlisted one, is a publication step and needs the founder's yes. The prototype runs locally today.
3. **Human reviewers and a Malayalam editor.** Without them every record stays "awaiting human review" indefinitely. Who are they, and how many records a week can they check?
4. **Hosting.** Cloudflare through Orunbase was the stated intent. Compatibility of this Next.js version with Cloudflare's adapter has not been verified. A plain Node host or Vercel would work without changes.
5. **Editorial policy to confirm.** The three defaults in decision E.
6. **Source permissions.** The Cochin Devaswom Board's terms forbid automated harvesting of its temple list. Using Devaswom Board lists at scale needs permission or manual work.
7. **Images.** No licensed image could be confirmed in this sprint. Decide whether to commission photography, seek permissions, or rely on openly licensed images once their licence pages can be checked.
8. **The name.** "Kshetra Sannidhi" is a working name. A professional trademark and domain search is still needed before any public launch.
9. **Production.** When, and by whom, the schema is applied to the production project. Also confirm that the production project's GitHub integration does not deploy automatically.
10. **Staging sign-up.** Email sign-up is open on staging. Decide whether to restrict it to invited staff.

## 6. How to record a new decision

Add a dated line under the right heading with who decided, what, and why. If a decision changes a database default or a published rule, update the matching document in the same change.
