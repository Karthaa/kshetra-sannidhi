-- Kshetra Sannidhi: reference vocabularies. Safe to run in every environment.
-- Malayalam labels were drafted by the build assistant and need review by a Malayalam reader.

insert into public.languages (code, name_en, name_native, default_script, is_active, sort_order) values
  ('en', 'English',   'English',   'Latn', true,  1),
  ('ml', 'Malayalam', 'മലയാളം',    'Mlym', true,  2),
  ('sa', 'Sanskrit',  'संस्कृतम्',   'Deva', false, 10),
  ('hi', 'Hindi',     'हिन्दी',      'Deva', false, 11),
  ('ta', 'Tamil',     'தமிழ்',      'Taml', false, 12),
  ('kn', 'Kannada',   'ಕನ್ನಡ',      'Knda', false, 13),
  ('te', 'Telugu',    'తెలుగు',     'Telu', false, 14),
  ('mr', 'Marathi',   'मराठी',      'Deva', false, 15),
  ('bn', 'Bengali',   'বাংলা',      'Beng', false, 16),
  ('gu', 'Gujarati',  'ગુજરાતી',    'Gujr', false, 17)
on conflict (code) do nothing;

insert into public.states (code, slug, name_en, name_local) values
  ('KL', 'kerala', 'Kerala', '{"ml": "കേരളം"}')
on conflict (code) do nothing;

insert into public.districts (state_id, slug, name_en, name_local, sort_order)
select st.id, v.slug, v.name_en, jsonb_build_object('ml', v.name_ml), v.sort_order
from public.states st,
(values
  ('thiruvananthapuram', 'Thiruvananthapuram', 'തിരുവനന്തപുരം', 1),
  ('kollam',             'Kollam',             'കൊല്ലം',          2),
  ('pathanamthitta',     'Pathanamthitta',     'പത്തനംതിട്ട',     3),
  ('alappuzha',          'Alappuzha',          'ആലപ്പുഴ',         4),
  ('kottayam',           'Kottayam',           'കോട്ടയം',         5),
  ('idukki',             'Idukki',             'ഇടുക്കി',         6),
  ('ernakulam',          'Ernakulam',          'എറണാകുളം',       7),
  ('thrissur',           'Thrissur',           'തൃശ്ശൂർ',         8),
  ('palakkad',           'Palakkad',           'പാലക്കാട്',       9),
  ('malappuram',         'Malappuram',         'മലപ്പുറം',        10),
  ('kozhikode',          'Kozhikode',          'കോഴിക്കോട്',      11),
  ('wayanad',            'Wayanad',            'വയനാട്',          12),
  ('kannur',             'Kannur',             'കണ്ണൂർ',          13),
  ('kasaragod',          'Kasaragod',          'കാസർഗോഡ്',       14)
) as v(slug, name_en, name_ml, sort_order)
where st.code = 'KL'
on conflict (slug) do nothing;

insert into public.site_types (code, name_en, name_local, description, sort_order) values
  ('temple',         'Temple',               '{"ml": "ക്ഷേത്രം"}',        'A temple with an established shrine and regular worship.', 1),
  ('kavu',           'Kavu (sacred grove)',  '{"ml": "കാവ്"}',            'A sacred grove or kavu, including Bhagavathy, Sarpa and Theyyam kavus.', 2),
  ('shrine',         'Shrine',               '{"ml": "ദേവസ്ഥാനം"}',       'A smaller shrine, madappura or sacred spot that is not a full temple.', 3),
  ('cave_temple',    'Cave temple',          '{"ml": "ഗുഹാക്ഷേത്രം"}',    'A rock-cut or cave shrine.', 4),
  ('temple_complex', 'Temple complex',       '{"ml": "ക്ഷേത്രസമുച്ചയം"}', 'Several shrines administered as one complex.', 5),
  ('family_temple',  'Family temple',        '{"ml": "കുടുംബക്ഷേത്രം"}',  'A family or ancestral shrine. Restricted unless publication is authorised.', 6),
  ('other',          'Other sacred place',   '{"ml": "മറ്റ് പുണ്യസ്ഥലം"}', 'Any other sacred place.', 9)
on conflict (code) do nothing;

insert into public.claim_types (code, name_en, name_local, sort_order) values
  ('location',        'Location and setting',   '{"ml": "സ്ഥാനം"}',            1),
  ('deity',           'Deity',                  '{"ml": "പ്രതിഷ്ഠ"}',          2),
  ('history',         'History',                '{"ml": "ചരിത്രം"}',           3),
  ('founding',        'Founding',               '{"ml": "സ്ഥാപനം"}',           4),
  ('legend',          'Tradition and legend',   '{"ml": "ഐതിഹ്യം"}',           5),
  ('architecture',    'Architecture',           '{"ml": "വാസ്തുവിദ്യ"}',       6),
  ('inscription',     'Inscriptions',           '{"ml": "ലിഖിതങ്ങൾ"}',         7),
  ('festival',        'Festivals',              '{"ml": "ഉത്സവങ്ങൾ"}',         8),
  ('ritual',          'Rituals',                '{"ml": "ആചാരാനുഷ്ഠാനങ്ങൾ"}',  9),
  ('offering',        'Offerings',              '{"ml": "വഴിപാടുകൾ"}',         10),
  ('tradition',       'Customs and traditions', '{"ml": "പാരമ്പര്യങ്ങൾ"}',     11),
  ('administration',  'Administration',         '{"ml": "ഭരണം"}',              12),
  ('heritage_status', 'Heritage status',        '{"ml": "പൈതൃക പദവി"}',        13),
  ('visitor_info',    'Visitor information',    '{"ml": "സന്ദർശക വിവരങ്ങൾ"}',  14),
  ('other',           'Other',                  '{"ml": "മറ്റുള്ളവ"}',          99)
on conflict (code) do nothing;

insert into public.source_categories (code, name_en, name_local, sort_order) values
  ('official_temple',      'Official temple source',      '{"ml": "ക്ഷേത്രത്തിന്റെ ഔദ്യോഗിക സ്രോതസ്സ്"}', 1),
  ('devaswom_board',       'Devaswom board',              '{"ml": "ദേവസ്വം ബോർഡ്"}',                    2),
  ('government',           'Government',                  '{"ml": "സർക്കാർ"}',                          3),
  ('archaeology_heritage', 'Archaeology and heritage',    '{"ml": "പുരാവസ്തു-പൈതൃക സ്ഥാപനം"}',          4),
  ('academic',             'Academic',                    '{"ml": "അക്കാദമിക്"}',                       5),
  ('book',                 'Book',                        '{"ml": "പുസ്തകം"}',                          6),
  ('local_history',        'Local history',               '{"ml": "പ്രാദേശിക ചരിത്രം"}',                7),
  ('festival_publication', 'Festival publication',        '{"ml": "ഉത്സവ പ്രസിദ്ധീകരണം"}',              8),
  ('cultural_institution', 'Cultural institution',        '{"ml": "സാംസ്കാരിക സ്ഥാപനം"}',               9),
  ('news_media',           'News media',                  '{"ml": "വാർത്താ മാധ്യമം"}',                  10),
  ('encyclopedia',         'Encyclopedia (lead only)',    '{"ml": "വിജ്ഞാനകോശം (സൂചന മാത്രം)"}',        11),
  ('map_data',             'Map data (lead only)',        '{"ml": "ഭൂപട വിവരം (സൂചന മാത്രം)"}',         12),
  ('community',            'Community source',            '{"ml": "സമൂഹ സ്രോതസ്സ്"}',                   13)
on conflict (code) do nothing;

-- Production default: only published records are public. Staging overrides this in db/seed.
insert into public.app_settings (key, value, description, is_public) values
  ('public_min_record_status', '"published"', 'Lowest pipeline stage the public may read. "source_supported" turns on preview mode.', true),
  ('environment',              '"production"', 'Name of this environment, shown in the interface when it is not production.', true)
on conflict (key) do nothing;
