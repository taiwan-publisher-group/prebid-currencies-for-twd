import { writeFile } from "node:fs/promises";
import { chromium } from "playwright";

const OUTPUT_PATH = "docs/latest.json";
const RATE_PAGE_URL = "https://rate.bot.com.tw/xrt?Lang=zh-TW";
const RATE_CSV_URL = "https://rate.bot.com.tw/xrt/flcsv/0/day";
const CURRENCIES = ["USD", "JPY"] as const;
// Loose plausibility bounds (TWD per unit). A parsed value outside these means
// the CSV layout changed, so fail loudly rather than publish a wrong rate.
const SANE_RANGE: Record<(typeof CURRENCIES)[number], [number, number]> = {
  USD: [20, 50],
  JPY: [0.1, 0.5],
};

// rate.bot.com.tw sits behind a JS proof-of-work challenge (~30s), so plain
// HTTP clients only ever see the challenge page. A real browser solves it and
// keeps the session cookie, which the CSV download then reuses.
const CHALLENGE_TIMEOUT_MS = 120_000;

type Currency = (typeof CURRENCIES)[number];

async function fetchRateCsv(): Promise<string> {
  const browser = await chromium.launch();
  try {
    const context = await browser.newContext({ locale: "zh-TW" });
    const page = await context.newPage();
    await page.goto(RATE_PAGE_URL, { waitUntil: "domcontentloaded" });
    await page.waitForFunction(() => !document.title.includes("Challenge"), undefined, {
      timeout: CHALLENGE_TIMEOUT_MS,
      polling: 1_000,
    });

    const res = await context.request.get(RATE_CSV_URL);
    const contentType = res.headers()["content-type"] ?? "";
    if (!res.ok() || !contentType.includes("csv")) {
      throw new Error(`Unexpected response for ${RATE_CSV_URL}: ${res.status()} ${contentType}`);
    }
    return (await res.body()).toString("utf8");
  } finally {
    await browser.close();
  }
}

// CSV columns: 幣別, 本行買入, 現金, 即期, ... — we use the spot buying rate (即期買入).
function parseSpotBuyingRates(csv: string): Record<Currency, number> {
  const rows = new Map(
    csv
      .split(/\r?\n/)
      .map((line) => line.split(","))
      .map((cols) => [cols[0]?.replace(/^﻿/, "").trim(), cols] as const),
  );

  const rates = {} as Record<Currency, number>;
  for (const ccy of CURRENCIES) {
    const cols = rows.get(ccy);
    const rate = Number(cols?.[3]);
    if (!cols || !Number.isFinite(rate) || rate <= 0) {
      throw new Error(`Could not parse spot buying rate for ${ccy}: ${cols?.join(",")}`);
    }
    const [min, max] = SANE_RANGE[ccy];
    if (rate < min || rate > max) {
      throw new Error(`${ccy} rate ${rate} is outside the expected range [${min}, ${max}]`);
    }
    rates[ccy] = rate;
  }
  return rates;
}

function taipeiDate(date = new Date()): string {
  // en-CA formats as YYYY-MM-DD.
  return date.toLocaleDateString("en-CA", { timeZone: "Asia/Taipei" });
}

const rates = parseSpotBuyingRates(await fetchRateCsv());
const data = {
  dataAsOf: taipeiDate(),
  conversions: Object.fromEntries(CURRENCIES.map((ccy) => [ccy, { TWD: rates[ccy] }])),
};

await writeFile(OUTPUT_PATH, `${JSON.stringify(data)}\n`);
console.log(`Wrote ${OUTPUT_PATH}:`, data);
