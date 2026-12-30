import React,{useState} from 'react'
export default function CountedField({as:Tag='textarea',defaultValue='',maxLength,...props}){
  const [value,setValue]=useState(defaultValue??'')
  return <><Tag {...props} maxLength={maxLength} value={value} onChange={e=>setValue(e.target.value)}/><small className="m07-char-count">{String(value).length.toLocaleString()} / {maxLength.toLocaleString()}</small></>
}
