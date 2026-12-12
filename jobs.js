// Keep input and animation available between scenery decodes.
const waiting=[];
let active=0,queued=false;
function pump(){
  queued=false;
  if(active>=3||!waiting.length)return;
  const job=waiting.shift();active++;
  Promise.resolve().then(job.start).then(job.resolve,job.reject).finally(()=>{active--;wake();});
  wake();
}
function wake(){
  if(queued||active>=3||!waiting.length)return;
  queued=true;
  if(globalThis.scheduler?.postTask)globalThis.scheduler.postTask(pump,{priority:'user-visible'});
  else setTimeout(pump,0);
}
export function schedule(start,priority=2){
  return new Promise((resolve,reject)=>{
    waiting.push({start,priority,resolve,reject});
    waiting.sort((a,b)=>a.priority-b.priority);wake();
  });
}
