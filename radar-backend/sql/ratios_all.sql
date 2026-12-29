-- radar-backend/sql/ratios_all.sql
-- REFERENCE ONLY: not loaded by radar-backend.
-- The API builds this query in src/radar_backend/api/market/ratios_query_builder.py
-- Keep in sync manually.

SELECT *
FROM public.ratios_dashboard
WHERE gain_prob >= 0.50
  AND profit_vs_change >= 0
  AND signals >= 2
ORDER BY
    input_date DESC,
    gain_prob DESC,
    np_per_day DESC NULLS LAST,
    net_profit DESC,
    expected_pct DESC,
    ratio_id DESC;
