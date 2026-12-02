import {ArrowUpRight} from 'lucide-react';
import {DestinationPhoto,tripDates} from './DestinationPhoto';
import type {Place,Row} from './domain';
export function TripCard({trip,place,open}:{trip:Row;place:Place;open:()=>void}){
 return <article className="trip-card-photo"><DestinationPhoto place={place} credit/>
  <button className="trip-cover-card" onClick={open} aria-label={`Open ${trip.title}`}>
   <span>{place.country}</span><h2>{trip.title}</h2><footer><span>{tripDates(trip.startDate,trip.endDate)}</span><ArrowUpRight size={22}/></footer>
  </button>
 </article>;
}
