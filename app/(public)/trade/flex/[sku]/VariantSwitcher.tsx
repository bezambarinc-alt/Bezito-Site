'use client'

import Link from 'next/link'
import Image from 'next/image'
import { useSearchParams } from 'next/navigation'
import { cldUrl } from '@/lib/cloudinary'
import type { TradeVariants, VariantLink } from '@/lib/trade-variants'
import styles from './pdp.module.css'

/**
 * Total carat weight selector (Stone row built but hidden for now — SHOW_STONE_ROW). Each option is a link to the matching
 * bracelet's own page; the selected metal (?metal=) carries over when that
 * bracelet is offered in it, otherwise it opens on its default metal.
 */
// Stone colour selector paused (Kevin, 2026-12-29). Flip to true to bring it back.
const SHOW_STONE_ROW = false

export default function VariantSwitcher({ variants }: { variants: TradeVariants }) {
  const metal = useSearchParams()?.get('metal') ?? ''

  const href = (v: VariantLink) =>
    v.metals.includes(metal) ? `/trade/flex/${v.slug}?metal=${encodeURIComponent(metal)}` : `/trade/flex/${v.slug}`
  const tileImage = (v: VariantLink) => v.fronts[metal] ?? v.fronts[v.metals[0]]

  const { stones, sizes } = variants
  const activeStone = stones.find(s => s.active)
  const activeSize = sizes.find(s => s.active)

  return (
    <>
      {SHOW_STONE_ROW && stones.length > 1 && (
        <div className={styles.metalSection}>
          <p className={styles.metalLabel}>
            Stone: <span>{activeStone?.label}</span>
          </p>
          <div className={styles.metalRow}>
            {stones.map(s => {
              const img = tileImage(s)
              return (
                <Link
                  key={s.stone}
                  href={href(s)}
                  scroll={false}
                  aria-label={s.label}
                  aria-current={s.active ? 'page' : undefined}
                  title={s.label}
                  className={`${styles.metalTile} ${s.active ? styles.metalTileActive : ''}`}
                >
                  {img && (
                    <Image
                      src={cldUrl(img, 'c_crop,w_0.35,h_0.35,g_center/c_fill,w_160,h_160,f_auto,q_auto:best')}
                      alt={s.label}
                      fill
                      unoptimized
                      sizes="80px"
                      style={{ objectFit: 'cover' }}
                    />
                  )}
                </Link>
              )
            })}
          </div>
        </div>
      )}

      {sizes.length > 1 && (
        <div className={styles.metalSection}>
          <p className={styles.metalLabel}>
            Total carat weight: <span>{activeSize?.label}</span>
          </p>
          <div className={styles.sizeRow}>
            {sizes.map(s => (
              <Link
                key={s.sku}
                href={href(s)}
                scroll={false}
                aria-current={s.active ? 'page' : undefined}
                className={`${styles.sizeChip} ${s.active ? styles.sizeChipActive : ''}`}
              >
                {s.label}
              </Link>
            ))}
          </div>
        </div>
      )}
    </>
  )
}
