import React, { useId, useLayoutEffect, useRef } from 'react'
import Icon from './Icon'

export default function Modal({ title, onClose, children, className = '' }) {
  const ref = useRef(null)
  const titleId = useId()
  const heading = useRef(null)

  useLayoutEffect(() => {
    const dialog = ref.current
    dialog.showModal()
    heading.current?.focus({preventScroll:true})
    return () => dialog.close()
  }, [])

  return (
    <dialog ref={ref} className={('glass-modal ' + className).trim()} aria-labelledby={titleId} onCancel={onClose}
      onClick={event => { if (event.target === event.currentTarget) onClose() }}>
      <div className="modal-body">
        <div className="modal-heading">
          <h2 ref={heading} id={titleId} tabIndex={-1}>{title}</h2>
          <button className="round-control" type="button" aria-label="Close" onClick={onClose}>
            <Icon name="close" />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  )
}
