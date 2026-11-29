# Dates round (2026-11-29)

Founder-approved round: Malayalam names and dated 2026-27 festivals for the most-visited temples.
Input: `out/dates_2026_27.json`, read by `scripts/build_research_import.py` as round 4.

- Malayalam temple names come only from Kerala Tourism's Malayalam pages, read from the page itself in a
  browser so the spelling (including the older chillu form written with a zero-width joiner) is exact.
  Four names appear on the page only in an inflected form (for example "...ക്ഷേത്രത്തിലെ", "at the temple")
  and were turned into the plain name; those are stored with `as_found_in_source = false`.
- Festival dates: Kerala Tourism's 2026-27 event calendar says its dates are approximate, so its rows are
  `expected`. Temples' own sites and established news reports give `source_documented`. Nothing is
  `authority_confirmed`; that needs a reviewer.
- Many 2027 calendar rows give only the month. They are stored with `date_text` and no day.

## Leads for the next round (Wikipedia, lead only, never cited)

Malayalam Wikipedia titles found through English Wikipedia language links. Each still needs an accountable
source (the temple, a Devaswom board, a government page or an established Malayalam newspaper) before it
can be stored:

Achankovil and the records above already have names. Leads: ആറന്മുള ശ്രീ പാർത്ഥസാരഥിക്ഷേത്രം (Aranmula, also
in this round from Kerala Tourism), ചെട്ടികുളങ്ങര ശ്രീ ഭഗവതി ക്ഷേത്രം, ചോറ്റാനിക്കര ഭഗവതിക്ഷേത്രം, കാടാമ്പുഴ ഭഗവതിക്ഷേത്രം,
കല്ലിൽ ഭഗവതി ക്ഷേത്രം, കൽപ്പാത്തി വിശ്വനാഥസ്വാമിക്ഷേത്രം, കൂടൽമാണിക്യം ക്ഷേത്രം, കൊട്ടാരക്കര ശ്രീ മഹാഗണപതി ക്ഷേത്രം,
ലോകനാർകാവ് ഭഗവതി ക്ഷേത്രം, മധൂർ ശ്രീ മദനന്തേശ്വര-സിദ്ധിവിനായക ക്ഷേത്രം, മംഗളാദേവി ക്ഷേത്രം, ഓച്ചിറ പരബ്രഹ്മക്ഷേത്രം,
പനച്ചിക്കാട് മഹാവിഷ്ണു-സരസ്വതീക്ഷേത്രം, തളിപ്പറമ്പ് രാജരാജേശ്വരക്ഷേത്രം, ശാർക്കരദേവി ക്ഷേത്രം, കോഴിക്കോട് തളി മഹാദേവക്ഷേത്രം,
തിരുമാന്ധാംകുന്ന് ഭഗവതിക്ഷേത്രം, തിരുനക്കര മഹാദേവക്ഷേത്രം, തിരുനെല്ലി മഹാവിഷ്ണുക്ഷേത്രം, തിരുവങ്ങാട് ശ്രീരാമസ്വാമിക്ഷേത്രം,
തൃക്കാക്കര വാമനമൂർത്തിക്ഷേത്രം, തൃശ്ശിലേരി മഹാദേവക്ഷേത്രം, തൃപ്രങ്ങോട്ട് ശിവക്ഷേത്രം, തൃപ്രയാർ ശ്രീരാമസ്വാമിക്ഷേത്രം,
തൃശ്ശൂർ വടക്കുന്നാഥ ക്ഷേത്രം, വള്ളിയൂർക്കാവ് ക്ഷേത്രം, തിരുവില്വാമല ശ്രീവില്വാദ്രിനാഥക്ഷേത്രം, ബത്തേരി ജൈനക്ഷേത്രം,
ഇരിങ്ങോൾ കാവ്. Copy them again from the accountable page, not from this list.
