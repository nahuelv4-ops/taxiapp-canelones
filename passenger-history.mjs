function validId(id) {
 return typeof id === 'string' && id.length > 0 && id.length <= 200;
}

export function savePersonalTrip(saved, record, limit = 100) {
 const list=Array.isArray(saved)?saved:[];
 if(!validId(record?.id))return list.slice(0,limit);
 const clean={
  id:record.id,
  date:Number.isFinite(record.date)?record.date:null,
  origin:typeof record.origin==='string'?record.origin.slice(0,500):null,
  destination:typeof record.destination==='string'?record.destination.slice(0,500):null,
  amount:typeof record.amount==='string'?record.amount.slice(0,80):null,
  state:typeof record.state==='string'?record.state.slice(0,40):null
 };
 return [clean,...list.filter(item=>item?.id!==clean.id)].slice(0,limit);
}

export function removeSavedTrip(saved, id) {
 return (Array.isArray(saved)?saved:[]).filter(item=>item?.id!==id);
}

export function hidePersonalTrip(hidden, saved, id) {
 const ids=(Array.isArray(hidden)?hidden:[]).filter(validId);
 return {hidden:[...new Set([...ids,id].filter(validId))],saved:removeSavedTrip(saved,id)};
}
