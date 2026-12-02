// Import des événements Hyperplanning explicites (UTC), sans données enseignants.
const day = new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Brussels',year:'numeric',month:'2-digit',day:'2-digit'});
const decode=s=>s.replace(/\\n/gi,'\n').replace(/\\([,;\\])/g,'$1');
const norm=s=>s.normalize('NFD').replace(/\p{Diacritic}/gu,'').toLowerCase().trim();
function instant(s){if(!/^\d{8}T\d{6}Z$/.test(s))return NaN;return Date.parse(s.replace(/^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})Z$/,'$1-$2-$3T$4:$5:$6Z'));}
export function parseCalendar(text){
 if(!text.includes('BEGIN:VCALENDAR'))throw Error('Calendrier invalide');
 const events=[],warnings=[],seen=new Map();
 for(const block of text.replace(/\r?\n[ \t]/g,'').match(/BEGIN:VEVENT\r?\n[\s\S]*?END:VEVENT/g)||[]){
 const p={};for(const line of block.split(/\r?\n/)){const i=line.indexOf(':');if(i>0)p[line.slice(0,i).split(';')[0]]=decode(line.slice(i+1));}
 if(p.STATUS==='CANCELLED')continue;
 if(p.RRULE||p.RDATE||p.EXDATE||p['RECURRENCE-ID']){warnings.push('Récurrence à vérifier');continue;}
 const start=instant(p.DTSTART||''),end=instant(p.DTEND||'');if(!Number.isFinite(start)||!Number.isFinite(end)||end<=start){warnings.push('Horaire non pris en charge');continue;}
 const desc=p.DESCRIPTION||'',subject=desc.match(/^Matière:\s*([^\n]+)/m)?.[1]?.trim()||'',m=subject.match(/^([\w-]+)\s+-\s+(.+)$/),type=desc.match(/^Type:\s*([^\n]+)/m)?.[1]?.trim()||p.CATEGORIES||'',n=norm(type);
 const kind=/^(test|exercice cote|examen oral|examen ecrit|exam ecrit|exam oral|interrogation)$/.test(n)?'evaluation':n==='tp'?'tp':/^(cours|td|exercices?)$/.test(n)?'teaching':'other';
 const code=m?.[1]||null,name=m?.[2]||null,key=[code||p.SUMMARY,start,end,n].join('|');const groups=(desc.match(/^TD\(s\):[ \t]*([^\n]*)/m)?.[1]||'').split(',').map(x=>x.trim()).filter(x=>x&&x!=='(-)'&&x!=='-');if(seen.has(key)){const prior=seen.get(key);prior.groups=prior.groups.length&&groups.length?[...new Set([...prior.groups,...groups])]:[];continue;}
 const item={groups,id:p.UID||key,code,name,type,kind,start,end,date:day.format(start),minutes:(end-start)/60000};events.push(item);seen.set(key,item);
 }
 return {events,warnings};
}
export function summarize(events,from,to){const subjects=new Map();for(const e of events){if(e.date<from||e.date>to||!e.code)continue;let s=subjects.get(e.code);if(!s){s={code:e.code,name:e.name,ects:null,supervisedMinutes:0,types:{},evaluations:[],practicals:[]};subjects.set(e.code,s);}if(e.kind!=='other'){s.supervisedMinutes+=e.minutes;s.types[e.type]=(s.types[e.type]||0)+e.minutes;}if(e.kind==='evaluation')s.evaluations.push(e);if(e.kind==='tp')s.practicals.push({...e,prepMinutes:60});}return [...subjects.values()];}
