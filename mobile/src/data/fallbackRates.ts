/**
 * Offline APAC FX reference table (SGD base) so multi-currency splitting works cleanly without network calls.
 * When connected in Live Mode, `GET /api/tallyback/rates?base=SGD` overrides these rates.
 */
export const FALLBACK_SGD_RATES = {
  base: "SGD",
  date: "2026-11-12",
  source: "offline-reference",
  rates: {
    SGD: 1,
    THB: 25.974026, // 1 THB = 0.0385 SGD
    MYR: 3.31,
    PHP: 43.8,
    HKD: 5.84,
    AUD: 1.15,
    NZD: 1.25,
    INR: 63.4,
    CNY: 5.42,
    TWD: 24.1,
    JPY: 114.2,
    KRW: 1038.0,
    VND: 19050.0,
    IDR: 11850.0,
    USD: 0.748,
    EUR: 0.692,
    GBP: 0.588,
  } as Record<string, number>,
};
