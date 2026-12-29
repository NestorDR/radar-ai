-- radar-backend/sql/ratios_best_by_date.sql

SELECT *
FROM (
    SELECT DISTINCT ON (symbol, input_date) *
    FROM public.ratios_dashboard
    WHERE gain_prob >= 0.50
      AND profit_vs_change >= 0
      AND signals >= 2
    ORDER BY
        symbol,
        input_date,
        gain_prob DESC,
        np_per_day DESC NULLS LAST,
        ratio_id DESC
) AS best
ORDER BY
    input_date DESC,
    gain_prob DESC,
    np_per_day DESC NULLS LAST,
    net_profit DESC,
    expected_pct DESC,
    ratio_id DESC;
