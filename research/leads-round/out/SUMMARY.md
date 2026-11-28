# Second research round on the 97 leads: summary

Researched 2026-11-28. Every number below was counted from `group_J.json`, `group_K.json`, `group_L.json` and `group_M.json` in this folder, not estimated.

## Leads examined

All 97 leads in `inputs/leads.csv` were examined. Each one appears in exactly one file, either as a site (with `lead_slug`) or in `leads_not_promoted`.

- **75 leads became records.**
- **22 stay leads** and remain hidden.
- 2 new candidates were noted (group K: Palakkunnu Bhagavathi, Kasaragod, and a Panayal Mahalingeshwara temple that may or may not be the Adoor temple).

No new record duplicates one of the 54 existing records. Where a lead sits next to an existing record, the `research_notes` say so (Kaviyoor Mahadeva beside the Thrikkakkudi cave temple, Udayanapuram beside Vaikom, Erattakkulangara beside Ambalappuzha).

## Records by district

| District | Records | Leads |
|---|---|---|
| Kasaragod | 7 | 8 |
| Kannur | 7 | 7 |
| Wayanad | 5 | 5 |
| Kozhikode | 3 | 3 |
| Malappuram | 3 | 3 |
| Palakkad | 4 | 8 |
| Thrissur | 9 | 11 |
| Ernakulam | 5 | 6 |
| Idukki | 3 | 8 |
| Kottayam | 7 | 8 |
| Alappuzha | 3 | 6 |
| Pathanamthitta | 7 | 9 |
| Kollam | 6 | 8 |
| Thiruvananthapuram | 6 | 7 |
| **Total** | **75** | **97** |

By file: J 11, K 18, L 17, M 29. Every district gained at least three records. Malappuram, Kozhikode and Wayanad had the fewest, and all of their leads became records.

Claims across the 75 records: 203 `single_source`, 32 `multi_source`, 40 `traditional_account`, 4 `disputed`, and none `verified`.

## Leads that stay leads (22)

The most common reasons:

1. **Too thin (11).** One accountable source mentions the place in passing, with no deity, history or festival worth recording. These are Perne Muchilottu, Kachamkurichi, the Siva temple at Thrithala, Ongallur Taliyil, Oorakam Ammathiruvadi, Malamel Sankaranarayana, Mahadevar Temple at Thrikkadavur, Kidangamparambu Bhuvaneswari, the Swetamber Jain Temple in Alappuzha, Erattakkulangara Mahadeva and Ithithanam Elamkavu.
2. **No accountable source could be opened (7).** These are Cherpu Bhagavathy (its Kerala Tourism page is "Page not found"), five Idukki leads (Kanjiramattom, Puthukkulam Nagaraja, Puthuchirakavu, Vandanmedu, Subramanya Munnar), where searches returned only Wikipedia, listing sites and blogs, and Kallely Oorali Appooppan Kavu, whose only page failed to fetch.
3. **Needs a person's judgement (3).** These are Puthan Bungalow temple (palace-linked, ownership unclear), Thiru Arattu Kavu (a kavu whose ritual is performed by the former Travancore royal family, with no deity named) and Kattilmadam (a Buddhist attribution and date that need an archaeological source).
4. **May be part of another record (1).** The Hanuman temple at Kaviyoor may be the Hanuman sub-shrine of the Kaviyoor Mahadeva temple.

## New sources opened

The four files cite 105 sources: J 19, K 26, L 20, M 40. Of these, 90 do not match a URL in `source_registry.csv` and are new. Sources that are independent of Kerala Tourism:

- the district websites of Kasaragod, Palakkad, Kollam, Alappuzha and Pathanamthitta (nic.in)
- the Cochin Devaswom Board diary (2023 edition)
- DTPC Kollam
- Onmanorama

Kerala Tourism, its festival inventory and Kerala 365 are counted as one source line. wayanad.gov.in copies Kerala Tourism wording, so it is not counted as independent. kottayam.nic.in was opened but covers none of the Kottayam leads.

## Possibly private or disputed: please review

- **Ownership and community**
  - Puthan Bungalow temple: kept as a lead.
  - Thiru Arattu Kavu: kept as a lead.
  - Kallely Oorali Appooppan Kavu: kept as a lead; never opened.
  - Valliyankavu, Idukki: the record leaves out tribal-rights history on purpose.
  - Malanada Duryodhana temple: the Kurava community's role is described only as the sources describe it.
  - Valiyakoikal, Pandalam: linked to the Pandalam royal family; the source does not say who manages it.
- **Left out on purpose**
  - Aryankavu: DTPC Kollam states an age-based entry rule for women. It was not recorded, because rules of that kind are the subject of legal dispute.
- **Kavus**
  - The two kavus recorded in group K: Mannampurathu has coordinates published by Kerala Tourism; Idayilekkad has none.
  - Chakkulathukavu is recorded without coordinates.
- **Disputed claims**
  - Vizhinjam cave date: 8th or 18th century on the same page.
  - Sree Vallabha temple: "400 years old" against gopurams of "57 BCE" on the same page.
  - Mullakkal deity: Durga against Rajarajeswari.
  - Kaviyoor Mahadeva date: 10th century from the district site against 8th century from Kerala Tourism. The Kerala Tourism page seems to describe the cave temple instead, so its coordinates were not used.
- **Identity to confirm**
  - The Malanada festival sheet names "Poruvazhy Peruviruthy Malanada Temple". It is treated as the Duryodhana temple because its legend matches.

## Hosts that refused or failed

- curl through the proxy was refused (403) for every host tried. All pages were read through the fetch tool instead.
- keralakaumudi.com: the Kallely kavu article failed with a client error.
- keralatourism.org/temples/thrissur/cherpu-bhagavathi returned a "Page not found" template. This is a missing page, not a refusal.
- palakkad.nic.in, which round 1 listed as unreachable, opened this time.

## Things a reviewer should know

- No Malayalam-script temple name was found in any fetched source, so no `ml` names were recorded. Malayalam searches returned only Wikipedia and listing sites.
- The Malayalam `summary_ml` and `statement_ml` texts are AI translations of the English. They need a Malayalam reader's review before anyone sees them.
- Several important claims rest on one tourism page and deserve an academic or epigraphic source:
  - Vazhappally: "first Malayalam stone inscription"
  - Valiyasala: Kanthalloor Sala
  - Janardhanaswamy: 1252 CE inscription
  - Thrivikramangalam and Parasurama: protected status
- Festival dates taken from the Cochin Devaswom Board diary are for 2023 only.
