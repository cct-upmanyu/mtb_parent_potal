import { useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { CheckCircle2, FileText, Plane, WalletCards } from 'lucide-react'
import { useAuth } from '../auth/AuthContext'
import { getDocuments, getPayments, getTrip, type StudentSummary, type TripData } from '../lib/api'
import { dateRange, inr, shortDate } from '../lib/format'

type PageContext = { studentId: string; student: StudentSummary; students: StudentSummary[]; trip: TripData; base: string }
type Props = { page: string }
const previewActivities = [
  ['Day 1', 'Arrival in Tokyo', 'Airport welcome · hotel check-in'],
  ['Day 2', 'Tokyo orientation', 'Asakusa · Senso-ji · cultural walk'],
  ['Day 3', 'Science & discovery', 'Tokyo National Museum · team workshop'],
]

function PageTitle({ eyebrow, title, subtitle }: { eyebrow: string; title: string; subtitle: string }) {
  return <header className="page-heading"><div><div className="page-eyebrow">{eyebrow}</div><h1>{title}</h1><p>{subtitle}</p></div></header>
}
function Pending() { return <div className="page-wrap skeleton-page"><div className="skeleton-line wide"/><div className="skeleton-card"/></div> }
function Failed({ retry }: { retry: () => void }) { return <section className="surface-card empty-state"><h2>We couldn’t load this just now</h2><p>Your information is safe. Try again in a moment.</p><button className="button button-primary" onClick={retry}>Try again</button></section> }
function Badge({ value }: { value: string }) { return <span className={`status-badge ${value.toLowerCase().includes('paid') || value.toLowerCase().includes('approved') ? 'success' : value.toLowerCase().includes('overdue') || value.toLowerCase().includes('reject') ? 'danger' : 'warning'}`}><i/>{value}</span> }

function PaymentsPage() {
  const { studentId, student } = useOutletContext<PageContext>()
  const query = useQuery({ queryKey: ['parent-payments', studentId], queryFn: () => getPayments(studentId) })
  if (query.isLoading) return <Pending/>
  if (query.isError || !query.data) return <Failed retry={() => void query.refetch()}/>
  const rows = query.data
  const paid = rows.filter(row => row.status === 'Paid').reduce((sum, row) => sum + row.amount, 0)
  const total = rows.reduce((sum, row) => sum + row.amount, 0)
  return <>
    <PageTitle eyebrow="PAYMENTS" title={`Payments for ${student.name.split(' ')[0]}`} subtitle="A clear view of what’s paid, what’s next, and every receipt."/>
    <div className="stat-grid four"><div className="surface-card stat-tile"><span className="stat-label">Trip total</span><b>{inr(total)}</b></div><div className="surface-card stat-tile"><span className="stat-label">Paid so far</span><b>{inr(paid)}</b></div><div className="surface-card stat-tile"><span className="stat-label">Balance</span><b>{inr(Math.max(0, total - paid))}</b></div><div className="surface-card stat-tile"><span className="stat-label">Installments</span><b>{rows.length}</b></div></div>
    <section className="surface-card page-section"><div className="section-title-row"><div><div className="section-label">PAYMENT PLAN</div><h2>Installment schedule</h2></div><WalletCards size={20}/></div><div className="table-wrap"><table className="data-table"><thead><tr><th>Installment</th><th>Due date</th><th>Amount</th><th>Status</th><th>Payment</th></tr></thead><tbody>{rows.map(row=><tr key={row.id}><td><div className="table-primary"><span><b>{row.name}</b><small>{row.stage}</small></span></div></td><td>{shortDate(row.due)}</td><td className="numeric">{inr(row.amount)}</td><td><Badge value={row.status}/></td><td>{row.paidOn ? `${shortDate(row.paidOn)}${row.mode ? ` · ${row.mode}` : ''}` : '—'}</td></tr>)}</tbody></table></div>{!rows.length&&<p>No installments are available yet.</p>}</section>
  </>
}

function DocumentsPage() {
  const { studentId, student } = useOutletContext<PageContext>()
  const query = useQuery({ queryKey: ['parent-documents', studentId], queryFn: () => getDocuments(studentId) })
  const [group, setGroup] = useState('All documents')
  if (query.isLoading) return <Pending/>
  if (query.isError || !query.data) return <Failed retry={() => void query.refetch()}/>
  const groups = ['All documents', ...new Set(query.data.map(item => item.group))]
  const rows = group === 'All documents' ? query.data : query.data.filter(item => item.group === group)
  return <>
    <PageTitle eyebrow="TRAVEL CHECKLIST" title="Travel documents" subtitle={`Everything ${student.name.split(' ')[0]} needs for a smooth departure.`}/>
    <div className="filter-row doc-filters">{groups.map(item=><button key={item} className={group===item?'selected':''} onClick={()=>setGroup(item)}>{item}</button>)}</div>
    <div className="document-list">{rows.map(item=><article className="surface-card document-card" key={item.name}><div className="document-icon"><FileText size={19}/></div><div className="document-info"><div className="document-title"><h3>{item.name}</h3><Badge value={item.status}/></div><p>{item.hint}</p>{item.reason&&<div className="review-note"><span><b>Our team left a note</b><small>{item.reason}</small></span></div>}{item.expiry&&<small>Expires {shortDate(item.expiry)}</small>}</div></article>)}</div>
    {!rows.length&&<section className="surface-card empty-state"><CheckCircle2 size={24}/><h2>No documents in this category</h2></section>}
    <p className="muted-paragraph">Document upload and private file storage will be available once the secure upload service is connected.</p>
  </>
}

function TripPage() {
  const { studentId, student } = useOutletContext<PageContext>()
  const query = useQuery({ queryKey: ['parent-trip', studentId], queryFn: () => getTrip(studentId) })
  if (query.isLoading) return <Pending/>
  if (query.isError || !query.data) return <Failed retry={() => void query.refetch()}/>
  const trip = query.data
  return <>
    <PageTitle eyebrow="YOUR ITINERARY" title="The trip, thoughtfully planned" subtitle="The details, people and plans for your family’s journey."/>
    <section className="trip-summary surface-card"><span className="trip-summary-mark"><Plane size={20}/></span><div className="trip-summary-main"><span className="section-label">{trip.tourId}</span><h2>{trip.title}</h2><p>{dateRange(trip.startDate, trip.endDate)} · {trip.school}</p><p>{trip.destination} · Traveller: {student.name}</p></div></section>
    <section className="page-section"><div className="section-label">UPCOMING ACTIVITIES</div><p className="muted-paragraph">Preview itinerary · detailed day-by-day activities remain in the existing guide until itinerary data is connected.</p>{previewActivities.map(([day, title, detail])=><article className="surface-card itinerary-day" key={day}><div className="day-marker"><b>{day}</b></div><div className="day-content"><h3>{title}</h3><p>{detail}</p></div></article>)}</section>
  </>
}

function ProfilePage() {
  const { profile } = useAuth()
  const { students } = useOutletContext<PageContext>()
  const [toggles, setToggles] = useState([true, true, false])
  return <>
    <PageTitle eyebrow="YOUR ACCOUNT" title="Profile & settings" subtitle="Manage your family details and notification preferences."/>
    <section className="surface-card profile-card"><div className="profile-main"><div className="profile-avatar">{(profile?.full_name || 'Parent').split(' ').map(part=>part[0]).slice(0,2).join('').toUpperCase()}</div><div><span className="section-label">PARENT ACCOUNT</span><h2>{profile?.full_name || 'Parent'}</h2><p>{profile?.email || ''}</p></div></div></section>
    <section className="surface-card children-card"><div className="section-title-row"><div><span className="section-label">YOUR FAMILY</span><h2>My children</h2></div><span className="child-count">{String(students.length).padStart(2,'0')}</span></div>{students.map((child,index)=><a className="child-profile-row" href={`/app/student/${encodeURIComponent(child.id)}`} key={child.id}><span className={`child-profile-avatar child-${index}`}>{child.initials}</span><span><b>{child.name}</b><small>{child.className}{child.tripTitle ? ` · ${child.tripTitle}` : ''}</small></span><span aria-hidden="true">›</span></a>)}</section>
    <section className="surface-card preferences-card"><div><span className="section-label">STAY IN THE LOOP</span><h2>Notification preferences</h2><p>Choose how you’d like to hear from us.</p></div>{['Email updates','SMS reminders','WhatsApp updates'].map((item,index)=><label className="toggle-row" key={item}><span>{item}<small>{index===0?'Trip milestones and receipts':index===1?'Time-sensitive payment reminders':'Travel updates from the group'}</small></span><input type="checkbox" checked={toggles[index]} onChange={()=>setToggles(toggles.map((value,i)=>i===index?!value:value))}/><i className="toggle-track"/></label>)}</section>
  </>
}

export default function ParentDataPage({ page }: Props) {
  return page === 'payments' ? <PaymentsPage/> : page === 'documents' ? <DocumentsPage/> : page === 'trip' ? <TripPage/> : <ProfilePage/>
}
