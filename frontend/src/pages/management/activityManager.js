import {presentationMarkup,bindPresentation} from './presentationEditor.js'
import {hydratePresentation} from '../../contentModel.mjs'
import {confirmAction,notify} from './dialog.js'
import { trashActivity, restoreActivity, purgeActivity } from '../../contentModel.mjs'
import {escape as E} from '../public/contentStore.js'
let selected=null,section='basics',query='',state='all',trash=false
const names={planning:'筹备中',ongoing:'进行中',completed:'已结束',cancelled:'已取消'}
export function selectedActivity(data){return data.activities.find(a=>a.id===selected&&!a.deletedAt)}
const input=(path,label,value)=>`<label>${label}<input data-path="${path}" value="${E(value)}"></label>`
const select=(path,label,value,options)=>`<label>${label}<select data-path="${path}">${options.map(([v,n])=>`<option value="${E(v)}" ${v===value?'selected':''}>${E(n)}</option>`).join('')}</select></label>`
export function activitiesMarkup(data,fields){
 const a=selectedActivity(data)
 if(!a)return `<nav class="activity-tabs"><button type="button" data-trash-view="active" aria-pressed="${!trash}">活动列表</button><button type="button" data-trash-view="trash" aria-pressed="${trash}">回收站（${data.activities.filter(a=>a.deletedAt).length}）</button></nav><div class="cms-list-tools"><label>搜索活动<input id="activity-search" value="${E(query)}" placeholder="名称、系列、年份或城市"></label><label>活动状态<select id="activity-state"><option value="all">全部状态</option>${Object.entries(names).map(([v,n])=>`<option value="${v}" ${state===v?'selected':''}>${n}</option>`).join('')}</select></label><button type="button" id="activity-new">＋ 新建活动</button></div><div class="cms-record-list">${data.activities.filter(a=>Boolean(a.deletedAt)===trash).map(a=>`<article class="cms-record activity-row" data-activity-row="${E(a.id)}"><img src="${E(a.cover||'assets/journey.svg')}" alt=""><div><small>${E(a.series)} · ${a.year} · ${E(a.type)}</small><h3>${E(a.zh)}</h3><p>${E(a.en)} · ${a.days.length} 天</p></div><div class="activity-badges"><span>${names[a.status]}</span><small>${a.visibility==='public'?'公开展示':'仅后台草稿'}</small></div>${trash?`<button type="button" data-restore-activity="${E(a.id)}">恢复为草稿</button><button type="button" class="activity-delete" data-purge-activity="${E(a.id)}">彻底删除</button>`:`<button type="button" data-edit-activity="${E(a.id)}">编辑 →</button><button type="button" data-copy-activity="${E(a.id)}">复制</button><button type="button" class="activity-delete" data-trash-activity="${E(a.id)}">删除</button>`}</article>`).join('')}</div><p class="fine">${trash?'回收站保留行程、机构关联和反馈。恢复后为后台草稿，不会自动重新公开。':'删除和恢复会立即保存当前草稿；已公开活动需发布更新后才会从网站下线。'}</p>`
 const i=data.activities.indexOf(a),p=['activities',i]
 const tabs=[['basics','基本信息'],['days','每日行程'],['presentation','页面内容'],['organisations','参与机构'],['feedback','参与者反馈']]
 let body=''
 if(section==='basics')body=`<div class="cms-fields">${['zh','en','series','type','year','dates','cover','included','excluded','conditions'].map(k=>fields({[k]:a[k]},p)).join('')}${select(p.join('.')+'.status','活动状态',a.status,Object.entries(names))}${select(p.join('.')+'.visibility','公开范围',a.visibility,[['draft','仅后台草稿'],['public','公开展示']])}</div>`
 if(section==='presentation')body=presentationMarkup(a,i)
 if(section==='days')body=a.days.map((d,j)=>`<details class="cms-record"><summary><span class="cms-day">${j+1}</span><span><strong>${E(d.zh||'未填写主题')}</strong><small>${E(d.date)} · ${E(d.city)}</small></span><span>编辑 ＋</span></summary><div class="cms-record-body"><div class="cms-fields">${fields(d,[...p,'days',j])}</div><div class="cms-row-actions"><button type="button" data-day-up="${j}" ${j?'':'disabled'}>↑ 上移</button><button type="button" data-day-remove="${j}">移除这一天</button></div></div></details>`).join('')+'<button type="button" id="day-add">＋ 添加一天</button>'
 if(section==='organisations')body=`<div class="cms-org-toolbar"><div><h3>参与机构 <span>${a.organisations.length}</span></h3><p>选择机构，填写在本次活动中的身份。保存并发布后显示在活动页。</p></div><button type="button" id="role-add">＋ 添加机构</button></div><div class="cms-org-list">${a.organisations.length?a.organisations.map((r,j)=>{const o=data.organisationLibrary.find(o=>o.id===r.organisationId);return `<article class="cms-org-card"><div class="cms-org-card-top"><div class="cms-org-avatar"><img data-role-logo="${j}" src="${E(o?.logo||'assets/journey.svg')}" alt="${E(o?.en||'')}"></div><div class="cms-org-choice">${select([...p,'organisations',j,'organisationId'].join('.'),'机构',r.organisationId,data.organisationLibrary.map(o=>[o.id,o.zh===o.en?o.zh:o.zh+' / '+o.en]))}</div><button type="button" class="cms-org-remove" data-role-remove="${j}" aria-label="移除${E(o?.zh||'机构')}">移除</button></div><div class="cms-org-roles"><label>参与身份 · 中文<input data-path="${[...p,'organisations',j,'roleZh'].join('.')}" value="${E(r.roleZh)}" placeholder="例如：参与组织、参访企业"></label><label>参与身份 · English<input data-path="${[...p,'organisations',j,'roleEn'].join('.')}" value="${E(r.roleEn)}" placeholder="e.g. Participating organisation"></label></div></article>`}).join(''):'<div class="cms-org-empty">还没有参与机构。点击“添加机构”从机构库选择。</div>'}</div>`
 if(section==='feedback')body=a.feedback.map((f,j)=>`<details class="cms-record"><summary><span><strong>${E(f.name||'新反馈')}</strong><small>${f.approved?'确认公开':'待确认'}</small></span></summary><div class="cms-record-body"><div class="cms-fields">${fields(f,[...p,'feedback',j])}</div><button type="button" data-feedback-remove="${j}">移除反馈</button></div></details>`).join('')+'<button type="button" id="feedback-add">＋ 添加真实反馈</button>'
 return `<button type="button" id="activities-back">← 所有活动</button><div class="cms-overview-heading"><h2>${E(a.zh)}</h2><span>${E(a.series)} / ${a.year}</span></div><nav class="activity-tabs">${tabs.map(([id,name])=>`<button type="button" data-activity-section="${id}" aria-pressed="${section===id}">${name}</button>`).join('')}</nav>${body}`
}
export function bindActivities(data,render,changed,persist,report){
 const on=(selector,fn)=>document.querySelectorAll(selector).forEach(el=>el.onclick=()=>fn(el))
 const update=()=>{changed();render()}
 const a=selectedActivity(data)
 if(a)bindPresentation(a,update)
 on('[data-trash-view]',b=>{trash=b.dataset.trashView==='trash';selected=null;state='all';render()})
 let saving=false
 const persistChange=async(id,change,message='已保存到数据库 · 公开网站需发布更新后生效')=>{
  if(saving)return
  saving=true
  const before=structuredClone(data.activities)
  change(data,id)
  document.querySelectorAll('[data-trash-activity],[data-restore-activity],[data-purge-activity],#cms-save,#cms-publish').forEach(b=>b.disabled=true)
  report('正在保存，请稍候…')
  try{await persist();selected=null;render();report(message);notify(message)}
  catch(error){data.activities=before;render();report('操作未保存：'+error.message,true);notify('操作未保存：'+error.message,{error:true})}
  finally{saving=false}
 }
 on('[data-trash-activity]',async b=>{const target=data.activities.find(a=>a.id===b.dataset.trashActivity);if(!await confirmAction(`“${target.zh}”将移入回收站，可随时恢复。本次操作会立即保存当前草稿，包括其他未保存的修改。公开网站需发布更新后才会下线。`,{title:'移入回收站？',confirmLabel:'移入并保存',danger:true}))return;await persistChange(target.id,trashActivity)})
 on('[data-purge-activity]',async b=>{const target=data.activities.find(a=>a.id===b.dataset.purgeActivity);if(!await confirmAction(`将从当前内容库彻底删除“${target.zh}”及其行程、机构关联和反馈，回收站无法再恢复。共享机构和图片不删除；历史版本与备份仍保留旧记录。本次操作会保存其他未保存修改，公开网站仍需发布更新。`,{title:'彻底删除这场活动？',confirmLabel:'彻底删除',danger:true}))return;await persistChange(target.id,purgeActivity,'已彻底删除并保存 · 回收站无法再恢复；公开网站需发布更新')})
 on('[data-restore-activity]',async b=>{if(!await confirmAction('活动将恢复为后台草稿，不会自动公开。本次操作也会保存其他未保存的修改。',{title:'恢复这场活动？',confirmLabel:'恢复并保存'}))return;await persistChange(b.dataset.restoreActivity,restoreActivity)})
 on('[data-edit-activity]',b=>{selected=b.dataset.editActivity;section='basics';render()})
 on('#activities-back',()=>{selected=null;render()})
 on('[data-activity-section]',b=>{section=b.dataset.activitySection;render()})
 on('#activity-new',()=>{trash=false;const year=new Date().getFullYear()+1;const activity={id:'activity-'+crypto.randomUUID(),series:'China Tech Trip',year,type:'科技文化旅行',status:'planning',visibility:'draft',zh:'新活动',en:'New activity',cover:'assets/journey.svg',title:'New activity',subtitle:'',dates:'',days:[],included:'',excluded:'',conditions:'',organisations:[],feedback:[]};hydratePresentation({activities:[activity]});data.activities.unshift(activity);selected=activity.id;section='basics';update()})
 on('[data-copy-activity]',b=>{const copy=structuredClone(data.activities.find(a=>a.id===b.dataset.copyActivity));copy.id='activity-'+crypto.randomUUID();copy.zh+='（副本）';copy.en+=' (copy)';copy.status='planning';copy.visibility='draft';copy.feedback=[];copy.organisations=[];data.activities.unshift(copy);selected=copy.id;section='basics';update()})
 const filter=()=>document.querySelectorAll('[data-activity-row]').forEach(el=>{const a=data.activities.find(a=>a.id===el.dataset.activityRow);el.hidden=!(JSON.stringify([a.zh,a.en,a.series,a.type,a.year]).toLowerCase().includes(query.toLowerCase())&&(state==='all'||a.status===state))})
 const search=document.querySelector('#activity-search');if(search)search.oninput=e=>{query=e.target.value;filter()}
 const status=document.querySelector('#activity-state');if(status)status.onchange=e=>{state=e.target.value;filter()};filter()
 const renumber=()=>a.days.forEach((d,i)=>d.day=i+1)
 on('#day-add',()=>{a.days.push({day:a.days.length+1,date:'',zh:'',theme:'',city:'',location:'',cn:'',programme:''});update()})
 on('[data-day-remove]',async b=>{if(await confirmAction('这一天将从当前草稿移除，保存前可刷新放弃修改。',{title:'移除这一天？',confirmLabel:'移除',danger:true})){a.days.splice(Number(b.dataset.dayRemove),1);renumber();update()}})
 on('[data-day-up]',b=>{const i=Number(b.dataset.dayUp);[a.days[i-1],a.days[i]]=[a.days[i],a.days[i-1]];renumber();update()})
 on('#role-add',()=>{const o=data.organisationLibrary.find(o=>!a.organisations.some(r=>r.organisationId===o.id));if(!o)return confirmAction('当前机构均已关联，请先到机构库添加新机构。',{title:'没有可关联的机构',confirmLabel:'知道了',notice:true});a.organisations.push({organisationId:o.id,roleZh:'参访企业',roleEn:'Company visit'});update()})
 document.querySelectorAll('.cms-org-choice select').forEach(el=>el.addEventListener('change',()=>{const i=Number(el.dataset.path.split('.').at(-2)),o=data.organisationLibrary.find(o=>o.id===el.value);const img=document.querySelector(`[data-role-logo="${i}"]`);img.src=o?.logo||'assets/journey.svg';img.alt=o?.en||''}))
 on('[data-role-remove]',async b=>{const i=Number(b.dataset.roleRemove),o=data.organisationLibrary.find(o=>o.id===a.organisations[i].organisationId);if(!await confirmAction(`从本次活动中移除“${o?.zh||'该机构'}”？机构库中的资料会保留。保存并发布后生效。`,{title:'移除参与机构？',confirmLabel:'移除',danger:true}))return;a.organisations.splice(i,1);update()})
 on('#feedback-add',()=>{a.feedback.push({name:'',text:'',approved:false});update()})
 on('[data-feedback-remove]',async b=>{if(await confirmAction('移除后请保存草稿，发布后才会更新公开网站。',{title:'移除这条反馈？',confirmLabel:'移除',danger:true})){a.feedback.splice(Number(b.dataset.feedbackRemove),1);update()}})
}

export function openActivity(id){selected=id;section='basics';trash=false}
