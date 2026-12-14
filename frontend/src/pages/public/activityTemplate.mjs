import { blockRenderers } from './presentationBlocks.mjs'
const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const statusNames={planning:['筹备中','In planning'],ongoing:['进行中','Ongoing'],completed:['已结束','Completed'],cancelled:['已取消','Cancelled']}
export function activityStatus(a,en){return (statusNames[a.status]||['',''])[en?1:0]}
export function renderActivity(a,all,{english=false,organisations=()=>'',feedback=()=>''}={}){
 const p=a.presentation,lang=english?'en':'zh',t=(zh,en)=>english?en:zh
 const safe=JSON.parse(JSON.stringify(a),(key,v)=>typeof v==='string'?esc(key==='url'&&!/^https?:\/\//i.test(v)?'#':v):v),s=safe.presentation
 const label=value=>`<span class="eyebrow">${value}</span>`
 const nav=`<nav class="journey-nav" aria-label="${english?'Switch journey':'切换旅程'}"><a href="#travel">← ${english?'All journeys':'全部旅程'}</a>${[...all].sort((a,b)=>b.year-a.year).map(other=>`<a href="#${esc(other.id)}" ${other.id===a.id?'aria-current="page"':''}>${other.year} · ${esc(english?other.en:other.zh)} · ${activityStatus(other,english)}</a>`).join('')}</nav>`
 const hero=`<section class="section edition-overview"><div><span class="edition-status ${a.status==='completed'?'completed':''}">${a.year} · ${activityStatus(a,english)}</span><h1>${t(s.hero.headingZh||safe.zh,s.hero.headingEn||safe.en)}</h1><p>${t(s.hero.datesZh||safe.dates,safe.dates)}</p><p>${t(s.hero.descriptionZh,s.hero.descriptionEn)}</p>${s.hero.facts.length?`<div class="trip-facts">${s.hero.facts.map(f=>`<span>${t(f.zh,f.en)}</span>`).join('')}</div>`:''}</div><img src="${s.hero.image||safe.cover}" alt="${t(s.hero.imageAltZh,s.hero.imageAltEn)}"></section>`
 const blocks=s.blocks.filter(b=>b.enabled).map(b=>{
 if(b.layout==='itinerary')return `<section class="section itinerary-section">${label(a.year+' / '+s.itinerary.eyebrow)}<h2>${t(s.itinerary.titleZh,s.itinerary.titleEn)}</h2>${s.itinerary.introZh||s.itinerary.introEn?`<p>${t(s.itinerary.introZh,s.itinerary.introEn)}</p>`:''}<ol class="day-list">${safe.days.map((d,i)=>`<li><div class="day-index">${english?'Day ': '第'}${i+1}${english?'':'天'}<small>${d.date}</small></div><div class="day-content"><span class="day-city">${t(d.city,d.location)}</span><h3>${t(d.zh,d.theme)}</h3><p>${t(d.cn,d.programme)}</p></div></li>`).join('')}</ol></section>`
 if(b.layout==='organisations')return organisations(a.id,english)||''
 if(b.layout==='feedback')return feedback(a.id,english)||''
 return blockRenderers[b.layout]?.(b,safe,t,label,()=>lang)||''
 }).join('')
 const next=a.status==='completed'?all.find(x=>x.id!==a.id&&x.status==='planning'):null
 return nav+hero+blocks+(next?`<section class="section compact-note"><a class="text-link" href="#${esc(next.id)}">${english?'Next journey':'下一段旅程'}：${esc(english?next.en:next.zh)} →</a></section>`:'')
}

export function renderActivityBlock(a,block,english){
 const safe=JSON.parse(JSON.stringify({a,block}),(key,v)=>typeof v==='string'?esc(key==='url'&&!/^https?:\/\//i.test(v)?'#':v):v)
 return blockRenderers[block.layout]?.(safe.block,safe.a,(zh,en)=>english?en:zh,value=>`<span class="eyebrow">${value}</span>`,()=>english?'en':'zh')||''
}
