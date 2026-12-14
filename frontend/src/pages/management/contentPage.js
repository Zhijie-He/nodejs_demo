import {sidebar,breadcrumb} from './studioNavigation.mjs'
import {toolsMarkup,bindTools,request,showReview} from './studioTools.js'
import {draftUpdates} from '../../resourceModel.mjs'
import {dashboard} from './dashboard.js'
import {copyMarkup,bindCopy,selectCopyPage,copyPreviewRoute} from './copyEditor.js'
import {confirmAction,notify} from './dialog.js'
import { migrateContent, projectLegacy, validateActivities } from '../../contentModel.mjs'
import { activitiesMarkup, bindActivities, selectedActivity, openActivity } from './activityManager.js'
import { renderLoginPage } from './loginPage.js'
import { escape } from '../public/contentStore.js'
const E=escape
let data, baseline, resources=[],user={}, tab='overview', dirty=false,meta={},systemOpen=false
const privileged=()=>['owner','admin'].includes(user.role)
const toolTabs=['members','releases','assets','audit','backups','account']
const visibleSections=()=>sections.filter(([id])=>!(['members','backups'].includes(id)&&user.role!=='owner')&&!(['audit','settings','copy','organisationLibrary'].includes(id)&&!privileged()))
async function reload(){await load();render()}
async function persist(){const updates=draftUpdates(baseline,data,resources);if(!updates.length){dirty=false;return}await api('/draft','PUT',{updates});await load()}

async function api(url,method='GET',body){const r=await fetch('/api/content'+url,{method,headers:{Authorization:`Bearer ${localStorage.getItem('token')||''}`,...(body?{'Content-Type':'application/json'}:{})},body:body?JSON.stringify(body):undefined});const d=await r.json();if(!r.ok)throw new Error(d.error||'请求失败');return d}
const sections=[['overview','工作台概览'],['activities','活动管理'],['organisationLibrary','机构库'],['copy','网站文案'],['settings','网站设置'],['releases','发布中心'],['assets','素材库'],['members','成员与权限'],['audit','操作记录'],['backups','数据备份'],['account','我的账号']]
const labels={series:'活动系列',cover:'封面图片路径',year:'年份',day:'天数',date:'日期',zh:'中文名称 / 标题',en:'英文名称 / 标题',theme:'英文主题',city:'中文地点',location:'英文地点',cn:'中文安排',programme:'英文安排',type:'活动类型',title:'项目英文名称',subtitle:'副标题',dates:'暂定日期',included:'英文包含项目',excluded:'英文不包含项目',conditions:'英文待确认说明',logo:'Logo路径',roleZh:'中文参与身份',roleEn:'英文参与身份',year:'所属年份',name:'姓名',text:'原文反馈',approved:'已取得公开展示同意',email:'联系邮箱'}
function field(path,key,value){if(['key','id'].includes(key))return '';const id=path.join('.');if(typeof value==='boolean')return `<label class="cms-check"><input data-path="${id}" type="checkbox" ${value?'checked':''}>${E(labels[key]||key)}</label>`;return `<label>${E(labels[key]||key)}${typeof value==='number'?`<input type="number" data-path="${id}" value="${value}">`:String(value).length>100||['cn','programme','text','included','excluded','conditions'].includes(key)?`<textarea data-path="${id}" rows="3">${E(value)}</textarea>`:`<input data-path="${id}" value="${E(value)}">`}</label>`}
function objectFields(obj,path){return Object.entries(obj).map(([k,v])=>Array.isArray(v)?`<h3 class="cms-group-heading">每日行程 <small>${v.length} 天</small></h3>${v.map((item,i)=>`<details class="cms-record"><summary><span class="cms-day">${String(i+1).padStart(2,'0')}</span><span><strong>${E(item.zh||item.theme||'每日安排')}</strong><small>${E(item.date||'')} · ${E(item.city||item.location||'')}</small></span><span class="cms-record-edit">编辑 ＋</span></summary><div class="cms-fields cms-record-body">${objectFields(item,[...path,k,i])}</div></details>`).join('')}`:field([...path,k],k,v)).join('')}
function arrayEditor(rows){return `${tab==='copy'?'<label class="cms-search">查找文案<input id="cms-search" type="search" placeholder="输入中文或英文关键词…"></label>':''}<div class="cms-record-list">${rows.map((row,i)=>`<details class="cms-record" data-record="${i}"><summary>${tab==='organisationLibrary'?`<span class="cms-logo-tile"><img src="${E(row.logo)}" alt=""></span>`:`<span class="cms-day">${String(i+1).padStart(2,'0')}</span>`}<span><strong>${E(row.name||row.zh||row.theme||'条目 '+(i+1))}</strong><small>${E(row.roleZh||row.date||row.en||String(row.year||''))}</small></span><span class="cms-record-edit">编辑 ＋</span></summary><div class="cms-record-body"><div class="cms-fields">${objectFields(row,[tab,i])}</div>${tab==='organisationLibrary'?`<label class="cms-upload">更换Logo · PNG / JPEG / WebP，最大5MB<input type="file" accept="image/png,image/jpeg,image/webp" data-upload="${i}"></label>`:''}${tab==='organisationLibrary'?`<div class="cms-row-actions"><button type="button" data-up="${i}" ${i===0?'disabled':''}>↑ 上移</button><button type="button" class="cms-delete" data-remove="${i}">删除条目</button></div>`:''}</div></details>`).join('')}</div>`}
function savedState(){return dirty?'未保存':meta.hasUnpublishedChanges===true?'已保存 · 待发布':meta.hasUnpublishedChanges===false?'与网站一致':'草稿已保存'}
function updateState(){const el=document.querySelector('.cms-version');if(el)el.textContent=savedState();const save=document.querySelector('#cms-save');if(save)save.disabled=!dirty}
function status(message,error=false){updateState();const el=document.querySelector('#cms-status');el.textContent=message;el.classList.toggle('cms-error',error)}
async function load(){const r=await api('/draft');data=migrateContent(r.content);baseline=structuredClone(data);resources=r.resources;user=r.user;meta={updatedAt:r.updatedAt,publishedAt:r.publishedAt,hasUnpublishedChanges:r.hasUnpublishedChanges,resources:r.resources,user:r.user};dirty=false}

function overview(){return dashboard(data,meta,dirty)}
function render(){if(!visibleSections().some(([id])=>id===tab))tab='overview';document.body.classList.remove('portal-body');document.getElementById('app').innerHTML=`<div class="cms cms-studio">${sidebar({tab,sections:visibleSections(),user,resources,activities:data.activities,systemOpen})}<div class="cms-workspace"><header class="cms-topbar">${breadcrumb(tab,sections)}<span class="cms-version">${savedState()}</span></header><div class="cms-page-heading"><div><h1>${sections.find(([id])=>id===tab)?.[1]||'网站内容'}</h1></div><div class="cms-actions"><button id="cms-save" ${dirty?'':'disabled'}>保存草稿</button><button id="cms-preview">预览</button><button id="cms-publish" class="cms-primary">查看改动 / 发布 ↗</button></div></div><p id="cms-status" role="status">${dirty?'有未保存的修改':''}</p><main class="studio-content-scroll" aria-label="工作区内容"><form id="cms-form">${toolTabs.includes(tab)?toolsMarkup(tab):tab==='overview'?overview():tab==='copy'?copyMarkup(data,objectFields):tab==='activities'?activitiesMarkup(data,objectFields):Array.isArray(data[tab])?arrayEditor(data[tab]):`<div class="cms-fields">${objectFields(data[tab],[tab])}</div>`}${tab==='organisationLibrary'?'<button type="button" id="cms-add">＋ 添加条目</button>':''}</form></main></div></div>`
 document.querySelectorAll('[data-path]').forEach(el=>el.oninput=()=>{const parts=el.dataset.path.split('.');let obj=data;for(const k of parts.slice(0,-1))obj=obj[k];obj[parts.at(-1)]=el.type==='checkbox'?el.checked:el.type==='number'?Number(el.value):el.value;dirty=true;status('有未保存的修改')})
 bindActivities(data,render,()=>{dirty=true;updateState()},persist,status)
 bindCopy(render)
 document.querySelectorAll('[data-dashboard-activity]').forEach(b=>b.onclick=()=>{openActivity(b.dataset.dashboardActivity);tab='activities';render();window.scrollTo(0,0)})
 document.querySelectorAll('[data-dashboard-copy]').forEach(b=>b.onclick=()=>{selectCopyPage(b.dataset.dashboardCopy);tab='copy';render();window.scrollTo(0,0)})
 document.querySelectorAll('[data-dashboard-action]').forEach(b=>b.onclick=()=>document.querySelector('#cms-'+b.dataset.dashboardAction).click())
 document.querySelector('#cms-form').onsubmit=e=>e.preventDefault()
 document.querySelector('#cms-search')?.addEventListener('input',e=>{const query=e.target.value.toLowerCase().trim();document.querySelectorAll('[data-record]').forEach(el=>{el.hidden=!JSON.stringify(data[tab][Number(el.dataset.record)]).toLowerCase().includes(query)})})
 document.querySelector('#cms-form').addEventListener('invalid',e=>{let parent=e.target.parentElement;while(parent){if(parent.tagName==='DETAILS')parent.open=true;parent=parent.parentElement}},true)

 document.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>{if(dirty&&toolTabs.includes(b.dataset.tab))return status('请先保存草稿，再进入此工作区',true);tab=b.dataset.tab;render();window.scrollTo(0,0)})
 document.querySelector('#cms-save').onclick=async()=>{const button=document.querySelector('#cms-save'),workspace=document.querySelector('.cms-workspace');button.disabled=true;try{if(!document.querySelector('#cms-form').reportValidity())return;workspace.inert=true;status('正在保存草稿…');await persist();render();status(meta.hasUnpublishedChanges?'草稿已保存，请到发布中心查看改动':'已保存 · 与公开网站一致');notify('草稿已保存')}catch(e){status(e.message,true);notify(e.message,{error:true})}finally{workspace.inert=false;updateState()}}
 document.querySelector('#cms-preview').onclick=()=>{if(dirty)return status('请先保存草稿再预览',true);window.open('/?preview=draft#'+(tab==='activities'&&selectedActivity(data)?selectedActivity(data).id:tab==='copy'?copyPreviewRoute():tab==='settings'?'about':tab==='overview'?'home':'travel'),'_blank','noopener')}
 document.querySelector('#cms-publish').onclick=()=>{if(dirty)return status('请先保存草稿，再查看发布范围',true);tab='releases';render();window.scrollTo(0,0)}
 document.querySelector('#cms-logout').onclick=async()=>{
   if(dirty&&!await confirmAction('尚未保存的修改将丢失。',{title:'退出登录？',confirmLabel:'退出',danger:true}))return
   try{await request('users/logout','POST',{})}catch(e){notify('服务器退出请求未完成，本机登录将清除',{error:true})}
   localStorage.removeItem('token')
   localStorage.removeItem('currentUser')
   data=undefined;baseline=undefined;resources=[];dirty=false;tab='overview'
   // The dashboard already uses #manage, so assigning its hash does not rerender it.
   history.replaceState(null,'',location.pathname+location.search+'#manage')
   renderLoginPage()
 }
 document.querySelector('#cms-add')?.addEventListener('click',()=>{data[tab].push({id:'org-'+crypto.randomUUID(),logo:'assets/journey.svg',zh:'新机构',en:'New organisation'});dirty=true;render()})
 document.querySelectorAll('[data-remove]').forEach(b=>b.onclick=async()=>{if(await confirmAction('删除后需保存草稿才会生效。',{title:'删除机构？',confirmLabel:'删除',danger:true})){const index=Number(b.dataset.remove);if(data.activities.some(a=>a.organisations.some(r=>r.organisationId===data[tab][index].id)))return status('该机构仍被活动引用，请先移除活动关联',true);data[tab].splice(index,1);dirty=true;render()}})
 document.querySelectorAll('[data-up]').forEach(b=>b.onclick=()=>{const i=Number(b.dataset.up);[data[tab][i-1],data[tab][i]]=[data[tab][i],data[tab][i-1]];dirty=true;render()})
 document.querySelectorAll('[data-upload]').forEach(el=>el.onchange=async()=>{const file=el.files[0];if(!file)return;if(file.size>5*1024*1024)return status('图片不能超过5MB',true);try{const r=await fetch('/api/content/image',{method:'POST',headers:{Authorization:`Bearer ${localStorage.getItem('token')}`, 'Content-Type':file.type},body:file});const d=await r.json();if(!r.ok)throw new Error(d.error);data.organisationLibrary[Number(el.dataset.upload)].logo=d.path;dirty=true;render();status('图片已上传，请保存草稿')}catch(e){status(e.message,true)}})

 const systemGroup=document.querySelector('.studio-system-group');if(systemGroup)systemGroup.ontoggle=()=>{systemOpen=systemGroup.open}
 document.querySelector('#studio-mobile-nav').onchange=e=>{if(dirty&&toolTabs.includes(e.target.value)){e.target.value=tab;return status('请先保存草稿',true)}tab=e.target.value;render();window.scrollTo(0,0)}
 document.querySelector('#studio-mobile-logout').onclick=()=>document.querySelector('#cms-logout').click()
 const isTool=toolTabs.includes(tab)
 document.querySelector('#cms-save').hidden=isTool||user.role==='viewer'
 document.querySelector('#cms-preview').hidden=isTool
 document.querySelector('#cms-publish').hidden=isTool||user.role==='viewer'
 document.querySelector('.cms-version').hidden=isTool&&tab!=='releases'
 document.querySelector('#cms-status').hidden=isTool&&tab!=='releases'
 if(!privileged()){
  document.querySelectorAll('#activity-new,[data-copy-activity],[data-trash-activity],[data-purge-activity],[data-restore-activity],[data-dashboard-copy],[data-dashboard-tab="organisationLibrary"],[data-tab="organisationLibrary"],[data-tab="copy"],[data-tab="settings"]').forEach(el=>el.hidden=true)
 }
 if(user.role==='viewer'&&!isTool){
  document.querySelectorAll('[data-edit-activity],[data-dashboard-activity]').forEach(el=>{if(el.hasAttribute('data-edit-activity'))el.textContent='查看 →';else if(el.textContent.includes('继续编辑'))el.textContent='查看活动 ↗'})
  document.querySelectorAll('#cms-form input,#cms-form textarea,#cms-form select').forEach(el=>el.disabled=true)
  document.querySelectorAll('#cms-form button').forEach(el=>{if(!el.matches('[data-edit-activity],[data-activity-section],#activities-back,[data-trash-view],[data-dashboard-activity]'))el.hidden=true})
 }
 if(isTool)bindTools(tab,{user,data,resources,reload,openActivity})


}
export async function renderContentPage(){try{await load();render()}catch(e){document.getElementById('app').innerHTML=`<main class="cms"><h1>网站内容管理</h1><p role="alert">${E(e.message)}</p><a href="#manage">前往登录 / 原后台</a></main>`}}
