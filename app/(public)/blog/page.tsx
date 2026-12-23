import type { Metadata } from 'next'
import Image from 'next/image'
import Link from 'next/link'
import { getBlogCards, getBlogCategories } from '@/lib/data/blog'
import { blogCategoryLabel, type BlogCard } from '@/lib/data/blog-constants'
import FadeIn from '@/components/common/FadeIn'
import styles from './page.module.css'

export const revalidate = 3600

/** Hero images are stored as Cloudinary c_fill,ar_16:9,w_1400 smart crops,
 *  so the intrinsic size is 1400×788. CSS shows them at natural ratio. */
const IMG_W = 1400
const IMG_H = 788

const DESCRIPTION =
  'Stories from the Bez Ambar atelier — craft, diamonds, and the people behind the work.'

type SearchParams = Promise<{ category?: string | string[] }>

/** Only accept a category that actually has live posts; anything else = All. */
async function resolveCategory(searchParams: SearchParams) {
  const { category: raw } = await searchParams
  const requested = Array.isArray(raw) ? raw[0] : raw
  const categories = await getBlogCategories()
  const category = requested && categories.includes(requested) ? requested : undefined
  return { category, categories }
}

export async function generateMetadata({
  searchParams,
}: {
  searchParams: SearchParams
}): Promise<Metadata> {
  const { category } = await resolveCategory(searchParams)
  if (!category) {
    return { title: 'The Journal', description: DESCRIPTION, alternates: { canonical: '/blog' } }
  }
  const label = blogCategoryLabel(category)
  return {
    title: `${label} — The Journal`,
    description: `${label}: stories from the Bez Ambar atelier — craft, diamonds, and the people behind the work.`,
    alternates: { canonical: `/blog?category=${encodeURIComponent(category)}` },
  }
}

function fmtDate(d: string) {
  try {
    return new Date(d).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    })
  } catch {
    return d
  }
}

function Card({ c, priority = false }: { c: BlogCard; priority?: boolean }) {
  return (
    <Link href={`/blog/${c.slug}`} className={styles.card}>
      {c.heroImage && (
        <div className={styles.cardImg}>
          <Image
            src={c.heroImage}
            alt={c.heroImageAlt ?? c.title}
            width={IMG_W}
            height={IMG_H}
            sizes="(max-width: 560px) 100vw, (max-width: 900px) 50vw, 340px"
            style={{ width: '100%', height: 'auto' }}
            priority={priority}
          />
        </div>
      )}
      <p className={styles.cardCat}>{blogCategoryLabel(c.category)}</p>
      <h3 className={styles.cardTitle}>{c.title}</h3>
      <p className={styles.cardExcerpt}>{c.excerpt}</p>
      <p className={styles.cardDate}>{fmtDate(c.date)}</p>
    </Link>
  )
}

export default async function BlogPage({ searchParams }: { searchParams: SearchParams }) {
  const { category, categories } = await resolveCategory(searchParams)
  const cards = await getBlogCards(category)
  // Featured + grid split only on the unfiltered view; a filtered view is a uniform grid.
  const featured = category ? undefined : cards[0]
  const rest = category ? cards : cards.slice(1)

  return (
    <main className={styles.page}>
      {/* Editorial masthead — light, works under the ink header */}
      <header className={styles.masthead}>
        <p className={styles.eyebrow}>From the Atelier</p>
        <h1 className={styles.title}>The Journal</h1>
        <p className={styles.intro}>
          Notes on diamonds, design, and the craft — from the Los Angeles bench.
        </p>
        <span className={styles.mastheadRule} aria-hidden="true" />
      </header>

      {categories.length > 1 && (
        <nav className={styles.filters} aria-label="Journal categories">
          <Link
            href="/blog"
            className={!category ? styles.filterActive : styles.filter}
            aria-current={!category ? 'page' : undefined}
          >
            All
          </Link>
          {categories.map((cat) => (
            <Link
              key={cat}
              href={`/blog?category=${encodeURIComponent(cat)}`}
              className={category === cat ? styles.filterActive : styles.filter}
              aria-current={category === cat ? 'page' : undefined}
            >
              {blogCategoryLabel(cat)}
            </Link>
          ))}
        </nav>
      )}

      {cards.length === 0 ? (
        <div className={styles.emptyWrap}>
          <div className={styles.emptyCard}>
            <p className={styles.emptyHandle}>@bezambarjewelry</p>
            <p className={styles.emptyDesc}>
              Follow the atelier on Instagram for new pieces, process shots, and
              notes from the bench.
            </p>
            <a
              href="https://www.instagram.com/bezambarjewelry/"
              target="_blank"
              rel="noopener noreferrer"
              className={styles.emptyLink}
            >
              Follow on Instagram →
            </a>
          </div>
        </div>
      ) : (
        <div className={styles.content}>
          {/* Not wrapped in FadeIn: above the fold, holds the LCP image. */}
          {featured && (
            <Link href={`/blog/${featured.slug}`} className={styles.feature}>
              <div className={styles.featureMedia}>
                {featured.heroImage && (
                  <Image
                    src={featured.heroImage}
                    alt={featured.heroImageAlt ?? featured.title}
                    width={IMG_W}
                    height={IMG_H}
                    sizes="(max-width: 900px) 100vw, 55vw"
                    style={{ width: '100%', height: 'auto' }}
                    priority
                  />
                )}
                <span className={styles.featureBadge}>Latest</span>
              </div>
              <div className={styles.featureBody}>
                <p className={styles.featureCat}>
                  {blogCategoryLabel(featured.category)}
                  <span className={styles.featureDate}>
                    <span aria-hidden="true"> · </span>
                    {fmtDate(featured.date)}
                  </span>
                </p>
                <h2 className={styles.featureTitle}>{featured.title}</h2>
                <p className={styles.featureExcerpt}>{featured.excerpt}</p>
                <span className={styles.featureLink}>Read the story →</span>
              </div>
            </Link>
          )}

          {featured && rest.length > 0 && (
            <div className={styles.gridRule} aria-hidden="true" />
          )}

          {/* Card grid */}
          <div className={styles.grid}>
            {rest.map((c, i) =>
              // Filtered view: the first row is above the fold — skip FadeIn there.
              !featured && i < 3 ? (
                <div key={c.slug}>
                  <Card c={c} priority={i === 0} />
                </div>
              ) : (
                <FadeIn key={c.slug} delay={(i % 3) * 0.1}>
                  <Card c={c} />
                </FadeIn>
              ),
            )}
          </div>
        </div>
      )}
    </main>
  )
}
