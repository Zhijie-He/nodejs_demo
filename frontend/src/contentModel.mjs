import {presentationDefaults,blockDefaults} from './presentationDefaults.mjs'
// Idempotent, non-destructive migration of the original two editions.
export function migrateContent(input){
 const c=structuredClone(input)
 if(c.activities)return hydratePresentation(c)
 c.organisationLibrary=[]
 const byName=new Map()
 for(const o of c.organisations){const key=o.en.trim().toLowerCase();if(!byName.has(key)){const id='org-'+(byName.size+1);byName.set(key,id);c.organisationLibrary.push({id,zh:o.zh,en:o.en,logo:o.logo})}}
 c.activities=[2027,2026].map(year=>({id:'journey-'+year,series:'China Tech Trip',year,type:'科技文化旅行',status:year===2027?'planning':'completed',visibility:'public',zh:year===2027?'上海 · 杭州':'上海 · 南京',en:year===2027?'Shanghai & Hangzhou':'Shanghai & Nanjing',cover:year===2027?'assets/hangzhou-west-lake.jpg':'assets/nanjing-skyline.jpg',title:year===2027?c.journey2027.title:'China Tech Trip 2026',subtitle:year===2027?c.journey2027.subtitle:'Shanghai & Nanjing',dates:year===2027?c.journey2027.dates:'29 March – 6 April 2026',days:structuredClone(year===2027?c.journey2027.days:c.journey2026.map((d,i)=>({...d,day:i+1}))),included:year===2027?c.journey2027.included:'',excluded:year===2027?c.journey2027.excluded:'',conditions:year===2027?c.journey2027.conditions:'',organisations:c.organisations.filter(o=>o.year===year).map(o=>({organisationId:byName.get(o.en.trim().toLowerCase()),roleZh:o.roleZh,roleEn:o.roleEn})),feedback:c.feedback.filter(f=>f.year===year).map(({year,...f})=>f)}))
 c.schemaVersion=3
 return hydratePresentation(c)
}
export function projectLegacy(input){
 const c=migrateContent(input)
 const active=c.activities.filter(a=>!a.deletedAt)
 const a=active.find(a=>a.id==='journey-2027'),b=active.find(a=>a.id==='journey-2026')
 if(a)c.journey2027={...c.journey2027,...Object.fromEntries(['title','subtitle','dates','days','included','excluded','conditions'].map(k=>[k,a[k]]))}
 else delete c.journey2027
 if(b)c.journey2026=b.days
 else delete c.journey2026
 c.organisations=active.flatMap(a=>a.organisations.map(r=>({...c.organisationLibrary.find(o=>o.id===r.organisationId),...r,year:a.year,activityId:a.id})))
 c.feedback=active.flatMap(a=>a.feedback.map(f=>({...f,year:a.year,activityId:a.id})))
 return c
}
export function validateActivities(c){
 const fail=m=>{throw Object.assign(new Error(m),{status:400})}
 if(!Array.isArray(c.activities)||c.activities.length>500||!Array.isArray(c.organisationLibrary))fail('活动或机构列表格式错误')
 const ids=new Set(),orgs=new Set()
 for(const o of c.organisationLibrary){if(!o.id||orgs.has(o.id)||!o.zh||!o.en||!/^assets\/[\w./-]+\.(png|jpg|jpeg|webp|svg)$/.test(o.logo)||o.logo.includes('..'))fail('机构资料不完整或重复');orgs.add(o.id)}
 for(const a of c.activities){
 if(!/^[a-z0-9-]+$/.test(a.id)||ids.has(a.id))fail('活动标识无效或重复');ids.add(a.id)
 if(a.presentation){
 const p=a.presentation,layouts=['chapters','technology','salon','practical','highlights','gallery','itinerary','organisations','feedback']
 if(!p.hero||!p.itinerary||!Array.isArray(p.hero.facts)||!Array.isArray(p.blocks)||p.blocks.length>20||p.blocks.some(b=>!layouts.includes(b.layout)||typeof b.enabled!=='boolean'))fail('活动页面区块格式不正确')
 for(const b of p.blocks){const base=blockDefaults[b.layout];if(base&&(!Array.isArray(b.texts)||b.texts.length!==base.texts.length||b.texts.some(t=>typeof t.zh!=='string'||typeof t.en!=='string')||(base.items&&!Array.isArray(b.items))))fail('页面区块内容格式不正确')}
 function check(value,key=''){if(typeof value==='string'){if(key==='url'&&value&&!/^https?:\/\//i.test(value))fail('外部链接需以https://或http://开头');if(['image','img'].includes(key)&&value&&(value.includes('..')||!/^(assets\/)?[a-zA-Z0-9_./-]+\.(png|jpg|jpeg|webp|svg)$/.test(value)))fail('图片需使用站内图片路径')}else if(value&&typeof value==='object')for(const [k,v]of Object.entries(value))check(v,k)}
 check(p)
 }
 if(a.deletedAt!==undefined&&(typeof a.deletedAt!=='string'||!Number.isFinite(Date.parse(a.deletedAt))||a.visibility!=='draft'))fail('回收站活动必须保持为草稿')
 if(!a.zh||!a.en||!a.series||!a.type||!Number.isInteger(a.year)||a.year<2000||a.year>2200)fail('请填写活动名称、系列、类型和有效年份')
 if(!['planning','ongoing','completed','cancelled'].includes(a.status)||!['draft','public'].includes(a.visibility))fail('活动状态不正确')
 if(a.cover&&(!/^assets\/[\w./-]+\.(png|jpg|jpeg|webp|svg)$/.test(a.cover)||a.cover.includes('..')))fail('封面需使用站内图片路径')
 if(!Array.isArray(a.days)||a.days.length>120||!Array.isArray(a.organisations)||!Array.isArray(a.feedback))fail('活动内容格式错误')
 for(const [i,d] of a.days.entries())if(d.day!==i+1||['date','zh','theme','cn','programme','city','location'].some(k=>typeof d[k]!=='string')||(a.visibility==='public'&&['zh','theme','cn','programme'].some(k=>!d[k].trim())))fail('请补全每日中英文内容再公开')
 const assigned=new Set();for(const r of a.organisations){if(!orgs.has(r.organisationId)||assigned.has(r.organisationId)||!r.roleZh||!r.roleEn)fail('请选择不同机构并填写本活动参与身份');assigned.add(r.organisationId)}
 for(const f of a.feedback)if(!f.name||!f.text||typeof f.approved!=='boolean')fail('请填写真实反馈和公开确认')
 }
}

export function trashActivity(content,id){
 const a=content.activities.find(a=>a.id===id)
 if(!a||a.deletedAt)return false
 a.deletedAt=new Date().toISOString()
 a.visibility='draft'
 return true
}
export function restoreActivity(content,id){
 const a=content.activities.find(a=>a.id===id)
 if(!a?.deletedAt)return false
 delete a.deletedAt
 a.visibility='draft'
 return true
}

export function purgeActivity(content,id){
 const i=content.activities.findIndex(a=>a.id===id&&a.deletedAt)
 if(i<0)throw new Error('只能彻底删除回收站中的活动')
 content.activities.splice(i,1)
}

export function publicContent(input){
 const c=migrateContent(input)
 c.activities=c.activities.filter(a=>a.visibility==='public'&&!a.deletedAt)
 for(const activity of c.activities) activity.feedback=activity.feedback.filter(f=>f.approved===true)
 return projectLegacy(c)
}

export function hydratePresentation(c){
 for(const a of c.activities){
  if(a.presentation)continue
  a.presentation=structuredClone(presentationDefaults[a.id]||{
   hero:{headingZh:a.zh,headingEn:a.en,descriptionZh:'',descriptionEn:'',datesZh:'',image:a.cover||'assets/journey.svg',imageAltZh:a.zh,imageAltEn:a.en,facts:[]},
   itinerary:{eyebrow:'PROGRAMME',titleZh:'每日行程',titleEn:'Daily programme',introZh:'',introEn:''},
   blocks:[{layout:'itinerary',enabled:true},{layout:'organisations',enabled:true},{layout:'feedback',enabled:true}]
  })
  const copies=new Map((c.copy||[]).map(x=>[x.key,x]))
  function carryText(value){if(!value||typeof value!=='object')return;for(const [zh,en] of [['zh','en'],['headingZh','headingEn'],['descriptionZh','descriptionEn'],['titleZh','titleEn'],['introZh','introEn'],['title','en'],['title','titleEn'],['body','eng'],['cn','eng'],['tag','tagEn']]){const match=copies.get(value[zh]);if(match&&en in value){value[zh]=match.zh;value[en]=match.en}}for(const v of Object.values(value))carryText(v)}
  carryText(a.presentation)
 }
 c.schemaVersion=3
 return c
}

export function contentSignature(input){
 const normalized=projectLegacy(input)
 const sort=value=>Array.isArray(value)?value.map(sort):value&&typeof value==='object'?Object.fromEntries(Object.keys(value).sort().map(k=>[k,sort(value[k])])):value
 return JSON.stringify(sort(normalized))
}
