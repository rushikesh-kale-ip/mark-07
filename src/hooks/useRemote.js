import { useState, useEffect, useCallback, useRef } from 'react'

// Loader passed as a stable useCallback, or a module-level function.
// Abort stale loads on navigation and retain prior data during a refresh.
export function useRemote(loader, key = '') {
  const [state, setState] = useState({ loading: true })
  const [revision, setRevision] = useState(0)
  const reload = useCallback(() => setRevision(n => n + 1), [])
  useEffect(()=>{window.addEventListener("mark07:aira-saved",reload);return()=>window.removeEventListener("mark07:aira-saved",reload)},[reload])
  useEffect(() => {
    const controller = new AbortController()
    setState(s => ({ data: s.key === key ? s.data : undefined, loading: true, key }))
    Promise.resolve().then(() => loader(controller.signal)).then(data => {
      if (!controller.signal.aborted) setState({ data, key, loading: false })
    }).catch(error => {
      if (!controller.signal.aborted) setState(s => ({ ...s, error, loading: false }))
    })
    return () => controller.abort()
  }, [loader, key, revision])
  return { ...state, data: state.key === key ? state.data : undefined, error: state.key === key ? state.error : undefined, loading: state.key !== key || state.loading, reload }
}

export function useMutation(onSuccess) {
  const lock = useRef(false)
  const [state, setState] = useState({ busy: false, message: '', error: null })
  const run = async (operation, message = 'Saved in Salesforce.') => {
    if (lock.current) return false
    lock.current = true
    setState({ busy: true, message: '', error: null })
    try {
      await operation()
      setState({ busy: false, message, error: null })
      onSuccess?.()
      return true
    } catch (error) {
      setState({ busy: false, message: '', error })
      return false
    } finally { lock.current = false }
  }
  return { ...state, run }
}
