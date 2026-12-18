import type { RichtextBlock } from '@/types/blocks'
import { sanitizeRichtext } from '@/lib/sanitize-richtext'
import styles from './Richtext.module.css'

/**
 * Renders rich text. This is the ONLY block component permitted to use
 * dangerouslySetInnerHTML.
 *
 * The HTML is sanitized here, on every render, with an allowlist
 * (lib/sanitize-richtext.ts). No write route sanitizes block HTML before
 * storage, so the stored value must be treated as untrusted.
 */
export default function Richtext({ block }: { block: RichtextBlock }) {
  return (
    <section className={styles.section}>
      <div
        className={styles.prose}
        dangerouslySetInnerHTML={{ __html: sanitizeRichtext(block.html) }}
      />
    </section>
  )
}
