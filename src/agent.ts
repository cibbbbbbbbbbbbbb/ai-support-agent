// AI 客服 Agent 核心邏輯：意圖分類、知識庫檢索、轉人工判斷、工單摘要。
// 純函式、無副作用，可獨立測試（見 agent.test.ts）。

export type Intent =
  | 'greeting' | 'pricing' | 'refund' | 'shipping' | 'account'
  | 'technical' | 'hours' | 'human_request' | 'complaint' | 'other'

export const INTENT_LABEL: Record<Intent, string> = {
  greeting: '打招呼', pricing: '價格/方案', refund: '退款/退貨', shipping: '出貨/配送',
  account: '帳號/登入', technical: '技術問題', hours: '營業時間/聯絡',
  human_request: '要求真人', complaint: '客訴/不滿', other: '其他',
}

export interface KbEntry { id: string; title: string; intent: Intent; keywords: string[]; answer: string }

export const KNOWLEDGE_BASE: KbEntry[] = [
  { id: 'price-plan', title: '方案與價格', intent: 'pricing',
    keywords: ['價格', '多少錢', '方案', '費用', '收費', '訂閱', 'price', 'cost', 'plan'],
    answer: '我們有三種方案：基本版每月 NT$299（1 個專案）、專業版每月 NT$899（無限專案＋優先支援）、企業版客製報價。所有方案都有 14 天免費試用，不需綁信用卡。' },
  { id: 'price-discount', title: '折扣與年繳優惠', intent: 'pricing',
    keywords: ['折扣', '優惠', '年繳', '便宜', 'discount'],
    answer: '年繳享 8 折優惠，學生憑在學證明再享 5 折。折扣會在結帳時自動套用，不需輸入折扣碼。' },
  { id: 'refund-policy', title: '退款政策', intent: 'refund',
    keywords: ['退款', '退費', '退貨', '取消訂閱', 'refund'],
    answer: '付費後 30 天內可全額退款，不需說明理由。請至「設定 → 帳務 → 申請退款」，款項會在 5–10 個工作天退回原付款方式。超過 30 天則依剩餘期間比例退款。' },
  { id: 'shipping-time', title: '出貨與配送時間', intent: 'shipping',
    keywords: ['出貨', '配送', '寄送', '多久到', '運費', 'shipping', 'delivery'],
    answer: '實體商品下單後 1–2 個工作天出貨，台灣本島配送約 2–3 天，滿 NT$1,000 免運費，未滿運費 NT$80。離島與海外另計，結帳頁會顯示預估到貨日。' },
  { id: 'shipping-track', title: '查詢訂單與物流', intent: 'shipping',
    keywords: ['訂單', '物流', '追蹤', '包裹', '到哪', 'track'],
    answer: '登入後至「我的訂單」即可查看出貨狀態與物流追蹤號碼；出貨時也會寄送通知信到您的信箱。' },
  { id: 'account-password', title: '忘記密碼/無法登入', intent: 'account',
    keywords: ['密碼', '登入', '忘記', '帳號', 'password', 'login'],
    answer: '在登入頁點「忘記密碼」，系統會寄重設連結到註冊信箱（30 分鐘內有效）。若沒收到，請檢查垃圾郵件，或確認註冊時使用的信箱是否正確。' },
  { id: 'account-delete', title: '刪除帳號與資料', intent: 'account',
    keywords: ['刪除帳號', '註銷', '刪除資料', 'delete account'],
    answer: '至「設定 → 帳號 → 刪除帳號」即可申請，刪除後 30 天內可反悔復原，期滿後個人資料將永久刪除且無法復原。' },
  { id: 'tech-error', title: '系統錯誤/打不開', intent: 'technical',
    keywords: ['錯誤', '打不開', '當機', '壞掉', 'error', 'bug', '閃退'],
    answer: '請先重新整理頁面並清除瀏覽器快取；若仍異常，請記下錯誤訊息與發生時間，我們的工程團隊會協助排查。常見瀏覽器（Chrome、Edge、Safari 最新版）皆支援。' },
  { id: 'tech-api', title: 'API 串接', intent: 'technical',
    keywords: ['api', '串接', '整合', 'webhook', '開發者'],
    answer: '專業版以上方案提供 REST API 與 Webhook，API 金鑰在「設定 → 開發者」產生。完整文件與範例請見開發者中心，速率限制為每分鐘 120 次請求。' },
  { id: 'hours-contact', title: '客服時間與聯絡方式', intent: 'hours',
    keywords: ['營業時間', '客服時間', '電話', '聯絡', '幾點', 'hours', 'contact'],
    answer: '真人客服時間為週一至週五 09:00–18:00（國定假日除外），電話 02-1234-5678，信箱 support@example.com。非客服時間可先留言，我們會在下一個工作天回覆。' },
  { id: 'warranty', title: '保固說明', intent: 'technical',
    keywords: ['保固', '維修', 'warranty'],
    answer: '實體商品享有 1 年保固，人為損壞不在保固範圍。保固內維修免工本費，來回運費由我們負擔；申請請附購買證明與故障照片。' },
  { id: 'invoice', title: '發票與收據', intent: 'pricing',
    keywords: ['發票', '收據', '統編', 'invoice'],
    answer: '結帳時可選擇電子發票或三聯式發票並填寫統一編號；發票會寄到您的信箱，也可在「設定 → 帳務」下載歷史發票。' },
]

const INTENT_RULES: { intent: Intent; patterns: RegExp[] }[] = [
  { intent: 'human_request', patterns: [/真人|人工|客服人員|找人|轉接|human|agent please/i] },
  { intent: 'complaint', patterns: [/客訴|投訴|太爛|很爛|生氣|不滿|失望|騙|詐騙|complaint|angry/i] },
  { intent: 'refund', patterns: [/退款|退費|退貨|取消訂閱|refund/i] },
  { intent: 'shipping', patterns: [/出貨|配送|寄送|運費|物流|包裹|訂單|shipping|delivery|track/i] },
  { intent: 'account', patterns: [/密碼|登入|帳號|註銷|刪除帳號|password|login|account/i] },
  { intent: 'pricing', patterns: [/價格|多少錢|方案|費用|收費|訂閱|折扣|優惠|發票|price|cost|plan|discount|invoice/i] },
  { intent: 'hours', patterns: [/營業時間|客服時間|電話|聯絡|幾點|hours|contact/i] },
  { intent: 'technical', patterns: [/錯誤|打不開|當機|壞掉|閃退|api|串接|整合|webhook|保固|維修|error|bug|warranty/i] },
  { intent: 'greeting', patterns: [/^(你好|您好|哈囉|嗨|hi|hello|hey)[\s!！。]*$/i] },
]

export function classifyIntent(text: string): Intent {
  const t = text.trim()
  for (const rule of INTENT_RULES) if (rule.patterns.some(p => p.test(t))) return rule.intent
  return 'other'
}

function tokenize(text: string): string[] {
  const lower = text.toLowerCase()
  const words = lower.match(/[a-z0-9]+/g) ?? []
  const cjk = lower.match(/[一-鿿]/g) ?? []
  const bigrams: string[] = []
  const cjkStr = cjk.join('')
  for (let i = 0; i + 1 < cjkStr.length; i++) bigrams.push(cjkStr.slice(i, i + 2))
  return [...words, ...bigrams]
}

export interface Retrieval { entry: KbEntry; score: number; confidence: number }

export function searchKb(query: string, kb: KbEntry[] = KNOWLEDGE_BASE): Retrieval[] {
  const qTokens = new Set(tokenize(query))
  const intent = classifyIntent(query)
  return kb.map(entry => {
    let score = 0
    for (const kw of entry.keywords) if (query.toLowerCase().includes(kw.toLowerCase())) score += 3
    const docTokens = new Set(tokenize(entry.title + entry.answer + entry.keywords.join(' ')))
    for (const tok of qTokens) if (docTokens.has(tok)) score += 1
    if (entry.intent === intent) score += 2
    return { entry, score, confidence: Math.min(1, score / 10) }
  }).filter(r => r.score > 0).sort((a, b) => b.score - a.score)
}

export interface AgentReply {
  intent: Intent; answer: string; confidence: number
  sources: Retrieval[]; escalate: boolean; escalateReason?: string
}

export const CONFIDENCE_THRESHOLD = 0.35

export function answerLocally(query: string): AgentReply {
  const intent = classifyIntent(query)
  if (intent === 'greeting') return { intent, confidence: 1, sources: [], escalate: false,
    answer: '您好！我是 AI 客服助理，可以協助查詢價格方案、退款、出貨、帳號與技術問題。請直接輸入您的問題，或點選下方常見問題。' }
  if (intent === 'human_request') return { intent, confidence: 1, sources: [], escalate: true,
    escalateReason: '使用者要求真人客服', answer: '這個問題需要真人協助。我已在畫面產生工單摘要，請複製後交給您的客服窗口。' }
  if (intent === 'complaint') return { intent, confidence: 1, sources: [], escalate: true,
    escalateReason: '客訴/強烈不滿，需真人處理', answer: '很抱歉造成您的不便。這項客訴需要真人處理，我已產生工單摘要，請複製後交給您的客服窗口。' }
  const results = searchKb(query)
  const top = results[0]
  if (!top || top.confidence < CONFIDENCE_THRESHOLD) return { intent, confidence: top?.confidence ?? 0,
    sources: results.slice(0, 3), escalate: true, escalateReason: '知識庫信心不足，無法可靠回答',
    answer: '目前知識庫沒有足夠資料回答這個問題。我已產生工單摘要，請複製後交給您的客服窗口。' }
  return { intent, confidence: top.confidence, sources: results.slice(0, 3), escalate: false, answer: top.entry.answer }
}

export interface ChatMessage { role: 'user' | 'agent'; text: string; intent?: Intent; confidence?: number; escalated?: boolean; at: string }

export function buildTicket(messages: ChatMessage[], reason: string): string {
  const userMsgs = messages.filter(m => m.role === 'user')
  const last = userMsgs[userMsgs.length - 1]
  const intents = [...new Set(userMsgs.map(m => m.intent).filter(Boolean).map(i => INTENT_LABEL[i as Intent]))]
  const lines = [
    `【客服工單】${new Date().toLocaleString('zh-TW')}`,
    `轉人工原因：${reason}`,
    `涉及意圖：${intents.length ? intents.join('、') : '未分類'}`,
    `使用者問題數：${userMsgs.length}`,
    `最後問題：${last ? last.text : '（無）'}`,
    '對話摘要：',
    ...messages.slice(-6).map(m => `- ${m.role === 'user' ? '使用者' : 'AI 客服'}：${m.text.slice(0, 120)}`),
    '建議處理：真人客服依上述摘要回覆，必要時電話聯繫。',
  ]
  return lines.join('\n')
}

export function exportConversation(messages: ChatMessage[], ticket?: string): string {
  const body = messages.map(m =>
    `**${m.role === 'user' ? '使用者' : 'AI 客服'}**（${m.at}${m.intent ? `・意圖：${INTENT_LABEL[m.intent]}` : ''}${typeof m.confidence === 'number' ? `・信心 ${(m.confidence * 100).toFixed(0)}%` : ''}${m.escalated ? '・待人工處理' : ''}）\n\n${m.text}`).join('\n\n---\n\n')
  return `# AI 客服對話紀錄\n\n匯出時間：${new Date().toLocaleString('zh-TW')}\n\n${body}${ticket ? `\n\n---\n\n## 工單摘要\n\n\`\`\`\n${ticket}\n\`\`\`\n` : '\n'}`
}
