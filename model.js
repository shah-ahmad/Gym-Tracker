export const STORAGE_KEY='gymtracker.v1';
export const today=()=>{const d=new Date();return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;};
export const uid=()=>crypto.randomUUID();
export function initialState(){const names=[['Bench press','Chest'],['Incline dumbbell press','Chest'],['Push-up','Chest'],['Pull-up','Back'],['Lat pulldown','Back'],['Barbell row','Back'],['Shoulder press','Shoulders'],['Lateral raise','Shoulders'],['Biceps curl','Arms'],['Triceps pushdown','Arms'],['Squat','Legs'],['Leg press','Legs'],['Plank','Core']];const exercises=names.map(([name,group],i)=>({id:`e${i}`,name,group,equipment:'',notes:'',description:'',secondary:'',type:'Compound'}));const plans=[['Push day',[0,1,6,9]],['Pull day',[3,4,5,8]],['Leg day',[10,11]],['Full body',[0,5,10,12]]].map(([name,ids],i)=>({id:`p${i}`,name,description:'',items:ids.map(n=>({exerciseId:`e${n}`,name:exercises[n].name,sets:3,reps:10,weight:0}))}));return {version:1,profile:{name:'Ahmad Shah',email:'',weightUnit:'kg',waterUnit:'ml'},settings:{theme:'teal',density:'compact',weekStart:1,timeFormat:'24',workoutReminder:true,waterReminder:true,weeklySummary:true},goals:{workouts:5,water:3000,weight:60},exercises,plans,water:[],weights:[],sessions:[],attendance:[],active:null};}
export function loadState(storage){const raw=storage.getItem(STORAGE_KEY);if(!raw)return initialState();let s;try{s=JSON.parse(raw);}catch{throw new Error('Saved data could not be read. Your existing data has not been overwritten.');}if(!s||s.version!==1||!['exercises','plans','water','weights','sessions'].every(k=>Array.isArray(s[k]))||!s.profile||!s.settings||!s.goals)throw new Error('Saved data could not be read. Your existing data has not been overwritten.');if(s.attendance===undefined)s.attendance=[];else if(!Array.isArray(s.attendance))throw new Error('Saved data could not be read. Your existing data has not been overwritten.');return s;}
export function persist(storage,state){storage.setItem(STORAGE_KEY,JSON.stringify(state));}
export function number(value,label,min=0,max=100000,integer=false){const n=Number(value);if(String(value).trim()===''||!Number.isFinite(n)||n<min||n>max||(integer&&!Number.isInteger(n)))throw new Error(`${label} must be ${integer?'a whole number':'a number'} between ${min} and ${max}.`);return n;}
export function validDate(value){if(!/^\d{4}-\d{2}-\d{2}$/.test(value)||Number.isNaN(Date.parse(value+'T12:00:00'))||new Date(value+'T12:00:00Z').toISOString().slice(0,10)!==value||value>today())throw new Error('Choose a valid date that is not in the future.');return value;}
export const volume=session=>session.items.reduce((sum,x)=>sum+x.sets*x.reps*x.weight,0);
export function weekDates(offset=0,start=1){const d=new Date(today()+'T12:00:00');d.setDate(d.getDate()-((d.getDay()-start+7)%7)+offset*7);return Array.from({length:7},(_,i)=>{const x=new Date(d);x.setDate(x.getDate()+i);return `${x.getFullYear()}-${String(x.getMonth()+1).padStart(2,'0')}-${String(x.getDate()).padStart(2,'0')}`;});}
export function completeSession(s,items,now=Date.now()){if(!s.active)throw new Error('Start a session first.');if(!items.length)throw new Error('Record at least one completed exercise.');const session={id:uid(),planName:s.active.planName,date:s.active.date,startedAt:s.active.startedAt,duration:Math.max(0,Math.floor((now-s.active.startedAt)/1000)),items:structuredClone(items)};s.sessions.push(session);s.active=null;return session;}
export const countInDates=(sessions,dates)=>{const set=new Set(dates);return sessions.filter(s=>set.has(s.date)).length;};
export function weeklyTrend(sessions,start=1){const thisWeek=countInDates(sessions,weekDates(0,start)),lastWeek=countInDates(sessions,weekDates(-1,start)),diff=thisWeek-lastWeek;return {thisWeek,lastWeek,diff,trend:diff>0?'up':diff<0?'down':'same'};}
export function monthlyCount(sessions,offset=0,now=new Date()){const d=new Date(now.getFullYear(),now.getMonth()+offset,1),key=`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}`;return sessions.filter(s=>typeof s.date==='string'&&s.date.startsWith(key+'-')).length;}
export const goalPercent=(current,goal)=>{const g=Number(goal),c=Number(current);return g>0&&Number.isFinite(c)&&c>0?Math.min(100,Math.round(c/g*100)):0;};
export const recentSessions=(sessions,limit=4)=>[...sessions].sort((a,b)=>b.date.localeCompare(a.date)||(b.startedAt||0)-(a.startedAt||0)).slice(0,limit);
const sessionList=state=>Array.isArray(state?.sessions)?state.sessions:[];
export const totalSessions=state=>sessionList(state).length;
export function averageSessionMinutes(state){const list=sessionList(state);if(!list.length)return 0;const seconds=list.reduce((n,s)=>n+(Number(s.duration)||0),0);return Math.round(seconds/list.length/60*10)/10;}
export const totalVolume=state=>sessionList(state).reduce((n,s)=>n+(Array.isArray(s.items)?volume(s):0),0);
export function weeklyWaterAverage(history){if(!Array.isArray(history)||!history.length)return 0;return Math.round(history.reduce((n,h)=>n+(Number(h?.total)||0),0)/history.length);}
export function weightChange(entries){if(!Array.isArray(entries)||entries.length<2)return null;const latest=Number(entries[0]?.weightKg),oldest=Number(entries[entries.length-1]?.weightKg);if(!Number.isFinite(latest)||!Number.isFinite(oldest))return null;return Math.round((latest-oldest)*10)/10||0;}
export const API_BASE='http://127.0.0.1:8000',TOKEN_KEY='gymtracker.token',WATER_GOAL_KEY='gymtracker.waterGoal',DEFAULT_WATER_GOAL=2500,QUICK_ADD_AMOUNTS=[250,500,750];
export class AuthError extends Error{constructor(message='You are not logged in. Sign in to track water.'){super(message);this.name='AuthError';}}
const read=(storage,key)=>{try{return storage.getItem(key);}catch{return null;}};
export const getToken=storage=>read(storage,TOKEN_KEY)||null;
export function getWaterGoal(storage){const n=Number(read(storage,WATER_GOAL_KEY));return Number.isInteger(n)&&n>=1&&n<=20000?n:DEFAULT_WATER_GOAL;}
export function setWaterGoal(storage,value){const n=number(value,'Daily water goal',1,20000,true);storage.setItem(WATER_GOAL_KEY,String(n));return n;}
export function formatDetail(detail){if(typeof detail==='string')return detail;if(Array.isArray(detail)){const parts=detail.map(d=>{if(typeof d==='string')return d;const msg=String(d?.msg||'').replace(/^Value error,\s*/i,'');const field=Array.isArray(d?.loc)?d.loc.filter(x=>x!=='body'&&typeof x==='string').at(-1):'';return msg?(field?`${field}: ${msg}`:msg):'';}).filter(Boolean);return parts.join('; ');}return '';}
export function friendlyError(e,fallback='Something went wrong. Please try again.'){const m=typeof e==='string'?e:e instanceof Error?e.message:'';if(!m||e instanceof TypeError||e instanceof ReferenceError||e instanceof RangeError||/\[object |Error:|\n\s+at /.test(m))return fallback;return m;}
const statusMessage=status=>status>=500?`The server had a problem (${status}). Please try again in a moment.`:status===404?'The server could not find that (404).':status===422||status===400?`The server rejected that request (${status}). Check your input and try again.`:`Request failed (${status}).`;
export async function apiRequest(path,{method='GET',body,token,fetchImpl=globalThis.fetch,base=API_BASE}={}){
  if(!token)throw new AuthError();
  let res;
  try{res=await fetchImpl(base+path,{method,headers:{Authorization:`Bearer ${token}`,...(body?{'Content-Type':'application/json'}:{})},body:body?JSON.stringify(body):undefined});}
  catch{throw new Error(`Could not reach the server at ${base}. Is the backend running?`);}
  if(res.status===401||res.status===403)throw new AuthError('Your session has expired. Please sign in again.');
  if(!res.ok){let raw;try{raw=(await res.json()).detail;}catch{}const detail=typeof raw==='string'?raw:'',text=formatDetail(raw);throw Object.assign(new Error((text&&text!=='Not Found'&&text!=='Method Not Allowed'?text:'')||statusMessage(res.status)),{status:res.status,detail});}
  try{return await res.json();}catch{throw new Error('The server sent a response that could not be read. Please try again.');}
}
export const normalizeEntry=e=>({id:e.id,amount:Number(e.amount_ml)||0,date:e.date,createdAt:e.created_at});
export function normalizeToday(data){const entries=(data?.entries||[]).map(normalizeEntry).sort((a,b)=>String(b.createdAt).localeCompare(String(a.createdAt)));return {date:data?.date||today(),total:Number(data?.total_ml)||0,entries};}
export const normalizeHistory=rows=>(Array.isArray(rows)?rows:[]).map(r=>({date:r.date,total:Number(r.total_ml)||0})).sort((a,b)=>b.date.localeCompare(a.date));
export const fetchWaterToday=(token,opts={})=>apiRequest('/api/water/today',{...opts,token}).then(normalizeToday);
export const fetchWaterHistory=(token,days=7,opts={})=>apiRequest(`/api/water/history?days=${days}`,{...opts,token}).then(normalizeHistory);
export const addWaterEntry=(token,amountMl,opts={})=>apiRequest('/api/water',{...opts,token,method:'POST',body:{amount_ml:number(amountMl,'Water amount',1,5000,true)}}).then(normalizeEntry);
export async function logWaterAndRefresh(token,amountMl,opts={}){await addWaterEntry(token,amountMl,opts);const [todayData,history]=await Promise.all([fetchWaterToday(token,opts),fetchWaterHistory(token,7,opts)]);return {today:todayData,history};}
export const formatHistoryDay=(date,now=today())=>{if(date===now)return 'Today';const y=new Date(now+'T12:00:00');y.setDate(y.getDate()-1);if(date===`${y.getFullYear()}-${String(y.getMonth()+1).padStart(2,'0')}-${String(y.getDate()).padStart(2,'0')}`)return 'Yesterday';return new Date(date+'T12:00:00').toLocaleDateString(undefined,{weekday:'short',month:'short',day:'numeric'});};
export const normalizeWeightEntry=e=>({id:e.id,weightKg:Number(e.weight_kg)||0,date:e.date});
export const normalizeWeightHistory=rows=>(Array.isArray(rows)?rows:[]).map(normalizeWeightEntry).sort((a,b)=>b.date.localeCompare(a.date));
export const fetchWeightHistory=(token,days=30,opts={})=>apiRequest(`/api/weight/history?days=${days}`,{...opts,token}).then(normalizeWeightHistory);
export const logWeightEntry=(token,weightKg,date,opts={})=>{const body={weight_kg:number(weightKg,'Weight',0.1,500)};if(date)body.date=validDate(date);return apiRequest('/api/weight',{...opts,token,method:'POST',body}).then(normalizeWeightEntry);};
export async function logWeightAndRefresh(token,weightKg,date,days=30,opts={}){await logWeightEntry(token,weightKg,date,opts);return fetchWeightHistory(token,days,opts);}
// ---- Gym attendance (GymSession: duration is in MINUTES, unlike workout session.duration in seconds) ----
const TZ_SUFFIX=/(Z|[+-]\d{2}:?\d{2})$/i;
const isoOrNull=v=>{if(v===null||v===undefined||v==='')return null;const t=String(v);return TZ_SUFFIX.test(t)?t:t+'Z';};
export function normalizeAttendance(raw){const r=raw||{},d=r.duration,n=Number(d);return {id:r.id,user_id:r.user_id??r.userId??null,check_in:isoOrNull(r.check_in??r.checkIn),check_out:isoOrNull(r.check_out??r.checkOut),duration:d===null||d===undefined||d===''||!Number.isFinite(n)?null:n};}
const attList=x=>Array.isArray(x)?x:Array.isArray(x?.attendance)?x.attendance:[];
export const activeGymSession=x=>attList(x).find(r=>{const n=normalizeAttendance(r);return n.check_in&&n.check_out===null;})||null;
export function checkInGym(s,nowIso=new Date().toISOString()){if(!Array.isArray(s.attendance))s.attendance=[];if(activeGymSession(s))throw new Error('You are already checked in.');if(Number.isNaN(Date.parse(nowIso)))throw new Error('Invalid check-in time.');const rec={id:uid(),user_id:null,check_in:nowIso,check_out:null,duration:null};s.attendance.push(rec);return rec;}
export function checkOutGym(s,nowIso=new Date().toISOString()){const rec=activeGymSession(s);if(!rec)throw new Error('You are not checked in.');const inMs=Date.parse(normalizeAttendance(rec).check_in),outMs=Date.parse(nowIso);if(!Number.isFinite(outMs)||outMs<inMs)throw new Error('Check-out time cannot be before check-in.');rec.check_out=nowIso;rec.duration=Math.max(1,Math.round((outMs-inMs)/60000));return rec;}
export function localDateOf(iso){const d=new Date(iso);return Number.isNaN(d.getTime())?null:`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;}
export function attendanceWeeklyStats(rows,weekStart=1,offset=0){const dates=weekDates(offset,weekStart),set=new Set(dates),done=attList(rows).map(normalizeAttendance).filter(r=>r.check_in&&r.check_out&&set.has(localDateOf(r.check_in)));return {week_start:dates[0],sessions:done.length,total_minutes:done.reduce((n,r)=>n+(r.duration||0),0)};}
const sortAttendance=rows=>rows.map(normalizeAttendance).sort((a,b)=>Date.parse(b.check_in)-Date.parse(a.check_in));
// Falls back to local storage while the backend routes do not exist yet (405, or FastAPI's generic 404 "Not Found"), and when there is no token.
const isMissingRoute=e=>e?.status===405||(e?.status===404&&(!e.detail||e.detail==='Not Found'));
const attStorage=opts=>opts.storage||globalThis.localStorage;
const localHistory=opts=>sortAttendance(loadState(attStorage(opts)).attendance);
export async function fetchGymHistory(token,opts={}){if(!token)return {rows:localHistory(opts),source:'local'};try{const data=await apiRequest('/api/gym/history',{...opts,token});return {rows:sortAttendance(Array.isArray(data)?data:[]),source:'api'};}catch(e){if(isMissingRoute(e))return {rows:localHistory(opts),source:'local'};throw e;}}
function gymLocalAction(fn,opts){const st=attStorage(opts),s=loadState(st),record=fn(s,opts.nowIso||new Date().toISOString());persist(st,s);return {record:normalizeAttendance(record),source:'local'};}
async function gymAction(path,fn,token,opts){if(!token)return gymLocalAction(fn,opts);try{return {record:normalizeAttendance(await apiRequest(path,{...opts,token,method:'POST'})),source:'api'};}catch(e){if(isMissingRoute(e))return gymLocalAction(fn,opts);throw e;}}
export const checkInGymApi=(token,opts={})=>gymAction('/api/gym/check-in',checkInGym,token,opts);
export const checkOutGymApi=(token,opts={})=>gymAction('/api/gym/check-out',checkOutGym,token,opts);
