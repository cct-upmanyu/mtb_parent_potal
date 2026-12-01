import { z } from 'zod'
import { ROLES, type PortalRole } from '../lib/permission-matrix'
import { attention, auditEvents, documentQueue, paymentRows, staffMembers, students, trips, visaRows } from './mock-data'
import { backendFetch } from '../auth/catalyst'

export const StaffSchema=z.object({userId:z.string(),role:z.enum(ROLES),profileId:z.string(),assignedTripIds:z.array(z.string())})
export const AdminSnapshotSchema=z.object({
  kpis:z.array(z.object({label:z.string(),value:z.string(),change:z.string(),direction:z.enum(['up','down','flat']),detail:z.string()})),
  trips:z.array(z.object({id:z.string(),tourId:z.string(),title:z.string(),destination:z.string(),school:z.string(),startDate:z.string(),endDate:z.string(),status:z.string(),enrolled:z.number(),capacity:z.number(),readiness:z.number(),manager:z.string(),registered:z.number(),paid:z.number(),documents:z.number(),visas:z.number()})),
  attention:z.array(z.object({type:z.string(),title:z.string(),detail:z.string(),age:z.string(),href:z.string()})),
  activity:z.array(z.object({id:z.string(),actor:z.string(),role:z.string(),action:z.string(),entity:z.string(),time:z.string(),outcome:z.string()})),
})
export const RosterSchema=z.array(z.object({id:z.string(),name:z.string(),initials:z.string(),className:z.string(),school:z.string(),trip:z.string(),tripId:z.string(),parent:z.string(),payment:z.string(),documents:z.string(),visa:z.string(),readiness:z.number(),flags:z.array(z.string()),updated:z.string()}))
export const LedgerSchema=z.array(z.object({id:z.string(),student:z.string(),trip:z.string(),amount:z.number(),mode:z.string(),status:z.string(),date:z.string(),gatewayId:z.string(),reconciled:z.string()}))
export const ReviewQueueSchema=z.array(z.object({id:z.string(),student:z.string(),studentId:z.string(),type:z.string(),status:z.string(),submitted:z.string(),waitDays:z.number(),trip:z.string(),note:z.string()}))
export const VisaQueueSchema=z.array(z.object({id:z.string(),student:z.string(),trip:z.string(),stage:z.string(),appointment:z.string(),venue:z.string(),filingRef:z.string()}))
export type AdminSnapshot=z.infer<typeof AdminSnapshotSchema>

const demoSession=(role:PortalRole):z.infer<typeof StaffSchema>=>({userId:`demo-${role.toLowerCase().replaceAll(' ','-')}`,role,profileId:'demo-staff',assignedTripIds:role==='Travel Manager'?['trip-jpn-2026','trip-sgp-2026']:[]})
export async function getStaffSession(role:PortalRole):Promise<z.infer<typeof StaffSchema>>{
  if(import.meta.env.VITE_USE_MOCK==='true')return StaffSchema.parse(demoSession(role))
  try{const response=await backendFetch('/api/admin/me');if(!response.ok)throw new Error(`Profile request failed (${response.status})`);return StaffSchema.parse(await response.json())}
  catch(error){if(import.meta.env.DEV)return StaffSchema.parse(demoSession(role));throw error}
}
export async function getAdminSnapshot():Promise<AdminSnapshot>{
  if(import.meta.env.VITE_USE_MOCK==='true')return AdminSnapshotSchema.parse({kpis:[{label:'Active trips',value:'2',change:'+1',direction:'up',detail:'vs last week'},{label:'Travellers registered',value:'42',change:'+6',direction:'up',detail:'across 2 open trips'},{label:'Collected this month',value:'₹4.8L',change:'+12%',direction:'up',detail:'vs last month'},{label:'Outstanding balance',value:'₹8.2L',change:'−4%',direction:'down',detail:'across all programs'},{label:'Overdue installments',value:'7',change:'+2',direction:'up',detail:'need follow-up'},{label:'Documents to review',value:'18',change:'−5',direction:'down',detail:'oldest waiting 3 days'},{label:'Visas in progress',value:'26',change:'+4',direction:'up',detail:'6 appointments soon'},{label:'Open support tickets',value:'5',change:'−2',direction:'down',detail:'1 needs a reply'}],trips,attention,activity:auditEvents})
  try{const response=await backendFetch('/api/admin/dashboard');if(!response.ok)throw new Error(`Dashboard request failed (${response.status})`);return AdminSnapshotSchema.parse(await response.json())}
  catch(error){if(import.meta.env.DEV)return getAdminSnapshotMock();throw error}
}
function getAdminSnapshotMock():AdminSnapshot{return AdminSnapshotSchema.parse({kpis:[{label:'Active trips',value:'2',change:'+1',direction:'up',detail:'vs last week'},{label:'Travellers registered',value:'42',change:'+6',direction:'up',detail:'across 2 open trips'},{label:'Collected this month',value:'₹4.8L',change:'+12%',direction:'up',detail:'vs last month'},{label:'Outstanding balance',value:'₹8.2L',change:'−4%',direction:'down',detail:'across all programs'},{label:'Overdue installments',value:'7',change:'+2',direction:'up',detail:'need follow-up'},{label:'Documents to review',value:'18',change:'−5',direction:'down',detail:'oldest waiting 3 days'},{label:'Visas in progress',value:'26',change:'+4',direction:'up',detail:'6 appointments soon'},{label:'Open support tickets',value:'5',change:'−2',direction:'down',detail:'1 needs a reply'}],trips,attention,activity:auditEvents})}
async function getJson<T>(path:string,schema:z.ZodType<T>,mock:T):Promise<T>{if(import.meta.env.VITE_USE_MOCK==='true')return schema.parse(mock);try{const response=await backendFetch(path.replace(/^\/server\/backend/,''));if(!response.ok)throw new Error(`Request failed (${response.status})`);return schema.parse(await response.json())}catch(error){if(import.meta.env.DEV)return schema.parse(mock);throw error}}
export const getRoster=()=>getJson('/server/backend/api/admin/students',RosterSchema,students)
export const getLedger=()=>getJson('/server/backend/api/admin/payments',LedgerSchema,paymentRows)
export const getReviewQueue=()=>getJson('/server/backend/api/admin/documents',ReviewQueueSchema,documentQueue)
export const getVisaQueue=()=>getJson('/server/backend/api/admin/visa',VisaQueueSchema,visaRows)
export const getAuditEvents=()=>getJson('/server/backend/api/admin/audit',z.array(z.object({id:z.string(),actor:z.string(),role:z.string(),action:z.string(),entity:z.string(),time:z.string(),outcome:z.string()})),auditEvents)

const ManagedUserSchema=z.object({id:z.string(),full_name:z.string(),email:z.string(),phone:z.string().optional(),role:z.string(),account_status:z.string(),last_login:z.string().nullable().optional(),student_codes:z.array(z.string()),trip_ids:z.array(z.string())})
const ManagedUsersSchema=z.object({users:z.array(ManagedUserSchema),students:z.array(z.object({id:z.string(),code:z.string(),name:z.string(),trip_id:z.string()})),trips:z.array(z.object({id:z.string(),title:z.string(),destination:z.string()}))})
export type ManagedUsers=z.infer<typeof ManagedUsersSchema>
let mockManagedUsers:ManagedUsers={users:[
  {id:'mock-parent-1',full_name:'Priya Sharma',email:'priya@example.com',phone:'+91 9876543210',role:'Parent',account_status:'Active',last_login:null,student_codes:['stu-001','stu-002'],trip_ids:[]},
  {id:'mock-guide-1',full_name:'Anika Rao',email:'anika@example.com',role:'Guide',account_status:'Active',last_login:null,student_codes:[],trip_ids:['trip-jpn-2026']},
  ...staffMembers.filter(user=>user.role!=='Super Admin').map(user=>({id:user.id,full_name:user.name,email:`${user.name.toLowerCase().replaceAll(' ','.')}@mytravelbox.in`,role:user.role,account_status:'Active',last_login:null,student_codes:[],trip_ids:user.assignedTripIds})),
],students:students.map(student=>({id:student.id,code:student.id,name:student.name,trip_id:student.tripId})),trips:trips.map(trip=>({id:trip.id,title:trip.title,destination:trip.destination}))}
export async function getManagedUsers(filters:{search?:string;role?:string;status?:string}={}):Promise<ManagedUsers>{
  if(import.meta.env.VITE_USE_MOCK==='true')return ManagedUsersSchema.parse({...mockManagedUsers,users:mockManagedUsers.users.filter(user=>(!filters.search||`${user.full_name} ${user.email}`.toLowerCase().includes(filters.search.toLowerCase()))&&(!filters.role||user.role===filters.role)&&(!filters.status||user.account_status===filters.status))})
  const params=new URLSearchParams(Object.entries(filters).filter(([,value])=>Boolean(value)) as [string,string][]);return getJson(`/server/backend/api/admin/users${params.size?`?${params}`:''}`,ManagedUsersSchema,mockManagedUsers)
}
export async function createManagedUser(body:{full_name:string;email:string;role:string;account_status:string;phone?:string;student_codes?:string[];trip_ids?:string[]}){
  if(import.meta.env.VITE_USE_MOCK==='true'){const id=`mock-${Date.now()}`;const user={id,full_name:body.full_name,email:body.email,phone:body.phone,role:body.role,account_status:body.account_status,last_login:null,student_codes:body.student_codes||[],trip_ids:body.trip_ids||[]};mockManagedUsers={...mockManagedUsers,users:[user,...mockManagedUsers.users]};return {id,setup_token:`demo-setup-${Date.now()}-${Math.random().toString(36).slice(2)}`,user}}
  const response=await backendFetch('/create-user',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});const payload=await response.json().catch(()=>null);if(!response.ok)throw new Error(payload?.error?.message||`Request failed (${response.status})`);return {id:String(payload.data.id),setup_token:String(payload.data.setup_token),user:ManagedUserSchema.parse({...payload.data,role:payload.data.user_role,student_codes:body.student_codes||[],trip_ids:body.trip_ids||[]})}
}
export async function setManagedUserStatus(id:string,status:'Active'|'Inactive'|'Pending'){
  if(import.meta.env.VITE_USE_MOCK==='true'){mockManagedUsers={...mockManagedUsers,users:mockManagedUsers.users.map(user=>user.id===id?{...user,account_status:status}:user)};return}
  await postAdmin(`/users/${encodeURIComponent(id)}/status`,{account_status:status},z.object({success:z.boolean(),data:z.unknown()}))
}
export async function resetManagedUser(id:string){if(import.meta.env.VITE_USE_MOCK==='true')return {setup_token:`demo-reset-${Date.now()}-${Math.random().toString(36).slice(2)}`};const response=await backendFetch(`/users/${encodeURIComponent(id)}/reset`,{method:'POST'});const payload=await response.json().catch(()=>null);if(!response.ok)throw new Error(payload?.error?.message||`Request failed (${response.status})`);return {setup_token:String(payload.data.setup_token)}}
export async function changeUserLinks(id:string,action:'add'|'remove',student_codes:string[]){if(import.meta.env.VITE_USE_MOCK==='true'){mockManagedUsers={...mockManagedUsers,users:mockManagedUsers.users.map(user=>user.id===id?{...user,student_codes:action==='add'?[...new Set([...user.student_codes,...student_codes])]:user.student_codes.filter(code=>!student_codes.includes(code))}:user)};return}await postAdmin(`/api/admin/users/${encodeURIComponent(id)}/links`,{action,student_codes},z.object({success:z.boolean(),data:z.unknown()}))}
export async function changeUserTrips(id:string,action:'add'|'remove',trip_ids:string[]){if(import.meta.env.VITE_USE_MOCK==='true'){mockManagedUsers={...mockManagedUsers,users:mockManagedUsers.users.map(user=>user.id===id?{...user,trip_ids:action==='add'?[...new Set([...user.trip_ids,...trip_ids])]:user.trip_ids.filter(trip=>!trip_ids.includes(trip))}:user)};return}await postAdmin(`/api/admin/users/${encodeURIComponent(id)}/trips`,{action,trip_ids},z.object({success:z.boolean(),data:z.unknown()}))}

async function postAdmin<T>(path:string,body:unknown,schema:z.ZodType<T>):Promise<T>{
  const response=await backendFetch(path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)})
  const payload=await response.json().catch(()=>null)
  if(!response.ok)throw new Error(payload?.error?.message||`Request failed (${response.status})`)
  return schema.parse(payload)
}
export const reviewDocument=(id:string,decision:'approve'|'reject',reason?:string)=>postAdmin(`/api/admin/documents/${encodeURIComponent(id)}/review`,{decision,...(reason?{reason}:{})},z.object({id:z.string(),status:z.string()}))
export const reconcilePayment=(reference:string,reconciled:'Matched'|'Mismatch')=>postAdmin(`/api/admin/payments/${encodeURIComponent(reference)}/reconcile`,{reconciled},z.object({id:z.string(),reconciled:z.enum(['Matched','Mismatch'])}))
