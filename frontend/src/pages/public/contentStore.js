import { projectLegacy, publicContent } from '../../contentModel.mjs'
export let content = null
export const escape = value => String(value ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
export async function loadContent(){
 const preview = new URLSearchParams(location.search).get('preview') === 'draft'
 try {
  const response = await fetch(preview?'/api/content/draft':'/api/content',{cache:'no-store',headers:preview?{Authorization:`Bearer ${localStorage.getItem('token')||''}`}:{}})
  if(!response.ok) throw new Error(preview?'请使用管理员账户登录后预览草稿':'网站内容暂时无法加载，请稍后重试')
  const data=await response.json();content=preview?projectLegacy(data.content):publicContent(data);content.activities=content.activities.filter(a=>!a.deletedAt)
 } catch(error){content=null;throw error}
}
export function contentFeedback(year,english){const activityId=typeof year==='number'?`journey-${year}`:year;if(!content)return null;const rows=content.feedback.filter(f=>f.approved&&f.activityId===activityId);if(!rows.length)return '';return `<section class="section participant-feedback"><h2>${english?'Participant feedback':'参与者反馈'}</h2>${rows.map(f=>`<figure class="review-card real-review"><blockquote>${escape(f.text)}</blockquote><figcaption>${escape(f.name)} · ${f.year}</figcaption></figure>`).join('')}</section>`}
export function contentOrganisations(year,english){const activityId=typeof year==='number'?`journey-${year}`:year;if(!content)return null;if(!content.organisations.some(o=>o.activityId===activityId))return '';return `<section class="section edition-organisations"><div class="section-heading"><h2>${english?'Organisations & company visits':'参与组织与参访企业'}</h2><div class="carousel-controls"><button type="button" data-logo-step="-1" aria-label="${english?'Previous organisations':'上一组机构'}">←</button><button type="button" data-logo-step="1" aria-label="${english?'Next organisations':'下一组机构'}">→</button></div></div><div class="organisation-list logo-track" tabindex="0" aria-label="${english?'Organisations':'机构列表'}">${content.organisations.filter(o=>o.activityId===activityId).map(o=>`<div class="organisation-logo"><div class="organisation-mark"><img src="${escape(o.logo)}" alt="${escape(english?o.en:o.zh)}"></div><span class="organisation-name">${escape(english?o.en:o.zh)}</span><small class="organisation-role">${escape(english?o.roleEn:o.roleZh)}</small></div>`).join('')}</div></section>`}
