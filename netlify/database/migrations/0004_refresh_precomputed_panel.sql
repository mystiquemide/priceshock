-- Clear temporary regeneration cache row so only the refreshed precomputed default panel remains.
DELETE FROM buyer_panel_cache WHERE is_precomputed = FALSE;
