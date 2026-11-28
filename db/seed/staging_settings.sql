-- STAGING ONLY. Turns on preview mode so source-supported records that no human
-- has reviewed yet are visible, clearly labelled, for founder review.
-- Never run this against production.
update public.app_settings set value = '"source_supported"' where key = 'public_min_record_status';
update public.app_settings set value = '"staging"' where key = 'environment';
