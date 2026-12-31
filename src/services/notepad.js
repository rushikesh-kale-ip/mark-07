import {requestMark07} from './authService.js'

export const notes = {
  page: (q,cursor,signal) => requestMark07('notepad',{method:'POST',segments:['search'],body:{q,cursor},signal}),
  open: key => requestMark07('notepad',{segments:[key]}),
  save: ({key,revision,title,text}) => requestMark07('notepad',{
    method:key?'PATCH':'POST', segments:key?[key]:[], query:{revision}, body:{title:title.trim(),text}
  }),
  remove: ({key,revision}) => requestMark07('notepad',{method:'DELETE',segments:[key],query:{revision}})
}
