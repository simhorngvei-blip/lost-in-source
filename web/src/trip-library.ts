import type {Row} from './domain';

/** A trip index can briefly retain references after access ends or a trip closes. */
export class TripLibraryState {
 private order:string[]=[];
 private values=new Map<string,Row>();
 private errors=new Map<string,string>();
 index(ids:string[]){
  this.order=ids;
  for(const id of this.values.keys())if(!ids.includes(id))this.values.delete(id);
  for(const id of this.errors.keys())if(!ids.includes(id))this.errors.delete(id);
 }
 update(id:string,trip:Row|null){
  if(!this.order.includes(id))return;
  if(trip)this.values.set(id,trip);else this.values.delete(id);
  this.errors.delete(id);
 }
 fail(id:string,error:{code?:string;message?:string}){
  if(!this.order.includes(id))return;
  this.values.delete(id);
  if(['permission-denied','not-found'].includes((error.code||'').replace(/^firestore\//,'')))this.errors.delete(id);
  else this.errors.set(id,error.message||'Your trips could not refresh.');
 }
 snapshot(){return {trips:this.order.flatMap(id=>this.values.has(id)?[this.values.get(id)!]:[]),error:this.errors.values().next().value||''};}
}
