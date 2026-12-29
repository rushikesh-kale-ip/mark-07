import React,{createContext,useContext,useState,useRef} from 'react'
const DayContext=createContext(null)
export const useDayState=()=>useContext(DayContext)
export function DayStateProvider({children}){
  const [drafts,setDrafts]=useState({})
  const attempts=useRef(new Map())
  const lock=useRef(false)
  return <DayContext.Provider value={{drafts,setDrafts,attempts,lock}}>{children}</DayContext.Provider>
}
