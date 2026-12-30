'use strict';
const byId=id=>document.getElementById(id);
const form=byId('gate'),pass=byId('pass'),go=byId('go'),msg=byId('msg'),eye=form.querySelector('.eye'),frame=byId('view').querySelector('iframe');
const state=(m='')=>{msg.textContent=m;pass.setAttribute('aria-invalid',m?'true':'false')};
function visible(flag){eye.setAttribute('aria-pressed',String(flag));eye.setAttribute('aria-label',flag?'Скрыть пароль':'Показать пароль');pass.type=flag?'text':'password'}
eye.addEventListener('click',()=>{visible(pass.type==='password');pass.focus()});
pass.addEventListener('input',()=>state());
let sealed;
const load=()=>fetch('./content.bin?r=11',{cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer'}).then(async r=>{if(!r.ok)throw Error('load');const a=new Uint8Array(await r.arrayBuffer());if(a.length<88||new TextDecoder().decode(a.slice(0,4))!=='FOL2')throw Error('load');return a}).catch(()=>null);
sealed=load();
async function openPacket(a,value){
 const raw=new TextEncoder().encode(value);
 const material=await crypto.subtle.importKey('raw',raw,'PBKDF2',false,['deriveKey']);raw.fill(0);
 const key=await crypto.subtle.deriveKey({name:'PBKDF2',hash:'SHA-256',salt:a.slice(4,20),iterations:1000000},material,{name:'AES-GCM',length:256},false,['decrypt']);
 const plain=await crypto.subtle.decrypt({name:'AES-GCM',iv:a.slice(20,32),additionalData:a.slice(0,4),tagLength:128},key,a.slice(32));
 return new TextDecoder().decode(plain);
}
form.addEventListener('submit',async e=>{
 e.preventDefault();if(go.disabled)return;
 if(!window.isSecureContext||!window.crypto?.subtle){state('Откройте ссылку по HTTPS в обычном браузере.');return}
 if(!pass.value.trim()){state('Введите пароль.');pass.focus();return}
 go.disabled=true;go.querySelector('span').textContent='Открываем…';state();
 try{
  const a=await sealed;
  if(!a){sealed=load();state('Файл недоступен. Проверьте соединение и повторите.');return}
  const doc=await openPacket(a,pass.value.trim());visible(false);pass.value='';
  const part=/^#(0[0-9]|1[01])$/.exec(location.hash);
  frame.srcdoc=part?doc.replace('<body>','<body data-part="'+part[1]+'">'):doc;byId('first').hidden=true;byId('view').hidden=false;document.title='Презентация';
 }catch{state('Пароль не подходит. Проверьте его и попробуйте ещё раз.');pass.focus();pass.select()}
 finally{go.disabled=false;go.querySelector('span').textContent='Открыть'}
});
function closeViewer(){pass.value='';visible(false);frame.removeAttribute('srcdoc');byId('view').hidden=true;byId('first').hidden=false;document.title='Материалы для встречи';state()}
window.addEventListener('message',e=>{if(e.source===frame.contentWindow&&e.data==='end-view')closeViewer()});
window.addEventListener('pagehide',closeViewer);
// Relative chapter navigation keeps the address free of content or credentials.
window.addEventListener('message',event=>{
 if(event.source!==frame.contentWindow||event.data?.type!=='part'||!/^([0][0-9]|1[01])$/.test(event.data.page)||byId('view').hidden)return;
 const next='#'+event.data.page;
 if(location.hash!==next)history.pushState(null,'',next)
});
window.addEventListener('hashchange',()=>{
 if(byId('view').hidden)return;
 const selection=/^#(0[0-9]|1[01])$/.exec(location.hash);
 frame.contentWindow.postMessage({type:'go',page:selection?selection[1]:'00'},'*')
});
