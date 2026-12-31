// FCM data-only payloads are delivered to the existing MARK 07 service worker.
function notificationRoute(value){
  if(['/ai-summary','/rewards','/tasks','/today','/plans'].includes(value)||value==='/notification-settings')return value;
  if(typeof value==='string'&&/^\/time-log\?date=\d{4}-\d{2}-\d{2}&slot=(00|03|06|09|12|15|18|21)$/.test(value))return value;
  return '/dashboard';
}
self.addEventListener('push',event=>{
  let payload;
  try{payload=event.data?.json()}catch{return}
  const data=payload?.data;
  if(!data||typeof data.title!=='string'||typeof data.body!=='string')return;
  event.waitUntil((async()=>{await self.registration.showNotification(data.title.slice(0,100),{
    body:data.body.slice(0,400),tag:String(data.tag||'mark07').slice(0,100),
    icon:new URL('mark07-app-v24-192.png',self.registration.scope).href,
    badge:new URL('mark07-app-v24-192.png',self.registration.scope).href,
    data:{route:notificationRoute(data.route)}
  });
  const pages=await self.clients.matchAll({type:'window',includeUncontrolled:true});
  // GitHub Pages projects can share one origin. Only refresh MARK 07 windows.
  const scope=new URL(self.registration.scope);
  for(const page of pages){
    const url=new URL(page.url);
    if(url.origin===scope.origin&&(url.pathname===scope.pathname||url.pathname===scope.pathname+'index.html')){
      page.postMessage?.({type:'m07:notification'});
    }
  }
  })());
});
self.addEventListener('notificationclick',event=>{
  event.notification.close();
  const url=new URL(self.registration.scope);url.hash=notificationRoute(event.notification.data?.route);
  event.waitUntil((async()=>{
    const windows=await self.clients.matchAll({type:'window',includeUncontrolled:true});
    for(const client of windows){
      const current=new URL(client.url);
      if(current.origin===url.origin&&current.pathname===url.pathname){
        // Same-origin hash change preserves the in-memory authenticated session.
        await client.focus();
        await client.navigate(url.href);
        return;
      }
    }
    await self.clients.openWindow(url.href);
  })());
});
