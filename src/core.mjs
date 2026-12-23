export const monthlyCents = s => s.frequency==="yearly"?Math.round(s.amountCents/12):s.frequency==="weekly"?Math.round(s.amountCents*52/12):s.amountCents;
export const active = list => list.filter(s=>s.status!=="cancelled");
export const monthlyTotalCents = list => active(list).reduce((t,s)=>t+monthlyCents(s),0);
export const reviewSavingsCents = list => list.filter(s=>s.status==="review").reduce((t,s)=>t+monthlyCents(s),0);
export function detectDuplicates(list){
  const groups={};
  for(const s of active(list)){ const k=s.category; (groups[k]??=[]).push(s); }
  return Object.entries(groups).filter(([,v])=>v.length>1).map(([category,items])=>({category,count:items.length,monthlyCents:items.reduce((t,s)=>t+monthlyCents(s),0),names:items.map(i=>i.name)}));
}
export function renewalAlerts(list, today=new Date(), withinDays=7){
  const start=new Date(today); start.setHours(0,0,0,0);
  return active(list).filter(s=>s.nextRenewal).map(s=>({...s,daysUntil:Math.round((new Date(s.nextRenewal+"T00:00:00")-start)/864e5)}))
    .filter(s=>s.daysUntil>=0&&s.daysUntil<=withinDays).sort((a,b)=>a.daysUntil-b.daysUntil);
}
export function priceHikes(list){ return active(list).filter(s=>(s.priceChangeCents??0)>0); }
export function summarize(list,today){
  return {count:active(list).length,monthlyTotalCents:monthlyTotalCents(list),annualizedCents:monthlyTotalCents(list)*12,
    reviewCount:list.filter(s=>s.status==="review").length,potentialSavingsCents:reviewSavingsCents(list),
    duplicates:detectDuplicates(list),upcomingRenewals:renewalAlerts(list,today),priceHikes:priceHikes(list)};
}
export const fmtSGD = cents => "S$"+(cents/100).toFixed(2);
