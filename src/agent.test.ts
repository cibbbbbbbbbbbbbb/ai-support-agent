// 核心邏輯測試：node --experimental-strip-types src/agent.test.ts
import { classifyIntent, answerLocally, buildTicket, exportConversation } from './agent.ts'

let pass = 0, fail = 0
function check(name: string, cond: boolean, detail = '') {
  if (cond) { pass++; console.log(`PASS ${name}`) }
  else { fail++; console.log(`FAIL ${name} ${detail}`) }
}

// 意圖分類
check('intent pricing', classifyIntent('請問方案多少錢？') === 'pricing')
check('intent refund', classifyIntent('我要退款') === 'refund')
check('intent shipping', classifyIntent('訂單出貨了嗎？物流到哪') === 'shipping')
check('intent account', classifyIntent('忘記密碼無法登入') === 'account')
check('intent technical', classifyIntent('頁面打不開一直錯誤') === 'technical')
check('intent human', classifyIntent('我要找真人客服') === 'human_request')
check('intent complaint', classifyIntent('你們太爛了我要客訴') === 'complaint')
check('intent greeting', classifyIntent('你好') === 'greeting')
check('intent other', classifyIntent('今天天氣如何') === 'other')

// 知識庫回答（不轉人工）
const r1 = answerLocally('請問方案多少錢？')
check('kb pricing answer', !r1.escalate && r1.answer.includes('NT$299') && r1.sources.length > 0, JSON.stringify(r1))
const r2 = answerLocally('退款要怎麼申請？')
check('kb refund answer', !r2.escalate && r2.answer.includes('30 天'), JSON.stringify(r2))
const r3 = answerLocally('你好')
check('greeting no escalate', !r3.escalate && r3.confidence === 1)

// 轉人工觸發
const e1 = answerLocally('我要找真人客服')
check('escalate human request', e1.escalate && !!e1.escalateReason)
const e2 = answerLocally('你們太爛了，我要客訴！')
check('escalate complaint', e2.escalate)
const e3 = answerLocally('量子電腦的超導材料製程參數是什麼？')
check('escalate low confidence', e3.escalate && e3.confidence < 0.35, `conf=${e3.confidence}`)

// 工單與匯出
const msgs = [
  { role: 'user' as const, text: '方案多少錢？', intent: 'pricing' as const, at: '10:00' },
  { role: 'agent' as const, text: r1.answer, intent: 'pricing' as const, confidence: r1.confidence, at: '10:00' },
  { role: 'user' as const, text: '我要找真人客服', intent: 'human_request' as const, at: '10:01' },
]
const ticket = buildTicket(msgs, '使用者要求真人客服')
check('ticket contains reason+last question', ticket.includes('使用者要求真人客服') && ticket.includes('我要找真人客服'))
const md = exportConversation(msgs, ticket)
check('export markdown', md.includes('# AI 客服對話紀錄') && md.includes('工單摘要'))

check('human request explains manual handoff', e1.answer.includes('複製') && !e1.answer.includes('已轉交'))
check('complaint does not promise contact', e2.answer.includes('工單摘要') && !e2.answer.includes('盡快與您聯繫'))
check('export labels pending handoff', exportConversation([{ role: 'agent', text: e1.answer, escalated: true, at: '10:00' }]).includes('待人工處理'))

console.log(`\n${pass} passed, ${fail} failed`)
if (fail > 0) process.exit(1)
