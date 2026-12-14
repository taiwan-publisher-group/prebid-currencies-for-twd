# Prebid.js 台幣匯率 API

提供台灣的媒體們可以使用的 Prebid.js 即時匯率資訊。

## 支援幣別

- TWD <=> USD
- TWD <=> JPY

## 使用方式

請參考 Prebid.js [官方文件](http://prebid.org/dev-docs/modules/currency.html)，並於其設定當中填上：

```js
{
  currency: {
    adServerCurrency: 'TWD',
    conversionRateFile: 'https://cdn.jsdelivr.net/gh/taiwan-publisher-group/prebid-currencies-for-twd/docs/latest.json'
  }
}
```

## 緣由

Prebid.js 所支援的 bidder 多數是以美金計價，然而：

1. 若串接的 Google Ad Manager 設定採用新台幣計價，且不支援多重幣別功能
2. 或是 bidder 中有混合使用台幣與美金計價的 bidder

以上任一情形發生，都需要進行 client-side 的匯率轉換。

然而，Prebid.js 官方的[匯率轉換模組](http://prebid.org/dev-docs/modules/currency.html)及其所提供的 [API](https://currency.prebid.org/latest.json) 並[不支援新台幣](https://github.com/prebid/currency-file-generator/pull/6)。

## 資料與更新週期

目前本份資料包含了美元、日圓轉新台幣的匯率資料（臺灣銀行即期買入匯率），每日透過 [GitHub Actions](https://github.com/features/actions) 自動更新，並放在 [jsDelivr](https://www.jsdelivr.com) 上。

## 資料來源

[台灣銀行牌告匯率](https://rate.bot.com.tw/xrt?Lang=zh-TW)

## 開發

需要 Node.js 26 以上（直接執行 TypeScript）。臺灣銀行網站有瀏覽器驗證機制，因此透過 [Playwright](https://playwright.dev) 以 headless Chromium 取得資料，單次執行約需 30–60 秒。

```sh
npm ci
npx playwright install chromium
npm run typecheck
npm run build   # 更新 docs/latest.json
```

## 授權

本專案程式碼以 MIT 授權釋出，詳情請參考 `LICENSE` 檔案。
