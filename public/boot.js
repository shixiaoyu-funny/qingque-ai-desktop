(() => {
 const report = code => {
  console.warn('QQ_BOOT:'+code)
  const banner=document.getElementById('loading')
  if(banner)banner.textContent='青雀启动遇到问题 · '+code+'。请从托盘退出后重新启动。'
 }
 window.addEventListener('error',e=>{
   if(e.target instanceof HTMLScriptElement)report('script-load')
   else if(e.error)report('render-error')
 },true)
 window.addEventListener('unhandledrejection',()=>report('async-error'))
 window.addEventListener('securitypolicyviolation',()=>report('content-policy'))
 window.setTimeout(()=>{if(document.getElementById('loading'))report('startup-timeout')},12000)
})();
