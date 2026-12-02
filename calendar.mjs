export const periods=['Cours','Blocus','Examens'];
export const shift=(d,n)=>new Date(Date.parse(d+'T12:00:00Z')+n*86400000).toISOString().slice(0,10);
export function availability(cal,d){const p=cal.periods.find(p=>p.start&&p.end&&d>=p.start&&d<=p.end);const i=(new Date(d+'T12:00:00Z').getUTCDay()+6)%7;return cal.exceptions[d]??(p?cal.templates[p.name][i]:cal.templates.Cours[i]);}
export function daysFor(cal,start,end){const days=[];for(let d=start;d<=end&&days.length<370;d=shift(d,1))days.push({date:d,minutes:availability(cal,d)});return days;}
export function validPeriods(p){return p.every(x=>(!x.start&&!x.end)||(x.start&&x.end&&x.start<=x.end))&&!p.some((x,i)=>x.start&&p.some((y,j)=>j>i&&y.start&&x.start<=y.end&&y.start<=x.end));}
