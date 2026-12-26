import { parseLedger } from "./ledger";

type Entry = [string, string, string, string, number];
const entries: Entry[] = [
  [
    "2026-01-01",
    "開始残高（架空）",
    "assets:bank:demo",
    "equity:opening-balances",
    450000,
  ],
  ["2026-01-05", "給与（架空）", "assets:bank:demo", "income:salary", 285000],
  [
    "2026-01-07",
    "ひだまり商店",
    "expenses:food",
    "liabilities:card:demo",
    6800,
  ],
  ["2026-01-09", "青空カフェ", "expenses:food", "assets:cash", 1400],
  ["2026-01-12", "つばめ住宅", "expenses:housing", "assets:bank:demo", 85000],
  [
    "2026-01-15",
    "みずたま電気",
    "expenses:utilities",
    "assets:bank:demo",
    11800,
  ],
  [
    "2026-01-18",
    "こもれび書店",
    "expenses:entertainment",
    "liabilities:card:demo",
    3900,
  ],
  ["2026-01-22", "現金引き出し", "assets:cash", "assets:bank:demo", 20000],
  ["2026-02-05", "給与（架空）", "assets:bank:demo", "income:salary", 285000],
  [
    "2026-02-07",
    "ひだまり商店",
    "expenses:food",
    "liabilities:card:demo",
    8200,
  ],
  ["2026-02-09", "青空カフェ", "expenses:food", "assets:cash", 1800],
  ["2026-02-11", "つばめ住宅", "expenses:housing", "assets:bank:demo", 85000],
  [
    "2026-02-13",
    "こもれび書店",
    "expenses:entertainment",
    "liabilities:card:demo",
    5500,
  ],
  [
    "2026-02-16",
    "こもれび書店",
    "expenses:entertainment",
    "liabilities:card:demo",
    -1500,
  ],
  [
    "2026-02-20",
    "カード精算",
    "liabilities:card:demo",
    "assets:bank:demo",
    10700,
  ],
  ["2026-03-05", "給与（架空）", "assets:bank:demo", "income:salary", 292000],
  [
    "2026-03-06",
    "ひだまり商店",
    "expenses:food",
    "liabilities:card:demo",
    9700,
  ],
  ["2026-03-09", "青空カフェ", "expenses:food", "assets:cash", 2200],
  ["2026-03-10", "つばめ住宅", "expenses:housing", "assets:bank:demo", 85000],
  [
    "2026-03-13",
    "みずたま電気",
    "expenses:utilities",
    "assets:bank:demo",
    8900,
  ],
  [
    "2026-03-16",
    "すみれ雑貨",
    "expenses:household",
    "liabilities:card:demo",
    5400,
  ],
  [
    "2026-03-20",
    "用途未確認（架空）",
    "expenses:uncategorized",
    "liabilities:card:demo",
    3200,
  ],
  [
    "2026-03-23",
    "口座振替（架空）",
    "assets:bank:reserve",
    "assets:bank:demo",
    40000,
  ],
  [
    "2026-03-25",
    "投資の購入（架空）",
    "assets:investments:demo",
    "assets:bank:demo",
    20000,
  ],
  [
    "2026-03-28",
    "未確認の銀行取引",
    "equity:unclassified-bank",
    "assets:bank:demo",
    2500,
  ],
];
export const demoLedger = () =>
  parseLedger(
    entries.map(([date, description, debit, credit, amount]) => ({
      tdate: date,
      tdescription: description,
      tpostings: [
        [debit, amount],
        [credit, -amount],
      ].map(([account, value]) => ({
        paccount: account,
        preal: "RealPosting",
        pamount: [
          {
            acommodity: "JPY",
            aquantity: { decimalMantissa: value, decimalPlaces: 0 },
          },
        ],
      })),
    })),
  );
