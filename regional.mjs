// Local source profiles are chosen explicitly; compass labels never select a calendar.
export function selectedLocalGuide(profiles,settings){return profiles.find(p=>p.id===settings.localGuideId&&p.region===settings.region)||null}
export function rowDensity(entry){
 if(entry?.spacingMethod!=='rows'||!validRange(entry.plantCm)||!validRange(entry.rowCm))return null;
 return {min:10000/(entry.plantCm[1]*entry.rowCm[1]),max:10000/(entry.plantCm[0]*entry.rowCm[0]),unit:'plants/m²',derived:true};
}
export function validRange(range){return Array.isArray(range)&&range.length===2&&range.every(n=>Number.isFinite(n)&&n>0)&&range[0]<=range[1]}
export function calendarForMonth(entry,month){return (entry?.calendar||[]).filter(window=>window.months.includes(month))}
export function validateLocalProfiles(profiles,cropIds){
 const ids=new Set();
 for(const p of profiles){if(!p.id||ids.has(p.id)||!p.label||!p.scope||!p.region)throw Error('Invalid local profile');ids.add(p.id);const sources=new Set(p.sources.map(s=>s.id));if(sources.size!==p.sources.length)throw Error('Duplicate local source');for(const s of p.sources)if(!/^https?:\/\//.test(s.url)||!s.checkedOn)throw Error('Invalid source');
  for(const [cropId,e] of Object.entries(p.entries)){if(!cropIds.includes(cropId))throw Error('Unknown crop: '+cropId);if(e.plantCm!=null&&!validRange(e.plantCm)||e.rowCm!=null&&!validRange(e.rowCm))throw Error('Invalid spacing: '+cropId);if((e.plantCm||e.rowCm)&&!sources.has(e.spacingSourceId))throw Error('Missing spacing source: '+cropId);for(const w of e.calendar||[]){if(!['sow-indoor','sow-direct','transplant','plant'].includes(w.action)||!w.months.length||w.months.some(m=>!Number.isInteger(m)||m<1||m>12)||!sources.has(w.sourceId))throw Error('Invalid calendar: '+cropId)}}
 }return profiles;
}
