'use client'

import { useEffect, useState } from 'react'
import InquiryButton from './InquiryButton'
import styles from './FloatingCollectionCTA.module.css'

interface Props {
  collectionName: string
  eyebrow?: string
  intent?: string
}

/**
 * Floating bottom bar that appears once the user scrolls past the fold.
 * Stays anchored so the inquiry action is always one click away.
 */
export default function FloatingCollectionCTA({ collectionName, eyebrow = 'Collection', intent }: Props) {
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    const handler = () => setVisible(window.scrollY > 120)
    window.addEventListener('scroll', handler, { passive: true })
    return () => window.removeEventListener('scroll', handler)
  }, [])

  return (
    <div
      className={`${styles.bar} ${visible ? styles.visible : ''}`}
      aria-hidden={!visible}
      data-chat-lift={visible ? '' : undefined} /* lifts the SalesIQ bubble above this bar (globals.css) */
    >
      <div className={styles.info}>
        <span className={styles.eyebrow}>{eyebrow}</span>
        <span className={styles.name}>{collectionName}</span>
      </div>
      <InquiryButton
        intent={intent ?? 'A Piece from the Collection'}
        className={styles.btn}
      >
        Inquire
      </InquiryButton>
    </div>
  )
}
