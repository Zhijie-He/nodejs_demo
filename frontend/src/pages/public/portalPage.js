import { clearSession, request } from '../management/account.js'
import { hasStudio } from '../management/destination.mjs'
import {renderActivity,activityStatus,renderActivityBlock} from './activityTemplate.mjs'
import { content, loadContent, escape as escapeContent, contentFeedback, contentOrganisations } from './contentStore.js'
import { enhancePortal } from './interactions.js'
export function resolveLanguage(saved, preferred = []) {
 if (saved === 'zh' || saved === 'en') return saved
 return /^zh(?:-|$)/i.test(preferred[0] || 'en') ? 'zh' : 'en'
}
const language = () => resolveLanguage(localStorage.getItem('trip-language'), navigator.languages?.length ? navigator.languages : [navigator.language])
const t = (zh,en) => { const item=content?.copy?.find(x=>x.key===zh); return item ? escapeContent(language()==='en'?item.en:item.zh) : language()==='en'?en:zh }
const arrow = '<span aria-hidden="true">↗</span>'
const detail = '#travel'
const label = (s) => `<span class="eyebrow">${s}</span>`
const link = (url,zh,en,cls='text-link') => `<a class="${cls}" href="${url}">${t(zh,en)} ${arrow}</a>`
const navItems = [['home','首页','Home'],['travel','科技旅程','Our journeys'],['incubation','创新交流','Innovation'],['about','关于我们','About']]
const icon = paths => `<svg aria-hidden="true" viewBox="0 0 24 24">${paths}</svg>`
const chevron = icon('<path d="m6 9 6 6 6-6"/>')
const globe = icon('<circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="4" ry="9"/><path d="M3 12h18"/>')
const person = icon('<circle cx="12" cy="8" r="4"/><path d="M4 21a8 7 0 0 1 16 0"/>')

function accountLinks(){
 if(!localStorage.getItem('token')){
   const login = t('登录','Sign in')
   return `<a class="nav-login" href="#login" aria-label="${login}">${person}<span>${login}</span></a>`
 }
 let user
 try { user=JSON.parse(localStorage.getItem('currentUser')) } catch { /* stale cache */ }
 const name = String(user?.displayName || user?.username || t('我的账号','My account')).trim()
 return `<details class="nav-account">
   <summary aria-label="${t('我的账号','My account')}"><b>${escapeContent([...name][0] || '?')}</b><span>${escapeContent(name)}</span>${chevron}</summary>
   <div class="nav-panel">
     <strong>${escapeContent(name)}</strong>
     <a href="#account">${t('个人中心','Profile')}</a>
     <a href="#saved">${t('我的收藏','Saved')}</a>
     <a href="#settings">${t('账号设置','Settings')}</a>
     ${hasStudio(user?.role)?`<a href="#manage">${t('管理工作台','Studio')}</a>`:''}
     <button data-signout>${t('退出登录','Sign out')}</button>
   </div>
 </details>`
}
function tools(){
 const zh=language()==='zh'
 return `<div class="header-tools">
   <details class="nav-language">
     <summary aria-label="${zh?'切换语言':'Change language'}">${globe}<span>${zh?'中文':'EN'}</span>${chevron}</summary>
     <div class="nav-panel">
       <button data-lang="zh" lang="zh" aria-pressed="${zh}">中文</button>
       <button data-lang="en" lang="en" aria-pressed="${!zh}">English</button>
     </div>
   </details>
   ${accountLinks()}
   <button class="menu-toggle" aria-expanded="false" aria-controls="navigation" aria-label="${t('菜单','Menu')}">${icon('<path d="M3 6h18M3 12h18M3 18h18"/>')}</button>
 </div>`
}

let headerEvents
export function bindHeader(refresh=()=>location.reload()){
 headerEvents?.abort()
 headerEvents=new AbortController()
 const {signal}=headerEvents
 const bar=document.querySelector('.site-header')
 const toggle=bar.querySelector('.menu-toggle')
 const nav=bar.querySelector('#navigation')
 function closeExcept(target){
   for(const item of bar.querySelectorAll('details[open]')){
     if(target && item.contains(target) && !target.closest('a,button'))continue
     item.open=false
     if(!target)item.querySelector('summary').focus()
   }
   if(!toggle.contains(target) && nav.classList.contains('is-open')){
     toggle.setAttribute('aria-expanded','false')
     nav.classList.remove('is-open')
     if(!target)toggle.focus()
   }
 }
 document.addEventListener('click',e=>closeExcept(e.target),{signal})
 document.addEventListener('keydown',e=>{if(e.key==='Escape')closeExcept(null)},{signal})
 toggle.onclick=()=>toggle.setAttribute('aria-expanded',String(nav.classList.toggle('is-open')))
 for(const b of bar.querySelectorAll('[data-lang]')) b.onclick=()=>{
   localStorage.setItem('trip-language',b.dataset.lang)
   refresh()
 }
 const logout=bar.querySelector('[data-signout]')
 if(logout)logout.onclick=async()=>{
   logout.disabled=true
   try{await request('users/logout','POST',{})}
   catch{window.alert(t('服务器未确认退出，将清除本机登录。','Only the local session could be cleared.'))}
   clearSession()
   if(location.hash==='#home')location.reload()
   else location.replace('#home')
 }
}
export function header(page){return `<header class="site-header"><a class="wordmark" href="#home" aria-label="EU Cottage home"><span class="brand-symbol"><img src="assets/logos/eucottage-brand.png" alt=""></span><span class="brand-wording">EU Cottage<small>CHINA TECH TRIP</small></span></a><nav aria-label="${t('主导航','Main navigation')}" id="navigation">${navItems.map(([id,zh,en])=>`<a ${(page===id || (id==='travel' && content?.activities?.some(a=>a.id===page)))?'aria-current="page"':''} href="#${id}">${t(zh,en)}</a>`).join('')}</nav>${tools()}</header>`}
function footer(){return `<footer class="site-footer"><div class="footer-top"><a href="#home" class="footer-brand" aria-label="EU Cottage home"><img src="assets/logos/eucottage-lockup.svg" alt="欧小圈 EU Cottage"></a><div class="footer-contact"><a href="#account">${t('我的账号','My account')}</a><span>${t('行程咨询与活动合作','Trip enquiries & collaboration')}</span><a href="mailto:contact@eucottage.com">contact@eucottage.com ↗</a></div>${link('#travel','探索旅程','Explore our journeys')}</div><div class="footer-bottom"><span>© 2026 EU Cottage</span><span>Europe ↔ China</span><span>${t('科技 · 创业 · 文化','Technology · Entrepreneurship · Culture')}</span></div></footer>`}


function home(){return `<section class="section editorial-hero"><div class="editorial-hero-copy">${label('CHINA TECH TRIP / EUROPE ↔ CHINA')}<h1>${t('来中国，看看科技，<br><em>也体验这里的生活。</em>','Meet the technology.<br>Discover the culture.<br><em>Connect in China.</em>')}</h1><p>${t('和来自欧洲的朋友一起，到中国看机器人、逛街区、体验茶文化。参访之外，也留些时间聊天、吃饭，按自己的节奏走走。','From robotics in action to neighbourhood walks and tea-village life. Discover Chinese innovation alongside the places, traditions and people that give it context.')}</p><div class="hero-actions">${homeActivityLinks()}</div><p class="hero-note">${featuredActivity()?escapeContent(featuredActivity().dates):''}</p></div><div class="editorial-collage"><figure><img src="assets/unitree-g1.jpg" alt="${t('宇树人形机器人产品演示','Unitree humanoid robot demonstration')}"><figcaption>${t('科技 · 走进真实应用','TECHNOLOGY / SEE IT IN ACTION')}</figcaption></figure><figure><img src="assets/tea-fields.jpg" alt="${t('杭州茶园采茶','Tea harvesting in Hangzhou')}"><figcaption>${t('文化 · 体验当地生活','CULTURE / EXPERIENCE EVERYDAY LIFE')}</figcaption></figure></div></section><div class="identity-strip"><span>${t('文化 × 科技 × 中欧交流','CULTURE × TECHNOLOGY × EXCHANGE')}</span><span>${t('企业参访 · 城市体验 · 同行交流','Company visits · Local experiences · Shared perspectives')}</span></div><section class="section signature-section"><div class="section-heading"><div>${label('THE CHINA TECH TRIP EXPERIENCE')}<h2>${t('企业参访之外，还有当地生活。','Understand innovation.<br>And the world around it.')}</h2></div><p>${t('企业参访和文化体验穿插安排。既能和技术团队聊产品，也能逛当地街区，了解日常生活。','Technology and culture belong in the same conversation. We connect them through discovery, shared experiences and discussion.')}</p></div><div class="signature-grid">${[['01','走进科技现场','Get closer to technology','企业参访和产品演示，让技术变得具体：它能解决什么问题，怎样进入真实应用？','Company visits and product demonstrations make technology tangible: what can it do, and how is it used?'],['02','从生活认识中国','Discover China through everyday life','历史街区、新消费、茶文化与当地手作，让你认识城市的过去，也观察当下。','Historic streets, consumer culture, tea and local crafts reveal how the past and present live side by side.'],['03','和同行的人聊聊','Connect the perspectives','把参访和旅行中遇到的问题拿出来聊，认识有共同兴趣的人，有合适的想法再约下一次交流。','Bring what you notice into conversations with European and Chinese peers about needs, applications and possibilities.']].map(([n,zh,en,cn,eng])=>`<article><span>${n}</span><h3>${t(zh,en)}</h3><p>${t(cn,eng)}</p></article>`).join('')}</div></section><section class="section journey-directory"><div class="section-heading"><div>${label('CHOOSE YOUR EDITION')}<h2>${t('探索我们的旅程','Explore our journeys')}</h2></div><p>${t('查看正在筹备的活动，也可以回顾走过的旅程。','Explore upcoming journeys and revisit past editions.')}</p></div>${journeyCards()}</section>${homeActivityPreview()}<section class="section community-panel"><div>${label('TRAVEL WITH CURIOUS PEOPLE')}<h2>${t('对中国的科技和文化感兴趣？','Bring your perspective.<br>And your curiosity.')}</h2><p>${t('面向欧洲高校、校友与科技社群中的创业者、研究人员、科技从业者，也欢迎对中国文化与创新感兴趣的人。','For founders, researchers and professionals in European university, alumni and technology communities — and anyone curious about Chinese culture and innovation.')}</p>${link('#about','了解项目','About the programme')}</div><dl><div><dt>${t('交流语言','Working language')}</dt><dd>${t('英文，配中英口译','English, with Chinese–English interpretation')}</dd></div><div><dt>${t('2027计划规模','2027 group plan')}</dt><dd>${t('约30人 · 9天8晚','Around 30 people · 9 days, 8 nights')}</dd></div><div><dt>${t('参与方式','Taking part')}</dt><dd>${t('无需编程基础；分享、讨论和倾听都欢迎。','No coding background required. Share, discuss or listen.')}</dd></div></dl></section><section class="section home-questions"><h2>${t('出发前，你可能想知道','A few things to know')}</h2>${[['2027已经确定了吗？','Is the 2027 journey confirmed?','仍在筹备，日期、接待、嘉宾与价格均待确认，目前用于了解项目与讨论行程。','It is in planning. Dates, hosts, guests and prices remain provisional; the itinerary is a discussion draft.'],['技术背景是必须的吗？','Do I need a technical background?','不需要。我们结合产品、应用、城市文化与讨论，方便不同背景的人参与。','No. The journey combines products, applications, city culture and discussion for people with different backgrounds.'],['费用包含国际机票吗？','Are international flights included?','不含国际机票。价格待定，住宿、交通及计划包含项目可在2027行程页查看。','International flights are excluded. Prices are TBC; see the 2027 page for accommodation, transport and planned inclusions.']].map(([zh,en,cn,eng])=>`<details><summary>${t(zh,en)}</summary><p>${t(cn,eng)}</p></details>`).join('')}</section>`}
function travel(){return `<section class="section page-intro compact-intro">${label('CHINA TECH TRIP / EDITIONS')}<h1>${t('我们的科技与文化之旅','Our technology & culture journeys')}</h1><p>${t('每年一条路线，把企业交流与当地文化放在同一段旅程中。请选择年份查看详细活动。','A different route each year, combining company conversations and local culture in one journey. Choose an edition for its full programme.')}</p></section><section class="section journey-directory">${journeyCards()}</section>`}
function salon(){const a=featuredActivity(),b=a?.presentation.blocks.find(b=>b.layout==='salon'&&b.enabled);return b?renderActivityBlock(a,b,language()==='en'):''}
function innovation(){return `<section class="section page-intro compact-intro">${label('2027 / INNOVATION EXCHANGE')}<h1>${t('参访之后，我们聊什么？','From first-hand discovery to shared discussion')}</h1><p>${t('这是2027上海与杭州旅程中的交流环节，核心主题是机器人在真实生活中的应用。先体验城市、走进企业，再在第8天汇总问题，与中欧同行交流。','This is the exchange element of the 2027 Shanghai–Hangzhou journey, focused on robotics in everyday life. Explore the cities, visit companies, then bring your questions to fellow European and Chinese participants on Day 8.')}</p>${link(detail,'查看所属旅程：2027上海与杭州','View the full 2027 Shanghai–Hangzhou journey')}</section>${salon()}<section class="section compact-note"><h2>${t('谁可以参与，能带走什么？','Who can join, and what comes next?')}</h2><div class="purpose-grid"><article><h3>${t('参与者','Participants')}</h3><p>${t('团员中的创业者、研究人员、科技从业者及感兴趣的同行者；计划邀请当地技术与产业代表，名单待确认。','Founders, researchers, technology professionals and curious fellow travellers. Local technical and industry guests may be invited; the guest list is unconfirmed.')}</p></article><article><h3>${t('交流成果','Expected takeaways')}</h3><p>${t('更具体的应用问题、新认识的同行，以及双方自愿约定的后续交流。不安排强制路演或成果考核。','Clearer application questions, new contacts and mutually agreed follow-up conversations. There is no mandatory pitch or assessed deliverable.')}</p></article></div></section>`}
function about(){return `<section class="section page-intro compact-intro">${label('ABOUT / EU COTTAGE')}<h1>${t('关于 China Tech Trip','Connecting communities through shared journeys')}</h1><p>${t('China Tech Trip 是一个持续开展的中欧科技与文化交流项目，在 EU Cottage 网站呈现各年旅程。我们围绕企业参访、城市体验与同行交流组织内容，让参与者从不同角度认识中国。','China Tech Trip is a continuing programme of technology and cultural exchange between Europe and China, with each edition presented on EU Cottage. Company visits, city experiences and peer conversations offer different ways to understand China.')}</p></section><section class="section about-grid"><article><h2>${t('我们做什么','What we do')}</h2><p>${t('把科技探索与文化旅行结合起来：走进企业与创新社区，也为城市生活、讨论和休息留出时间。','Combine technology discovery and cultural travel, visiting companies and innovation communities while making time for city life, discussion and rest.')}</p></article><article><h2>${t('面向谁','Who it is for')}</h2><p>${t('欧洲高校与校友社群中的创业者、研究人员、科技从业者，以及对中国创新和文化感兴趣的人。不以技术背景作为参与交流的门槛。','Entrepreneurs, researchers and technology professionals in European university and alumni communities, and people interested in Chinese innovation and culture. A technical background is not required for discussion.')}</p></article><article><h2>${t('怎样组织','How we bring people together')}</h2><p>${t('通过企业交流、共同体验与小组讨论建立连接。2027计划约30人，以英文为主要交流语言，配中英口译；具体安排见当年行程。','Through company conversations, shared experiences and small-group discussions. The 2027 plan is for around 30 people, working mainly in English with Chinese–English interpretation. See each edition for its arrangements.')}</p></article></section>${activityHistory()}${contactSection()}`}





export async function renderPortalPage(route='home') {
 try { await loadContent() } catch(error) { document.getElementById('app').textContent=error.message; return }
 const unavailable=()=>`<section class="section"><h1>${t('活动暂未公开','This activity is not available')}</h1></section>`
 const pages={home,travel,incubation:innovation,about}
 for(const a of content.activities)pages[a.id]=()=>renderActivity(a,content.activities,{english:language()==='en',organisations:contentOrganisations,feedback:contentFeedback})
 const requested=route==='hangzhou-2027'?'journey-2027':route
 if(!pages[requested]&&(requested.startsWith('journey-')||requested.startsWith('activity-')))pages[requested]=unavailable
 const page=pages[requested]?requested:'home'
 if(content.activities.some(a=>a.id===page) && !location.search.includes('preview')){
  try{
   const user=JSON.parse(localStorage.getItem('currentUser'))
   if(user?.id && localStorage.getItem('token'))localStorage.setItem('trip:last:'+user.id,page)
  }catch{ /* Browsing remains available without local history. */ }
 }

 document.documentElement.lang=language()==='en'?'en':'zh-CN';
 document.title=t('EU Cottage · 中欧科技与创新之旅','EU Cottage · China Tech Trip');
 document.body.classList.add('portal-body');
 document.getElementById('app').innerHTML=`<div class="trip-site">${header(page)}<main>${pages[page]()}</main>${footer()}</div>`;
 if(content?.settings?.email){const email=content.settings.email;document.querySelectorAll('a[href="mailto:contact@eucottage.com"]').forEach(a=>{a.href='mailto:'+email;a.innerHTML=a.innerHTML.replaceAll('contact@eucottage.com',escapeContent(email))})}
 if(new URLSearchParams(location.search).get('preview')==='draft'){const note=document.createElement('div');note.className='cms-preview-banner';note.textContent=t('草稿预览 · 尚未发布','Draft preview · Not published');document.querySelector('main').prepend(note)}
 bindHeader(async()=>{
   const y=window.scrollY
   await renderPortalPage(page)
   window.scrollTo(0,y)
 })
 window.scrollTo(0,0);
 enhancePortal(page, language() === 'en');
}

function journeyCards(){return activityCards()}




function contactSection(){return `<section class="section contact-section"><div class="contact-row"><div>${label(t('联系我们','CONTACT'))}<h2>${t('行程咨询与活动合作','Enquiries & collaboration')}</h2><p>${t('关于旅程、企业交流或合作，欢迎写信给我们。','For questions about the trip, company visits or collaboration, drop us a line.')}</p></div><a class="contact-address" href="mailto:contact@eucottage.com"><span>contact@eucottage.com</span><span aria-hidden="true">↗</span></a></div></section>`}

function activityCards(){return `<div class="journey-editions">${[...content.activities].sort((a,b)=>b.year-a.year).map(a=>`<article class="journey-edition ${a.status==='completed'?'past-edition':'upcoming'}"><div class="edition-marker"><span>${a.year}</span><small>${escapeContent(a.series)}</small></div><a class="edition-photo" href="#${a.id}"><img src="${escapeContent(a.cover||'assets/journey.svg')}" alt="${escapeContent(language()==='en'?a.en:a.zh)}" loading="lazy"></a><div class="edition-story"><p class="edition-kicker">${t(({planning:'筹备中',ongoing:'进行中',completed:'已结束',cancelled:'已取消'})[a.status],({planning:'In planning',ongoing:'Ongoing',completed:'Completed',cancelled:'Cancelled'})[a.status])}</p><h2>${escapeContent(language()==='en'?a.en:a.zh)}</h2><p>${escapeContent(a.dates)}</p><a class="text-link" href="#${a.id}">${t('查看活动','Explore the activity')} →</a></div></article>`).join('')}</div>`}

function featuredActivity(){return [...content.activities].sort((a,b)=>b.year-a.year).find(a=>a.status==='planning')||content.activities[0]}
function homeActivityLinks(){const a=featuredActivity(),past=content.activities.find(x=>x.status==='completed'&&x.id!==a?.id);return (a?link('#'+a.id,'探索'+a.year+'旅程','Explore the '+a.year+' journey','button'):link('#travel','探索旅程','Explore our journeys','button'))+(past?link('#'+past.id,'回看'+past.year,'Revisit '+past.year):'')}
function homeActivityPreview(){const a=featuredActivity();if(!a)return '';const p=a.presentation,chapters=p.blocks.find(b=>b.layout==='chapters'&&b.enabled);if(!chapters)return '';const text=(zh,en)=>escapeContent(language()==='en'?en:zh);return `<section class="section home-preview"><img src="${escapeContent(p.hero.image||a.cover)}" alt="${text(p.hero.imageAltZh,p.hero.imageAltEn)}" loading="lazy"><div>${label(a.year+' / CULTURE & TECHNOLOGY IN ONE JOURNEY')}<h2>${text(p.hero.headingZh,p.hero.headingEn)}</h2><ul class="preview-list">${chapters.items.map(item=>`<li><b>${text(item.title,item.en)}</b><span>${text(item.body,item.eng)}</span></li>`).join('')}</ul>${link('#'+a.id,'查看每天的安排','See the day-by-day programme')}</div></section>`}
function activityHistory(){return `<section class="section project-history"><h2>${t('项目历程','The journey so far')}</h2>${[...content.activities].sort((a,b)=>b.year-a.year).map(a=>`<div class="history-row"><b>${a.year}</b><div><h3>${escapeContent(language()==='en'?a.en:a.zh)} · ${activityStatus(a,language()==='en')}</h3><p>${escapeContent(language()==='en'?a.presentation.hero.descriptionEn:a.presentation.hero.descriptionZh)}</p>${link('#'+a.id,'查看活动','Explore the journey')}</div></div>`).join('')}</section>`}
