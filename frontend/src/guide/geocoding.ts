export type Coordinates={lat:number;lng:number}
export type PlaceSuggestion={placeName:string;city:string}
export interface GeocodingProvider { reverse(position:Coordinates):Promise<PlaceSuggestion> }
export class MockGeocodingProvider implements GeocodingProvider {
  async reverse(position:Coordinates):Promise<PlaceSuggestion>{return Math.abs(position.lat-35.68)<.5&&Math.abs(position.lng-139.76)<.5?{placeName:'Tokyo National Museum',city:'Tokyo'}:{placeName:'Current trip location',city:'Tokyo'}}
}
export class GuideApiGeocodingProvider implements GeocodingProvider {
  async reverse(position:Coordinates):Promise<PlaceSuggestion>{const response=await backendFetch('/api/guide/geocode/reverse',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(position)});if(!response.ok)throw new Error('Place lookup is unavailable. Enter a place and city manually.');const result=await response.json() as PlaceSuggestion;if(!result.placeName||!result.city)throw new Error('No place name was found. Enter one manually.');return result}
}
export const geocodingProvider:GeocodingProvider=import.meta.env.VITE_USE_MOCK==='true'?new MockGeocodingProvider():new GuideApiGeocodingProvider()
import { backendFetch } from '../auth/catalyst'
