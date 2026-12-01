import { istDateOffset } from '../lib/tripPhase'

export type GuideTrip={id:string;tourId:string;title:string;destination:string;school:string;startDate:string;endDate:string;status:string;travellerCount:number;itinerary:{day:number;date:string;blocks:{time:string;place:string;city:string}[]}[];contacts:{label:string;phone:string}[]}
const japanStart=istDateOffset(-1)
const singaporeStart=istDateOffset(6)
const oldJapanStart=istDateOffset(-25)
const blocks=[
  [{time:'09:00',place:'Narita International Airport',city:'Tokyo'},{time:'14:00',place:'Hotel check-in',city:'Tokyo'}],
  [{time:'09:00',place:'Tokyo National Museum',city:'Tokyo'},{time:'13:00',place:'Asakusa cultural walk',city:'Tokyo'}],
  [{time:'10:00',place:'Shinkansen to Kyoto',city:'Kyoto'}],
  [{time:'09:30',place:'Fushimi Inari Shrine',city:'Kyoto'}],
]
const itinerary=(start:string)=>blocks.map((day,index)=>({day:index+1,date:istDateOffset(index,new Date(`${start}T00:00:00+05:30`)),blocks:day}))
const help=[{label:'MyTravelBox 24×7 desk',phone:'+918045678900'},{label:'Tour manager',phone:'+919876543210'}]
export const guideTrips:GuideTrip[]=[
  {id:'trip-jpn-2026',tourId:'MTB-JPN-2026-041',title:'Japan Educational Program 2026',destination:'Tokyo & Kyoto, Japan',school:'Greenfield International School',startDate:japanStart,endDate:istDateOffset(7),status:'In progress',travellerCount:24,itinerary:itinerary(japanStart),contacts:[...help,{label:'Japan emergency',phone:'119'},{label:'Nearest hospital',phone:'+81338151111'}]},
  {id:'trip-sgp-2026',tourId:'MTB-SGP-2026-018',title:'Singapore Discovery Program 2026',destination:'Singapore',school:'Greenfield International School',startDate:singaporeStart,endDate:istDateOffset(10),status:'Open',travellerCount:18,itinerary:[],contacts:[...help,{label:'Local emergency',phone:'995'},{label:'Nearest hospital',phone:'+6562223322'}]},
  {id:'trip-jpn-past',tourId:'MTB-JPN-2026-038',title:'Japan Spring Learning Program',destination:'Tokyo & Kyoto, Japan',school:'Greenfield International School',startDate:oldJapanStart,endDate:istDateOffset(-18),status:'Completed',travellerCount:21,itinerary:[],contacts:[help[0]]},
]
export const rosterNames=Array.from({length:24},(_,i)=>({firstName:['Aarav','Ananya','Rohan','Mira','Ishaan','Diya'][i%6],className:`Class ${8+i%3}`}))
