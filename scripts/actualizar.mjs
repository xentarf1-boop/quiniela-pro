/* Alimenta data/stats.json. Lo ejecuta GitHub Actions; no usa claves.
   Si una fuente falla, conserva los datos anteriores de esa fuente y lo deja anotado en "canales". */
import {readFile,writeFile} from 'node:fs/promises';
import {gunzipSync} from 'node:zlib';
const FILE=new URL('../data/stats.json',import.meta.url),DAY=1440,NOW=Date.now()/6e4;
const REL='https://github.com/nflverse/nflverse-data/releases/download/',SDV='https://github.com/sportsdataverse/sportsdataverse-data/releases/download/',OMU='https://raw.githubusercontent.com/oladeeayo/open-matchday/master/data/';
const D=JSON.parse(await readFile(FILE,'utf8')),canales=D.canales||{};
const y=new Date(),SY=y.getMonth()<7?y.getFullYear()-1:y.getFullYear();
async function get(u,bin){for(let i=0;;i++){try{const r=await fetch(u,{signal:AbortSignal.timeout(180000)});if(!r.ok)throw Error('respuesta '+r.status);return bin?Buffer.from(await r.arrayBuffer()):await r.text()}catch(e){if(i>1)throw e;await new Promise(s=>setTimeout(s,3000*(i+1)))}}}
/* lector CSV con comillas y saltos de línea; keep limita las columnas para ahorrar memoria */
function csv(t,keep){const R=[];let row=[],c='',q=false,H=null;const end=()=>{row.push(c);c='';if(!H)H=row;else if(row.length>1){const o={};for(let i=0;i<H.length;i++)if(!keep||keep.has(H[i]))o[H[i]]=row[i];R.push(o)}row=[]};
 for(let i=0;i<t.length;i++){const ch=t[i];if(q){if(ch==='"'){if(t[i+1]==='"'){c+='"';i++}else q=false}else c+=ch}else if(ch==='"')q=true;else if(ch===','){row.push(c);c=''}else if(ch==='\n')end();else if(ch!=='\r')c+=ch}
 if(c||row.length)end();return R}
const num=x=>x===''||x==='NA'||x==null?null:+x;
function tzMin(d,time,tz){const[Y,m,dd]=d.split('-').map(Number),[h,mi]=(time||'12:00').split(':').map(Number),u=Date.UTC(Y,m-1,dd,h,mi);
 const off=x=>{const p=Object.fromEntries(new Intl.DateTimeFormat('en-US',{timeZone:tz,hourCycle:'h23',year:'numeric',month:'numeric',day:'numeric',hour:'numeric',minute:'numeric'}).formatToParts(x).map(q=>[q.type,+q.value]));return Date.UTC(p.year,p.month-1,p.day,p.hour,p.minute)-x};
 return(u-off(u-off(u)))/6e4}
const dayOf=d=>Math.round(Date.parse(d+'T00:00Z')/864e5);
const ix=(L,x)=>{let i=L.indexOf(x);if(i<0)i=L.push(x)-1;return i};
/* reemplaza la temporada actual conservando la anterior; protege contra descargas incompletas */
function season(c,L,win){const G=D.C[c].G,cur=G.filter(g=>g[5]),old=G.filter(g=>!g[5]),done=a=>a.filter(g=>g[3]!=null).length;
 if(!L.length||done(L)<done(cur)*.97)throw Error(`descarga incompleta: ${done(L)} jugados frente a ${done(cur)}`);
 for(const n of L)if(n[3]==null){const p=cur.find(g=>g[3]==null&&g[1]===n[1]&&g[2]===n[2]&&Math.abs(g[0]-n[0])<win*DAY);if(p)win>100?(p[7]&&(n[7]=p[7]),p[8]&&(n[8]=p[8])):c==='nba'&&p[7]&&n.push(...p.slice(7))}
 D.C[c].G=[...old,...L.sort((a,b)=>a[0]-b[0])];const add=done(L)-done(cur);return add>0?`${add} resultados nuevos`:'al día'}
async function canal(k,f){try{const n=await f();canales[k]={ok:1,at:new Date().toISOString(),n};console.log('OK  ',k,n)}catch(e){canales[k]={...canales[k],ok:0,err:String(e.message||e).slice(0,140),fallo:new Date().toISOString()};console.log('FALLA',k,e.message)}}

/* ---------- NFL ---------- */
const A={...D.nflAbbr};
await canal('NFL: calendario, resultados y cuotas',async()=>{const C=D.C.nfl,R=csv(await get(REL+'schedules/games.csv')).filter(r=>+r.season===SY&&r.game_type!=='PRE'&&A[r.home_team]&&A[r.away_team]);
 return season('nfl',R.map(r=>[tzMin(r.gameday,r.gametime||'13:00','America/New_York'),ix(C.T,A[r.home_team]),ix(C.T,A[r.away_team]),num(r.home_score),num(r.away_score),1,+r.week,ix(C.Q,r.home_qb_name||''),ix(C.Q,r.away_qb_name||''),num(r.home_moneyline),num(r.away_moneyline),+(r.location==='Neutral'),num(r.total_line)]),12)});
await canal('NFL: yardas, tercer down, zona roja, sacks y pérdidas',async()=>{
 const K=new Set('game_id,season_type,home_team,away_team,game_date,total_home_score,total_away_score,home_score,away_score,posteam,play_type,yards_gained,third_down_converted,third_down_failed,interception,fumble_lost,fumbled_1_team,fumble_recovery_1_team,sack,pass_attempt,rush_attempt,qb_kneel,fixed_drive,fixed_drive_result,drive_inside20,pass,rush,two_point_attempt'.split(','));
 const P=csv(gunzipSync(await get(`${REL}pbp/play_by_play_${SY}.csv.gz`,true)).toString('utf8'),K),W=csv(await get(`${REL}stats_team/stats_team_week_${SY}.csv`)),B={};
 for(const p of P){if(p.season_type==='PRE'||!A[p.posteam])continue;const g=B[p.game_id]=B[p.game_id]||{d:dayOf(p.game_date),h:p.home_team,a:p.away_team,hs:+p.home_score,as:+p.away_score,t:{}},t=g.t[p.posteam]=g.t[p.posteam]||{c3:0,a3:0,py:0,pn:0,ry:0,rn:0,to:0,rz:new Map()};
  if(p.third_down_converted==='1'){t.c3++;t.a3++}else if(p.third_down_failed==='1')t.a3++;
  if(p.two_point_attempt!=='1'){if(p.pass==='1'){t.pn++;t.py+=+p.yards_gained||0}else if(p.rush==='1'){t.rn++;t.ry+=+p.yards_gained||0}}
  t.to+=(p.interception==='1')+(p.fumble_lost==='1');
  if(p.drive_inside20==='1')t.rz.set(p.fixed_drive,p.fixed_drive_result==='Touchdown')}
 const T={};for(const w of W){const g=B[w.game_id];if(!g||!g.t[w.team])continue;const h=g.h===w.team,x=g.t[w.team],n=k=>+w[k]||0;(T[A[w.team]]=T[A[w.team]]||[]).push([g.d,A[w.opponent_team],+h,h?g.hs:g.as,h?g.as:g.hs,x.py,x.pn,x.ry,x.rn,x.c3,x.a3,[...x.rz.values()].filter(Boolean).length,x.rz.size,n('sacks_suffered'),x.to])}
 for(const t in T)T[t].sort((a,b)=>a[0]-b[0]);if(Object.keys(T).length<32)throw Error('faltan equipos');D._tg=D.TG.nfl;D.TG.nfl=T;return`${Object.keys(B).length} partidos`});
await canal('NFL: reporte de lesiones',async()=>{const R=csv(await get(`${REL}injuries/injuries_${SY}.csv`)).filter(r=>r.report_status),nx=D.C.nfl.G.filter(g=>g[5]&&g[0]>NOW-300).sort((a,b)=>a[0]-b[0])[0];if(!nx)return'sin partidos por jugar';
 const wk=nx[6],L=R.filter(r=>+r.week===wk&&A[r.team]&&/Out|Doubtful|Questionable/.test(r.report_status));if(!L.length)return`semana ${wk} aún sin publicar`;
 D.C.nfl.inj=L.map(r=>[A[r.team],r.full_name,r.position,r.report_status,r.report_primary_injury]);D.C.nfl.injWeek=wk;return`semana ${wk}, ${L.length} jugadores`});

/* ---------- NBA ---------- */
await canal('NBA: calendario y resultados',async()=>{const C=D.C.nba,R=csv(await get(`${SDV}espn_nba_schedules/nba_schedule_${SY+1}.csv`),new Set('date,season_type,neutral_site,status_type_completed,home_name,away_name,home_score,away_score'.split(',')));
 return season('nba',R.filter(r=>+r.season_type>1&&C.T.includes(r.home_name)&&C.T.includes(r.away_name)).map(r=>{const f=r.status_type_completed==='true';return[Date.parse(r.date)/6e4,C.T.indexOf(r.home_name),C.T.indexOf(r.away_name),f?+r.home_score:null,f?+r.away_score:null,1,+(r.neutral_site==='true')]}),.8)});
await canal('NBA: ritmo, triples, rebotes, pérdidas, robos y bloqueos',async()=>{const X=D.C.nba.T,R=csv(await get(`${SDV}espn_nba_team_boxscores/team_box_${SY+1}.csv`)).filter(r=>+r.season_type>1&&X.includes(r.team_name)&&X.includes(r.opponent_team_name)),T={},pos=r=>+r.field_goals_attempted+.44*r.free_throws_attempted-r.offensive_rebounds+ +r.turnovers,by={};
 for(const r of R)(by[r.game_id]=by[r.game_id]||[]).push(r);
 for(const g of Object.values(by)){if(g.length!==2)continue;const ps=Math.round((pos(g[0])+pos(g[1]))/2*10)/10;for(const r of g)(T[r.team_name]=T[r.team_name]||[]).push([dayOf(r.game_date),r.opponent_team_name,+(r.team_home_away==='home'),+r.team_score,+r.opponent_team_score,ps,+r.three_point_field_goals_made,+r.three_point_field_goals_attempted,+r.total_rebounds,+r.offensive_rebounds,+r.turnovers,+r.steals,+r.blocks])}
 for(const t in T)T[t].sort((a,b)=>a[0]-b[0]);if(Object.keys(T).length<30)throw Error('faltan equipos');D._tn=D.TG.nba;D.TG.nba=T;return`${Object.values(by).length} partidos`});

/* ---------- Fútbol: open-matchday, la misma fuente que ya usa la app ---------- */
const OM={cl:['CHI_1_primera-division','America/Santiago','Chile'],en:['ENG_1_premier-league','Europe/London','Premier League'],es:['ESP_1_la-liga','Europe/Madrid','LaLiga'],it:['ITA_1_serie-a','Europe/Rome','Serie A'],de:['GER_1_bundesliga','Europe/Berlin','Bundesliga'],fr:['FRA_1_ligue-1','Europe/Paris','Ligue 1']};
const KS=['corners','target','yellow','saves','shots','fouls'].flatMap(k=>['home_'+k,'away_'+k]);
for(const c in OM)await canal(`${OM[c][2]}: goles, córners, tiros, faltas y tarjetas`,async()=>{const C=D.C[c],F=`_${String(SY).slice(2)}${String(SY+1).slice(2)}.csv`,b=OMU+OM[c][0]+'/',nm=x=>C.T.includes(x)?x:D.alias[x]||x,R=csv(await get(b+'results'+F)),X=csv(await get(b+'fixtures'+F));
 const L=R.filter(r=>r.ft_home!=='').map(r=>[tzMin(r.date,r.time,OM[c][1]),ix(C.T,nm(r.home)),ix(C.T,nm(r.away)),+r.ft_home,+r.ft_away,1,r.home_corners===''||r.home_corners==null?null:KS.map(k=>num(r[k]))]),h=new Set(L.map(g=>g[1]+'|'+g[2]));
 X.forEach(r=>{const a=ix(C.T,nm(r.home)),z=ix(C.T,nm(r.away));if(!h.has(a+'|'+z))L.push([tzMin(r.date,r.time,'Europe/Berlin'),a,z,null,null,1,null])});return season(c,L,120)});

if(process.env.COMPARA){for(const[k,v]of[['nfl',D._tg],['nba',D._tn]]){let n=0,dif={},f=0;for(const t in v)for(const r of v[t]){const m=D.TG[k][t]?.find(x=>x[0]===r[0]);if(!m){f++;continue}n++;r.forEach((x,i)=>{if(x!==m[i])(dif[i]=dif[i]||[]).push([t,r[0],x,m[i]])})}
 console.log(k,'comparados',n,'sin par',f,Object.entries(dif).map(([i,a])=>`col${i}:${a.length} ej ${JSON.stringify(a.slice(0,3))}`).join('\n   '))}}
delete D._tg;delete D._tn;D.canales=canales;
if(Object.values(canales).some(c=>c.ok&&Date.parse(c.at)>Date.now()-36e5))D.built=new Date().toISOString().slice(0,16);
await writeFile(FILE,JSON.stringify(D));console.log('Listo',D.built);
if(!Object.values(canales).some(c=>c.ok))process.exit(1);
