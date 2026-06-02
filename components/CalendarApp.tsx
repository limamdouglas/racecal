'use client'

import { useEffect, useState, useCallback } from 'react'
import styles from './CalendarApp.module.css'

// ─── TYPES ───────────────────────────────────────────────
interface User { id: string; username: string; display_name: string; color: string }
interface Category { id: string; name: string; slug: string; icon: string; color: string }
interface Event {
  id: string; name: string; date: string; time?: string; who: string
  category_id: string; category?: Category
  distance?: string; location?: string; goal?: string; notes?: string
  highlight: boolean; active: boolean
  creator?: { display_name: string; color: string }
  updater?: { display_name: string; color: string }
  created_at: string; updated_at: string
}
interface Vacation {
  id: string; title: string; who: string; start_date: string; end_date: string
  destination?: string; notes?: string; color: string; active: boolean
  creator?: { display_name: string; color: string }
}
interface Log {
  id: string; table_name: string; record_id: string; action: string
  old_data?: any; new_data?: any; changed_at: string
  user?: { display_name: string; color: string }
}

const MONTHS_PT   = ['Jan','Fev','Mar','Abr','Mai','Jun','Jul','Ago','Set','Out','Nov','Dez']
const MONTHS_FULL = ['Janeiro','Fevereiro','Março','Abril','Maio','Junho','Julho','Agosto','Setembro','Outubro','Novembro','Dezembro']

function getDaysUntil(dateStr: string) {
  const today = new Date(); today.setHours(0,0,0,0)
  const d = new Date(dateStr + 'T00:00:00')
  return Math.round((d.getTime() - today.getTime()) / 86400000)
}
function parseDate(s: string) { return new Date(s + 'T00:00:00') }
function fmtDate(s: string) {
  const d = parseDate(s)
  return `${String(d.getDate()).padStart(2,'0')}/${String(d.getMonth()+1).padStart(2,'0')}/${d.getFullYear()}`
}

// ─── FORM BLANK ──────────────────────────────────────────
const blankEvent = () => ({ name:'', date:'', time:'', who:'', category_id:'', distance:'', location:'', goal:'', notes:'', highlight: false })
const blankVacation = () => ({ title:'', who:'', start_date:'', end_date:'', destination:'', notes:'', color:'#c084fc' })
const blankCategory = () => ({ name:'', slug:'', icon:'📌', color:'#64748b' })

// ─── COMPONENT ───────────────────────────────────────────
export default function CalendarApp({ session: initialSession }: { session: User | null }) {
  const [session, setSession] = useState<User | null>(initialSession)
  const [tab, setTab] = useState<'calendar'|'vacations'|'categories'|'logs'>('calendar')
  const [events, setEvents] = useState<Event[]>([])
  const [categories, setCategories] = useState<Category[]>([])
  const [vacations, setVacations] = useState<Vacation[]>([])
  const [logs, setLogs] = useState<Log[]>([])
  const [filter, setFilter] = useState('all')
  const [loading, setLoading] = useState(true)
  const [toast, setToast] = useState<{msg:string;err?:boolean}|null>(null)

  // Modal state
  const [modal, setModal] = useState<null|'event'|'vacation'|'category'|'login'|'confirm'>(null)
  const [editId, setEditId] = useState<string|null>(null)
  const [deleteTarget, setDeleteTarget] = useState<{id:string;name:string;type:'event'|'vacation'|'category'}|null>(null)
  const [formEvent, setFormEvent] = useState(blankEvent())
  const [formVacation, setFormVacation] = useState(blankVacation())
  const [formCategory, setFormCategory] = useState(blankCategory())
  const [loginForm, setLoginForm] = useState({username:'',password:''})
  const [loginErr, setLoginErr] = useState('')
  const [saving, setSaving] = useState(false)

  // ─── FETCH ─────────────────────────────────────────────
  const fetchAll = useCallback(async () => {
    setLoading(true)
    const [ev, cat, vac] = await Promise.all([
      fetch('/api/events').then(r=>r.json()),
      fetch('/api/categories').then(r=>r.json()),
      fetch('/api/vacations').then(r=>r.json()),
    ])
    setEvents(Array.isArray(ev) ? ev : [])
    setCategories(Array.isArray(cat) ? cat : [])
    setVacations(Array.isArray(vac) ? vac : [])
    setLoading(false)
  }, [])

  const fetchLogs = useCallback(async () => {
    const data = await fetch('/api/logs').then(r=>r.json())
    setLogs(Array.isArray(data) ? data : [])
  }, [])

  useEffect(() => { fetchAll() }, [fetchAll])
  useEffect(() => { if(tab==='logs' && session) fetchLogs() }, [tab, session, fetchLogs])

  // ─── TOAST ─────────────────────────────────────────────
  function showToast(msg: string, err=false) {
    setToast({msg, err})
    setTimeout(() => setToast(null), 2800)
  }

  // ─── LOGIN ─────────────────────────────────────────────
  async function doLogin() {
    setLoginErr('')
    const r = await fetch('/api/auth', { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify(loginForm) })
    const d = await r.json()
    if(!r.ok) { setLoginErr(d.error); return }
    setSession(d.user)
    setModal(null)
    setLoginForm({username:'',password:''})
    showToast(`Bem-vindo, ${d.user.display_name}!`)
  }

  async function doLogout() {
    await fetch('/api/auth/me', {method:'DELETE'})
    setSession(null)
    showToast('Até logo!')
  }

  // ─── EVENT CRUD ────────────────────────────────────────
  function openNewEvent() {
    if(!session){setModal('login');return}
    setEditId(null); setFormEvent(blankEvent()); setModal('event')
  }
  function openEditEvent(ev: Event) {
    if(!session){setModal('login');return}
    setEditId(ev.id)
    setFormEvent({ name:ev.name, date:ev.date, time:ev.time||'', who:ev.who, category_id:ev.category_id, distance:ev.distance||'', location:ev.location||'', goal:ev.goal||'', notes:ev.notes||'', highlight:ev.highlight })
    setModal('event')
  }
  async function saveEvent() {
    if(!formEvent.name||!formEvent.date||!formEvent.who||!formEvent.category_id) { showToast('Campos obrigatórios',true); return }
    setSaving(true)
    const method = editId ? 'PATCH' : 'POST'
    const url = editId ? `/api/events/${editId}` : '/api/events'
    const r = await fetch(url, { method, headers:{'Content-Type':'application/json'}, body: JSON.stringify(formEvent) })
    const d = await r.json()
    setSaving(false)
    if(!r.ok) { showToast(d.error,true); return }
    setModal(null); fetchAll()
    showToast(editId ? 'Evento atualizado!' : 'Evento criado!')
  }

  // ─── VACATION CRUD ─────────────────────────────────────
  function openNewVacation() {
    if(!session){setModal('login');return}
    setEditId(null); setFormVacation(blankVacation()); setModal('vacation')
  }
  function openEditVacation(v: Vacation) {
    if(!session){setModal('login');return}
    setEditId(v.id)
    setFormVacation({ title:v.title, who:v.who, start_date:v.start_date, end_date:v.end_date, destination:v.destination||'', notes:v.notes||'', color:v.color })
    setModal('vacation')
  }
  async function saveVacation() {
    if(!formVacation.title||!formVacation.who||!formVacation.start_date||!formVacation.end_date) { showToast('Campos obrigatórios',true); return }
    setSaving(true)
    const method = editId ? 'PATCH' : 'POST'
    const url = editId ? `/api/vacations/${editId}` : '/api/vacations'
    const r = await fetch(url, { method, headers:{'Content-Type':'application/json'}, body: JSON.stringify(formVacation) })
    const d = await r.json()
    setSaving(false)
    if(!r.ok) { showToast(d.error,true); return }
    setModal(null); fetchAll()
    showToast(editId ? 'Férias atualizadas!' : 'Férias adicionadas!')
  }

  // ─── CATEGORY CRUD ─────────────────────────────────────
  function openNewCategory() {
    if(!session){setModal('login');return}
    setEditId(null); setFormCategory(blankCategory()); setModal('category')
  }
  function openEditCategory(c: Category) {
    if(!session){setModal('login');return}
    setEditId(c.id)
    setFormCategory({name:c.name, slug:c.slug, icon:c.icon, color:c.color})
    setModal('category')
  }
  async function saveCategory() {
    if(!formCategory.name||!formCategory.slug) { showToast('Nome e slug obrigatórios',true); return }
    setSaving(true)
    const method = editId ? 'PATCH' : 'POST'
    const url = editId ? `/api/categories/${editId}` : '/api/categories'
    const r = await fetch(url, { method, headers:{'Content-Type':'application/json'}, body: JSON.stringify(formCategory) })
    const d = await r.json()
    setSaving(false)
    if(!r.ok) { showToast(d.error,true); return }
    setModal(null); fetchAll()
    showToast(editId ? 'Categoria atualizada!' : 'Categoria criada!')
  }

  // ─── DELETE ────────────────────────────────────────────
  function askDelete(id: string, name: string, type: 'event'|'vacation'|'category') {
    if(!session){setModal('login');return}
    setDeleteTarget({id,name,type}); setModal('confirm')
  }
  async function confirmDelete() {
    if(!deleteTarget) return
    const urlMap = { event:`/api/events/${deleteTarget.id}`, vacation:`/api/vacations/${deleteTarget.id}`, category:`/api/categories/${deleteTarget.id}` }
    const r = await fetch(urlMap[deleteTarget.type], {method:'DELETE'})
    if(!r.ok) { showToast('Erro ao remover',true); return }
    setModal(null); setDeleteTarget(null); fetchAll()
    showToast('Removido com sucesso!')
  }

  // ─── FILTER EVENTS ─────────────────────────────────────
  const filteredEvents = events.filter(ev => {
    if(filter==='all') return true
    if(['julia','douglas','both'].includes(filter)) return ev.who===filter||(filter!=='both'&&ev.who==='both')
    return ev.category?.slug===filter
  })

  // ─── GROUPED BY MONTH ──────────────────────────────────
  const grouped: Record<string, Event[]> = {}
  ;[...filteredEvents].sort((a,b)=>a.date.localeCompare(b.date)).forEach(ev => {
    const d = parseDate(ev.date)
    const k = `${d.getFullYear()}-${d.getMonth()}`
    if(!grouped[k]) grouped[k]=[]
    grouped[k].push(ev)
  })

  // Next event
  const today = new Date(); today.setHours(0,0,0,0)
  const nextEvent = [...events].sort((a,b)=>a.date.localeCompare(b.date)).find(ev=>parseDate(ev.date)>=today)

  // Stats
  const provas = events.filter(ev=>ev.category?.slug==='prova')
  const statJulia = provas.filter(ev=>ev.who==='julia'||ev.who==='both').length
  const statDouglas = provas.filter(ev=>ev.who==='douglas'||ev.who==='both').length

  // Vacation duration
  function vacDays(v: Vacation) {
    const d1=new Date(v.start_date+'T00:00:00'), d2=new Date(v.end_date+'T00:00:00')
    return Math.round((d2.getTime()-d1.getTime())/86400000)+1
  }

  // ─── RENDER ────────────────────────────────────────────
  return (
    <>
      {/* TOPBAR */}
      <div style={{position:'sticky',top:0,zIndex:100,background:'rgba(8,10,15,.95)',backdropFilter:'blur(12px)',borderBottom:'1px solid var(--border)'}}>
        <div style={{maxWidth:900,margin:'0 auto',padding:'0 20px',display:'flex',alignItems:'center',justifyContent:'space-between'}}>
          <nav style={{display:'flex',gap:0}}>
            {([['calendar','📅 Calendário'],['vacations','🏖️ Férias'],['categories','🏷️ Categorias'],['logs','📋 Logs']] as [string,string][]).map(([id,label])=>(
              <button key={id} onClick={()=>setTab(id as any)} style={{fontFamily:"'Space Mono',monospace",fontSize:10,letterSpacing:3,textTransform:'uppercase',color:tab===id?'var(--white)':'var(--muted)',padding:'16px 16px 14px',border:'none',background:'transparent',cursor:'pointer',borderBottom:tab===id?'2px solid var(--gold)':'2px solid transparent',marginBottom:-1,transition:'color .2s',whiteSpace:'nowrap'}}>{label}</button>
            ))}
          </nav>
          <div style={{display:'flex',alignItems:'center',gap:10}}>
            {session ? (
              <>
                <span style={{fontFamily:"'Space Mono',monospace",fontSize:10,letterSpacing:2,color:session.color}}>{session.display_name}</span>
                <button onClick={doLogout} style={{fontFamily:"'Space Mono',monospace",fontSize:9,letterSpacing:2,padding:'5px 10px',border:'1px solid var(--border)',borderRadius:3,background:'transparent',color:'var(--muted)',cursor:'pointer'}}>SAIR</button>
              </>
            ) : (
              <button onClick={()=>setModal('login')} style={{fontFamily:"'Space Mono',monospace",fontSize:9,letterSpacing:2,padding:'6px 12px',border:'1px solid var(--border2)',borderRadius:3,background:'rgba(245,197,66,.08)',color:'var(--gold)',cursor:'pointer'}}>🔒 LOGIN</button>
            )}
          </div>
        </div>
      </div>

      <div style={{position:'relative',zIndex:1,maxWidth:900,margin:'0 auto',padding:'36px 20px 80px'}}>

        {/* ══════ CALENDAR TAB ══════ */}
        {tab==='calendar' && (
          <>
            <div style={{display:'flex',alignItems:'flex-end',justifyContent:'space-between',marginBottom:20,animation:'fadeDown .5s ease both'}}>
              <div>
                <h1 style={{fontFamily:"'Bebas Neue',sans-serif",fontSize:'clamp(40px,8vw,60px)',lineHeight:1,letterSpacing:2,background:'linear-gradient(135deg,var(--white) 40%,var(--muted) 100%)',WebkitBackgroundClip:'text',WebkitTextFillColor:'transparent',backgroundClip:'text'}}>CALENDÁRIO</h1>
                <p style={{marginTop:4,fontSize:12,letterSpacing:4,textTransform:'uppercase',color:'var(--muted)'}}>Douglas &amp; Júlia · 2026</p>
              </div>
              <button onClick={openNewEvent} style={{fontFamily:"'Bebas Neue',sans-serif",fontSize:16,letterSpacing:3,padding:'10px 20px',background:'linear-gradient(135deg,rgba(249,112,104,.15),rgba(56,189,248,.15))',border:'1px solid var(--border2)',borderRadius:4,color:'var(--white)',cursor:'pointer',whiteSpace:'nowrap'}}>＋ EVENTO</button>
            </div>

            {/* Legend */}
            <div style={{display:'flex',gap:10,marginBottom:24,flexWrap:'wrap',animation:'fadeDown .5s .05s ease both'}}>
              {[['julia','Júlia Bessa','var(--julia)'],['douglas','Douglas Lima','var(--douglas)']].map(([k,l,c])=>(
                <div key={k} style={{display:'flex',alignItems:'center',gap:8,padding:'7px 12px',borderRadius:4,border:`1px solid ${k==='julia'?'rgba(249,112,104,.3)':'rgba(56,189,248,.3)'}`,background:'var(--card)',fontSize:11,fontWeight:600,letterSpacing:2,textTransform:'uppercase',color:c as string}}>
                  <div style={{width:7,height:7,borderRadius:'50%',background:c as string,boxShadow:`0 0 8px ${c}`}}/>
                  {l}
                </div>
              ))}
            </div>

            {/* Next event banner */}
            {nextEvent && (
              <div style={{background:'var(--card)',border:'1px solid var(--border)',borderRadius:6,padding:'16px 20px',marginBottom:24,display:'flex',alignItems:'center',justifyContent:'space-between',gap:16,animation:'fadeDown .5s .1s ease both'}}>
                <div>
                  <div style={{fontFamily:"'Space Mono',monospace",fontSize:10,letterSpacing:4,color:'var(--muted)',textTransform:'uppercase'}}>Próximo evento</div>
                  <div style={{fontFamily:"'Bebas Neue',sans-serif",fontSize:20,letterSpacing:1,color:'var(--white)',marginTop:2}}>{nextEvent.name}</div>
                  <div style={{fontSize:11,color:'var(--muted)',letterSpacing:2,textTransform:'uppercase',marginTop:2}}>{nextEvent.who==='both'?'Os dois':nextEvent.who==='julia'?'Júlia':'Douglas'}</div>
                </div>
                <div style={{textAlign:'right'}}>
                  <div style={{fontFamily:"'Bebas Neue',sans-serif",fontSize:48,lineHeight:1,color:'var(--gold)'}}>{getDaysUntil(nextEvent.date)===0?'HOJE':getDaysUntil(nextEvent.date)}</div>
                  <div style={{fontFamily:"'Space Mono',monospace",fontSize:9,letterSpacing:3,color:'var(--muted)',textTransform:'uppercase'}}>dias restantes</div>
                </div>
              </div>
            )}

            {/* Filters */}
            <div style={{display:'flex',gap:7,marginBottom:20,flexWrap:'wrap',animation:'fadeDown .5s .15s ease both'}}>
              {[['all','Todos'],['prova','🏆 Provas'],['lazer','🎉 Lazer'],['aniversario','🎂 Aniversários'],['trabalho','💼 Trabalho'],['julia','Júlia'],['douglas','Douglas']].map(([f,l])=>(
                <button key={f} onClick={()=>setFilter(f)} style={{fontFamily:"'Space Mono',monospace",fontSize:9,letterSpacing:2,padding:'6px 12px',borderRadius:20,border:filter===f?'1px solid rgba(245,197,66,.35)':'1px solid var(--border2)',background:filter===f?'rgba(245,197,66,.12)':'transparent',color:filter===f?'var(--gold)':'var(--muted)',cursor:'pointer',textTransform:'uppercase',transition:'all .2s'}}>{l}</button>
              ))}
            </div>

            {/* Events grouped */}
            {loading ? (
              <div style={{textAlign:'center',padding:'60px 0',color:'var(--muted)',fontFamily:"'Space Mono',monospace",fontSize:12,letterSpacing:3}}>CARREGANDO...</div>
            ) : Object.keys(grouped).length===0 ? (
              <div style={{textAlign:'center',padding:'60px 0',color:'var(--muted)'}}>
                <div style={{fontSize:36,marginBottom:12,opacity:.4}}>📭</div>
                <div style={{fontSize:12,letterSpacing:3,textTransform:'uppercase'}}>Nenhum evento encontrado</div>
              </div>
            ) : Object.keys(grouped).map(key=>{
              const [year,month] = key.split('-').map(Number)
              return (
                <div key={key} style={{marginBottom:32,animation:'fadeUp .5s ease both'}}>
                  <div style={{display:'flex',alignItems:'center',gap:14,marginBottom:10}}>
                    <span style={{fontFamily:"'Bebas Neue',sans-serif",fontSize:13,letterSpacing:5,color:'var(--muted)',textTransform:'uppercase',whiteSpace:'nowrap'}}>{MONTHS_FULL[month]} {year}</span>
                    <div style={{flex:1,height:1,background:'var(--border)'}}/>
                    <span style={{fontFamily:"'Space Mono',monospace",fontSize:10,color:'var(--muted)',letterSpacing:2}}>{grouped[key].length} evento{grouped[key].length!==1?'s':''}</span>
                  </div>
                  {grouped[key].map(ev=>{
                    const d=parseDate(ev.date), days=getDaysUntil(ev.date)
                    const isPast=days<0, isSoon=days>=0&&days<=14
                    const catSlug=ev.category?.slug||''
                    const whoColor=ev.who==='julia'?'var(--julia)':ev.who==='douglas'?'var(--douglas)':'var(--gold)'
                    const lineColor=catSlug==='lazer'?'var(--purple)':catSlug==='aniversario'?'var(--gold)':catSlug==='trabalho'?'var(--green)':whoColor
                    return (
                      <div key={ev.id} className="ev-card" style={{display:'grid',gridTemplateColumns:'68px 1fr auto',alignItems:'center',gap:14,padding:'15px 18px',borderRadius:6,border:'1px solid var(--border)',background:'var(--card)',marginBottom:8,position:'relative',overflow:'hidden',opacity:isPast?.55:1,transition:'transform .2s,border-color .2s'}}>
                        <div style={{position:'absolute',left:0,top:0,bottom:0,width:3,background:lineColor,borderRadius:'3px 0 0 3px'}}/>
                        {/* Actions */}
                        {session && (
                          <div className="card-actions" style={{position:'absolute',top:9,right:10,display:'flex',gap:5,opacity:0,transition:'opacity .2s',pointerEvents:'none'}}>
                            <button onClick={()=>openEditEvent(ev)} style={{fontFamily:"'Space Mono',monospace",fontSize:8,letterSpacing:1,padding:'3px 7px',borderRadius:2,border:'1px solid rgba(56,189,248,.35)',color:'var(--douglas)',background:'transparent',cursor:'pointer'}}>✎ editar</button>
                            <button onClick={()=>askDelete(ev.id,ev.name,'event')} style={{fontFamily:"'Space Mono',monospace",fontSize:8,letterSpacing:1,padding:'3px 7px',borderRadius:2,border:'1px solid rgba(248,113,113,.3)',color:'var(--danger)',background:'transparent',cursor:'pointer'}}>✕</button>
                          </div>
                        )}
                        <div style={{textAlign:'center',lineHeight:1}}>
                          <div style={{fontFamily:"'Bebas Neue',sans-serif",fontSize:38,lineHeight:1,color:lineColor}}>{String(d.getDate()).padStart(2,'0')}</div>
                          <div style={{fontFamily:"'Space Mono',monospace",fontSize:9,letterSpacing:3,color:'var(--muted)',textTransform:'uppercase',marginTop:2}}>{MONTHS_PT[d.getMonth()]}</div>
                        </div>
                        <div style={{overflow:'hidden'}}>
                          <div style={{fontFamily:"'Barlow Condensed',sans-serif",fontSize:16,fontWeight:700,letterSpacing:1.5,textTransform:'uppercase',color:'var(--white)',whiteSpace:'nowrap',overflow:'hidden',textOverflow:'ellipsis'}}>{ev.name}</div>
                          {(ev.time||ev.location) && <span style={{fontSize:11,color:'var(--muted2)',marginTop:2,display:'block'}}>{ev.time?`🕐 ${ev.time}`:''}{ev.time&&ev.location?' · ':''}{ev.location?`📍 ${ev.location}`:''}</span>}
                          {ev.goal && <span style={{fontSize:11,color:'var(--muted2)',display:'block'}}>🎯 {ev.goal}</span>}
                          <div style={{display:'flex',gap:5,marginTop:6,flexWrap:'wrap'}}>
                            <span style={{fontFamily:"'Space Mono',monospace",fontSize:8,letterSpacing:2,padding:'2px 6px',borderRadius:2,textTransform:'uppercase',background:ev.who==='julia'?'rgba(249,112,104,.12)':ev.who==='douglas'?'rgba(56,189,248,.12)':'linear-gradient(135deg,rgba(249,112,104,.12),rgba(56,189,248,.12))',color:whoColor,border:`1px solid ${whoColor}40`}}>{ev.who==='both'?'Os dois':ev.who==='julia'?'Júlia':'Douglas'}</span>
                            {ev.category && <span style={{fontFamily:"'Space Mono',monospace",fontSize:8,letterSpacing:2,padding:'2px 6px',borderRadius:2,textTransform:'uppercase',background:`${ev.category.color}20`,color:ev.category.color,border:`1px solid ${ev.category.color}40`}}>{ev.category.icon} {ev.category.name}</span>}
                            {ev.distance && <span style={{fontFamily:"'Space Mono',monospace",fontSize:8,letterSpacing:2,padding:'2px 6px',borderRadius:2,textTransform:'uppercase',background:'rgba(255,255,255,.06)',color:'var(--muted)',border:'1px solid var(--border)'}}>{ev.distance}</span>}
                            {ev.highlight && <span style={{fontFamily:"'Space Mono',monospace",fontSize:8,letterSpacing:2,padding:'2px 6px',borderRadius:2,textTransform:'uppercase',background:'rgba(245,197,66,.12)',color:'var(--gold)',border:'1px solid rgba(245,197,66,.3)'}}>⭐ DESTAQUE</span>}
                          </div>
                          {ev.updater && <div style={{fontSize:10,color:'var(--muted)',marginTop:5,letterSpacing:.5}}>editado por <span style={{color:ev.updater.color}}>{ev.updater.display_name}</span></div>}
                        </div>
                        <div style={{textAlign:'right',flexShrink:0}}>
                          <div style={{fontFamily:"'Space Mono',monospace",fontSize:10,color:isPast?'var(--muted)':isSoon?'var(--gold)':'var(--muted)',fontWeight:isSoon?700:'normal',opacity:isPast?.5:1,whiteSpace:'nowrap'}}>{isPast?'Concluído':days===0?'HOJE!':isSoon?`${days}d`:`${days}d`}</div>
                        </div>
                      </div>
                    )
                  })}
                </div>
              )
            })}

            {/* Vacations on calendar */}
            {vacations.length>0 && (
              <div style={{marginTop:32,marginBottom:32}}>
                <div style={{display:'flex',alignItems:'center',gap:14,marginBottom:12}}>
                  <span style={{fontFamily:"'Bebas Neue',sans-serif",fontSize:13,letterSpacing:5,color:'var(--muted)',textTransform:'uppercase'}}>FÉRIAS</span>
                  <div style={{flex:1,height:1,background:'var(--border)'}}/>
                </div>
                {vacations.map(v=>(
                  <div key={v.id} style={{display:'flex',alignItems:'center',gap:14,padding:'14px 18px',borderRadius:6,border:`1px solid ${v.color}30`,background:`${v.color}08`,marginBottom:8,position:'relative'}}>
                    <div style={{width:3,position:'absolute',left:0,top:0,bottom:0,background:v.color,borderRadius:'3px 0 0 3px'}}/>
                    <div style={{fontSize:28,lineHeight:1,minWidth:48,textAlign:'center'}}>🏖️</div>
                    <div style={{flex:1}}>
                      <div style={{fontFamily:"'Barlow Condensed',sans-serif",fontSize:16,fontWeight:700,letterSpacing:1.5,textTransform:'uppercase',color:'var(--white)'}}>{v.title}</div>
                      <div style={{fontSize:11,color:'var(--muted2)',marginTop:2}}>📅 {fmtDate(v.start_date)} → {fmtDate(v.end_date)} · {vacDays(v)} dias{v.destination?` · 📍 ${v.destination}`:''}</div>
                      <div style={{marginTop:5}}>
                        <span style={{fontFamily:"'Space Mono',monospace",fontSize:8,letterSpacing:2,padding:'2px 6px',borderRadius:2,textTransform:'uppercase',background:`${v.color}20`,color:v.color,border:`1px solid ${v.color}40`}}>{v.who==='both'?'Os dois':v.who==='julia'?'Júlia':'Douglas'}</span>
                      </div>
                    </div>
                    {session && (
                      <div style={{display:'flex',gap:5,flexShrink:0}}>
                        <button onClick={()=>openEditVacation(v)} style={{fontFamily:"'Space Mono',monospace",fontSize:8,padding:'3px 7px',borderRadius:2,border:'1px solid rgba(56,189,248,.35)',color:'var(--douglas)',background:'transparent',cursor:'pointer'}}>✎</button>
                        <button onClick={()=>askDelete(v.id,v.title,'vacation')} style={{fontFamily:"'Space Mono',monospace",fontSize:8,padding:'3px 7px',borderRadius:2,border:'1px solid rgba(248,113,113,.3)',color:'var(--danger)',background:'transparent',cursor:'pointer'}}>✕</button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}

            {/* Stats */}
            <div style={{display:'grid',gridTemplateColumns:'repeat(4,1fr)',gap:10,marginTop:40,paddingTop:28,borderTop:'1px solid var(--border)',animation:'fadeUp .5s .3s ease both'}}>
              {[['Total',events.length],['Provas',provas.length],['Júlia',statJulia],['Douglas',statDouglas]].map(([l,v])=>(
                <div key={l as string} style={{textAlign:'center',padding:'18px 10px',background:'var(--card)',border:'1px solid var(--border)',borderRadius:4}}>
                  <div style={{fontFamily:"'Bebas Neue',sans-serif",fontSize:44,lineHeight:1,background:'linear-gradient(135deg,var(--white),var(--muted))',WebkitBackgroundClip:'text',WebkitTextFillColor:'transparent',backgroundClip:'text'}}>{v}</div>
                  <div style={{fontSize:9,letterSpacing:3,color:'var(--muted)',textTransform:'uppercase',marginTop:3}}>{l}</div>
                </div>
              ))}
            </div>
          </>
        )}

        {/* ══════ VACATIONS TAB ══════ */}
        {tab==='vacations' && (
          <>
            <div style={{display:'flex',alignItems:'flex-end',justifyContent:'space-between',marginBottom:28,animation:'fadeDown .5s ease both'}}>
              <div>
                <h1 style={{fontFamily:"'Bebas Neue',sans-serif",fontSize:'clamp(36px,7vw,56px)',lineHeight:1,letterSpacing:2,background:'linear-gradient(135deg,var(--white) 40%,var(--muted) 100%)',WebkitBackgroundClip:'text',WebkitTextFillColor:'transparent',backgroundClip:'text'}}>FÉRIAS</h1>
                <p style={{marginTop:4,fontSize:12,letterSpacing:4,textTransform:'uppercase',color:'var(--muted)'}}>Períodos de descanso</p>
              </div>
              <button onClick={openNewVacation} style={{fontFamily:"'Bebas Neue',sans-serif",fontSize:16,letterSpacing:3,padding:'10px 20px',background:'linear-gradient(135deg,rgba(192,132,252,.15),rgba(56,189,248,.15))',border:'1px solid var(--border2)',borderRadius:4,color:'var(--white)',cursor:'pointer'}}>＋ FÉRIAS</button>
            </div>
            {vacations.length===0 ? (
              <div style={{textAlign:'center',padding:'60px 0',color:'var(--muted)'}}>
                <div style={{fontSize:40,marginBottom:12,opacity:.4}}>🏖️</div>
                <div style={{fontSize:12,letterSpacing:3,textTransform:'uppercase'}}>Nenhuma férias cadastrada</div>
              </div>
            ) : vacations.map(v=>(
              <div key={v.id} style={{padding:'20px 22px',borderRadius:6,border:`1px solid ${v.color}30`,background:`${v.color}08`,marginBottom:12,position:'relative',animation:'fadeUp .4s ease both'}}>
                <div style={{width:3,position:'absolute',left:0,top:0,bottom:0,background:v.color,borderRadius:'3px 0 0 3px'}}/>
                <div style={{display:'flex',justifyContent:'space-between',alignItems:'flex-start',gap:12}}>
                  <div style={{flex:1}}>
                    <div style={{fontFamily:"'Bebas Neue',sans-serif",fontSize:22,letterSpacing:1,color:'var(--white)'}}>{v.title}</div>
                    <div style={{fontSize:13,color:'var(--muted2)',marginTop:4}}>📅 {fmtDate(v.start_date)} até {fmtDate(v.end_date)}</div>
                    <div style={{fontFamily:"'Space Mono',monospace",fontSize:11,color:v.color,marginTop:2}}>{vacDays(v)} dias</div>
                    {v.destination && <div style={{fontSize:12,color:'var(--muted2)',marginTop:4}}>📍 {v.destination}</div>}
                    {v.notes && <div style={{fontSize:12,color:'var(--muted)',marginTop:6,fontStyle:'italic'}}>{v.notes}</div>}
                    <div style={{marginTop:10,display:'flex',gap:6}}>
                      <span style={{fontFamily:"'Space Mono',monospace",fontSize:8,letterSpacing:2,padding:'2px 7px',borderRadius:2,textTransform:'uppercase',background:`${v.color}20`,color:v.color,border:`1px solid ${v.color}40`}}>{v.who==='both'?'Os dois':v.who==='julia'?'Júlia':'Douglas'}</span>
                      {v.creator && <span style={{fontFamily:"'Space Mono',monospace",fontSize:8,letterSpacing:1,padding:'2px 7px',borderRadius:2,textTransform:'uppercase',background:'rgba(255,255,255,.05)',color:'var(--muted)',border:'1px solid var(--border)'}}>por {v.creator.display_name}</span>}
                    </div>
                  </div>
                  {session && (
                    <div style={{display:'flex',gap:6,flexShrink:0}}>
                      <button onClick={()=>openEditVacation(v)} style={{fontFamily:"'Space Mono',monospace",fontSize:9,padding:'5px 10px',borderRadius:2,border:'1px solid rgba(56,189,248,.35)',color:'var(--douglas)',background:'transparent',cursor:'pointer'}}>✎ editar</button>
                      <button onClick={()=>askDelete(v.id,v.title,'vacation')} style={{fontFamily:"'Space Mono',monospace",fontSize:9,padding:'5px 10px',borderRadius:2,border:'1px solid rgba(248,113,113,.3)',color:'var(--danger)',background:'transparent',cursor:'pointer'}}>✕</button>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </>
        )}

        {/* ══════ CATEGORIES TAB ══════ */}
        {tab==='categories' && (
          <>
            <div style={{display:'flex',alignItems:'flex-end',justifyContent:'space-between',marginBottom:28,animation:'fadeDown .5s ease both'}}>
              <div>
                <h1 style={{fontFamily:"'Bebas Neue',sans-serif",fontSize:'clamp(36px,7vw,56px)',lineHeight:1,letterSpacing:2,background:'linear-gradient(135deg,var(--white) 40%,var(--muted) 100%)',WebkitBackgroundClip:'text',WebkitTextFillColor:'transparent',backgroundClip:'text'}}>CATEGORIAS</h1>
                <p style={{marginTop:4,fontSize:12,letterSpacing:4,textTransform:'uppercase',color:'var(--muted)'}}>Tipos de eventos</p>
              </div>
              <button onClick={openNewCategory} style={{fontFamily:"'Bebas Neue',sans-serif",fontSize:16,letterSpacing:3,padding:'10px 20px',background:'linear-gradient(135deg,rgba(74,222,128,.15),rgba(56,189,248,.15))',border:'1px solid var(--border2)',borderRadius:4,color:'var(--white)',cursor:'pointer'}}>＋ CATEGORIA</button>
            </div>
            <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fill,minmax(220px,1fr))',gap:12}}>
              {categories.map(c=>(
                <div key={c.id} style={{padding:'18px 20px',borderRadius:6,border:`1px solid ${c.color}30`,background:`${c.color}08`,position:'relative',animation:'fadeUp .4s ease both'}}>
                  <div style={{width:3,position:'absolute',left:0,top:0,bottom:0,background:c.color,borderRadius:'3px 0 0 3px'}}/>
                  <div style={{display:'flex',alignItems:'center',justifyContent:'space-between'}}>
                    <div>
                      <div style={{fontSize:28,lineHeight:1,marginBottom:8}}>{c.icon}</div>
                      <div style={{fontFamily:"'Bebas Neue',sans-serif",fontSize:20,letterSpacing:1,color:'var(--white)'}}>{c.name}</div>
                      <div style={{fontFamily:"'Space Mono',monospace",fontSize:10,letterSpacing:2,color:c.color,marginTop:3}}>/{c.slug}</div>
                    </div>
                    {session && (
                      <div style={{display:'flex',flexDirection:'column',gap:5}}>
                        <button onClick={()=>openEditCategory(c)} style={{fontFamily:"'Space Mono',monospace",fontSize:8,padding:'3px 7px',borderRadius:2,border:'1px solid rgba(56,189,248,.35)',color:'var(--douglas)',background:'transparent',cursor:'pointer'}}>✎</button>
                        <button onClick={()=>askDelete(c.id,c.name,'category')} style={{fontFamily:"'Space Mono',monospace",fontSize:8,padding:'3px 7px',borderRadius:2,border:'1px solid rgba(248,113,113,.3)',color:'var(--danger)',background:'transparent',cursor:'pointer'}}>✕</button>
                      </div>
                    )}
                  </div>
                  <div style={{marginTop:10,fontSize:11,color:'var(--muted)'}}>
                    {events.filter(ev=>ev.category_id===c.id).length} evento(s)
                  </div>
                </div>
              ))}
            </div>
          </>
        )}

        {/* ══════ LOGS TAB ══════ */}
        {tab==='logs' && (
          <>
            <div style={{marginBottom:28,animation:'fadeDown .5s ease both'}}>
              <h1 style={{fontFamily:"'Bebas Neue',sans-serif",fontSize:'clamp(36px,7vw,56px)',lineHeight:1,letterSpacing:2,background:'linear-gradient(135deg,var(--white) 40%,var(--muted) 100%)',WebkitBackgroundClip:'text',WebkitTextFillColor:'transparent',backgroundClip:'text'}}>LOGS</h1>
              <p style={{marginTop:4,fontSize:12,letterSpacing:4,textTransform:'uppercase',color:'var(--muted)'}}>Histórico de alterações</p>
            </div>
            {!session ? (
              <div style={{textAlign:'center',padding:'60px 0',color:'var(--muted)'}}>
                <div style={{fontSize:36,marginBottom:12,opacity:.4}}>🔒</div>
                <div style={{fontSize:12,letterSpacing:3,textTransform:'uppercase'}}>Faça login para ver os logs</div>
              </div>
            ) : logs.length===0 ? (
              <div style={{textAlign:'center',padding:'60px 0',color:'var(--muted)'}}>
                <div style={{fontSize:12,letterSpacing:3,textTransform:'uppercase'}}>Nenhum log encontrado</div>
              </div>
            ) : logs.map(log=>{
              const actionColor = log.action==='INSERT'?'var(--green)':log.action==='UPDATE'?'var(--gold)':'var(--danger)'
              return (
                <div key={log.id} style={{padding:'14px 18px',borderRadius:6,border:'1px solid var(--border)',background:'var(--card)',marginBottom:8,display:'flex',alignItems:'flex-start',gap:14,animation:'fadeUp .3s ease both'}}>
                  <div style={{fontFamily:"'Space Mono',monospace",fontSize:9,letterSpacing:2,padding:'3px 8px',borderRadius:2,background:`${actionColor}15`,color:actionColor,border:`1px solid ${actionColor}30`,flexShrink:0,marginTop:2,textTransform:'uppercase'}}>{log.action}</div>
                  <div style={{flex:1,minWidth:0}}>
                    <div style={{fontSize:13,fontWeight:700,letterSpacing:1,textTransform:'uppercase',color:'var(--text)',marginBottom:3}}>
                      {(log.new_data||log.old_data)?.name||(log.new_data||log.old_data)?.title||log.record_id.slice(0,8)}
                    </div>
                    <div style={{fontFamily:"'Space Mono',monospace",fontSize:9,color:'var(--muted)',letterSpacing:1}}>{log.table_name} · {new Date(log.changed_at).toLocaleString('pt-BR')}</div>
                    {log.user && <div style={{fontSize:10,color:log.user.color,marginTop:3,letterSpacing:.5}}>{log.user.display_name}</div>}
                  </div>
                </div>
              )
            })}
          </>
        )}
      </div>

      {/* FAB */}
      {tab==='calendar' && (
        <button onClick={openNewEvent} style={{position:'fixed',bottom:28,right:24,zIndex:50,width:52,height:52,borderRadius:'50%',background:'linear-gradient(135deg,var(--julia),var(--douglas))',border:'none',color:'var(--white)',fontSize:24,cursor:'pointer',boxShadow:'0 4px 20px rgba(0,0,0,.5)',display:'flex',alignItems:'center',justifyContent:'center',transition:'transform .2s'}} onMouseOver={e=>(e.currentTarget.style.transform='scale(1.08)')} onMouseOut={e=>(e.currentTarget.style.transform='')}>＋</button>
      )}

      {/* ══════ MODAL: EVENT ══════ */}
      {modal==='event' && (
        <div onClick={e=>{if(e.target===e.currentTarget)setModal(null)}} style={{position:'fixed',inset:0,background:'rgba(0,0,0,.75)',backdropFilter:'blur(6px)',zIndex:200,display:'flex',alignItems:'flex-start',justifyContent:'center',padding:20,overflowY:'auto'}}>
          <div style={{background:'var(--surface)',border:'1px solid var(--border2)',borderRadius:10,width:'100%',maxWidth:560,margin:'auto',animation:'slideIn .25s ease both'}}>
            <div style={{padding:'22px 24px 18px',borderBottom:'1px solid var(--border)',display:'flex',alignItems:'center',justifyContent:'space-between'}}>
              <span style={{fontFamily:"'Bebas Neue',sans-serif",fontSize:26,letterSpacing:2,color:'var(--white)'}}>{editId?'EDITAR EVENTO':'NOVO EVENTO'}</span>
              <button onClick={()=>setModal(null)} style={{background:'none',border:'1px solid var(--border)',color:'var(--muted)',width:30,height:30,borderRadius:4,cursor:'pointer',fontSize:14}}>✕</button>
            </div>
            <div style={{padding:'24px',display:'grid',gridTemplateColumns:'1fr 1fr',gap:16}}>
              <FormField label="Nome *" full><input className="fi" value={formEvent.name} onChange={e=>setFormEvent(p=>({...p,name:e.target.value}))} placeholder="Nome do evento" style={fi}/></FormField>
              <FormField label="Data *"><input className="fi" type="date" value={formEvent.date} onChange={e=>setFormEvent(p=>({...p,date:e.target.value}))} style={fi}/></FormField>
              <FormField label="Horário"><input className="fi" type="time" value={formEvent.time} onChange={e=>setFormEvent(p=>({...p,time:e.target.value}))} style={fi}/></FormField>
              <FormField label="Quem participa *" full>
                <div style={{display:'flex',gap:8}}>
                  {[['julia','👟 Júlia'],['douglas','🔱 Douglas'],['both','❤️ Os dois']].map(([w,l])=>(
                    <button key={w} onClick={()=>setFormEvent(p=>({...p,who:w}))} style={{flex:1,padding:'10px 6px',borderRadius:4,border:`1px solid ${formEvent.who===w?(w==='julia'?'var(--julia)':w==='douglas'?'var(--douglas)':'var(--gold)'):'var(--border2)'}`,background:formEvent.who===w?(w==='julia'?'rgba(249,112,104,.12)':w==='douglas'?'rgba(56,189,248,.12)':'rgba(245,197,66,.08)'):'var(--bg)',color:formEvent.who===w?(w==='julia'?'var(--julia)':w==='douglas'?'var(--douglas)':'var(--gold)'):'var(--muted)',cursor:'pointer',fontFamily:"'Barlow Condensed',sans-serif",fontSize:13,fontWeight:700,letterSpacing:2,textTransform:'uppercase',textAlign:'center',transition:'all .2s'}}>{l}</button>
                  ))}
                </div>
              </FormField>
              <FormField label="Categoria *" full>
                <div style={{display:'flex',gap:7,flexWrap:'wrap'}}>
                  {categories.map(c=>(
                    <button key={c.id} onClick={()=>setFormEvent(p=>({...p,category_id:c.id}))} style={{padding:'7px 12px',borderRadius:20,border:`1px solid ${formEvent.category_id===c.id?c.color+'80':'var(--border2)'}`,background:formEvent.category_id===c.id?c.color+'20':'transparent',color:formEvent.category_id===c.id?c.color:'var(--muted)',cursor:'pointer',fontFamily:"'Space Mono',monospace",fontSize:9,letterSpacing:2,textTransform:'uppercase',transition:'all .2s'}}>{c.icon} {c.name}</button>
                  ))}
                </div>
              </FormField>
              <FormField label="Local"><input className="fi" value={formEvent.location} onChange={e=>setFormEvent(p=>({...p,location:e.target.value}))} placeholder="Rio de Janeiro" style={fi}/></FormField>
              <FormField label="Distância"><input className="fi" value={formEvent.distance} onChange={e=>setFormEvent(p=>({...p,distance:e.target.value}))} placeholder="5km, 21km..." style={fi}/></FormField>
              <FormField label="Meta / Objetivo" full><input className="fi" value={formEvent.goal} onChange={e=>setFormEvent(p=>({...p,goal:e.target.value}))} placeholder="Sub 25min..." style={fi}/></FormField>
              <FormField label="Notas" full><textarea value={formEvent.notes} onChange={e=>setFormEvent(p=>({...p,notes:e.target.value}))} placeholder="Logística, confirmações..." style={{...fi,minHeight:72,resize:'vertical',fontSize:14}}/></FormField>
              <FormField label="" full>
                <label style={{display:'flex',alignItems:'center',gap:8,cursor:'pointer',fontSize:13,color:'var(--muted2)'}}>
                  <input type="checkbox" checked={formEvent.highlight} onChange={e=>setFormEvent(p=>({...p,highlight:e.target.checked}))} style={{width:16,height:16,cursor:'pointer'}}/>
                  ⭐ Marcar como destaque
                </label>
              </FormField>
            </div>
            <div style={{padding:'0 24px 24px',display:'flex',gap:10}}>
              <button onClick={()=>setModal(null)} style={{padding:'14px 20px',background:'transparent',border:'1px solid var(--border2)',borderRadius:4,color:'var(--muted)',fontFamily:"'Bebas Neue',sans-serif",fontSize:20,letterSpacing:3,cursor:'pointer'}}>CANCELAR</button>
              <button onClick={saveEvent} disabled={saving} style={{flex:1,padding:14,background:'linear-gradient(135deg,rgba(249,112,104,.15),rgba(56,189,248,.15))',border:'1px solid var(--border2)',borderRadius:4,color:'var(--white)',fontFamily:"'Bebas Neue',sans-serif",fontSize:20,letterSpacing:4,cursor:'pointer',opacity:saving?.7:1}}>{saving?'SALVANDO...':'SALVAR'}</button>
            </div>
          </div>
        </div>
      )}

      {/* ══════ MODAL: VACATION ══════ */}
      {modal==='vacation' && (
        <div onClick={e=>{if(e.target===e.currentTarget)setModal(null)}} style={{position:'fixed',inset:0,background:'rgba(0,0,0,.75)',backdropFilter:'blur(6px)',zIndex:200,display:'flex',alignItems:'flex-start',justifyContent:'center',padding:20,overflowY:'auto'}}>
          <div style={{background:'var(--surface)',border:'1px solid var(--border2)',borderRadius:10,width:'100%',maxWidth:520,margin:'auto',animation:'slideIn .25s ease both'}}>
            <div style={{padding:'22px 24px 18px',borderBottom:'1px solid var(--border)',display:'flex',alignItems:'center',justifyContent:'space-between'}}>
              <span style={{fontFamily:"'Bebas Neue',sans-serif",fontSize:26,letterSpacing:2,color:'var(--white)'}}>{editId?'EDITAR FÉRIAS':'NOVAS FÉRIAS'}</span>
              <button onClick={()=>setModal(null)} style={{background:'none',border:'1px solid var(--border)',color:'var(--muted)',width:30,height:30,borderRadius:4,cursor:'pointer',fontSize:14}}>✕</button>
            </div>
            <div style={{padding:24,display:'grid',gridTemplateColumns:'1fr 1fr',gap:16}}>
              <FormField label="Título *" full><input value={formVacation.title} onChange={e=>setFormVacation(p=>({...p,title:e.target.value}))} placeholder="Férias de Verão" style={fi}/></FormField>
              <FormField label="Quem *" full>
                <div style={{display:'flex',gap:8}}>
                  {[['julia','👟 Júlia'],['douglas','🔱 Douglas'],['both','❤️ Os dois']].map(([w,l])=>(
                    <button key={w} onClick={()=>setFormVacation(p=>({...p,who:w}))} style={{flex:1,padding:'10px 6px',borderRadius:4,border:`1px solid ${formVacation.who===w?'var(--purple)':'var(--border2)'}`,background:formVacation.who===w?'rgba(192,132,252,.12)':'var(--bg)',color:formVacation.who===w?'var(--purple)':'var(--muted)',cursor:'pointer',fontFamily:"'Barlow Condensed',sans-serif",fontSize:13,fontWeight:700,letterSpacing:2,textTransform:'uppercase',textAlign:'center',transition:'all .2s'}}>{l}</button>
                  ))}
                </div>
              </FormField>
              <FormField label="Início *"><input type="date" value={formVacation.start_date} onChange={e=>setFormVacation(p=>({...p,start_date:e.target.value}))} style={fi}/></FormField>
              <FormField label="Fim *"><input type="date" value={formVacation.end_date} onChange={e=>setFormVacation(p=>({...p,end_date:e.target.value}))} style={fi}/></FormField>
              <FormField label="Destino"><input value={formVacation.destination} onChange={e=>setFormVacation(p=>({...p,destination:e.target.value}))} placeholder="Florianópolis, SC" style={fi}/></FormField>
              <FormField label="Cor">
                <div style={{display:'flex',gap:8,alignItems:'center'}}>
                  <input type="color" value={formVacation.color} onChange={e=>setFormVacation(p=>({...p,color:e.target.value}))} style={{width:40,height:36,borderRadius:4,border:'1px solid var(--border2)',background:'var(--bg)',cursor:'pointer',padding:2}}/>
                  <span style={{fontFamily:"'Space Mono',monospace",fontSize:10,color:'var(--muted)'}}>{formVacation.color}</span>
                </div>
              </FormField>
              <FormField label="Notas" full><textarea value={formVacation.notes} onChange={e=>setFormVacation(p=>({...p,notes:e.target.value}))} placeholder="Voo, hotel, planos..." style={{...fi,minHeight:68,resize:'vertical',fontSize:14}}/></FormField>
            </div>
            <div style={{padding:'0 24px 24px',display:'flex',gap:10}}>
              <button onClick={()=>setModal(null)} style={{padding:'14px 20px',background:'transparent',border:'1px solid var(--border2)',borderRadius:4,color:'var(--muted)',fontFamily:"'Bebas Neue',sans-serif",fontSize:20,letterSpacing:3,cursor:'pointer'}}>CANCELAR</button>
              <button onClick={saveVacation} disabled={saving} style={{flex:1,padding:14,background:'linear-gradient(135deg,rgba(192,132,252,.15),rgba(56,189,248,.15))',border:'1px solid var(--border2)',borderRadius:4,color:'var(--white)',fontFamily:"'Bebas Neue',sans-serif",fontSize:20,letterSpacing:4,cursor:'pointer',opacity:saving?.7:1}}>{saving?'SALVANDO...':'SALVAR'}</button>
            </div>
          </div>
        </div>
      )}

      {/* ══════ MODAL: CATEGORY ══════ */}
      {modal==='category' && (
        <div onClick={e=>{if(e.target===e.currentTarget)setModal(null)}} style={{position:'fixed',inset:0,background:'rgba(0,0,0,.75)',backdropFilter:'blur(6px)',zIndex:200,display:'flex',alignItems:'center',justifyContent:'center',padding:20}}>
          <div style={{background:'var(--surface)',border:'1px solid var(--border2)',borderRadius:10,width:'100%',maxWidth:420,animation:'slideIn .25s ease both'}}>
            <div style={{padding:'22px 24px 18px',borderBottom:'1px solid var(--border)',display:'flex',alignItems:'center',justifyContent:'space-between'}}>
              <span style={{fontFamily:"'Bebas Neue',sans-serif",fontSize:26,letterSpacing:2,color:'var(--white)'}}>{editId?'EDITAR CATEGORIA':'NOVA CATEGORIA'}</span>
              <button onClick={()=>setModal(null)} style={{background:'none',border:'1px solid var(--border)',color:'var(--muted)',width:30,height:30,borderRadius:4,cursor:'pointer',fontSize:14}}>✕</button>
            </div>
            <div style={{padding:24,display:'flex',flexDirection:'column',gap:16}}>
              <FormField label="Nome *" full><input value={formCategory.name} onChange={e=>setFormCategory(p=>({...p,name:e.target.value}))} placeholder="ex: Viagem" style={fi}/></FormField>
              <FormField label="Slug * (sem espaços)" full><input value={formCategory.slug} onChange={e=>setFormCategory(p=>({...p,slug:e.target.value.toLowerCase().replace(/\s/g,'-')}))} placeholder="ex: viagem" style={fi}/></FormField>
              <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:16}}>
                <FormField label="Ícone (emoji)"><input value={formCategory.icon} onChange={e=>setFormCategory(p=>({...p,icon:e.target.value}))} placeholder="🏖️" style={{...fi,fontSize:20,textAlign:'center'}}/></FormField>
                <FormField label="Cor">
                  <div style={{display:'flex',gap:8,alignItems:'center'}}>
                    <input type="color" value={formCategory.color} onChange={e=>setFormCategory(p=>({...p,color:e.target.value}))} style={{width:40,height:36,borderRadius:4,border:'1px solid var(--border2)',background:'var(--bg)',cursor:'pointer',padding:2}}/>
                    <span style={{fontFamily:"'Space Mono',monospace",fontSize:10,color:'var(--muted)'}}>{formCategory.color}</span>
                  </div>
                </FormField>
              </div>
            </div>
            <div style={{padding:'0 24px 24px',display:'flex',gap:10}}>
              <button onClick={()=>setModal(null)} style={{padding:'14px 20px',background:'transparent',border:'1px solid var(--border2)',borderRadius:4,color:'var(--muted)',fontFamily:"'Bebas Neue',sans-serif",fontSize:20,letterSpacing:3,cursor:'pointer'}}>CANCELAR</button>
              <button onClick={saveCategory} disabled={saving} style={{flex:1,padding:14,background:'linear-gradient(135deg,rgba(74,222,128,.15),rgba(56,189,248,.15))',border:'1px solid var(--border2)',borderRadius:4,color:'var(--white)',fontFamily:"'Bebas Neue',sans-serif",fontSize:20,letterSpacing:4,cursor:'pointer'}}>{saving?'SALVANDO...':'SALVAR'}</button>
            </div>
          </div>
        </div>
      )}

      {/* ══════ MODAL: LOGIN ══════ */}
      {modal==='login' && (
        <div onClick={e=>{if(e.target===e.currentTarget)setModal(null)}} style={{position:'fixed',inset:0,background:'rgba(0,0,0,.8)',backdropFilter:'blur(8px)',zIndex:200,display:'flex',alignItems:'center',justifyContent:'center',padding:20}}>
          <div style={{background:'var(--surface)',border:'1px solid var(--border2)',borderRadius:10,width:'100%',maxWidth:360,animation:'slideIn .25s ease both'}}>
            <div style={{padding:'28px 28px 0',textAlign:'center'}}>
              <div style={{fontSize:40,marginBottom:12}}>🔒</div>
              <div style={{fontFamily:"'Bebas Neue',sans-serif",fontSize:32,letterSpacing:3,color:'var(--white)'}}>LOGIN</div>
              <p style={{fontSize:12,letterSpacing:3,color:'var(--muted)',textTransform:'uppercase',marginTop:4}}>Race Calendar 2026</p>
            </div>
            <div style={{padding:28,display:'flex',flexDirection:'column',gap:14}}>
              <FormField label="Usuário">
                <input value={loginForm.username} onChange={e=>setLoginForm(p=>({...p,username:e.target.value}))} placeholder="douglas ou julia" style={fi} onKeyDown={e=>e.key==='Enter'&&doLogin()}/>
              </FormField>
              <FormField label="Senha">
                <input type="password" value={loginForm.password} onChange={e=>setLoginForm(p=>({...p,password:e.target.value}))} placeholder="••••••••" style={fi} onKeyDown={e=>e.key==='Enter'&&doLogin()}/>
              </FormField>
              {loginErr && <div style={{fontFamily:"'Space Mono',monospace",fontSize:10,color:'var(--danger)',letterSpacing:2,textAlign:'center'}}>{loginErr}</div>}
              <button onClick={doLogin} style={{width:'100%',padding:14,background:'linear-gradient(135deg,rgba(249,112,104,.2),rgba(56,189,248,.2))',border:'1px solid var(--border2)',borderRadius:4,color:'var(--white)',fontFamily:"'Bebas Neue',sans-serif",fontSize:22,letterSpacing:4,cursor:'pointer',marginTop:4}}>ENTRAR</button>
              <button onClick={()=>setModal(null)} style={{background:'none',border:'none',color:'var(--muted)',fontSize:12,letterSpacing:2,cursor:'pointer',fontFamily:"'Space Mono',monospace",textTransform:'uppercase'}}>cancelar</button>
            </div>
          </div>
        </div>
      )}

      {/* ══════ MODAL: CONFIRM DELETE ══════ */}
      {modal==='confirm' && deleteTarget && (
        <div onClick={e=>{if(e.target===e.currentTarget){setModal(null);setDeleteTarget(null)}}} style={{position:'fixed',inset:0,background:'rgba(0,0,0,.75)',backdropFilter:'blur(6px)',zIndex:200,display:'flex',alignItems:'center',justifyContent:'center',padding:20}}>
          <div style={{background:'var(--surface)',border:'1px solid rgba(248,113,113,.3)',borderRadius:10,width:'100%',maxWidth:380,animation:'slideIn .25s ease both'}}>
            <div style={{padding:'22px 24px 18px',borderBottom:'1px solid var(--border)',display:'flex',alignItems:'center',justifyContent:'space-between'}}>
              <span style={{fontFamily:"'Bebas Neue',sans-serif",fontSize:24,letterSpacing:2,color:'var(--danger)'}}>REMOVER</span>
              <button onClick={()=>{setModal(null);setDeleteTarget(null)}} style={{background:'none',border:'1px solid var(--border)',color:'var(--muted)',width:30,height:30,borderRadius:4,cursor:'pointer',fontSize:14}}>✕</button>
            </div>
            <div style={{padding:'24px'}}>
              <p style={{fontSize:14,color:'var(--muted2)',letterSpacing:.5,lineHeight:1.5}}>Tem certeza que quer remover?</p>
              <div style={{fontFamily:"'Bebas Neue',sans-serif",fontSize:22,color:'var(--white)',letterSpacing:1,marginTop:8}}>{deleteTarget.name}</div>
            </div>
            <div style={{padding:'0 24px 24px',display:'flex',gap:10}}>
              <button onClick={()=>{setModal(null);setDeleteTarget(null)}} style={{flex:1,padding:'14px',background:'transparent',border:'1px solid var(--border2)',borderRadius:4,color:'var(--muted)',fontFamily:"'Bebas Neue',sans-serif",fontSize:20,letterSpacing:3,cursor:'pointer'}}>CANCELAR</button>
              <button onClick={confirmDelete} style={{flex:1,padding:14,background:'rgba(248,113,113,.1)',border:'1px solid rgba(248,113,113,.3)',borderRadius:4,color:'var(--danger)',fontFamily:"'Bebas Neue',sans-serif",fontSize:20,letterSpacing:3,cursor:'pointer'}}>REMOVER</button>
            </div>
          </div>
        </div>
      )}

      {/* TOAST */}
      {toast && (
        <div style={{position:'fixed',bottom:32,left:'50%',transform:'translateX(-50%)',background:'var(--card)',border:`1px solid ${toast.err?'var(--danger)':'var(--green)'}`,color:toast.err?'var(--danger)':'var(--green)',fontFamily:"'Space Mono',monospace",fontSize:10,letterSpacing:2,padding:'11px 22px',borderRadius:4,zIndex:999,textTransform:'uppercase',whiteSpace:'nowrap',animation:'fadeUp .3s ease both'}}>
          {toast.msg}
        </div>
      )}

      <style>{`
        .ev-card:hover .card-actions { opacity: 1 !important; pointer-events: auto !important; }
        .ev-card:hover { transform: translateX(3px); }
        input[type=date]::-webkit-calendar-picker-indicator { filter: invert(0.5); cursor: pointer; }
        input[type=time]::-webkit-calendar-picker-indicator { filter: invert(0.5); cursor: pointer; }
      `}</style>
    </>
  )
}

// Helper components
function FormField({ label, children, full }: { label: string; children: React.ReactNode; full?: boolean }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 7, gridColumn: full ? '1 / -1' : undefined }}>
      {label && <label style={{ fontFamily: "'Space Mono',monospace", fontSize: 9, letterSpacing: 3, color: 'var(--muted)', textTransform: 'uppercase' }}>{label}</label>}
      {children}
    </div>
  )
}

const fi: React.CSSProperties = {
  background: 'var(--bg)',
  border: '1px solid var(--border2)',
  borderRadius: 4,
  color: 'var(--text)',
  fontFamily: "'Barlow Condensed', sans-serif",
  fontSize: 15,
  padding: '10px 13px',
  outline: 'none',
  width: '100%',
}
