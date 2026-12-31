import React, { useState } from 'react'
import Restore,{exportNotes} from './Restore'
import Icon from '../common/Icon'
import GlassCard from '../common/GlassCard'
import { api,v2 } from '../../services/mark07Api'
import { useMutation } from '../../hooks/useRemote'
import { Status } from './Common'

const restoreEntities = ['config','phases','knowledge','tasks','daily']
export default function Backup({onChange,profile}) {
  const [progress,setProgress]=useState('')
  const [chunk,setChunk]=useState(null)
  const [validated,setValidated]=useState(false)
  const [fileError,setFileError]=useState('')
  const [validation,setValidation]=useState(null)
  const mutation=useMutation(onChange)
  function download(data,filename){
    const file=new Blob([JSON.stringify(data,null,2)],{type:'application/json'})
    const url=URL.createObjectURL(file),link=document.createElement('a')
    link.href=url;link.download=filename
    document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),1000)
  }
  async function exportV2(){
    await mutation.run(async()=>{
      setProgress('Exporting complete V2 history…')
      const history=await v2.exportHistory()
      download(history,'MARK07-history-v2-'+new Date().toISOString().slice(0,10)+'.json')
    },'V2 history backup downloaded. Keep it private.')
    setProgress('')
  }
  async function exportData(){
    await mutation.run(async()=>{
      const info=await api.backupInfo()
      const entities={}
      for(const entity of info.entities){setProgress('Exporting '+entity+'…');entities[entity]=await api.backupEntity(entity)}
      setProgress('Exporting V2 history…')
      const history=await v2.exportHistory()
      setProgress('Exporting private notes…')
      entities.notes=await exportNotes()
      entities.plans=await api.plans()
      download({version:2,legacyVersion:info.version,profileKey:info.profileKey,exportedAt:new Date().toISOString(),entities,history},'MARK07-backup-'+new Date().toISOString().slice(0,10)+'.json')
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
    <div className="reading-actions"><button className="daily-action" disabled={mutation.busy} onClick={exportV2}>Export V2 history</button><button disabled={mutation.busy} onClick={exportData}>Export all data</button></div><small role="status">{progress}</small><Status {...mutation}/></GlassCard>
    <Restore profile={profile} onChange={onChange}/>
    <GlassCard><h2 className="m07-icon-label"><Icon name="refresh"/>Legacy restore</h2>{profile?.v2Start?<p>Legacy restore is disabled after V2 activation. Use V2 restore above.</p>:<><p>Full exported files are for backup. A restore uses individual chunks with version, profileKey, entity and records. Only source data can be restored; progression is recalculated. Do not purge existing records.</p>
      <label>Choose JSON restore chunk<input type="file" accept=".json,application/json" disabled={mutation.busy} onChange={selectFile}/></label>
      {fileError&&<p role="alert">{fileError}</p>}
      {chunk&&<p>{chunk.entity} · {chunk.records.length} records</p>}
      <div className="reading-actions"><button disabled={!chunk||mutation.busy} onClick={async()=>{setValidated(false);setValidation(null);if(await mutation.run(async()=>setValidation(await api.validateBackup(chunk)),'Validation succeeded. Nothing was written.'))setValidated(true)}}>Validate</button>
        <button disabled={!validated||mutation.busy} onClick={async()=>{setValidated(false);await mutation.run(()=>api.restoreBackup(chunk),'Restore request completed. Existing matching rows were skipped.')}}>Restore validated chunk</button></div>
      {validation&&<p>{validation.inserted} to insert · {validation.skipped} matching rows</p>}
      <Status {...mutation}/></>}</GlassCard></div>
}
