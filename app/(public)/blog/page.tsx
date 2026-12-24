import type { Metadata } from 'next'
import Image from 'next/image'
import Link from 'next/link'
import { getBlogCards, getBlogCategories } from '@/lib/data/blog'
import { blogCategoryLabel, type BlogCard } from '@/lib/data/blog-constants'
import { cldVideo, cldVideoThumb } from '@/lib/cloudinary'
import FadeIn from '@/components/common/FadeIn'
import styles from './page.module.css'

export const revalidate = 3600

const IMG_W = 900
const IMG_H = 600

const DESCRIPTION =
  'Stories from the Bez Ambar atelier — craft, diamonds, and the people behind the work.'

type SearchParams = Promise<{ category?: string | string[] }>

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
    const cards = await getBlogCards()
    const heroImg = cards[0]?.heroImageHd ?? cards[0]?.heroImage ?? undefined
    return {
      title: 'The Journal',
      description: DESCRIPTION,
      alternates: { canonical: '/blog' },
      openGraph: {
        type: 'website',
        title: 'The Journal | Bez Ambar',
        description: DESCRIPTION,
        images: heroImg ? [{ url: heroImg, width: 1600, height: 1067 }] : [],
      },
    }
  }
  const label = blogCategoryLabel(category)
  return {
    title: `${label} — The Journal`,
    description: `${label}: stories from the Bez Ambar atelier — craft, diamonds, and the people behind the work.`,
    alternates: { canonical: `/blog?category=${encodeURIComponent(category)}` },
    openGraph: {
      type: 'website',
      title: `${label} — The Journal | Bez Ambar`,
      description: `${label}: stories from the Bez Ambar atelier — craft, diamonds, and the people behind the work.`,
      images: [],
    },
  }
}

function BlogCard({ c, priority = false }: { c: BlogCard; priority?: boolean }) {
  return (
    <Link href={`/blog/${c.slug}`} className={styles.card}>
      {c.heroImage && (
        <div className={styles.cardImg}>
          <Image
            src={c.heroImage}
            alt={c.heroImageAlt ?? c.title}
            width={IMG_W}
            height={IMG_H}
            sizes="(max-width: 560px) 100vw, (max-width: 860px) 50vw, (max-width: 1100px) 33vw, 300px"
            style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
            priority={priority}
          />
        </div>
      )}
      <p className={styles.cardCat}>{blogCategoryLabel(c.category)}</p>
      <h3 className={styles.cardTitle}>{c.title}</h3>
    </Link>
  )
}

function FilterRow({
  categories,
  activeCategory,
}: {
  categories: string[]
  activeCategory?: string
}) {
  return (
    <div className={styles.filterRow}>
      <Link href="/blog" className={!activeCategory ? styles.filterPillActive : styles.filterPill} aria-current={!activeCategory ? 'page' : undefined}>
        All
      </Link>
      {categories.map((cat) => (
        <Link
          key={cat}
          href={`/blog?category=${encodeURIComponent(cat)}`}
          className={activeCategory === cat ? styles.filterPillActive : styles.filterPill}
          aria-current={activeCategory === cat ? 'page' : undefined}
        >
          {blogCategoryLabel(cat)}
        </Link>
      ))}
    </div>
  )
}

export default async function BlogPage({ searchParams }: { searchParams: SearchParams }) {
  const { category, categories } = await resolveCategory(searchParams)
  const cards = await getBlogCards(category)

  // ── Filtered view ──────────────────────────────────────────
  if (category) {
    return (
      <main className={styles.page} data-page="blog">
        <div className={styles.filteredHeader}>
          <div className={styles.filteredHeaderInner}>
            <h1 className={styles.filteredTitle}>{blogCategoryLabel(category)}</h1>
            <FilterRow categories={categories} activeCategory={category} />
          </div>
        </div>
        <div className={styles.filteredGrid}>
          {cards.map((c, i) => (
            <FadeIn key={c.slug} delay={(i % 4) * 0.05}>
              <BlogCard c={c} priority={i < 4} />
            </FadeIn>
          ))}
        </div>
      </main>
    )
  }

  // ── Unfiltered view ────────────────────────────────────────
  if (cards.length === 0) {
    return (
      <main className={styles.page} data-page="blog">
        <div className={styles.emptyWrap}>
          <div className={styles.emptyCard}>
            <p className={styles.emptyHandle}>@bezambarjewelry</p>
            <p className={styles.emptyDesc}>
              Follow the atelier on Instagram for new pieces, process shots, and notes from the
              bench.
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
      </main>
    )
  }

  const featured = cards[0]
  const heroRecents = cards.slice(1, 6)
  const previewCards = cards.slice(5, 11)   // 2-col × 3-row = 6
  const extendedCards = cards.slice(11, 23) // 4-col × 3-row = 12

  return (
    <main className={styles.page} data-page="blog">
      {/* ── 1. Hero ── */}
      {featured && (
        <section className={styles.heroSection}>
          <Link href={`/blog/${featured.slug}`} className={styles.heroFeatured}>
            {featured.heroVideo ? (
              <video
                src={cldVideo(featured.heroVideo, 1920)}
                autoPlay
                muted
                loop
                playsInline
                preload="auto"
                poster={cldVideoThumb(featured.heroVideo, 1920) ?? undefined}
                style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover' }}
                className={styles.heroFeaturedImg}
              />
            ) : (featured.heroImageHd ?? featured.heroImage) ? (
              <Image
                src={(featured.heroImageHd ?? featured.heroImage)!}
                alt={featured.heroImageAlt ?? featured.title}
                fill
                sizes="(max-width: 860px) 100vw, 62vw"
                style={{ objectFit: 'cover' }}
                className={styles.heroFeaturedImg}
                priority
              />
            ) : null}
            <div className={styles.heroOverlay}>
              <p className={styles.heroOverlayCat}>{blogCategoryLabel(featured.category)}</p>
              <h2 className={styles.heroOverlayTitle}>{featured.title}</h2>
            </div>
          </Link>

          {heroRecents.length > 0 && (
            <div className={styles.heroRecents}>
              {heroRecents.map((c) => (
                <Link key={c.slug} href={`/blog/${c.slug}`} className={styles.heroRecentRow}>
                  {c.heroImage && (
                    <div className={styles.heroRecentThumb}>
                      <Image
                        src={c.heroImage}
                        alt={c.heroImageAlt ?? c.title}
                        width={200}
                        height={200}
                        style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                      />
                    </div>
                  )}
                  <div className={styles.heroRecentBody}>
                    <p className={styles.heroRecentTitle}>{c.title}</p>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </section>
      )}

      {/* ── 2. Black bar ── */}
      <div className={styles.blackBar} aria-hidden="true">
        THE JOURNAL
      </div>

      {/* ── 3. Preview: 2-col × 3-row + sidebar ── */}
      {previewCards.length > 0 && (
        <section className={styles.previewSection}>
          <div className={styles.previewGrid}>
            {previewCards.map((c, i) => (
              <BlogCard key={c.slug} c={c} priority={i < 2} />
            ))}
          </div>

          <aside className={styles.previewSidebar}>
            <blockquote className={styles.sidebarQuote}>
              &ldquo;Every piece begins with a conversation.&rdquo;
            </blockquote>

            <div className={styles.sidebarNewsletter}>
              <p className={styles.sidebarNewsletterHeading}>The Atelier Letter</p>
              <p className={styles.sidebarNewsletterText}>
                New collections, behind-the-scenes process, and notes from Bez — delivered to your
                inbox.
              </p>
              <form className={styles.sidebarNewsletterForm} action="/api/subscribe" method="POST">
                <label htmlFor="sidebar-email" className={styles.srOnly}>Email address</label>
                <input
                  id="sidebar-email"
                  className={styles.sidebarNewsletterInput}
                  type="email"
                  name="email"
                  placeholder="Your email"
                  required
                />
                <button className={styles.sidebarNewsletterBtn} type="submit">
                  Subscribe
                </button>
              </form>
            </div>

            <div className={styles.sidebarSocial}>
              <p className={styles.sidebarSocialHeading}>Follow the Atelier</p>
              <div className={styles.sidebarSocialLinks}>
                <a href="https://www.instagram.com/bezambarjewelry/" target="_blank" rel="noopener noreferrer" className={styles.sidebarSocialLink} aria-label="Instagram">
                  <svg viewBox="0 0 24 24" fill="currentColor" width="22" height="22" aria-hidden="true"><path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zM12 0C8.741 0 8.333.014 7.053.072 2.695.272.273 2.69.073 7.052.014 8.333 0 8.741 0 12c0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98C8.333 23.986 8.741 24 12 24c3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98C15.668.014 15.259 0 12 0zm0 5.838a6.162 6.162 0 100 12.324 6.162 6.162 0 000-12.324zM12 16a4 4 0 110-8 4 4 0 010 8zm6.406-11.845a1.44 1.44 0 100 2.881 1.44 1.44 0 000-2.881z"/></svg>
                </a>
                <a href="https://www.facebook.com/BezAmbarJewelry" target="_blank" rel="noopener noreferrer" className={styles.sidebarSocialLink} aria-label="Facebook">
                  <svg viewBox="0 0 24 24" fill="currentColor" width="22" height="22" aria-hidden="true"><path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"/></svg>
                </a>
                <a href="https://www.pinterest.com/bezambarinc/" target="_blank" rel="noopener noreferrer" className={styles.sidebarSocialLink} aria-label="Pinterest">
                  <svg viewBox="0 0 24 24" fill="currentColor" width="22" height="22" aria-hidden="true"><path d="M12 0C5.373 0 0 5.373 0 12c0 5.084 3.163 9.426 7.627 11.174-.105-.949-.2-2.405.042-3.441.218-.937 1.407-5.965 1.407-5.965s-.359-.719-.359-1.782c0-1.668.967-2.914 2.171-2.914 1.023 0 1.518.769 1.518 1.69 0 1.029-.655 2.568-.994 3.995-.283 1.194.599 2.169 1.777 2.169 2.133 0 3.772-2.249 3.772-5.495 0-2.873-2.064-4.882-5.012-4.882-3.414 0-5.418 2.561-5.418 5.207 0 1.031.397 2.138.893 2.738.098.119.112.224.083.345l-.333 1.36c-.053.22-.174.267-.402.161-1.499-.698-2.436-2.889-2.436-4.649 0-3.785 2.75-7.262 7.929-7.262 4.163 0 7.398 2.967 7.398 6.931 0 4.136-2.607 7.464-6.227 7.464-1.216 0-2.359-.632-2.75-1.378l-.748 2.853c-.271 1.043-1.002 2.35-1.492 3.146C9.57 23.812 10.763 24 12 24c6.627 0 12-5.373 12-12S18.627 0 12 0z"/></svg>
                </a>
              </div>
            </div>
          </aside>
        </section>
      )}

      {/* ── 4. Thin banner ── */}
      <div className={styles.thinBanner}>
        <span className={styles.thinBannerText}>BEZ AMBAR</span>
      </div>

      {/* ── 5. Filter row ── */}
      <div className={styles.filterSection}>
        <FilterRow categories={categories} activeCategory={undefined} />
      </div>

      {/* ── 6. Extended grid: 4-col × 3-row, 12 cards ── */}
      {extendedCards.length > 0 && (
        <section className={styles.extendedSection}>
          {extendedCards.map((c, i) => (
            <FadeIn key={c.slug} delay={(i % 4) * 0.05}>
              <BlogCard c={c} />
            </FadeIn>
          ))}
        </section>
      )}
    </main>
  )
}
