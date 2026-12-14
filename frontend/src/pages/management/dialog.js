import {escape as E} from '../public/contentStore.js'
export function confirmAction(message,{title='确认操作',confirmLabel='确认',danger=false,notice=false,inputLabel=null}={}){
 return new Promise(resolve=>{
  const previous=document.activeElement
  const dialog=document.createElement('dialog')
  dialog.className='cms-dialog'
  dialog.setAttribute('aria-labelledby','cms-dialog-title')
  dialog.setAttribute('aria-describedby','cms-dialog-message')
  dialog.innerHTML=`<form method="dialog"><span class="cms-dialog-label">EU COTTAGE · 内容管理</span><h2 id="cms-dialog-title">${E(title)}</h2><p id="cms-dialog-message">${E(message)}</p>${inputLabel?`<label class="cms-commit-label">${E(inputLabel)}<textarea name="commit" required maxlength="300" rows="3" placeholder="例如：补充杭州强脑科技参访，调整第六天安排"></textarea></label>`:''}<div class="cms-dialog-actions">${notice?'':'<button value="cancel" formnovalidate autofocus>取消</button>'}<button value="confirm" class="${danger?'is-danger':'is-primary'}" ${notice?'autofocus':''}>${E(confirmLabel)}</button></div></form>`
  document.body.append(dialog)
  const routeChanged=()=>dialog.close('cancel')
  window.addEventListener('hashchange',routeChanged,{once:true})
  dialog.addEventListener('close',()=>{window.removeEventListener('hashchange',routeChanged);const accepted=dialog.returnValue==='confirm';const value=dialog.querySelector('[name=commit]')?.value.trim();dialog.remove();if(previous?.isConnected)previous.focus();resolve(inputLabel?(accepted?value:null):accepted)},{once:true})
  dialog.addEventListener('click',event=>{if(event.target===dialog){const r=dialog.getBoundingClientRect();if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)dialog.close('cancel')}})
  dialog.showModal()
 })
}

export function notify(message,{error=false,pending=false}={}){
 document.querySelector('.cms-notification')?.remove()
 const box=document.createElement('div')
 box.className='cms-notification'+(error?' is-error':'')
 box.setAttribute('role',error?'alert':'status')
 box.innerHTML=`<span class="cms-notification-icon" aria-hidden="true">${pending?'◌':error?'!':'✓'}</span><span>${E(message)}</span>${pending?'':'<button type="button" aria-label="关闭通知">×</button>'}`
 box.querySelector('button')?.addEventListener('click',()=>box.remove())
 document.body.append(box)
}
