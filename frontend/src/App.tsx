import { Component, Suspense, lazy, useEffect, useState } from 'react'
import type { ReactNode } from 'react'
import { BrowserRouter, Link, Navigate, NavLink, Outlet, Route, Routes, useLocation, useNavigate, useOutletContext, useParams } from 'react-router-dom'
import { QueryClient, QueryClientProvider, useQuery } from '@tanstack/react-query'
import { Activity, ArrowDownToLine, ArrowLeft, ArrowRight, ArrowUpRight, Bell, CalendarDays, Check, CheckCheck, ChevronDown, ChevronRight, CircleHelp, Clock3, Copy, CreditCard, FileCheck2, FileImage, FileText, HeartHandshake, Images, Info, LifeBuoy, LockKeyhole, LogOut, MapPin, Menu, MoreHorizontal, PackageCheck, Plane, Plus, Search, Send, ShieldCheck, Sparkles, UserRound, WalletCards, X } from 'lucide-react'
import { dateRange, daysLeft, inr, pluralize, relativeTime, shortDate } from './lib/format'
import { journeyProgress, passportValidAtReturn, selectNextAction, tripPhase } from './lib/journey'
import { children as mockChildren, dashboard as mockDashboard, documents, faq, gallery, installments, notifications, trip as mockTrip } from './mocks/seed'
import { getDashboard, getStudents, getTrip } from './lib/api'
import type { DashboardData, StudentSummary } from './lib/api'
import { AuthProvider, useAuth } from './auth/AuthContext'
import { portalRequest } from './auth/catalyst'
import { ProtectedPortal } from './auth/ProtectedPortal'
import { authLog } from './auth/diagnostics'
import './design/tokens.css'
import './App.css'
import './design/accessibility.css'

const queryClient = new QueryClient({ defaultOptions: { queries: { staleTime: 60_000, retry: 1 } } })
const PageViews = lazy(() => import('./features/Pages'))
const AdminApp = lazy(() => import('./admin/AdminApp'))
const GuideApp = lazy(() => import('./guide/GuideApp'))
const navItems = [
  { label: 'Dashboard', icon: Activity, to: 'dashboard' }, { label: 'Payments', icon: WalletCards, to: 'payments' },
  { label: 'Documents', icon: FileCheck2, to: 'documents' }, { label: 'The Trip', icon: Plane, to: 'trip' },
  { label: 'Gallery', icon: Images, to: 'gallery' }, { label: 'Help', icon: CircleHelp, to: 'help' },
]
type ShellContext = { studentId: string; student: StudentSummary; students: StudentSummary[]; trip: typeof mockTrip; base: string }
const titleFor = (path: string) => navItems.find(item => path.toLowerCase().includes(item.to))?.label ?? (path.includes('notifications') ? 'Notifications' : path.includes('profile') ? 'Profile' : 'Dashboard')
function Shell() {
  const { logout, profile } = useAuth()
  const params = useParams()
  const studentsQuery=useQuery({queryKey:['parent-students'],queryFn:getStudents})
  const students:StudentSummary[]=studentsQuery.data ?? (import.meta.env.VITE_USE_MOCK==='true'?mockChildren:[])
  const [activeChildId,setActiveChildId]=useState(()=>localStorage.getItem('mtb-active-student')||mockChildren[0].id)
  const studentId = params.studentId ?? activeChildId
  useEffect(()=>{if(params.studentId){setActiveChildId(params.studentId);localStorage.setItem('mtb-active-student',params.studentId)}},[params.studentId])
  const currentStudent = students.find(child => child.id === studentId) ?? students[0] ?? mockChildren[0]
  const tripQuery=useQuery({queryKey:['trip-summary',currentStudent.id],queryFn:()=>getTrip(currentStudent.id),enabled:students.length>0})
  const currentTrip=tripQuery.data ?? (import.meta.env.VITE_USE_MOCK==='true'?mockTrip:{title:'',tourId:'',destination:'',startDate:'',endDate:'',school:''})
  const location = useLocation()
  const navigate = useNavigate()
  const [bellOpen, setBellOpen] = useState(false)
  const [userOpen, setUserOpen] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)
  const [unread,setUnread]=useState(()=>Number(localStorage.getItem('mtb-unread-count')??notifications.filter(item=>item.unread).length))
  const base = `/app/student/${currentStudent.id}`
  const childContext: ShellContext = { studentId: currentStudent.id, student: currentStudent, students, trip: currentTrip, base }
  const currentSection = titleFor(location.pathname)
  useEffect(() => { document.title = `${currentSection} · MyTravelBox Parent Portal` }, [currentSection])
  const sectionPath = (to: string) => to === 'gallery' || to === 'help' ? `/app/${to}` : `${base}/${to === 'dashboard' ? '' : to}`
  const changeChild = (id: string) => {
    setActiveChildId(id)
    localStorage.setItem('mtb-active-student',id)
    const otherBase = `/app/student/${id}`
    if (location.pathname.includes('/student/')) {
      const suffix = location.pathname.split('/').slice(4).join('/')
      navigate(suffix ? `${otherBase}/${suffix}` : otherBase)
    }
  }
  useEffect(()=>{const refresh=()=>setUnread(Number(localStorage.getItem('mtb-unread-count')??0));window.addEventListener('mtb:notifications',refresh);return()=>window.removeEventListener('mtb:notifications',refresh)},[])
  if(studentsQuery.isLoading)return <PageSkeleton/>
  if(studentsQuery.isError)return <main className="page-wrap"><ErrorState retry={()=>void studentsQuery.refetch()}/></main>
  if(!students.length)return <main className="page-wrap"><div className="state-card"><h2>No linked travellers yet</h2><p>Your MyTravelBox team needs to link a traveller to this parent account.</p></div></main>
  if(params.studentId&&!students.some(child=>child.id===params.studentId))return <Navigate to={`/app/student/${students[0].id}`} replace/>
  return <div className="app-shell">
    <header className="topbar">
      <Link to={base} className="brand" aria-label="My TravelBox Parent Portal home"><span className="brand-mark">MTB</span><span className="brand-copy"><strong>My <em>Travel</em><i>Box</i><small>.in</small></strong><small>Parent Portal</small></span></Link>
      <nav className="desktop-nav" aria-label="Main navigation">{navItems.map(item => { const Icon = item.icon; const active = currentSection === item.label; return <Link key={item.to} to={sectionPath(item.to)} className={`nav-link ${active ? 'active' : ''}`} aria-current={active ? 'page' : undefined}><Icon size={17}/><span>{item.label}</span></Link> })}</nav>
      <div className="top-actions">
        <div className="menu-anchor"><button className={`icon-button notification-trigger ${bellOpen ? 'pressed' : ''}`} aria-label={`${unread} unread notifications`} onClick={() => { setBellOpen(!bellOpen); setUserOpen(false) }}><Bell size={19}/>{unread > 0 && <span className="count-dot">{unread}</span>}</button>{bellOpen && <div className="popover notification-pop"><div className="popover-top"><div><b>Notifications</b><span>{unread} unread</span></div><Link to="/app/notifications" onClick={() => setBellOpen(false)}>View all</Link></div>{notifications.slice(0, 3).map(item => <div className="notice-preview" key={item.id}><span className={`mini-icon ${item.type}`}><Info size={15}/></span><div><b>{item.title}</b><small>{item.time}</small></div>{item.unread && <i/>}</div>)}</div>}</div>
        <div className="menu-anchor"><button className="user-menu" onClick={() => { setUserOpen(!userOpen); setBellOpen(false) }}><span className="avatar avatar-small">PS</span><span className="user-menu-name">Parent</span><ChevronDown size={14}/></button>{userOpen && <div className="popover user-pop"><div className="user-pop-intro"><span className="avatar">PS</span><div><b>{profile?.full_name || 'Parent'}</b><small>Parent account</small></div></div><button onClick={() => { navigate('/app/profile'); setUserOpen(false) }}><UserRound size={16}/>Profile & settings</button><button onClick={() => { navigate('/app/help'); setUserOpen(false) }}><LifeBuoy size={16}/>Help & support</button><button onClick={() => { setUserOpen(false); void logout() }}><LogOut size={16}/>Log out</button></div>}</div>
        <button className="mobile-menu icon-button" aria-label="Open navigation" onClick={() => setMobileOpen(!mobileOpen)}>{mobileOpen ? <X size={20}/> : <Menu size={20}/>}</button>
      </div>
    </header>
    {mobileOpen && <div className="mobile-drawer">{navItems.map(item => { const Icon = item.icon; return <Link key={item.to} to={sectionPath(item.to)} onClick={() => setMobileOpen(false)}><Icon size={18}/>{item.label}<ChevronRight size={16}/></Link> })}<Link to="/app/notifications" onClick={() => setMobileOpen(false)}><Bell size={18}/>Notifications<ChevronRight size={16}/></Link><Link to="/app/profile" onClick={() => setMobileOpen(false)}><UserRound size={18}/>Profile<ChevronRight size={16}/></Link></div>}
    <div className="context-bar"><div className="context-inner"><div className="context-switcher" aria-label="Switch child">{students.map((child,index) => <button key={child.id} title={`${child.name} · ${child.tripTitle || currentTrip.title}`} onClick={() => changeChild(child.id)} className={child.id === currentStudent.id ? 'selected' : ''}><span className={`child-avatar child-avatar-${index+1}`}>{child.initials}</span><span>{child.name.split(' ')[0]}</span></button>)}</div><div className="context-trip"><span className="context-trip-title">{currentTrip.title}</span><span className="context-divider"/><span className="tour-id">{currentTrip.tourId}</span><button className="copy-icon" aria-label="Copy tour ID" onClick={() => void navigator.clipboard?.writeText(currentTrip.tourId)}><Copy size={13}/></button></div><div className="context-status"><span className="status-dot"/>{tripPhase(currentTrip.startDate, currentTrip.endDate) === 'completed' ? 'Trip complete' : 'Trip updates'}</div></div></div>
    <div className="shell-content"><Suspense fallback={<PageSkeleton/>}><Outlet context={childContext}/></Suspense></div>
    <footer className="footer"><span>© 2026 MyTravelBox <span className="footer-dash">—</span> Surprising You Everyday</span><div><Link to="/app/help">Help</Link><a href="#privacy">Privacy</a><a href="#terms">Terms</a><Link to="/app/profile">Account</Link></div></footer>
    <nav className="bottom-nav" aria-label="Mobile navigation">{[{...navItems[0], label:'Home'},navItems[1],{...navItems[2],label:'Docs'},navItems[3],{label:'More',icon:MoreHorizontal,to:'more'}].map(item => { const Icon = item.icon; const active = item.to === 'more' ? ['Gallery','Help','Profile','Notifications'].includes(currentSection) : currentSection === (item.to === 'dashboard' ? 'Dashboard' : item.label === 'Docs' ? 'Documents' : item.label); return <Link key={item.to} to={item.to === 'more' ? '/app/notifications' : sectionPath(item.to)} className={active ? 'active' : ''}><Icon size={20}/><span>{item.label}</span></Link> })}</nav>
  </div>
}
function PageSkeleton() { return <div className="page-wrap skeleton-page"><div className="skeleton-line wide"/><div className="skeleton-line medium"/><div className="skeleton-grid"><div/><div/><div/></div><div className="skeleton-card"/><div className="skeleton-card"/></div> }
function DashboardPage() {
  const { studentId, student } = useOutletContext<ShellContext>()
  const { profile } = useAuth()
  const query = useQuery({ queryKey: ['dashboard', studentId], queryFn: () => getDashboard(studentId) })
  useEffect(()=>{const refresh=()=>void query.refetch();window.addEventListener('mtb:guide-updates',refresh);window.addEventListener('storage',refresh);return()=>{window.removeEventListener('mtb:guide-updates',refresh);window.removeEventListener('storage',refresh)}},[query.refetch])
  if (query.isLoading) return <PageSkeleton/>
  const data = query.data
  if (query.isError || !data) return <div className="page-wrap"><ErrorState retry={() => void query.refetch()}/></div>
  const phase=tripPhase(data.trip.startDate,data.trip.endDate)
  const completed=phase==='completed'
  const inProgress=phase==='in progress'
  return <main className="page-wrap dashboard-page"><PageHeading eyebrow="YOUR FAMILY TRAVEL HUB" title={`Welcome back, ${profile?.full_name?.split(' ')[0] || 'Parent'}`} subtitle={`Here’s ${student.name.split(' ')[0]}’s travel journey at a glance.`} action={<button className="button button-secondary" onClick={() => window.print()}><ArrowDownToLine size={16}/>Download summary</button>}/>
    <div className="dashboard-grid"><div className="dashboard-primary">
      {inProgress&&(data.liveUpdate?<LiveTrip data={data}/>:<LiveNoUpdate student={student}/>)}
      {completed?<TripRecap data={data}/>:<><TripHero data={data} student={student}/><ProgressSummary data={data}/><Journey data={data}/></>}
    </div><aside className="dashboard-aside">{completed?(data.balance.remaining>0&&<OutstandingBalance data={data}/>):<><NextActionCard data={data}/><BalanceCard data={data}/><CountdownCard data={data}/></>}<div className="support-mini"><span className="support-icon"><HeartHandshake size={20}/></span><div><b>We’re here to help</b><p>Our travel team is one message away.</p><Link to="/app/help">Visit Help Centre <ArrowUpRight size={13}/></Link></div></div></aside></div>
  </main>
}
function PageHeading({ eyebrow, title, subtitle, action }: { eyebrow?: string; title: string; subtitle?: string; action?: ReactNode }) { return <div className="page-heading"><div>{eyebrow && <div className="page-eyebrow">{eyebrow}</div>}<h1>{title}</h1>{subtitle && <p>{subtitle}</p>}</div>{action && <div className="heading-action">{action}</div>}</div> }
function LiveTrip({ data }: { data: DashboardData }) { const update = data.liveUpdate!; const [now,setNow]=useState(new Date()); useEffect(()=>{const timer=window.setInterval(()=>setNow(new Date()),60_000);return()=>window.clearInterval(timer)},[]); return <section className="live-trip"><div className="live-trip-map"><span className="map-grid"/><span className="map-route"/><span className="map-pin"><MapPin size={17}/></span><span className="map-label">TOKYO</span></div><div className="live-trip-main"><div className="live-trip-top"><span className="live-label"><i/>Live trip</span><span>Updated {relativeTime(update.updatedAt,now)}</span></div><div className="live-caption">{data.student.name.split(' ')[0]}’s trip · current location</div><h2>{update.location}</h2><p>{update.city}, {update.country}</p>{update.note&&<p className="live-trip-note">{update.note}</p>}<Link to={`/app/student/${data.student.id}/trip`} className="light-link">View trip updates <ArrowUpRight size={15}/></Link></div></section> }
function LiveNoUpdate({student}:{student:ShellContext['student']}){return <section className="live-trip live-trip-empty"><div className="live-trip-main"><div className="live-trip-top"><span className="live-label"><i/>Live trip</span></div><h2>No update yet today</h2><p>{student.name.split(' ')[0]}’s guide will post here during the trip.</p></div></section>}
function TripRecap({data}:{data:DashboardData}){return <section className="surface-card trip-recap"><div><span className="section-label">Trip recap</span><h2>{data.trip.title}</h2><p>{dateRange(data.trip.startDate,data.trip.endDate)} · {data.trip.destination}</p><p>{data.student.name.split(' ')[0]}’s trip has ended. Browse photos and trip updates.</p><Link className="button button-primary" to="/app/gallery">View trip gallery <ArrowUpRight size={15}/></Link></div><div className="trip-recap-photos">{gallery.slice(0,3).map(photo=><img key={photo.id} src={photo.image} alt={photo.caption}/>)}</div></section>}
function OutstandingBalance({data}:{data:DashboardData}){return <section className="surface-card outstanding-balance"><span>Outstanding balance</span><b>{inr(data.balance.remaining)}</b><Link className="button button-primary" to={`/app/student/${data.student.id}/payments`}>Pay balance <ArrowRight size={15}/></Link></section>}
function TripHero({ data, student }: { data: DashboardData; student: ShellContext['student'] }) { const phase = tripPhase(data.trip.startDate,data.trip.endDate); return <section className="trip-hero"><div className="hero-photo"/><div className="hero-scrim"/><div className="hero-top"><span className="hero-tour"><span className="gold-star">✦</span> {data.trip.tourId}</span><span className={`trip-state ${phase}`}>{phase === 'in progress' ? <><span className="status-dot"/>In progress</> : <><CalendarDays size={14}/>{pluralize(daysLeft(data.trip.startDate),'day')} left</>}</span></div><div className="hero-bottom"><div><div className="hero-kicker">{data.trip.title}</div><h2>{data.trip.title}</h2><p>{dateRange(data.trip.startDate,data.trip.endDate)} <span>·</span> {data.trip.school}</p><div className="traveller"><span className="traveller-avatar">{student.initials}</span><span><small>Traveller</small><b>{student.name} <em>{student.className}</em></b></span></div></div><Link className="button hero-button" to={`/app/student/${student.id}/trip`}>Trip details <ArrowUpRight size={16}/></Link></div></section> }
function ProgressSummary({ data }: { data: DashboardData }) { const progress = journeyProgress(data.steps); return <section className="surface-card progress-summary"><div className="progress-copy"><div className="section-label">Journey progress</div><h2>{data.student.name.split(' ')[0]}’s progress <span className="progress-fraction">{progress.done}<i>/</i>{progress.total}</span></h2><p>{progress.done === progress.total ? 'Everything is ready for departure.' : 'A few important steps are ready for you.'}</p></div><div className="progress-visual"><div className="progress-track"><span style={{width:`${progress.percent}%`}}/></div><div className="progress-meta"><span>{progress.done} of {progress.total} steps complete</span><b>{progress.percent}%</b></div></div></section> }
function Journey({ data }: { data: DashboardData }) { const [expanded,setExpanded] = useState<string|null>('Payments'); const statuses: Record<string,string> = { 'Completed':'complete','Action required':'action','Re-upload required':'danger','In review':'review','Locked':'locked' }; return <section className="surface-card journey-card"><div className="section-title-row"><div><div className="section-label">THE JOURNEY</div><h2>Every step, made clear</h2></div><button className="quiet-link" onClick={()=>setExpanded(expanded ? null : data.steps[0]?.name ?? null)}> {expanded ? 'Collapse all' : 'Expand steps'} <ChevronDown size={14}/></button></div><div className="journey-list">{data.steps.map((step,index)=>{const status = step.status as string; const completed=status==='Completed'; const locked=status==='Locked'; return <div className={`journey-step ${statuses[status] ?? 'locked'}`} key={step.name}><div className="journey-marker">{completed ? <Check size={15}/> : locked ? <LockKeyhole size={12}/> : <span/>}</div><div className="journey-step-body"><button className="journey-toggle" onClick={()=>setExpanded(expanded===step.name?null:step.name)} aria-expanded={expanded===step.name}><span className="journey-title"><b>{step.name}</b><StatusBadge label={status}/></span><ChevronDown size={16} className={expanded===step.name?'rotate':''}/></button>{expanded===step.name && <div className="journey-details"><p>{step.description}</p>{status==='Action required' && <Link to={`/app/student/${data.student.id}/payments`} className="inline-action">Review payment <ArrowRight size={14}/></Link>}{status==='Re-upload required' && <Link to={`/app/student/${data.student.id}/documents`} className="inline-action danger-text">Fix document <ArrowRight size={14}/></Link>}{locked && <small><LockKeyhole size={12}/> Complete the previous step to unlock.</small>}</div>}</div></div>})}</div></section> }
function StatusBadge({ label }: { label: string }) { const tone = label.toLowerCase().includes('approved') || label.toLowerCase().includes('paid') || label.toLowerCase().includes('complete') ? 'success' : label.toLowerCase().includes('reject') || label.toLowerCase().includes('overdue') ? 'danger' : label.toLowerCase().includes('missing') || label.toLowerCase().includes('required') || label.toLowerCase().includes('due') ? 'warning' : label.toLowerCase().includes('review') ? 'info' : 'muted'; return <span className={`status-badge ${tone}`}><i/>{label}</span> }
function NextActionCard({ data }: { data: DashboardData }) { const [done,setDone]=useState(false); const action=selectNextAction(data.actions); return <section className={`next-action ${action.kind==='none'?'all-set':''}`}><div className="next-action-label"><Sparkles size={15}/>{action.kind==='none'?'ALL SET':'YOUR NEXT STEP'}</div><h2>{done?'Request received':action.title}</h2><p>{done?'We’ll take you to the secure checkout shortly.':action.detail}</p>{action.amount !== undefined && action.amount > 0 && <div className="next-amount">{inr(action.amount)}<small> installment</small></div>}<button onClick={()=>setDone(true)} className="next-action-button">{action.kind==='none'?'View trip details':action.kind.includes('payment')?'Pay installment':'Review and continue'}<ArrowRight size={16}/></button><div className="action-trust"><ShieldCheck size={14}/> Securely managed by MyTravelBox</div></section> }
function BalanceCard({ data }: { data: DashboardData }) { const percent=Math.min(100,Math.round(data.balance.paid/data.balance.total*100)); return <section className="surface-card balance-card"><div className="card-heading"><span className="section-label">PAYMENT OVERVIEW</span><span className="wallet-icon"><WalletCards size={18}/></span></div><div className="balance-number">{inr(data.balance.remaining)}</div><div className="balance-caption">Remaining balance</div><div className="balance-progress"><span style={{width:`${percent}%`}}/></div><div className="balance-totals"><span>{inr(data.balance.paid)} paid</span><span>{inr(data.balance.total)} total</span></div><div className="balance-next"><span>Next installment</span><Link to={`/app/student/${data.student.id}/payments`}>View schedule <ArrowRight size={13}/></Link></div></section> }
function CountdownCard({ data }: { data: DashboardData }) { const phase=tripPhase(data.trip.startDate,data.trip.endDate); const days=daysLeft(data.trip.startDate); const progress=phase==='completed'?100:phase==='in progress'?60:Math.min(100,Math.round((1-days/365)*100)); const circumference=2*Math.PI*27; return <section className="surface-card countdown-card"><div className="countdown-copy"><span className="section-label">DEPARTURE COUNTDOWN</span><h3>{phase==='completed'?'Journey complete':phase==='in progress'?'On your way':`${pluralize(days,'day')} to go`}</h3><p>{phase==='completed'?'Aarav returned on 20 Oct 2026':`Departs ${shortDate(data.trip.startDate)} · ${data.trip.destination.split(',')[0]}`}</p></div><div className="countdown-ring"><svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="27"/><circle className="ring-value" cx="32" cy="32" r="27" style={{strokeDasharray:circumference,strokeDashoffset:circumference*(1-progress/100)}}/></svg><Plane size={19}/></div></section> }
function ErrorState({ retry }: { retry:()=>void }) { return <div className="state-card error-state"><span className="state-icon"><Activity size={21}/></span><h2>We couldn’t load this just now</h2><p>Your information is safe. Check your connection and try again.</p><button className="button button-primary" onClick={retry}>Try again <ArrowRight size={15}/></button></div> }
function PasswordSetup() {
  const navigate = useNavigate()
  const [password, setPassword] = useState('')
  const [confirmation, setConfirmation] = useState('')
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const token = new URLSearchParams(window.location.search).get('token') || ''
  const submit = async (event: React.FormEvent) => {
    event.preventDefault(); setMessage('')
    if (!token) { setMessage('This setup link has no token. Ask your administrator for a new link.'); return }
    if (password !== confirmation) { setMessage('The passwords do not match.'); return }
    setBusy(true)
    try { const result = await portalRequest<{message:string}>('/auth/set-password', { method: 'POST', body: JSON.stringify({ token, password }) }); setMessage(result.message); window.setTimeout(() => navigate('/login', { replace: true }), 1200) }
    catch (reason) { setMessage(reason instanceof Error ? reason.message : 'Password could not be saved. Ask your administrator for help.') }
    finally { setBusy(false) }
  }
  return <main className="page-wrap"><form className="state-card login-form password-setup" onSubmit={submit}><span className="section-label">MYTRAVELBOX ACCOUNT</span><h1>Set your password</h1><p>Choose a strong password with at least 12 characters.</p><label htmlFor="new-password">New password</label><input id="new-password" type="password" minLength={12} maxLength={128} autoComplete="new-password" required value={password} onChange={event=>setPassword(event.target.value)}/><label htmlFor="confirm-password">Confirm password</label><input id="confirm-password" type="password" minLength={12} maxLength={128} autoComplete="new-password" required value={confirmation} onChange={event=>setConfirmation(event.target.value)}/><button className="button button-primary login-submit" disabled={busy}>{busy?'Saving…':'Save password'}</button>{message&&<p role="status" aria-live="polite">{message}</p>}</form></main>
}

function Login() {
  const auth = useAuth()
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [submitting, setSubmitting] = useState(false)
  useEffect(() => { authLog('info', 'Custom login page mounted') }, [])
  useEffect(() => { if (auth.status === 'authenticated' && auth.redirect) navigate(auth.redirect, { replace: true }) }, [auth.status, auth.redirect, navigate])
  return <div className="login-page"><div className="login-visual"><Link to="/app" className="brand"><span className="brand-mark">MTB</span><span className="brand-copy"><strong>My <em>Travel</em><i>Box</i><small>.in</small></strong><small>Parent Portal</small></span></Link><div className="login-visual-copy"><span>YOUR FAMILY’S NEXT CHAPTER</span><h1>Big journeys.<br/>Peace of mind.</h1><p>Every detail of your child’s trip, together in one place.</p></div><div className="login-photo"/></div><div className="login-form-wrap"><form className="login-form" onSubmit={async event => { event.preventDefault(); setSubmitting(true); try { await auth.login(email, password) } catch { /* Friendly error is shown below. */ } finally { setSubmitting(false) } }}><span className="section-label">WELCOME TO YOUR PORTAL</span><h2>Sign in to continue</h2><p>Use the email and password provided by MyTravelBox.</p><label htmlFor="portal-email">Email address</label><input id="portal-email" type="email" autoComplete="username" required value={email} onChange={event => setEmail(event.target.value)} placeholder="you@example.com"/><label htmlFor="portal-password">Password</label><input id="portal-password" type="password" autoComplete="current-password" required value={password} onChange={event => setPassword(event.target.value)}/><button className="button button-primary login-submit" type="submit" disabled={submitting}>{submitting ? 'Signing in…' : 'Sign in'} <ArrowRight size={16}/></button>{auth.statusLine && <p role="status" aria-live="polite">{auth.statusLine}</p>}{auth.error && <p role="alert">{auth.error}</p>}<div className="secure-note"><LockKeyhole size={14}/> Your account is private and secure</div><Link to="/app/help" className="help-login">Need help signing in?</Link></form></div></div>
}
function ParentIndexRedirect(){const query=useQuery({queryKey:['parent-students'],queryFn:getStudents});if(query.isLoading)return <PageSkeleton/>;if(query.isError)return <div className="page-wrap"><ErrorState retry={()=>void query.refetch()}/></div>;return <Navigate to={`/app/student/${query.data?.[0]?.id||mockChildren[0].id}`} replace/>}
function AppRoutes() { return <Routes><Route path="/login" element={<Login/>}/><Route path="/set-password" element={<PasswordSetup/>}/><Route path="/admin/*" element={<ProtectedPortal role={['Super Admin','Travel Manager','Accounts','Visa Officer']}><Suspense fallback={<PageSkeleton/>}><AdminApp/></Suspense></ProtectedPortal>}/><Route path="/guide/*" element={<ProtectedPortal role="Guide"><Suspense fallback={<PageSkeleton/>}><GuideApp/></Suspense></ProtectedPortal>}/><Route path="/app" element={<ProtectedPortal role="Parent"><Shell/></ProtectedPortal>}><Route index element={<ParentIndexRedirect/>}/><Route path="student/:studentId" element={<DashboardPage/>}/><Route path="student/:studentId/payments" element={<PageViews page="payments"/>}/><Route path="student/:studentId/documents" element={<PageViews page="documents"/>}/><Route path="student/:studentId/trip" element={<PageViews page="trip"/>}/><Route path="gallery" element={<PageViews page="gallery"/>}/><Route path="notifications" element={<PageViews page="notifications"/>}/><Route path="profile" element={<PageViews page="profile"/>}/><Route path="help" element={<PageViews page="help"/>}/><Route path="design-system" element={<PageViews page="design-system"/>}/></Route><Route path="/" element={<Navigate to="/app" replace/>}/><Route path="*" element={<Navigate to="/app" replace/>}/></Routes> }
class AppErrorBoundary extends Component<{children:ReactNode},{failed:boolean}> {
  state={failed:false}
  static getDerivedStateFromError(){return {failed:true}}
  render(){return this.state.failed?<main className="page-wrap"><div className="state-card error-state"><h1>Something went wrong</h1><p>Your portal data is safe. Reload this page to try again.</p><button className="button button-primary" onClick={()=>this.setState({failed:false})}>Try again</button></div></main>:this.props.children}
}
function RuntimeFeedback(){const [message,setMessage]=useState('');useEffect(()=>{let timer=0;const report=(event:ErrorEvent|PromiseRejectionEvent)=>{const reason=event instanceof PromiseRejectionEvent?event.reason:event.error;setMessage(reason instanceof Error?reason.message:'Something unexpected happened. Please try again.');window.clearTimeout(timer);timer=window.setTimeout(()=>setMessage(''),5000)};window.addEventListener('error',report);window.addEventListener('unhandledrejection',report);return()=>{window.clearTimeout(timer);window.removeEventListener('error',report);window.removeEventListener('unhandledrejection',report)}},[]);return message?<div className="runtime-toast" role="alert" aria-live="assertive">{message}<button onClick={()=>setMessage('')} aria-label="Dismiss message">×</button></div>:null}
export default function App() { return <QueryClientProvider client={queryClient}><AppErrorBoundary><BrowserRouter><AuthProvider><RuntimeFeedback/><AppRoutes/></AuthProvider></BrowserRouter></AppErrorBoundary></QueryClientProvider> }
export { PageHeading, StatusBadge, ErrorState, PageSkeleton, NextActionCard, Journey }
