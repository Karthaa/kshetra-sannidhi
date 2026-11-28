# Round 2 additions to the research brief (read after RESEARCH_BRIEF.md)

1. **Hard fetch budget.** WebFetch is rate-limited to 100 calls per hour across ALL researchers working in parallel. Your personal budget is stated in your task. Count every WebFetch call (including failures) and stop fetching when you reach it. WebSearch calls are not limited, so use searches to choose the best pages before you fetch.
2. **Spend fetches where they give evidence.** Good pattern per site, about 3 fetches: (a) the Kerala Tourism page for that temple, (b) the temple's own site or its Devaswom Board page, (c) a district `*.nic.in` page, an archaeology page or an established newspaper. One list page can evidence several sites, so cite it for each.
3. **If WebFetch says the hourly limit is reached**, do not stop the task. Save your file, carry on with WebSearch planning for a few minutes, then try again. If it still fails after three spaced attempts, finish with what you have.
4. **WebFetch returns a model-written digest, not the raw page.** Do not put text in `quote` unless the digest shows it as a verbatim quotation. Spellings, dates, figures and Malayalam strings are less reliable than they look, so say so in `research_notes` whenever something matters.
5. **Leads listed in your task are leads, not facts.** They come from lists other researchers saw. Record nothing about them unless a page you opened says it.
6. **Known-unreachable hosts (do not spend fetches):** malabardevaswom.kerala.gov.in, archaeology.kerala.gov.in, shodhganga.inflibnet.ac.in, en.wikipedia.org, commons.wikimedia.org, thrissur.nic.in, ernakulam.nic.in, palakkad.nic.in.
7. **Already-opened list pages you can fetch again for district entries:**
   - Kerala Tourism temple directory: https://www.keralatourism.org/temples/ (one page per temple, all 14 districts)
   - Kollam district: https://kollam.nic.in/en/places-of-interest/
   - Pathanamthitta district: https://pathanamthitta.nic.in/en/places-of-interest/
   - Kottayam district: https://kottayam.nic.in/en/main-pilgrim-center/
   - Idukki district: https://idukki.nic.in/en/tourist-places/ (thin on temples)
   - Kasaragod district: https://kasargod.nic.in/en/places-of-interest/
   - Kerala Tourism festival inventory: https://www.keralatourism.org/1000festivals/
   - Travancore Devaswom Board: https://www.travancoredevaswomboard.org/ ; Cochin Devaswom Board: https://www.cochindevaswomboard.org/ ; Guruvayur Devaswom: https://guruvayurdevaswom.nic.in/Home
8. Save your JSON file after every site, so partial work survives.
