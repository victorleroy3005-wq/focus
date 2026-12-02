// focus. — moteur local, minutes entières, dates ISO.
const dayms=86400000;
const shift=(d,n)=>new Date(Date.parse(d)+n*dayms).toISOString().slice(0,10);
const num=x=>Math.max(0,Number(x)||0);
export function estimate(s){return Math.max(0,num(s.ects)*1800-num(s.supervisedMinutes));}
export function adaptEstimate(previous, samples){
 const valid=samples.filter(x=>x.slides>0&&x.minutes>0);
 if(valid.length<3)return previous;
 const rate=valid.reduce((a,x)=>a+x.minutes,0)/valid.reduce((a,x)=>a+x.slides,0);
 return Math.max(previous*.75,Math.min(previous*1.25,rate));
}
export function plan(subjects,days){
 days=[...days].sort((a,b)=>a.date.localeCompare(b.date));
 const tasks=[], margins=[];
 for(const s of subjects){
  const totalSlides=s.chapters.reduce((a,c)=>a+num(c.slides),0);
  const chapters=s.chapters.map(c=>{
   const target=c.targetMinutes??(totalSlides?(s.targetMinutes??estimate(s))*num(c.slides)/totalSlides:0);
   const structured=c.slides!=null||c.targetMinutes!=null;
   const fraction=c.slides?Math.min(1,num(c.learnedSlides)/c.slides):0;
   const learning=c.mastered?0:Math.round(num(c.remaining??target*(1-fraction)));
   return {c,structured,learning,target};
  });
  const learn=chapters.reduce((a,x)=>a+x.learning,0);
  const review=chapters.reduce((a,x)=>a+(x.structured?Math.round(x.target*.15):0),0);
  const available=days.filter(d=>!s.exam||d.date<s.exam);
  let margin=0;
  if(s.exam&&review){for(let n=5;n>=1;n--){const cutoff=shift(s.exam,-n);const before=available.filter(d=>d.date<cutoff).reduce((a,d)=>a+num(d.minutes)*.85,0);const after=available.filter(d=>d.date>=cutoff).reduce((a,d)=>a+num(d.minutes)*.85,0);if(before>=learn&&after>=review){margin=n;break;}}}
  const cutoff=s.exam?shift(s.exam,-margin):null;
  margins.push({subject:s.name,days:margin,learningDeadline:cutoff});
  for(const {c,structured,learning,target} of chapters){
   const base={subject:s.name,chapter:c.name,subjectId:s.id,chapterId:c.id,ects:num(s.ects),exam:s.exam,last:-7,reviewDue:c.reviewDue};
   const add=(activity,remaining,deadline,earliest=null,dependency=null)=>{const t={...base,activity,remaining:Math.round(num(remaining)),deadline,earliest,dependency};if(t.remaining)tasks.push(t);return t;};
   if(c.prepDeadline){add(c.prepActivity,c.prepMinutes,c.prepDeadline);tasks.at(-1)&&c.prepMinutes&&(tasks.at(-1).exam=c.prepDeadline);continue;}
   const read=add('Lecture',structured&&!c.mastered&&c.slides&&c.readFirst?target*.15*Math.max(0,1-num(c.readSlides)/c.slides):0,cutoff);
   const study=add('Apprentissage',learning,cutoff,null,read);
   const exercise=add('Exercices',c.mastered?0:Math.max(0,num(c.exerciseMinutes)-num(c.exerciseDone)),s.exam,null,study);
   if(structured&&s.exam)add('Révision',Math.max(0,(c.reviewMinutes??target*.15)-num(c.reviewDone)),s.exam,c.reviewDue?null:margin?cutoff:null,c.reviewDue?null:exercise.remaining?exercise:study);
  }
 }
 const result=[];
 for(let i=0;i<days.length;i++){
  const d=days[i];let left=Math.floor(num(d.minutes));const blocks=[];
  while(left>=15){
   const prev=blocks.at(-1);const pause=prev?(prev.minutes>=75?15:prev.minutes>=45?10:5):0;
   if(left-pause<15)break;
   const eligible=tasks.filter(t=>t.remaining>0&&(!t.dependency||t.dependency.remaining===0)&&(!t.exam||d.date<t.exam)&&(!t.earliest||d.date>=t.earliest));
   if(!eligible.length)break;
   const score=t=>{const future=days.slice(i).filter(x=>!t.deadline||x.date<t.deadline).reduce((a,x)=>a+num(x.minutes)*.85,0);return t.remaining/Math.max(30,future)*100+Math.min(14,i-t.last)*.7+t.ects*.2+(t.activity==='Révision'&&t.reviewDue?15:0)+(t.deadline&&d.date>=t.deadline?100:0);};
   eligible.sort((a,b)=>score(b)-score(a));const t=eligible[0];
   const cap=left-pause>90&&left-pause<135?Math.ceil((left-pause-10)/2):90;const n=Math.min(cap,left-pause,t.remaining);if(pause)blocks.push({type:'pause',minutes:pause});
   blocks.push({type:'study',activity:t.activity,subject:t.subject,chapter:t.chapter,subjectId:t.subjectId,chapterId:t.chapterId,minutes:n});left-=n+pause;t.remaining-=n;t.last=i;
  }
  result.push({...d,blocks,unused:left});
 }
 return {days:result,margins,remaining:tasks.filter(t=>t.remaining>0).map(({subject,chapter,activity,remaining,deadline})=>({subject,chapter,activity,remaining,deadline}))};
}
