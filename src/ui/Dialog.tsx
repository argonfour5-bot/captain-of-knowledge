import { useEffect, useRef } from 'react'
import { t } from '../i18n/ar'
import { Icon } from './art'

export function Dialog({ title, close, children }: { title: string; close: () => void; children: React.ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => { ref.current?.showModal() }, [])
  return <dialog ref={ref} onClose={close} onClick={e => { if (e.target === ref.current) close() }}><div className="inner"><header><h2>{title}</h2><button className="icon" aria-label={t('close')} onClick={close}><Icon d="M6 6l12 12M18 6L6 18" /></button></header>{children}</div></dialog>
}
