import { header } from './portalPage.js'
import { escape as esc } from './contentStore.js'
import { activityStatus } from './activityTemplate.mjs'
import { clearSession, request, text as t } from '../management/account.js'

const bookmark = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 4a1 1 0 011-1h10a1 1 0 011 1v17l-6-4-6 4z"/></svg>'
const settings = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21a8 7 0 0116 0"/></svg>'

export async function renderMemberHome(user) {
  document.documentElement.lang = t('zh-CN','en')
  document.title = t('我的旅程','My journeys')+' · EU Cottage'
  document.body.classList.add('portal-body')
  const app = document.getElementById('app')
  const name = user.displayName || user.username
  app.innerHTML = `<div class="trip-site">${header('account')}</div>
    <main class="mh">
      <div class="mh-top">
        <div class="mh-identity">
          <span class="mh-avatar" aria-hidden="true">${esc([...name][0].toUpperCase())}</span>
          <div><small>EU COTTAGE &nbsp; / &nbsp; ${t('我的旅程','MY JOURNEYS')}</small>
          <h1 id="account-name">${t('你好，','Hello, ')}${esc(name)}</h1></div>
        </div>
        <div class="mh-tools">
          <a href="#settings">${settings}${t('账号设置','Settings')}</a>
          <button id="logout">${t('退出登录','Sign out')}</button>
        </div>
      </div>
      <div class="mh-body" aria-busy="true">${t('正在加载旅程…','Loading journeys…')}</div>
      <p class="mh-notice" role="status"></p>
    </main>`
  const root = app.querySelector('.mh')
  const body = root.querySelector('.mh-body')
  const notice = root.querySelector('.mh-notice')
  const menu = app.querySelector('.menu-toggle')
  menu.onclick = () => menu.setAttribute('aria-expanded',String(app.querySelector('#navigation').classList.toggle('is-open')))
  for(const b of app.querySelectorAll('[data-lang]')) b.onclick=()=>{
    localStorage.setItem('trip-language',b.dataset.lang)
    location.reload()
  }
  root.querySelector('#logout').onclick=async e=>{
    e.currentTarget.disabled=true
    try{await request('users/logout','POST',{})}
    catch{window.alert(t('服务器未确认退出，将清除本机登录。','Only the local session could be cleared.'))}
    clearSession()
    location.replace('#home')
  }
  let trips
  try {
    const response=await fetch('/api/content',{cache:'no-store'})
    if(!response.ok) throw Error()
    trips=(await response.json()).activities.filter(a=>a.visibility==='public'&&!a.deletedAt)
      .sort((a,b)=>b.year-a.year)
  } catch {
    body.innerHTML=`<p>${t('旅程暂时无法加载。','Journeys unavailable.')}</p><button>${t('重新加载','Retry')}</button>`
    body.querySelector('button').onclick=()=>location.reload()
    return
  } finally { body.setAttribute('aria-busy','false') }
  if(!root.isConnected)return
  if(!trips.length){body.textContent=t('暂无公开旅程。','No public journeys yet.');return}

  const key='trip:saved:'+user.id
  let last, saved=new Set()
  try{
    last=localStorage.getItem('trip:last:'+user.id)
    const ids=JSON.parse(localStorage.getItem(key)||'[]')
    saved=new Set(trips.filter(a=>ids.includes(a.id)).map(a=>a.id))
  }catch{ /* Malformed browser data should not block the page. */ }
  const title=a=>esc(t(a.zh,a.en))
  const cover=a=>esc(a.presentation?.hero?.image||a.cover||'assets/journey.svg')
  const state=a=>activityStatus(a,t(false,true))
  const days=a=>a.presentation?.blocks?.some(b=>b.enabled&&b.layout==='itinerary')?a.days:[]
  let selected=trips.find(a=>a.id===last)||trips.find(a=>['ongoing','planning'].includes(a.status))||trips[0]
  let onlySaved=false

  function dates(value){
    const months=['January','February','March','April','May','June','July','August','September','October','November','December']
    const match=/^(\d+) ([A-Za-z]+)\s*[–-]\s*(\d+) ([A-Za-z]+) (\d{4})$/.exec(value)
    if(!match || !t(true,false))return esc(value)
    const [,start,from,end,to,year]=match
    const a=months.indexOf(from)+1,b=months.indexOf(to)+1
    return a && b ? year+'年'+a+'月'+start+'日 – '+b+'月'+end+'日' : esc(value)
  }
  let firstDay=0
  let timer
  function draw(){
    const current=selected
    const list=onlySaved?trips.filter(a=>saved.has(a.id)):trips
    const programme=days(current)
    body.innerHTML=`
      <div class="mh-feature">
        <article class="mh-photo">
          <img src="${cover(current)}" alt="">
          <div class="mh-cap"><span>${esc(current.year)} &nbsp; · &nbsp; ${state(current)}</span>
          <button id="save-trip" aria-pressed="${saved.has(current.id)}">${bookmark}
            ${saved.has(current.id)?t('已收藏','Saved'):t('收藏','Save')}</button></div>
          <div class="mh-copy">
            <h2>${title(current)}</h2>
            <p>${dates(current.dates)}${programme.length?'　/　'+programme.length+t(' 天',' days'):''}</p>
            <a href="#${esc(current.id)}">${current.id===last?t('继续查看旅程','Continue reading'):t('查看完整旅程','Explore journey')} <span>↗</span></a>
          </div>
        </article>
        <section class="mh-days">
          <div class="mh-daybar"><h2>${t('每日行程','Daily itinerary')}</h2>
          ${programme.length>5?`<div>
            <button id="prev-days" aria-label="${t('上一页','Previous days')}">‹</button>
            <small aria-live="polite"></small>
            <button id="next-days" aria-label="${t('下一页','Next days')}">›</button>
          </div>`:''}</div>
          <div class="mh-scroll">${programme.map((day,i)=>`
            <details name="itinerary"><summary><small>DAY ${String(i+1).padStart(2,'0')}</small>
            <span>${esc(t(day.zh,day.theme))}</span></summary>
            <p>${esc(day.date)} · ${esc(t(day.cn,day.programme))}</p></details>`).join('')||t('每日安排待公布。','Programme to be announced.')}</div>
        </section>
      </div>
      <div class="mh-filters">
        <button id="all-trips" aria-pressed="${!onlySaved}">${t('全部旅程','All journeys')}</button>
        <button id="saved-trips" aria-pressed="${onlySaved}">${t('我的收藏','Saved')} (${saved.size})</button>
        <a href="#travel">${t('浏览旅程列表','Browse journeys')} →</a>
      </div>
      ${onlySaved?`<p class="mh-hint">${t('收藏仅保存在当前浏览器。','Saved in this browser only.')}</p>`:''}
      <div class="mh-list">${list.map((a,i)=>`
        <button data-trip="${i}" aria-pressed="${a===current}">
          <img src="${cover(a)}" loading="lazy" alt="">
          <span><small>${esc(a.year)} · ${state(a)}</small><strong>${title(a)}</strong></span>
          ${saved.has(a.id)?bookmark:''}
        </button>`).join('')||t('还没有收藏。点击旅程图片上的“收藏”即可添加。','Use Save on a journey to keep it here.')}</div>`
    const prev=body.querySelector('#prev-days')
    const nextDays=body.querySelector('#next-days')
    function refreshDays(){
      body.querySelectorAll('details').forEach((row,i)=>{
        row.hidden=i<firstDay || i>=firstDay+5
        if(row.hidden)row.open=false
      })
      const scroll=body.querySelector('.mh-scroll')
      scroll.scrollTop=0
      if(!prev)return
      prev.disabled=firstDay===0
      nextDays.disabled=firstDay+5>=programme.length
      body.querySelector('.mh-daybar small').textContent=(firstDay+1)+'–'+Math.min(firstDay+5,programme.length)+' / '+programme.length
    }
    if(prev){
      prev.onclick=()=>{firstDay-=5;refreshDays()}
      nextDays.onclick=()=>{firstDay+=5;refreshDays()}
    }
    refreshDays()
    body.querySelector('#save-trip').onclick=()=>{
      const next=new Set(saved)
      if(next.has(current.id))next.delete(current.id)
      else next.add(current.id)
      try{localStorage.setItem(key,JSON.stringify([...next]))}
      catch{notice.textContent=t('浏览器无法保存收藏。','Browser storage unavailable.');return}
      saved=next
      draw()
      body.querySelector('#save-trip').focus({preventScroll:true})
      clearTimeout(timer)
      timer=setTimeout(()=>{notice.textContent=''},2500)
      notice.textContent=saved.has(current.id)?t('已收藏到本浏览器','Saved in this browser'):t('已取消收藏','Removed from saved')
    }
    for(const id of ['all-trips','saved-trips']){
      body.querySelector('#'+id).onclick=()=>{
        onlySaved=id==='saved-trips'
        draw()
        body.querySelector('#'+id).focus({preventScroll:true})
      }
    }
    for(const button of body.querySelectorAll('[data-trip]'))button.onclick=()=>{
      firstDay=0
      selected=list[Number(button.dataset.trip)]
      draw()
      const photo=body.querySelector('.mh-photo')
      photo.querySelector('a').focus({preventScroll:true})
      if(photo.getBoundingClientRect().top<0)photo.scrollIntoView({block:'start'})
    }
  }
  draw()
}
