import { z } from 'zod'
import { children as mockChildren, dashboardFor, documents as mockDocuments, installments as mockInstallments, trip as mockTrip } from '../mocks/seed'
import { backendFetch } from '../auth/catalyst'

const StudentSchema = z.object({ id: z.string(), name: z.string(), initials: z.string(), className: z.string() })
export const DashboardSchema = z.object({
  student: StudentSchema,
  trip: z.object({ title: z.string(), tourId: z.string(), destination: z.string(), startDate: z.string(), endDate: z.string(), school: z.string() }),
  liveUpdate: z.object({ location: z.string(), city: z.string(), country: z.string(), note: z.string().optional(), updatedAt: z.string() }).nullable(),
  steps: z.array(z.object({ name: z.string(), status: z.enum(['Completed','Action required','Re-upload required','In review','Locked']), description: z.string() })),
  actions: z.array(z.object({ kind: z.enum(['overdue-payment','rejected-document','missing-document','upcoming-payment','visa-task','none']), title: z.string(), detail: z.string(), amount: z.number().optional(), dueDate: z.string().optional() })),
  balance: z.object({ total: z.number(), paid: z.number(), remaining: z.number() }),
})
export type DashboardData = z.infer<typeof DashboardSchema>

export const StudentSummarySchema = z.object({ id: z.string(), name: z.string(), initials: z.string(), className: z.string(), tripTitle: z.string().optional(), tourId: z.string().optional() })
export type StudentSummary = z.infer<typeof StudentSummarySchema>
export const PaymentsSchema = z.array(z.object({ id: z.string(), name: z.string(), stage: z.string(), due: z.string(), amount: z.number(), status: z.string(), paidOn: z.string().nullable(), mode: z.string().nullable() }))
export type PaymentRow = z.infer<typeof PaymentsSchema>[number]
export const DocumentsSchema = z.array(z.object({ name: z.string(), group: z.string(), status: z.string(), hint: z.string(), reason: z.string().nullable(), expiry: z.string().nullable() }))
export type DocumentRow = z.infer<typeof DocumentsSchema>[number]
export const TripSchema = z.object({ title: z.string(), tourId: z.string(), destination: z.string(), startDate: z.string(), endDate: z.string(), school: z.string() })
export type TripData = z.infer<typeof TripSchema>

async function getJson<T>(path: string, schema: z.ZodType<T>): Promise<T> {
  const response = await backendFetch(path)
  if (!response.ok) throw new Error(`Request failed (${response.status})`)
  return schema.parse(await response.json())
}

export async function getStudents(): Promise<StudentSummary[]> {
  if (import.meta.env.VITE_USE_MOCK === 'true') return z.array(StudentSummarySchema).parse(mockChildren)
  return getJson('/api/me/students', z.array(StudentSummarySchema))
}

export async function getPayments(studentId: string): Promise<PaymentRow[]> {
  if (import.meta.env.VITE_USE_MOCK === 'true') return PaymentsSchema.parse(mockInstallments)
  return getJson(`/api/students/${encodeURIComponent(studentId)}/payments`, PaymentsSchema)
}

export async function getDocuments(studentId: string): Promise<DocumentRow[]> {
  if (import.meta.env.VITE_USE_MOCK === 'true') return DocumentsSchema.parse(mockDocuments.map(item => ({ ...item, reason: item.reason ?? null, expiry: item.expiry ?? null })))
  return getJson(`/api/students/${encodeURIComponent(studentId)}/documents`, DocumentsSchema)
}

export async function getTrip(studentId: string): Promise<TripData> {
  if (import.meta.env.VITE_USE_MOCK === 'true') return TripSchema.parse(mockTrip)
  return getJson(`/api/students/${encodeURIComponent(studentId)}/trip`, TripSchema)
}

function includeGuideUpdate(data: DashboardData): DashboardData {
  try {
    const updates = JSON.parse(localStorage.getItem('mtb-guide-updates') || '[]') as { tripId?: string; placeName?: string; city?: string; type?: string; note?: string; createdAt?: string; status?: string }[]
    const latest = updates.find(item => item.tripId === 'trip-jpn-2026' && item.status === 'Sent' && item.createdAt && Date.now() - new Date(item.createdAt).getTime() < 72 * 60 * 60 * 1000)
    if (!latest) return data
    const country = data.trip.title.toLowerCase().includes('japan') ? 'Japan' : data.trip.destination.split(',').at(-1)?.trim() || data.trip.destination
    return { ...data, liveUpdate: { location: latest.placeName || 'Trip update', city: latest.city || '', country, note: latest.note || '', updatedAt: latest.createdAt! } }
  } catch { return data }
}

export async function getDashboard(studentId: string): Promise<DashboardData> {
  if (import.meta.env.VITE_USE_MOCK === 'true') return DashboardSchema.parse(includeGuideUpdate(dashboardFor(studentId)))
  try {
    const response = await backendFetch(`/api/students/${encodeURIComponent(studentId)}/dashboard`)
    if (!response.ok) throw new Error(`Dashboard request failed (${response.status})`)
    return DashboardSchema.parse(includeGuideUpdate(await response.json()))
  } catch (error) {
    if (import.meta.env.DEV) return DashboardSchema.parse(includeGuideUpdate(dashboardFor(studentId)))
    throw error
  }
}
