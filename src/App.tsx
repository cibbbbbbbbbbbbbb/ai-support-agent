import { useEffect, useRef, useState } from 'react'
import { KNOWLEDGE_BASE, INTENT_LABEL, answerLocally, buildTicket, exportConversation, searchKb, classifyIntent, type ChatMessage } from './agent'

const SAMPLES = ['請問方案多少錢？', '退款要怎麼申請？', '訂單出貨了嗎？', '忘記密碼無法登入', '客服時間是幾點？', '我要找真人客服']
const now = () => new Date().toLocaleTimeString('zh-TW', { hour: '2-digit', minute: '2-digit' })

export default function App() {
  const [messages, setMessages] = useState<ChatMessage[]>([
    { role: 'agent', text: '您好！我是 AI 客服助理，可查詢價格方案、退款、出貨、帳號與技術問題；答不出來會產生待人工處理的工單摘要。', at: now() },
  ])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [ticket, setTicket] = useState('')
  const [apiKey, setApiKey] = useState(() => localStorage.getItem('ai-support-openai-key') ?? '')
  const [showKb, setShowKb] = useState(false)
  const bottomRef = useRef<HTMLDivElement>(null)
  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: 'smooth' }) }, [messages, loading])

  async function askLlm(query: string): Promise<string> {
    const sources = searchKb(query).slice(0, 3).map(r => `【${r.entry.title}】${r.entry.answer}`).join('\n')
    const res = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({ model: 'gpt-4o-mini', temperature: 0.2, messages: [
        { role: 'system', content: '你是客服助理，只能根據提供的知識庫內容回答；知識庫沒有的資訊要明說不知道，不要編造。用繁體中文、簡潔友善。' },
        { role: 'user', content: `知識庫：\n${sources || '（無相關資料）'}\n\n使用者問題：${query}` },
      ] }),
    })
    if (!res.ok) throw new Error(`LLM 請求失敗（HTTP ${res.status}）`)
    const data = await res.json()
    return data.choices?.[0]?.message?.content ?? ''
  }

  async function send(text: string) {
    const q = text.trim()
    if (!q || loading) return
    setInput(''); setError('')
    const userMsg: ChatMessage = { role: 'user', text: q, intent: classifyIntent(q), at: now() }
    const history = [...messages, userMsg]
    setMessages(history); setLoading(true)
    const local = answerLocally(q)
    try {
      let answer = local.answer
      if (apiKey && !local.escalate && local.intent !== 'greeting') {
        try { const llm = await askLlm(q); if (llm) answer = llm }
        catch (e) { setError(`${e instanceof Error ? e.message : 'LLM 失敗'}，已自動降級為本機知識庫模式。`) }
      }
      const agentMsg: ChatMessage = { role: 'agent', text: answer, intent: local.intent, confidence: local.confidence, escalated: local.escalate, at: now() }
      const next = [...history, agentMsg]
      setMessages(next)
      if (local.escalate) setTicket(buildTicket(next, local.escalateReason ?? '轉人工'))
    } finally { setLoading(false) }
  }

  function download() {
    const blob = new Blob([exportConversation(messages, ticket || undefined)], { type: 'text/markdown' })
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob)
    a.download = 'ai-support-conversation.md'; a.click(); URL.revokeObjectURL(a.href)
  }

  const escalations = messages.filter(m => m.escalated).length
  return (
    <div className="app">
      <header>
        <h1>🤖 AI 客服 Agent</h1>
        <p>知識庫問答 × 意圖分類 × 信心不足時產生待人工處理的工單摘要</p>
        <div className="stats">
          <span>知識庫 {KNOWLEDGE_BASE.length} 筆</span><span>對話 {messages.length} 則</span>
          <span>待人工處理 {escalations} 次</span><span>{apiKey ? 'LLM 模式（自備 Key）' : '本機模式（免 Key）'}</span>
        </div>
      </header>
      <div className="toolbar">
        <input type="password" placeholder="選填：OpenAI API Key（只存本機瀏覽器，失敗自動降級）" value={apiKey}
          onChange={e => { setApiKey(e.target.value); localStorage.setItem('ai-support-openai-key', e.target.value) }} />
        <button onClick={() => setShowKb(!showKb)}>{showKb ? '隱藏知識庫' : '查看知識庫'}</button>
        <button onClick={download} disabled={messages.length <= 1}>匯出對話</button>
        <button onClick={() => { setMessages(messages.slice(0, 1)); setTicket(''); setError('') }}>清空對話</button>
      </div>
      {error && <div className="error">⚠️ {error}</div>}
      {showKb && <section className="kb">{KNOWLEDGE_BASE.map(e => (
        <article key={e.id}><h3>{e.title}<span className="badge">{INTENT_LABEL[e.intent]}</span></h3><p>{e.answer}</p></article>
      ))}</section>}
      <main className="chat">
        {messages.length <= 1 && <div className="empty">還沒有對話，點下方常見問題或直接輸入試試。</div>}
        {messages.map((m, i) => (
          <div key={i} className={`msg ${m.role}`}>
            <div className="meta">{m.role === 'user' ? '你' : 'AI 客服'}・{m.at}
              {m.intent && <span className="badge">{INTENT_LABEL[m.intent]}</span>}
              {typeof m.confidence === 'number' && m.role === 'agent' && <span className="badge">信心 {(m.confidence * 100).toFixed(0)}%</span>}
              {m.escalated && <span className="badge warn">待人工處理</span>}
            </div>
            <div className="bubble">{m.text}</div>
          </div>
        ))}
        {loading && <div className="msg agent"><div className="bubble typing">思考中…</div></div>}
        <div ref={bottomRef} />
      </main>
      {ticket && <section className="ticket"><h2>🎫 工單摘要（已產生）</h2><pre>{ticket}</pre>
        <button onClick={() => navigator.clipboard.writeText(ticket)}>複製工單</button></section>}
      <div className="samples">{SAMPLES.map(s => <button key={s} onClick={() => send(s)} disabled={loading}>{s}</button>)}</div>
      <form className="composer" onSubmit={e => { e.preventDefault(); send(input) }}>
        <input value={input} onChange={e => setInput(e.target.value)} placeholder="輸入您的問題，例如：年繳有折扣嗎？" disabled={loading} />
        <button type="submit" disabled={loading || !input.trim()}>{loading ? '處理中…' : '送出'}</button>
      </form>
      <footer>胡安格 HUNAG × 布丁・知識庫為範例資料・答不出來時產生工單摘要供人工處理</footer>
    </div>
  )
}
