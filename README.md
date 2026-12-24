# AI 客服 Agent｜AI Support Agent

## 中文說明

### 做了什麼
一個完整可用的 AI 客服 Agent：以內建知識庫（FAQ／產品文件）回答常見問題，自動做**意圖分類**並顯示回答信心；**答不出來不硬答**——信心不足、使用者要求真人、或客訴時，標示需人工處理並產生**工單摘要**（轉人工原因、涉及意圖、對話摘要），對話可匯出 Markdown。

### 為什麼做
AI 客服是企業導入 AI 最常見的第一個場景，也是 AI 自動化／AI 工具開發職缺最常點名的實作題。這個作品把「意圖分類 → 知識庫檢索 → 信心判斷 → 轉人工 → 工單」整條客服管線做成可直接體驗的產品，重點在**可靠邊界**：不知道就轉人工，不編造答案。

### 技術架構
- **前端**：React 19 + TypeScript + Vite，完整 loading／錯誤／空狀態
- **意圖分類**：規則式分類器（價格、退款、出貨、帳號、技術、營業時間、要求真人、客訴、打招呼），核心邏輯為純函式（`src/agent.ts`），可獨立測試
- **知識庫檢索**：關鍵字加權 + 中英文分詞（英文詞＋中文雙字組合）評分，信心門檻 0.35，低於門檻標示需人工處理
- **雙模式**：未填 API Key 用本機知識庫回答；填入 OpenAI API Key（只存在使用者瀏覽器 localStorage）則以檢索到的知識庫內容為依據用 LLM 生成回答，失敗自動降級回本機模式並顯示錯誤
- **工單**：轉人工時自動彙整原因、意圖、最後問題與對話摘要，可複製、可隨對話一併匯出

### 功能
常見問題一鍵提問、自由輸入問答、意圖與信心徽章、知識庫瀏覽（12 筆範例 FAQ）、轉人工工單產生與複製、對話匯出 Markdown、清空對話、即時統計（知識庫筆數／對話數／轉人工次數／目前模式）。

### 啟動方式
```bash
需要 Node.js 22.6 或更新版本。

npm install
npm run dev     # 開發
npm run build   # 建置
npm test        # 核心邏輯測試（意圖分類、轉人工觸發、工單、匯出）
```

### 展示說明

開啟後點「請問方案多少錢？」看知識庫回答與信心分數；點「我要找真人客服」或問知識庫沒有的問題（例如量子電腦製程），看標示需人工處理與工單摘要；填入自己的 OpenAI API Key 可體驗 LLM 模式。

### 已知限制（誠實說明）

- 知識庫為內建範例資料（12 筆），非串接真實企業後台；無帳號系統、無真人客服即時接線，工單為前端產生之摘要
- 意圖分類與檢索為規則式／關鍵字加權，非訓練過的 ML 模型；語意相近但用詞不同的問題可能信心不足而轉人工（這是刻意的保守設計）
- LLM 模式需使用者自備 OpenAI API Key，費用由使用者自行負擔；Key 只存本機瀏覽器

---

## English

A complete, usable <b>AI customer-support agent</b>: answers from a built-in knowledge base (FAQ / product docs) with automatic <b>intent classification</b> and visible answer confidence. When it cannot answer reliably — low confidence, a request for a human, or a complaint — it <b>escalates to a human and generates a ticket summary</b> instead of making things up. Conversations export to Markdown.

<b>Why:</b> AI support is the most common first AI deployment in business and a frequent requirement in AI-automation / AI-tooling roles. This project implements the full pipeline — intent → retrieval → confidence gate → escalation → ticket — as a product you can actually use, with an honest reliability boundary.

<b>Stack:</b> React 19 + TypeScript + Vite; rule-based intent classifier; keyword-weighted retrieval with CJK-aware tokenization and a 0.35 confidence threshold; dual modes (local knowledge-base answers, or LLM generation grounded in retrieved entries with your own OpenAI API key stored only in your browser, with automatic fallback). Core logic is pure functions in <code>src/agent.ts</code> with tests (<code>npm test</code>).

<b>Run:</b> <code>npm install && npm run dev</code>

<b>Limitations:</b> sample knowledge base (12 entries), no real backend or live human handoff (ticket is a generated summary), rule-based classification/retrieval rather than a trained ML model, LLM mode requires your own API key.

Author: 胡安格 HUNAG（唱歌的人 × 做軟體的人）× 布丁・IG [@hunagsing](https://www.instagram.com/hunagsing/)
