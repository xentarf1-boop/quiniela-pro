/* Alimenta data/stats.json. Lo ejecuta GitHub Actions; no usa claves.
   Si una fuente falla, conserva los datos anteriores de esa fuente y lo deja anotado en "canales". */
import {readFile,writeFile} from 'node:fs/promises';
import {gunzipSync} from 'node:zlib';
import {proyecta,nomNFL,filasNBA,filasNFL,filasFut,partidoFut} from './jugadores.mjs';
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
 const L=R.filter(r=>r.ft_home!=='').map(r=>[tzMin(r.date,r.time,OM[c][1]),ix(C.T,nm(r.home)),ix(C.T,nm(r.away)),+r.ft_home,+r.ft_away,1,r.home_corners===''||r.home_corners==null?null:[...KS.map(k=>num(r[k])),...(num(r.home_xg)!=null&&num(r.away_xg)!=null?[num(r.home_xg),num(r.away_xg)]:[])],0,0,...(num(r.ht_home)!=null&&num(r.ht_away)!=null&&r.ht_home!==''&&r.ht_away!==''?[[+r.ht_home,+r.ht_away]]:[])]),h=new Set(L.map(g=>g[1]+'|'+g[2]));
 X.forEach(r=>{const a=ix(C.T,nm(r.home)),z=ix(C.T,nm(r.away));if(!h.has(a+'|'+z))L.push([tzMin(r.date,r.time,'Europe/Berlin'),a,z,null,null,1,null])});return season(c,L,120)});

/* ---------- ESPN: cuotas de mercado y jugadores de fútbol ---------- */
const ESPN='https://site.api.espn.com/apis/site/v2/sports/',LG={cl:'soccer/chi.1',en:'soccer/eng.1',es:'soccer/esp.1',it:'soccer/ita.1',de:'soccer/ger.1',fr:'soccer/fra.1',nfl:'football/nfl',nba:'basketball/nba'};
const NE={"en":{"Ipswich Town":"Ipswich","Newcastle United":"Newcastle","Leeds United":"Leeds","Manchester City":"Man City","AFC Bournemouth":"Bournemouth","Brighton & Hove Albion":"Brighton","Nottingham Forest":"Nottingham","Coventry City":"Coventry","Manchester United":"Man United","Hull City":"Hull","Tottenham Hotspur":"Tottenham"},"de":{"Hamburg SV":"Hamburg","Borussia Dortmund":"Dortmund","FC Augsburg":"Augsburg","FC Cologne":"Colonia","SC Paderborn 07":"Paderborn","SV Elversberg":"Elversberg","VfB Stuttgart":"Stuttgart","1. FC Union Berlin":"Union Berlin","Borussia Mönchengladbach":"Gladbach","Eintracht Frankfurt":"Frankfurt","SC Freiburg":"Freiburg","TSG Hoffenheim":"Hoffenheim","Bayern Munich":"Bayern Múnich","Bayer Leverkusen":"Leverkusen"},"fr":{"AJ Auxerre":"Auxerre","Paris Saint-Germain":"PSG","Le Havre AC":"Le Havre","AS Monaco":"Monaco"},"cl":{"Deportes Limache":"Limache","Colo Colo":"Colo-Colo","Deportes Concepcion":"Dep. Concepción","Universidad de Chile":"U. de Chile","Universidad Católica":"U. Católica","Everton CD":"Everton","Unión La Calera":"U. La Calera","Universidad de Concepción":"U. de Concepción"},"it":{"AS Roma":"Roma","Internazionale":"Inter","AC Milan":"Milan"},"es":{"Real Betis":"Betis","Athletic Club":"Athletic","Celta Vigo":"Celta"}};
const etDay=t=>new Intl.DateTimeFormat('en-CA',{timeZone:'America/New_York',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(t*6e4)).replace(/\D/g,'');
const equipo=(c,k)=>{const x=OM[c]?NE[c][k.team.displayName]||k.team.displayName:k.team.name;return D.C[c].T.includes(x)?x:null};
async function varios(L,n,f){let i=0,bad=0;await Promise.all([...Array(n)].map(async()=>{while(i<L.length){const x=L[i++];try{await f(x)}catch(e){bad++}}}));return bad}
const am=x=>{const v=+String(x??'').replace(/^EVEN$/i,'100');return isFinite(v)&&Math.abs(v)>=100?v:0},dc=a=>a>0?1+a/100:1-100/a;
let caida=0;const espn=async u=>{if(caida>12)throw Error('ESPN no responde');for(let i=0;;i++)try{const r=await fetch(u,{signal:AbortSignal.timeout(20000)});if(!r.ok)throw Error('respuesta '+r.status);caida=0;return await r.json()}catch(e){if(i){caida++;throw e}await new Promise(s=>setTimeout(s,1500))}};
const tablero=(c,d)=>espn(`${ESPN}${LG[c]}/scoreboard?dates=${d}`);
await canal('Cuotas de mercado: fútbol, NFL y NBA',async()=>{const Q=[];for(const c in LG)for(const d of new Set(D.C[c].G.filter(g=>g[3]==null&&g[0]>NOW-60&&g[0]<NOW+8*DAY).map(g=>etDay(g[0]))))Q.push([c,d]);let n=0;
 const bad=await varios(Q,4,async([c,d])=>{for(const e of(await tablero(c,d)).events||[]){const q=e.competitions[0],o=q.odds?.[0],H=q.competitors.find(k=>k.homeAway==='home'),V=q.competitors.find(k=>k.homeAway==='away');if(!o||e.status.type.state!=='pre')continue;const T=D.C[c].T,h=T.indexOf(equipo(c,H)),a=T.indexOf(equipo(c,V)),g=D.C[c].G.find(g=>g[3]==null&&g[1]===h&&g[2]===a&&etDay(g[0])===d);if(!g)continue;
   const x=am(o.moneyline?.home?.close?.odds),y=am(o.moneyline?.away?.close?.odds),z=am(o.drawOdds?.moneyLine),tl=+o.overUnder||0;if(!x||!y)continue;
   if(OM[c]){if(!z)continue;const p=g[7];if(p&&p[5]>1&&g[0]-NOW>2*DAY)continue;const ov=am(o.total?.over?.close?.odds);g[7]=[dc(x),dc(z),dc(y),tl===2.5&&ov?dc(ov):0,p?.[4]||0,1].map(v=>+v.toFixed(2))}
   else if(c==='nba'){g[7]=x;g[8]=y;if(tl)g[9]=tl}else{g[9]=x;g[10]=y;if(tl)g[12]=tl}n++}});if(Q.length&&bad===Q.length)throw Error('ESPN no respondió');return`${n} partidos con cuota`});
/* consenso de casas en fútbol, sin Betano: mediana de probabilidades sin margen. Es mejor referencia que una sola casa */
await canal('Fútbol: consenso de casas',async()=>{let n=0,lig=0;const med=a=>{a=[...a].sort((x,y)=>x-y);const m=a.length>>1;return a.length%2?a[m]:(a[m-1]+a[m])/2};for(const c in OM){let X,O;try{const b=OMU+OM[c][0]+'/',F=`_${String(SY).slice(2)}${String(SY+1).slice(2)}.csv`;X=csv(await get(b+'odds_fixtures'+F));O=csv(await get(b+'odds_1x2'+F))}catch(e){if(/404/.test(e.message))continue;throw e}
  if(!X.length||!O.length)continue;lig++;const C=D.C[c],nm=x=>C.T.includes(x)?x:D.alias[x]||x,by={};O.forEach(r=>{if(!/betano/i.test(r.bookmaker)&&+r.home>1&&+r.draw>1&&+r.away>1)(by[r.match_id]=by[r.match_id]||[]).push([+r.home,+r.draw,+r.away])});
  for(const x of X){const Q=by[x.match_id];if(!Q||Q.length<4||Date.now()-Date.parse(x.update_utc)>36*36e5)continue;const h=C.T.indexOf(nm(x.home)),a=C.T.indexOf(nm(x.away)),t=Date.parse(x.kickoff_utc)/6e4,g=C.G.find(g=>g[3]==null&&g[1]===h&&g[2]===a&&Math.abs(g[0]-t)<DAY);if(!g)continue;const P=[0,1,2].map(i=>med(Q.map(q=>1/q[i]/(1/q[0]+1/q[1]+1/q[2])))),s=P[0]+P[1]+P[2],p=g[7];g[7]=[...P.map(v=>+(s/v).toFixed(2)),p?.[3]||0,p?.[4]||0,Q.length];n++}}
 const xg=Object.keys(OM).reduce((s,c)=>s+D.C[c].G.filter(g=>g[6]?.length>12).length,0);return`${n} partidos en ${lig} ligas; xG en ${xg} partidos`});
const CF=new URL('../data/jugadores_futbol.json',import.meta.url);let J={};try{J=JSON.parse(await readFile(CF,'utf8'))}catch{}
await canal('Jugadores de fútbol',async()=>{const Q=[],S=[],hoy=Math.floor(NOW/DAY);for(const c in OM){const L=D.C[c].G.filter(g=>g[5]&&g[3]!=null),u=L.length?Math.max(...L.map(g=>g[0])):0,ya=Object.values(J).some(m=>m.c===c);for(const d of new Set(L.filter(g=>g[0]>u-(ya?8:48)*DAY).map(g=>etDay(g[0]))))Q.push([c,d])}
 let bad=await varios(Q,5,async([c,d])=>{for(const e of(await tablero(c,d)).events||[]){if(J[e.id]||!e.status.type.completed)continue;const k=e.competitions[0].competitors,h=equipo(c,k.find(x=>x.homeAway==='home')),a=equipo(c,k.find(x=>x.homeAway==='away'));if(h&&a)S.push({c,id:e.id,h,a,d:Math.floor(Date.parse(e.date)/864e5-.25)})}});
 bad+=await varios(S,6,async m=>{const p=partidoFut(await espn(`${ESPN}${LG[m.c]}/summary?event=${m.id}`));if(p.length>20)J[m.id]={c:m.c,d:m.d,h:m.h,a:m.a,p}});
 for(const k in J)if(J[k].d<hoy-120)delete J[k];const P={},F={};for(const c in OM){const R=filasFut(J,c);if(!R.length)continue;const r=proyecta(R,'fut');if(Object.keys(r.P).length>=D.C[c].G.filter(g=>g[5]).reduce((s,g)=>s.add(g[1]),new Set()).size*.8){P[c]=r.P;F[c]=r.F}}
 await writeFile(CF,JSON.stringify(J));if(!Object.keys(P).length)throw Error(`sin datos suficientes, ${bad} fallas`);if(process.env.COMPARA)D._pf=D.P;D.P={...D.P,...P};D.F={...D.F,...F};return`${Object.keys(J).length} partidos, ${Object.keys(P).length} ligas${bad?`, ${bad} fallas`:''}`});
/* ---------- jugadores de NFL y NBA ---------- */
await canal('NFL: jugadores',async()=>{const dia={};for(const r of csv(await get(REL+'schedules/games.csv')))dia[r.game_id]=dayOf(r.gameday);let sn=null,ns='';try{sn=new Map(csv(await get(`${REL}snap_counts/snap_counts_${SY}.csv`),new Set(['game_id','team','player','offense_pct'])).map(r=>[r.game_id+r.team+nomNFL(r.player),+r.offense_pct||0]))}catch(e){ns=', sin snaps'}const R=filasNFL(csv(await get(`${REL}stats_player/stats_player_week_${SY}.csv`)),A,dia,sn),du={};D.C.nfl.inj.forEach(x=>du[x[0]+'|'+x[1]]=1);const r=proyecta(R,'nfl',du);if(Object.keys(r.P).length<30)throw Error('aún sin partidos suficientes');D.P.nfl=r.P;D.F.nfl=r.F;return`${Object.values(r.P).reduce((s,x)=>s+x.length,0)} jugadores${ns}`});
await canal('NBA: jugadores',async()=>{const r=proyecta(filasNBA(csv(await get(`${SDV}espn_nba_player_boxscores/player_box_${SY+1}.csv`)),D.C.nba.T),'nba');if(Object.keys(r.P).length<28)throw Error('aún sin partidos suficientes');D.P.nba=r.P;D.F.nba=r.F;return`${Object.values(r.P).reduce((s,x)=>s+x.length,0)} jugadores`});

if(process.env.COMPARA){for(const[k,v]of[['nfl',D._tg],['nba',D._tn]]){let n=0,dif={},f=0;for(const t in v)for(const r of v[t]){const m=D.TG[k][t]?.find(x=>x[0]===r[0]);if(!m){f++;continue}n++;r.forEach((x,i)=>{if(x!==m[i])(dif[i]=dif[i]||[]).push([t,r[0],x,m[i]])})}
 console.log(k,'comparados',n,'sin par',f,Object.entries(dif).map(([i,a])=>`col${i}:${a.length} ej ${JSON.stringify(a.slice(0,3))}`).join('\n   '))}}
delete D._pf;delete D._tg;delete D._tn;D.canales=canales;
if(Object.values(canales).some(c=>c.ok&&Date.parse(c.at)>Date.now()-36e5))D.built=new Date().toISOString().slice(0,16);
await writeFile(FILE,JSON.stringify(D));console.log('Listo',D.built);
if(!Object.values(canales).some(c=>c.ok))process.exit(1);
