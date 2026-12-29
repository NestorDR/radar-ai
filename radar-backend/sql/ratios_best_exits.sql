-- radar-backend/sql/ratios_best_exits.sql

SELECT *
FROM (
    SELECT DISTINCT ON (symbol, input_date) *
    FROM public.ratios_dashboard
    WHERE gain_prob >= 0.50
      AND profit_vs_change >= 0
      AND signals >= 2
      AND output_date IS NOT NULL
    ORDER BY
        symbol,
        input_date,
        gain_prob DESC,
        np_per_day DESC NULLS LAST,
        ratio_id DESC
) AS best
ORDER BY
    output_date DESC,
    input_date ASC,
    gain_prob DESC,
    np_per_day DESC NULLS LAST,
    net_profit DESC,
    expected_pct DESC,
    ratio_id DESC;
