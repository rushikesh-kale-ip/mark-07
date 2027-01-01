import {KokoroTTS} from 'kokoro-js'
import {env} from '@huggingface/transformers'
// GitHub Pages is not cross-origin isolated; run single-thread WASM inside this worker.
env.backends.onnx.wasm.numThreads=1
env.backends.onnx.wasm.proxy=false
env.allowLocalModels=false
let enginePromise
const load=()=>enginePromise??=KokoroTTS.from_pretrained('onnx-community/Kokoro-82M-v1.0-ONNX',{dtype:'q8',device:'wasm'}).catch(error=>{enginePromise=null;throw error})
let queue=Promise.resolve()
self.onmessage=({data})=>{
  const {id,text,voice}=data
  queue=queue.then(async()=>{
    try{
      const engine=await load()
      if(!text){self.postMessage({id,ready:true});return}
      const audio=await engine.generate(text,{voice})
      const blob=audio.toBlob()
      self.postMessage({id,blob})
    }catch(error){self.postMessage({id,error:String(error?.message||error)})}
  })
}
