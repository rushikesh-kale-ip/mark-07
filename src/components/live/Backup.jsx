import React, { useState } from 'react'
import Icon from '../common/Icon'
import GlassCard from '../common/GlassCard'
import { api } from '../../services/mark07Api'
import { useMutation } from '../../hooks/useRemote'
import { Status } from './Common'

const restoreEntities = ['config','phases','knowledge','tasks','daily']
export default function Backup({onChange}) {
  const [progress,setProgress]=useState('')
  const [chunk,setChunk]=useState(null)
  const [validated,setValidated]=useState(false)
  const [fileError,setFileError]=useState('')
  const [validation,setValidation]=useState(null)
  const mutation=useMutation(onChange)
  async function exportData(){
    await mutation.run(async()=>{
      const info=await api.backupInfo()
      const entities={}
      for(const entity of info.entities){setProgress('Exporting '+entity+'…');entities[entity]=await api.backupEntity(entity)}
      const file=new Blob([JSON.stringify({version:info.version,profileKey:info.profileKey,exportedAt:new Date().toISOString(),entities},null,2)],{type:'application/json'})
      const url=URL.createObjectURL(file), link=document.createElement('a')
      link.href=url;link.download='MARK07-backup-'+new Date().toISOString().slice(0,10)+'.json'
      document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),1000)
    },'Backup downloaded. Keep it private.')
    setProgress('')
  }
  async function selectFile(e){
    setValidated(false);setValidation(null);setChunk(null);setFileError('')
    const file=e.target.files?.[0];if(!file)return
    try{
      if(file.size>250000)throw new Error('Select a restore chunk smaller than 250 KB.')
      const data=JSON.parse(await file.text())
      if(data.version!==1||typeof data.profileKey!=='string'||!restoreEntities.includes(data.entity)||!Array.isArray(data.records)||!data.records.length||data.records.length>(data.entity==='daily'?1:5))throw new Error('Select a valid v1 restore chunk: one daily row or up to five source rows.')
      setChunk(data)
    }catch(error){setFileError(error.message)}
  }
  return <div className="m07-page"><GlassCard><h2 className="m07-icon-label"><Icon name="save"/>Export MARK 07 data</h2><p>Download a private JSON backup of all profile-scoped Salesforce entities, including the recorded score snapshots.</p>
    <button className="daily-action" disabled={mutation.busy} onClick={exportData}>Export all data</button><small role="status">{progress}</small><Status {...mutation}/></GlassCard>
    <GlassCard><h2 className="m07-icon-label"><Icon name="refresh"/>Non-destructive restore</h2><p>Full exported files are for backup. A restore uses individual chunks with version, profileKey, entity and records. Only source data can be restored; progression is recalculated. Do not purge existing records.</p>
      <label>Choose JSON restore chunk<input type="file" accept=".json,application/json" disabled={mutation.busy} onChange={selectFile}/></label>
      {fileError&&<p role="alert">{fileError}</p>}
      {chunk&&<p>{chunk.entity} · {chunk.records.length} records</p>}
      <div className="reading-actions"><button disabled={!chunk||mutation.busy} onClick={async()=>{setValidated(false);setValidation(null);if(await mutation.run(async()=>setValidation(await api.validateBackup(chunk)),'Validation succeeded. Nothing was written.'))setValidated(true)}}>Validate</button>
        <button disabled={!validated||mutation.busy} onClick={async()=>{setValidated(false);await mutation.run(()=>api.restoreBackup(chunk),'Restore request completed. Existing matching rows were skipped.')}}>Restore validated chunk</button></div>
      {validation&&<p>{validation.inserted} to insert · {validation.skipped} matching rows</p>}
      <Status {...mutation}/></GlassCard></div>
}
