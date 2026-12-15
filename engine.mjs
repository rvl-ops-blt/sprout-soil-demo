export const VERSION=2;
export const addDays=(d,n)=>{const x=new Date(d+'T12:00:00Z');x.setUTCDate(x.getUTCDate()+n);return x.toISOString().slice(0,10)};
export const days=(a,b)=>Math.round((new Date(a+'T12:00:00Z')-new Date(b+'T12:00:00Z'))/86400000);
export const validDate=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&!isNaN(Date.parse(d))&&new Date(d+'T12:00:00Z').toISOString().slice(0,10)===d;
export const id=()=>globalThis.crypto?.randomUUID?.()||'id-'+Date.now()+'-'+Math.random().toString(36).slice(2);
const safeId=value=>typeof value==='string'&&/^[A-Za-z0-9_-]{1,100}$/.test(value);
export const active=p=>!['ended','failed'].includes(p.stage);
export function cellsFor(bed,start,width,height){const out=[];if(!Number.isInteger(start)||start<0||start>=bed.rows*bed.cols||!Number.isInteger(width)||!Number.isInteger(height)||width<1||height<1||start%bed.cols+width>bed.cols||Math.floor(start/bed.cols)+height>bed.rows)throw Error('This footprint extends outside the bed.');for(let y=0;y<height;y++)for(let x=0;x<width;x++)out.push(start+y*bed.cols+x);return out}
export function available(state,bedId,cells,ignore){return !state.plantings.some(p=>p.id!==ignore&&active(p)&&p.bedId===bedId&&p.cells.some(c=>cells.includes(c)))}
export function validateState(s){
 if(!s||s.schemaVersion!==VERSION)throw Error('Unsupported backup version. Expected version 2.');
 for(const a of ['beds','plantings','events','notes','resolutions','favorites','customCrops'])if(!Array.isArray(s[a])||s[a].length>10000)throw Error('Invalid collection: '+a);
 if(!validDate(s.today)||!s.settings||!['en','ro'].includes(s.settings.language)||!['metric','imperial'].includes(s.settings.units)||!validDate(s.settings.frostDate)||typeof s.settings.region!=='string')throw Error('Invalid settings or date.');
 if(s.settings.localGuideId!==undefined&&(typeof s.settings.localGuideId!=='string'||s.settings.localGuideId.length>100||!/^[A-Za-z0-9_-]*$/.test(s.settings.localGuideId)))throw Error('Invalid local guide setting.');
 if(s.settings.frostRelevant!==undefined&&typeof s.settings.frostRelevant!=='boolean')throw Error('Invalid local frost setting.');
 const unique=arr=>{if(arr.some(x=>!x||typeof x!=='object'||Array.isArray(x)))throw Error('Invalid record.');const ids=arr.map(x=>x.id);if(ids.some(x=>!safeId(x))||new Set(ids).size!==ids.length)throw Error('Duplicate or invalid record identifiers.')};
 for(const a of ['beds','plantings','events','notes','customCrops'])unique(s[a]);
 for(const b of s.beds){if(typeof b.name!=='string'||b.name.length>100||![[3,4],[3,5],[4,5],[5,7]].some(x=>x[0]===b.rows&&x[1]===b.cols)||typeof b.archived!=='boolean')throw Error('Invalid bed.');}
 for(const c of s.customCrops)if(typeof c.name!=='string'||!c.name.trim()||c.name.length>100||(c.ro!=null&&(typeof c.ro!=='string'||c.ro.length>100))||(c.icon!=null&&(typeof c.icon!=='string'||c.icon.length>100))||(c.tint!=null&&(typeof c.tint!=='string'||!/^#(?:[0-9a-f]{3}|[0-9a-f]{4}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(c.tint))))throw Error('Invalid custom crop.');
 if(s.favorites.some(x=>!safeId(x))||new Set(s.favorites).size!==s.favorites.length)throw Error('Invalid favourites.');
 const stages=['planned','nursery','hardening','growing','harvesting','dormant','ended','failed'];
 for(const p of s.plantings){
  if(!stages.includes(p.stage)||!['direct','indoor','transplant','established'].includes(p.method)||!safeId(p.cropId)||!Number.isInteger(p.quantity)||p.quantity<1||p.quantity>10000||!validDate(p.createdOn)||!Array.isArray(p.cells)||new Set(p.cells).size!==p.cells.length||!p.schedule)throw Error('Invalid planting.');
  for(const k of ['sownOn','transplantedOn','establishedOn','endedOn'])if(p[k]!==null&&!validDate(p[k]))throw Error('Invalid lifecycle date.');
  if(p.endedOn&&p.endedOn<(p.sownOn||p.transplantedOn||p.establishedOn||p.createdOn))throw Error('Ending cannot precede planting.');
  if(p.parentId===p.id)throw Error('A planting cannot be its own parent.');
  if(p.sownOn&&p.transplantedOn&&p.sownOn>p.transplantedOn)throw Error('Transplant cannot precede sowing.');
  if(p.bedId){const b=s.beds.find(b=>b.id===p.bedId);if(!b||!p.cells.length||p.cells.some(c=>!Number.isInteger(c)||c<0||c>=b.rows*b.cols))throw Error('Invalid bed allocation.');if(active(p)&&!available(s,p.bedId,p.cells,p.id))throw Error('Overlapping active planting areas.');}else if(p.cells.length)throw Error('Unallocated planting has cells.');if(p.parentId&&!s.plantings.some(x=>x.id===p.parentId))throw Error('Missing parent planting.');if(p.establishedYear!=null&&(!Number.isInteger(p.establishedYear)||p.establishedYear<1900||p.establishedYear>Number(s.today.slice(0,4))))throw Error('Invalid establishment year.');
  for(const k of ['moisture','weed','feed'])if(!Number.isInteger(p.schedule[k])||p.schedule[k]<0||p.schedule[k]>90)throw Error('Invalid reminder interval.');
  if(p.maturity&&((p.maturity.source!=null&&(typeof p.maturity.source!=='string'||p.maturity.source.length>500))||!['sownOn','transplantedOn','establishedOn'].includes(p.maturity.basis)||!Number.isInteger(p.maturity.min)||!Number.isInteger(p.maturity.max)||p.maturity.min<1||p.maturity.max<p.maturity.min||p.maturity.max>2000))throw Error('Invalid maturity estimate.');
 }
 for(const e of s.events){const p=s.plantings.find(p=>p.id===e.plantingId);if(!p||!validDate(e.date)||!['sown','transplanted','sprouted','watered','moist','rain','weed','feed','harvest','hardening','ended','failed','other'].includes(e.type)||typeof e.note!=='string'||e.note.length>20000)throw Error('Invalid event.');if(e.date<(p.sownOn||p.transplantedOn||p.establishedOn||p.createdOn)||(p.endedOn&&e.date>p.endedOn))throw Error('Event falls outside the planting history.');}
 for(const n of s.notes)if(!validDate(n.date)||typeof n.text!=='string'||n.text.length>20000||(n.bedId&&!s.beds.some(b=>b.id===n.bedId))||(n.photo&&!/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(n.photo)))throw Error('Invalid note.');
 const resolutionKeys=new Set();for(const r of s.resolutions){const match=r&&typeof r.key==='string'&&r.key.match(/^(.*):(moisture|weed|feed|harvest):(\d{4}-\d{2}-\d{2})$/);if(!match||!s.plantings.some(p=>p.id===match[1])||!validDate(match[3])||resolutionKeys.has(r.key)||!['skip','snooze'].includes(r.action)||(r.action==='snooze'&&(!validDate(r.until)||r.until<=match[3])))throw Error('Invalid task resolution.');resolutionKeys.add(r.key);}
 return s;
}
export function harvestWindow(p){if(!p.maturity||!p[p.maturity.basis])return null;return {start:addDays(p[p.maturity.basis],p.maturity.min),end:addDays(p[p.maturity.basis],p.maturity.max)}}
export function tasks(s,day=s.today,includeUpcoming=false){const out=[];for(const p of s.plantings){if(!active(p)||['planned','dormant'].includes(p.stage)||(p.bedId&&s.beds.find(b=>b.id===p.bedId)?.archived))continue;
 const base=p.transplantedOn||p.sownOn||p.establishedOn||p.createdOn;if(base>day)continue;
 const ev=s.events.filter(e=>e.plantingId===p.id&&e.date<=day);
 for(const kind of ['moisture','weed','feed','harvest']){
  if((kind==='weed'||kind==='feed')&&['nursery','hardening'].includes(p.stage))continue;
  let interval=p.schedule[kind];let anchor=base;
  const types={moisture:['watered','moist'],weed:['weed'],feed:['feed'],harvest:['harvest']}[kind];
  const prev=ev.filter(e=>types.includes(e.type)).sort((a,b)=>a.date.localeCompare(b.date)).at(-1);
  let due;
  if(kind==='harvest'){const w=harvestWindow(p);if(!w||!['growing','harvesting'].includes(p.stage))continue;interval=7;anchor=prev?.date||w.start;due=prev?addDays(anchor,7):w.start;}else{if(!interval)continue;anchor=prev?.date&&prev.date>base?prev.date:base;due=addDays(anchor,interval)}
  let key=p.id+':'+kind+':'+due;
  // Skipping advances only this occurrence. Snoozing preserves its stable identity.
  for(let guard=0;guard<=s.resolutions.length;guard++){const r=s.resolutions.find(r=>r.key===key);if(r?.action==='skip'){due=addDays(due,interval);key=p.id+':'+kind+':'+due;continue}if(r?.action==='snooze')due=r.until;break}
  if(includeUpcoming||due<=day)out.push({key,plantingId:p.id,kind,due,quantity:p.quantity,rain:kind==='moisture'&&ev.some(e=>e.type==='rain'&&e.date>=anchor),overdue:days(day,due)});
 }
 }return out.sort((a,b)=>a.due.localeCompare(b.due))}
export function nextCareCheck(s,plantingId,eventType){const kind={watered:'moisture',moist:'moisture',rain:'moisture',weed:'weed',feed:'feed',harvest:'harvest'}[eventType];return tasks(s,s.today,true).find(t=>t.plantingId===plantingId&&(!kind||t.kind===kind))||null}
export function recordEvent(s,plantingId,type,note='',date=s.today){const p=s.plantings.find(x=>x.id===plantingId);if(!p||!active(p))throw Error('This planting is no longer active.');if(!['sown','transplanted','sprouted','watered','moist','rain','weed','feed','harvest','hardening','ended','failed','other'].includes(type)||typeof note!=='string'||note.length>20000)throw Error('Invalid care event.');if(!validDate(date)||date>s.today||date<(p.sownOn||p.transplantedOn||p.establishedOn||p.createdOn))throw Error('Choose a date within this planting’s history.');if(type==='harvest'&&!['growing','harvesting'].includes(p.stage))throw Error('Harvest can only be recorded for a growing or harvesting planting.');if(['ended','failed'].includes(type)&&s.events.some(e=>e.plantingId===plantingId&&e.date>date))throw Error('The end date cannot precede recorded care.');s.events.push({id:id(),plantingId,type,date,note});if(type==='harvest')p.stage='harvesting';if(type==='ended'||type==='failed'){p.stage=type;p.endedOn=date;}return s}
export async function checksum(data){const raw=new TextEncoder().encode(JSON.stringify(data));return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',raw))).map(b=>b.toString(16).padStart(2,'0')).join('')}
export async function encodeBackup(s){validateState(s);return JSON.stringify({format:'sprout-soil-backup',version:VERSION,exportedAt:new Date().toISOString(),checksum:await checksum(s),data:s},null,2)}
export async function decodeBackup(raw){if(typeof raw!=='string')throw Error('This file is not valid JSON.');if(raw.length>4500000)throw Error('Backup exceeds the prototype’s 4.5 MB limit.');let b;try{b=JSON.parse(raw)}catch{throw Error('This file is not valid JSON.')}if(!b||typeof b!=='object'||b.format!=='sprout-soil-backup'||b.version!==VERSION)throw Error('This is not a supported Sprout & Soil backup.');if(await checksum(b.data)!==b.checksum)throw Error('Backup checksum does not match. Nothing was changed.');return validateState(b.data)}
export class GardenStore{
 constructor(storage,key='sprout-soil-v2'){this.storage=storage;this.key=key;this.expectedRaw=undefined;}
 load(){const raw=this.storage.getItem(this.key);const result=raw?validateState(JSON.parse(raw)):null;this.expectedRaw=raw;return result;}
 save(s){validateState(s);const raw=JSON.stringify(s);if(raw.length>3500000)throw Error('Local storage is nearly full. Export a backup before adding more photos.');const previous=this.storage.getItem(this.key);if(this.expectedRaw!==undefined&&previous!==this.expectedRaw)throw Error('This garden changed in another tab. Reload before saving to avoid overwriting it.');let snapshots=this.snapshots();
  if(previous){let old;try{old=validateState(JSON.parse(previous))}catch{this.storage.setItem(this.key+'-recovery',previous)}if(old){snapshots.unshift({at:new Date().toISOString(),data:old});snapshots=snapshots.slice(0,5);this.storage.setItem(this.key+'-snapshots',JSON.stringify(snapshots));}}
  this.storage.setItem(this.key,raw);if(this.storage.getItem(this.key)!==raw)throw Error('Could not verify local save.');this.expectedRaw=raw;return s;
 }
 snapshots(){try{const records=JSON.parse(this.storage.getItem(this.key+'-snapshots')||'[]');if(!Array.isArray(records))return [];return records.filter(x=>{try{if(!x||typeof x.at!=='string'||!Number.isFinite(Date.parse(x.at)))return false;validateState(x.data);return true}catch{return false}}).slice(0,5)}catch{return []}}
}

export function transplant(s,plantingId,{bedId,cells,quantity,date}){const p=s.plantings.find(x=>x.id===plantingId);if(!p||p.bedId||!['nursery','hardening'].includes(p.stage))throw Error('Choose an active nursery batch.');if(!Number.isInteger(quantity)||quantity<1||quantity>p.quantity)throw Error('Transplant between 1 and the number of seedlings available.');if(!validDate(date)||date>s.today||date<(p.sownOn||p.createdOn))throw Error('Invalid transplant date.');const bed=s.beds.find(b=>b.id===bedId&&!b.archived);if(!bed||!Array.isArray(cells)||!cells.length||new Set(cells).size!==cells.length||cells.some(c=>!Number.isInteger(c)||c<0||c>=bed.rows*bed.cols)||!available(s,bedId,cells))throw Error('Choose an empty growing footprint.');let target=p;if(quantity<p.quantity){target=structuredClone(p);target.id=id();target.parentId=p.id;target.quantity=quantity;p.quantity-=quantity;s.plantings.push(target);for(const e of s.events.filter(e=>e.plantingId===p.id&&e.date<=date)){s.events.push({...e,id:id(),plantingId:target.id,note:e.note,inheritedFrom:e.id})}}target.bedId=bedId;target.cells=cells;target.transplantedOn=date;target.stage='growing';s.events.push({id:id(),plantingId:target.id,type:'transplanted',date,note:quantity+' seedlings moved; original sowing date preserved.'});return target;}
