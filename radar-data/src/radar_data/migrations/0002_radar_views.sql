-- radar_data/migrations/0002_radar_views.sql

DROP VIEW IF EXISTS public.ratios_dashboard;

-- Ratio Dashboard: snake_case view aligned 1:1 with the REST API contract
CREATE OR REPLACE VIEW public.ratios_dashboard AS
WITH ratios_cte AS (
    SELECT ratios.*,
           strategies.acronym                                     AS strategy_acronym,
           securities.is_bear                                     AS security_is_bear,
           securities.is_crypto                                   AS security_is_crypto,
           securities.sector                                      AS security_sector,
           CASE ratios.timeframe
               WHEN 3 THEN ratios.last_input_date + ((12 - EXTRACT(dow FROM ratios.last_input_date)::int) % 7)::int
               ELSE ratios.last_input_date
               END                                                AS input_date,
           CASE ratios.timeframe
               WHEN 3 THEN ratios.last_output_date + ((12 - EXTRACT(dow FROM ratios.last_output_date)::int) % 7)::int
               ELSE ratios.last_output_date
               END                                                AS output_date,
           COALESCE(ratios.last_output_price, ratios.final_price) AS output_price
    FROM public.ratios
             INNER JOIN public.securities ON securities.symbol = ratios.symbol
             INNER JOIN public.strategies ON strategies.id = ratios.strategy_id
)
SELECT ratios_cte.id                                         AS ratio_id,
       ratios_cte.symbol                                     AS symbol,
       ratios_cte.strategy_acronym                           AS strategy,
       ratios_cte.inputs::jsonb                              AS inputs,
       CASE
           WHEN ratios_cte.security_is_bear THEN
               CASE ratios_cte.is_long_position WHEN TRUE THEN 'Bear' ELSE 'Bull' END
           ELSE
               CASE ratios_cte.is_long_position WHEN TRUE THEN 'Bull' ELSE 'Bear' END
           END                                               AS market,
       CASE ratios_cte.is_long_position
           WHEN TRUE THEN 'Buy'
           ELSE 'Sell'
           END                                               AS evaluate,
       CASE ratios_cte.timeframe
           WHEN 1 THEN 'Intra'
           WHEN 2 THEN 'Day'
           WHEN 3 THEN 'Week'
           WHEN 4 THEN 'Month'
           ELSE '???'
           END                                               AS timeframe,
       ratios_cte.input_date                                 AS input_date,
       ratios_cte.last_input_price                           AS input_price,
       ratios_cte.last_stop_loss                             AS stop_loss,
       ratios_cte.last_output_price                          AS output_price,
       ratios_cte.output_date                                AS output_date,
       ROUND(CASE ratios_cte.is_long_position
                 WHEN TRUE THEN (ratios_cte.output_price - ratios_cte.last_input_price) / NULLIF(ratios_cte.last_input_price, 0)
                 ELSE (ratios_cte.last_input_price - ratios_cte.output_price) / NULLIF(ratios_cte.last_input_price, 0)
                 END::numeric, 4)                            AS last_result,
       ROUND((ratios_cte.net_profit / NULLIF(CURRENT_DATE - ratios_cte.from_date, 0))::numeric,
             4)                                              AS np_per_day,
       ROUND(ratios_cte.win_probability::numeric, 4)         AS gain_prob,
       ratios_cte.final_price                                AS last_price,
       ratios_cte.current_indicators::jsonb                  AS current_indicators,
       ROUND(ratios_cte.net_change::numeric, 2)              AS net_change,
       ROUND(ratios_cte.net_profit::numeric, 2)              AS net_profit,
       ROUND(((ratios_cte.net_profit - ratios_cte.net_change) / NULLIF(ABS(ratios_cte.net_change), 0))::numeric,
             2)                                              AS profit_vs_change,
       ratios_cte.signals                                    AS signals,
       ratios_cte.from_date                                  AS from_date,
       ratios_cte.to_date                                    AS to_date,
       ratios_cte.initial_price                              AS initial_price,
       ROUND(ratios_cte.expected_percentage::numeric, 4)     AS expected_pct,
       ROUND(ratios_cte.loss_probability::numeric, 4)        AS loss_prob,
       ROUND(ratios_cte.average_win_percentage::numeric, 4)  AS average_gain,
       ROUND(ratios_cte.average_loss_percentage::numeric, 4) AS average_loss,
       ROUND(ABS(ratios_cte.average_win_percentage / NULLIF(ratios_cte.average_loss_percentage, 0))::numeric, 2)
                                                             AS payoff_ratio,
       ROUND(ratios_cte.percentage_exposure::numeric, 4)     AS exposure_pct,
       ratios_cte.security_is_crypto                         AS is_crypto,
       ratios_cte.security_sector                            AS sector
FROM ratios_cte;
