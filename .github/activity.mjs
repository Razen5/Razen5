import {readFileSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const year=new Date().getUTCFullYear()
const start=Date.UTC(year,0,1), day=86400000
const offset=new Date(start).getUTCDay()
const expected=Math.floor((Date.now()-start)/day)+1
const fmt=n=>n.toLocaleString('en-US')
const levels=['NONE','FIRST_QUARTILE','SECOND_QUARTILE','THIRD_QUARTILE','FOURTH_QUARTILE']
const query=`query($from:DateTime!, $to:DateTime!){
 user(login:"Razen5"){ contributionsCollection(from:$from,to:$to){
 contributionCalendar{totalContributions weeks{contributionDays{date contributionCount contributionLevel}}}
 }}}`
async function calendar(y){
 const variables={from:y+'-01-01T00:00:00Z',to:y===year?new Date().toISOString():y+'-12-31T23:59:59Z'}
 const res=await fetch('https://api.github.com/graphql',{method:'POST',
 headers:{Authorization:'Bearer '+process.env.GH_TOKEN,'Content-Type':'application/json'},
 body:JSON.stringify({query,variables})})
 assert(res.ok,'GitHub returned HTTP '+res.status)
 const data=await res.json()
 assert(!data.errors, data.errors?.map(e=>e.message).join(' '))
 return data.data.user.contributionsCollection.contributionCalendar
}
// Reject a public-only view when it misses the known 2026 history.
const baseline=await calendar(2026)
if (baseline.totalContributions < 16119) {
  console.log('::warning::The 2026 calendar returned '+baseline.totalContributions+' of at least 16119 contributions. No changes. Set PROFILE_READ_TOKEN with read:user access for private contribution totals.')
  process.exit(0)
}
const cal=year===2026?baseline:await calendar(year)
const dates=cal.weeks.flatMap(w=>w.contributionDays).filter(d=>d.date.startsWith(year+'-'))
assert.equal(dates.length,expected)
const a=dates.map((d,i)=>{
 assert.equal(d.date,new Date(start+i*day).toISOString().slice(0,10))
 assert(Number.isSafeInteger(d.contributionCount)&&d.contributionCount>=0&&levels.includes(d.contributionLevel))
 return [d.contributionCount,levels.indexOf(d.contributionLevel)]
})
const total=cal.totalContributions
assert.equal(a.reduce((sum,[n])=>sum+n,0),total)
if(!total)process.exit(0)
const w=Array(53).fill(0)
let best=0,run=0,active=0
for (const [i,[n]] of a.entries()){
 w[Math.floor((i+offset)/7)]+=n
 run=n?run+1:0
 best=Math.max(best,run)
 active+=Number(n>0)
}
const peak=Math.max(...w),wi=w.indexOf(peak)
const step=[1,2,5,10,20,50,100,200,500,1000,2000,5000,10000].find(x=>peak<=3.5*x)||Math.ceil(peak/3500)*1000
const label=i=>new Date(start+day*i).toLocaleDateString('en-US',{timeZone:'UTC',month:'short',day:'2-digit'}).toUpperCase()
const range=label(Math.max(0,wi*7-offset))+'–'+label(Math.min(a.length-1,wi*7-offset+6))
function render(light) {
const l='#dcff00', f=light?'#101317':'#f8f9ef', m=light?'#48525c':'#b4bbb6'
const accent=light?f:l, hatch=light?'#647904':l
const heat=light?['#edf0f2','#d9f673','#accf16','#668400','#203409']:['#202525','#576822','#829b22','#bee329',l]
let s='<svg xmlns="http://www.w3.org/2000/svg" width="1500" height="655"><defs><linearGradient id="g" x2="0" y2="1"><stop stop-color="'+l+'" stop-opacity=".75"/><stop offset="1" stop-color="'+l+'" stop-opacity=".035"/></linearGradient><pattern id="h" width="9" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(35)"><rect width="5" height="9" fill="'+hatch+'"/></pattern></defs><rect width="1500" height="655" fill="'+(light?'#ffffff':'#090b0c')+'" />'
function t(x,y,v,z,c=f,mono=false,sk=0){s+='<text transform="translate('+x+' '+y+') skewX('+sk+')" font-family="'+(mono?'DejaVu Sans Mono':'Anton')+'" font-weight="'+(mono?'bold':'normal')+'" font-size="'+z+'" fill="'+c+'">'+v+'</text>'}
function line(d,c=light?'#ced4db':'#373c3e',n=2){s+='<path d="'+d+'" stroke="'+c+'" fill="none" stroke-linejoin="round" stroke-width="'+n+'"/>'}
if(light) s+='<path d="M31 22H390L377 65H18Z" fill="'+l+'"/>'
t(43,53,year+'   /   CONTRIBUTIONS',26,accent,true);t(34,198,fmt(total),Math.min(150,910/fmt(total).length),f,false,-7)
line('M414 30V206 M852 30V206 M44 236H1456')
t(463,65,'ACTIVE DAYS',25,m,true);t(460,131,active,68,accent,false,-7);t(463,189,best+' DAY'+(best===1?'':'S'),best>99?30:37);t(593,187,'BEST STREAK',23,m,true)
for(let [b,e,c] of [[-88,88,l],[92,178,f],[182,268,'url(#h)']]){let xy=u=>[1004+82*Math.cos(u*Math.PI/180),119+82*Math.sin(u*Math.PI/180)].join(' ');line('M'+xy(b)+'A82 82 0 0 1 '+xy(e),c,26)}
t(984,147,'4',68);t(1146,56,'SELECTED PRs',32)
;['MAYA','HOUDINI','BLENDER'].forEach((name,j)=>{let y=101+j*43;line('M1149 '+(y-10)+'h22',[l,f,'url(#h)'][j],22);t(1190,y,name,26,m,true);t(1422,y,j?1:2,30)})
t(44,282,'WEEKLY CONTRIBUTIONS',26,f,true);t(956,282,'PEAK / '+range,24,m,true);t(1350,282,fmt(peak),36,accent)
for(let i=0;i<4;i++){let y=478-50*i;line('M104 '+y+'H1456',light?'#dee3e7':'#252a2c');t(45,y+7,i*step>=1000?i*step/1000+'K':i*step,21,m,true)}
let path=w.slice(0,Math.ceil((a.length+offset)/7)).map((n,i)=>(i?'L':'M')+(105+i*25.9)+' '+(478-n*50/step)).join(' ')
s+='<path fill="url(#g)" d="'+path+'V478H105Z"/>';line(path,accent,5)
s+='<circle cx="'+(105+wi*25.9)+'" cy="'+(478-peak*50/step)+'" r="8" stroke="'+accent+'" stroke-width="3" fill="'+(light?l:'#fff')+'" />'
a.forEach(([n,level],i)=>{let x=93+Math.floor((i+offset)/7)*25.9,y=498+(i+offset)%7*15;s+='<rect x="'+x+'" y="'+y+'" width="22" height="12" rx="1" fill="'+heat[level]+'"/>'})
;['M','W','F'].forEach((v,j)=>t(48,527+j*30,v,20,m,true))
'JAN FEB MAR APR MAY JUN JUL AUG SEP OCT NOV DEC'.split(' ').forEach((v,i)=>t(96+Math.floor(((Date.UTC(year,i,1)-Date.UTC(year,0,1))/86400000+offset)/7)*25.9,635,v,22,m,true))

return s+'</svg>'
}
writeFileSync('activity.svg',render(false))
writeFileSync('activity-light.svg',render(true))
const md=readFileSync('README.md','utf8')
const alt=year+' weekly contributions and daily heatmap. '+fmt(total)+' contributions over '+active+' active days. Longest streak '+best+' days. Peak week '+range+' with '+fmt(peak)+' contributions.'
const old=md.match(/(\d{4}) weekly contributions and daily heatmap\. ([\d,]+) contributions over/)
assert(old)
if(Number(old[1])===year) assert(total>=Number(old[2].replaceAll(',','')),'Unexpected contribution decrease')
if(Number(old[1])===year&&Number(old[2].replaceAll(',',''))===total) process.exit(0)
writeFileSync('README.md',md.replace(/\d{4} weekly contributions and daily heatmap\..*?(?= Selected pull requests)/,alt))
