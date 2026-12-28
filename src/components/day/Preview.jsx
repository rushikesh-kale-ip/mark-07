import React,{createContext,useContext,useState} from 'react'
import {sampleHistory} from './sampleHistory'
const DayContext=createContext(null)
export const useDayPreview=()=>useContext(DayContext)
export function DayPreviewProvider({today,children}){
  const [rows,setRows]=useState(()=>sampleHistory(today))
  const [drafts,setDrafts]=useState({})
  return <DayContext.Provider value={{rows,setRows,drafts,setDrafts}}>{children}</DayContext.Provider>
}
