/* Proyección de jugadores. filas: {d:día, id, n:nombre, pos, tm, op, st:titular, v:[estadísticas]}
   Cada promedio pesa más lo reciente y se acerca al de su posición cuando hay pocos partidos. */
export const CFG={
 /* g: cuánto pesa el cambio reciente de minutos o snaps, según prueba con partidos jugados (0 = no ayudó) */
 nba:{g:[.3,.3,.3,.3,0,0,0],half:20,k:2,kF:12,max:8,min:[4,2,1,8,.8,.5,.4],need:3},
 nfl:{g:[0,0,.7,0,0,0],half:12,k:3,kF:8,max:9,min:[100,.4,15,1.5,15,.12],need:3},
 fut:{half:10,k:5,kF:8,max:12,min:[.3,.5,.08,.5,.08,1],need:3}};
const avg=a=>a.reduce((s,x)=>s+x,0)/(a.length||1);
export function mediasPos(R){const P={};for(const r of R)(P[r.pos]=P[r.pos]||[]).push(r.v);const o={};for(const p in P)o[p]=P[p][0].map((_,i)=>avg(P[p].map(v=>v[i])));return o}
/* factor de cada rival: cuánto concede frente al promedio de la liga */
export function rivales(R,kF){const G={},n=R[0]?.v.length||0;for(const r of R){const q=G[r.op]=G[r.op]||{};const g=q[r.d]=q[r.d]||Array(n).fill(0);r.v.forEach((x,i)=>g[i]+=x)}
 const L=Object.values(G).flatMap(q=>Object.values(q)),m=Array(n).fill(0).map((_,i)=>avg(L.map(v=>v[i])));const o={};for(const t in G){const v=Object.values(G[t]);o[t]=m.map((x,i)=>x?+((v.reduce((s,q)=>s+q[i],0)+kF*x)/((v.length+kF)*x)).toFixed(3):1)}return o}
export function media(J,pm,c){let w=0;const s=pm.map(()=>0);J.forEach((r,i)=>{const p=Math.pow(.5,(J.length-1-i)/c.half);w+=p;r.v.forEach((x,k)=>s[k]+=p*x)});return s.map((x,k)=>(x+c.k*pm[k])/(w+c.k))}
/* minutos o snaps: [promedio, últimos 3] */
export function carga(J,half){const L=J.filter(r=>r.min>0);if(L.length<6)return null;let w=0,s=0;L.forEach((r,i)=>{const p=.5**((L.length-1-i)/half);w+=p;s+=p*r.min});return[+(s/w).toFixed(1),+avg(L.slice(-3).map(r=>r.min)).toFixed(1)]}
export function proyecta(R,sport,duda={}){const c=CFG[sport];R=[...R].sort((a,b)=>a.d-b.d);const J={},D={};for(const r of R){(J[r.id]=J[r.id]||[]).push(r);(D[r.tm]=D[r.tm]||new Set()).add(r.d)}
 const act=Object.values(J).filter(j=>{const u=j[j.length-1],d=[...D[u.tm]].slice(-5),z=j.filter(r=>r.tm===u.tm&&d.includes(r.d));j.st=sport==='fut'?z.filter(r=>r.st).length:z.length;j.u=u;j.pos=j.map(r=>r.pos).filter(p=>p&&p!=='SUB').pop()||'M';return j.st>=c.need&&(sport!=='nba'||avg(z.map(r=>r.min))>=22)});
 const pm=mediasPos(act.flatMap(j=>j.map(r=>({...r,pos:j.pos})))),P={};
 for(const j of act){const q=c.g&&j.pos!=='QB'?carga(j,c.half):null,f=q?Math.exp(Math.max(-.5,Math.min(.5,Math.log(Math.max(q[1],1)/q[0])))):1,m=media(j,pm[j.pos],c).map((x,i)=>x<c.min[i]?0:+(x*f**(c.g?.[i]||0)).toFixed(2));if(sport==='fut'){if(j.pos==='G')m.fill(0,0,5);else m[5]=0}if(sport==='nfl'&&j.pos==='QB')m.fill(0,2);
  if(!m.some(x=>x))continue;(P[j.u.tm]=P[j.u.tm]||[]).push([j.u.id,j.u.n,j.pos,j.st,duda[j.u.tm+'|'+j.u.n]?1:0,m,j.slice(-5).map(r=>[r.d,...r.v]),...(q?[q]:[])])}
 const w={nba:p=>p[5][3],nfl:p=>p[5][0]+p[5][2]+p[5][4],fut:p=>p[2]==='G'?1:p[5][1]+p[5][3]*.1}[sport];for(const t in P){P[t].sort((a,b)=>w(b)-w(a));P[t]=P[t].slice(0,c.max)}
 return{P,F:rivales(R,c.kF)}}
/* lectores por fuente */
export const filasNBA=(R,T)=>R.filter(r=>+r.season_type>1&&+r.minutes>0&&T.includes(r.team_name)&&T.includes(r.opponent_team_name)).map(r=>{const p=+r.points,b=+r.rebounds,a=+r.assists;return{d:Math.round(Date.parse(r.game_date+'T00:00Z')/864e5),id:r.athlete_id,n:r.athlete_display_name,pos:(r.athlete_position_abbreviation||'G').slice(-1),tm:r.team_name,op:r.opponent_team_name,min:+r.minutes,st:r.starter==='true',v:[p,b,a,p+b+a,+r.three_point_field_goals_made,+r.steals,+r.blocks]}});
export const nomNFL=s=>String(s).normalize('NFD').toLowerCase().replace(/-/g,' ').replace(/[^a-z ]/g,'').replace(/\b(jr|sr|ii|iii|iv)\b/g,'').replace(/ /g,'');
export const filasNFL=(R,A,dia,sn)=>R.filter(r=>r.season_type!=='PRE'&&/^(QB|RB|FB|WR|TE)$/.test(r.position)&&A[r.team]&&dia[r.game_id]&&(+r.attempts||0)+(+r.carries||0)+(+r.targets||0)>0).map(r=>{const n=k=>+r[k]||0;return{d:dia[r.game_id],id:r.player_id,n:r.player_display_name,pos:r.position,tm:A[r.team],op:A[r.opponent_team],st:true,min:100*(sn?.get(r.game_id+r.team+nomNFL(r.player_display_name))||0),v:[n('passing_yards'),n('passing_tds'),n('rushing_yards'),n('receptions'),n('receiving_yards'),n('rushing_tds')+n('receiving_tds')]}});
/* fútbol: una fila por jugador a partir del resumen de ESPN */
export const POS=a=>!a||a==='SUB'?'SUB':a==='G'||a==='GK'?'G':/^(D|CD|LB|RB|CB|LWB|RWB|SW)/.test(a)?'D':/^(F|CF|LF|RF|ST|S$|FW)/.test(a)?'F':'M';
export const partidoFut=j=>(j.rosters||[]).flatMap(r=>(r.roster||[]).map(p=>{const s=Object.fromEntries((p.stats||[]).map(x=>[x.name,+x.value||0]));return s.appearances?[String(p.athlete.id),p.athlete.displayName,POS(p.position?.abbreviation),r.homeAway==='home'?0:1,p.starter?1:0,s.shotsOnTarget||0,s.totalShots||0,s.yellowCards||0,s.foulsCommitted||0,s.totalGoals||0,s.saves||0]:null}).filter(Boolean));
export const filasFut=(C,c)=>Object.values(C).filter(m=>m.c===c).flatMap(m=>m.p.map(p=>({d:m.d,id:p[0],n:p[1],pos:p[2],tm:p[3]?m.a:m.h,op:p[3]?m.h:m.a,st:!!p[4],v:p.slice(5)})));
