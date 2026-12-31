import {requestMark07} from './authService.js'
export const studio=(method='GET',op,body,signal)=>requestMark07('studio',{version:2,method,query:{op},body,signal})
export const telegramTest=()=>requestMark07('notifications',{method:'POST',segments:['telegram']})
