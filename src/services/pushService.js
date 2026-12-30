import {api} from './mark07Api'
const firebaseVersion='11.10.0'
const config={
  apiKey:import.meta.env.VITE_FIREBASE_API_KEY,
  projectId:import.meta.env.VITE_FIREBASE_PROJECT_ID,
  messagingSenderId:import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId:import.meta.env.VITE_FIREBASE_APP_ID
}
const vapidKey=import.meta.env.VITE_FIREBASE_VAPID_KEY
export const configured=Object.values(config).every(Boolean)&&!!vapidKey
export const supported=()=>typeof Notification!=='undefined'&&'serviceWorker' in navigator&&'PushManager' in window&&window.isSecureContext
let sdk
async function messaging(){
  if(!configured)throw Error('Firebase public configuration is missing.')
  if(!supported())throw Error('Push notifications are not supported on this browser.')
  if(!sdk)sdk=(async()=>{
    const base='https://www.gstatic.com/firebasejs/'+firebaseVersion+'/'
    const [app,msg]=await Promise.all([import(/* @vite-ignore */ base+'firebase-app.js'),import(/* @vite-ignore */ base+'firebase-messaging.js')])
    if(!(await msg.isSupported()))throw Error('Firebase messaging is not supported here.')
    const instance=app.getApps().length?app.getApp():app.initializeApp(config)
    return {msg,messaging:msg.getMessaging(instance)}
  })().catch(error=>{sdk=null;throw error})
  return sdk
}
async function readyWorker(){
  // Do not block startup when offline or when the service worker cannot activate.
  let timer
  try{return await Promise.race([navigator.serviceWorker.ready,new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('Service worker not ready. Reload the installed app.')),10000)})])}
  finally{clearTimeout(timer)}
}
async function deviceToken(){
  const registration=await readyWorker()
  const {msg,messaging:instance}=await messaging()
  return msg.getToken(instance,{vapidKey,serviceWorkerRegistration:registration})
}
export async function deviceFingerprint(){
  if(!configured||!supported()||Notification.permission!=='granted')return null
  const token=await deviceToken()
  if(!token)return null
  const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(token))
  return Array.from(new Uint8Array(hash),b=>b.toString(16).padStart(2,'0')).join('')
}
export async function currentDeviceStatus(signal){
  const server=await api.notificationStatus(signal)
  if(!server.enabled)return {...server,current:false}
  try{
    const fingerprint=await deviceFingerprint()
    return {...server,current:!!fingerprint&&fingerprint===server.fingerprint}
  }catch{return {...server,current:false,checkFailed:true}}
}
export async function enablePush(){
  if(!configured||!supported())throw Error('Push is not configured or supported.')
  if(await Notification.requestPermission()!=='granted')throw Error('Notification permission was not granted.')
  const token=await deviceToken()
  if(!token)throw Error('No device registration token returned.')
  return api.notificationEnable(token)
}
export async function disablePush(){
  await api.notificationDisable()
  // The server no longer sends notifications even if local deletion fails.
  if(configured&&supported())try{
    const {msg,messaging:instance}=await messaging()
    await msg.deleteToken(instance)
  }catch{}
}
