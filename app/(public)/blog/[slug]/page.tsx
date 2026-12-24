import type { Metadata } from 'next'
import Image from 'next/image'
import { notFound } from 'next/navigation'
import Link from 'next/link'
import { getBlogPost, getBlogCards, getBlogSlugs } from '@/lib/data/blog'
import { blogCategoryLabel } from '@/lib/data/blog-constants'
import { getRelatedProducts } from '@/lib/queries'
import { parseProductName } from '@/lib/product-name'
import BlogBody from '@/components/blog/BlogBody'
import CommissionCta from '@/components/blog/CommissionCta'
import FadeIn from '@/components/common/FadeIn'
import styles from './page.module.css'

export const revalidate = 3600

/** JSON-LD is not resolved against metadataBase, so it needs absolute URLs.
 *  Must match metadataBase in app/layout.tsx. */
const SITE = 'https://www.bezambar.com'

/** Hero images are stored as Cloudinary c_fill,ar_16:9,w_1400 smart crops. */
const IMG_W = 1400
const IMG_H = 788
/** Related-card thumbnails are served via cldBlogThumb at 3:2 (900×600). */
const THUMB_W = 900
const THUMB_H = 600

export async function generateStaticParams() {
  try {
    const slugs = await getBlogSlugs()
    return slugs.map((slug) => ({ slug }))
  } catch {
    // DB unreachable at build — fall back to on-demand ISR for every post.
    return []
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

/** HTML fragment → plain text for JSON-LD. */
function stripTags(html: string): string {
  return html
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;|&apos;|&rsquo;|&lsquo;/g, "'")
    .replace(/&rdquo;|&ldquo;/g, '"')
    .replace(/&mdash;/g, '—')
    .replace(/&ndash;/g, '–')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/\s+/g, ' ')
    .trim()
}

/**
 * Pull FAQ pairs out of the HTML body for FAQPage JSON-LD.
 * A question is a <p> that opens with <strong>…?</strong>. The answer is the
 * rest of that paragraph, or — if the question stands alone — the next <p>.
 */
function extractFaq(body: string): { q: string; a: string }[] {
  const paras = [...body.matchAll(/<p\b[^>]*>([\s\S]*?)<\/p>/gi)].map((m) => m[1])
  const isQuestion = (p: string) => /^\s*<(strong|b)\b[^>]*>[\s\S]*?\?\s*<\/\1>/i.test(p)
  const out: { q: string; a: string }[] = []
  for (let i = 0; i < paras.length; i++) {
    const m = paras[i].match(/^\s*<(strong|b)\b[^>]*>([\s\S]*?)<\/\1>([\s\S]*)$/i)
    if (!m) continue
    const q = stripTags(m[2])
    if (!q.endsWith('?')) continue
    let a = stripTags(m[3])
    if (!a && i + 1 < paras.length && !isQuestion(paras[i + 1])) {
      a = stripTags(paras[i + 1])
      i++
    }
    if (q && a) out.push({ q, a })
  }
  return out
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>
}): Promise<Metadata> {
  const { slug } = await params
  const post = await getBlogPost(slug)
  if (!post) return { title: 'Journal' }
  const ogImage = post.heroImage ?? undefined
  return {
    title: post.title,
    description: post.excerpt,
    // Relative — resolved against metadataBase (www.bezambar.com).
    alternates: { canonical: `/blog/${post.slug}` },
    openGraph: {
      type: 'article',
      title: `${post.title} | Bez Ambar`,
      description: post.excerpt,
      url: `/blog/${post.slug}`,
      images: ogImage ? [{ url: ogImage, width: 1400, height: 788 }] : undefined,
    },
  }
}

export default async function BlogPost({
  params,
}: {
  params: Promise<{ slug: string }>
}) {
  const { slug } = await params
  const post = await getBlogPost(slug)
  if (!post) notFound()

  const faq = post.schemaFaq ? extractFaq(post.body) : []
  const postUrl = `${SITE}/blog/${post.slug}`

  const articleLd = {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: post.title,
    description: post.excerpt,
    datePublished: new Date(post.date).toISOString(),
    dateModified: new Date(post.updatedDate ?? post.date).toISOString(),
    url: postUrl,
    author: { '@type': 'Person', name: post.author },
    publisher: { '@type': 'Organization', name: 'Bez Ambar' },
    image: post.heroImage ?? undefined,
  }
  const breadcrumbLd = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Home', item: `${SITE}/` },
      { '@type': 'ListItem', position: 2, name: 'The Journal', item: `${SITE}/blog` },
      { '@type': 'ListItem', position: 3, name: post.title, item: postUrl },
    ],
  }
  const faqLd = faq.length
    ? {
        '@context': 'https://schema.org',
        '@type': 'FAQPage',
        mainEntity: faq.map((f) => ({
          '@type': 'Question',
          name: f.q,
          acceptedAnswer: { '@type': 'Answer', text: f.a },
        })),
      }
    : null

  // Related: three other live posts, same category first.
  const cards = await getBlogCards()
  const related = [
    ...cards.filter((c) => c.slug !== post.slug && c.category === post.category),
    ...cards.filter((c) => c.slug !== post.slug && c.category !== post.category),
  ].slice(0, 3)

  // "Pieces in This Story" — products linked via blog_posts.related_skus.
  const pieces = post.relatedSkus.length
    ? await getRelatedProducts(post.relatedSkus, '')
    : []

  const ld = (obj: object) => JSON.stringify(obj).replace(/</g, '\\u003c')

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: ld(articleLd) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: ld(breadcrumbLd) }} />
      {faqLd && (
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: ld(faqLd) }} />
      )}

      <main className={styles.post} data-pagefind-body>
        {/* Hero + media are NOT in FadeIn: above the fold, LCP element. */}
        <header className={styles.hero}>
          <Link href="/blog" className={styles.crumb} data-pagefind-ignore>
            ← The Journal
          </Link>
          <p className={styles.cat}>{blogCategoryLabel(post.category)}</p>
          <h1 className={styles.title}>{post.title}</h1>
          <p className={styles.meta}>
            {post.author} <span>&middot;</span> {fmtDate(post.date)}
          </p>
        </header>

        {post.heroVideo ? (
          <div className={`${styles.heroMedia} ${styles.heroVideo}`}>
            <video
              autoPlay
              muted
              loop
              playsInline
              preload="metadata"
              poster={post.heroImage ?? undefined}
            >
              <source src={post.heroVideo} type="video/mp4" />
            </video>
          </div>
        ) : post.heroImage ? (
          <div className={styles.heroMedia}>
            <Image
              src={post.heroImage}
              alt={post.heroImageAlt ?? post.title}
              width={IMG_W}
              height={IMG_H}
              sizes="(max-width: 1040px) 100vw, 1040px"
              style={{ width: '100%', height: 'auto' }}
              priority
            />
          </div>
        ) : null}

        <FadeIn className={styles.content} delay={0.1}>
          <BlogBody markdown={post.body} />
        </FadeIn>

        {pieces.length > 0 && (
          <section className={styles.pieces}>
            <h2 className={styles.piecesTitle}>Pieces in This Story</h2>
            <div className={styles.piecesGrid}>
              {pieces.map((p) => {
                const name = parseProductName(p.name).title
                return (
                  <Link
                    key={p.slug}
                    href={`/jewelry/${p.category || 'jewelry'}/${p.slug}`}
                    className={styles.pieceCard}
                  >
                    <div className={styles.pieceImg}>
                      {p.heroPosterUrl && (
                        <Image
                          src={p.heroPosterUrl}
                          alt={name}
                          width={400}
                          height={400}
                          sizes="(max-width: 600px) 50vw, 25vw"
                          style={{ width: '100%', height: 'auto' }}
                        />
                      )}
                    </div>
                    <p className={styles.pieceName}>{name}</p>
                  </Link>
                )
              })}
            </div>
          </section>
        )}

        <FadeIn className={styles.cta} delay={0.1}>
          <CommissionCta />
        </FadeIn>

        {related.length > 0 && (
          <section className={styles.related}>
            <h2>Related Articles</h2>
            <div className={styles.relatedGrid}>
              {related.map((c, i) => (
                <FadeIn key={c.slug} delay={i * 0.1}>
                  <Link href={`/blog/${c.slug}`} className={styles.relatedCard}>
                    <div className={styles.relatedImg}>
                      {c.heroImage && (
                        <Image
                          src={c.heroImage}
                          alt={c.heroImageAlt ?? c.title}
                          width={THUMB_W}
                          height={THUMB_H}
                          sizes="(max-width: 720px) 100vw, 360px"
                          style={{ width: '100%', height: 'auto' }}
                        />
                      )}
                    </div>
                    <h3>{c.title}</h3>
                    <p className={styles.relatedDate}>{fmtDate(c.date)}</p>
                  </Link>
                </FadeIn>
              ))}
            </div>
          </section>
        )}
      </main>
    </>
  )
}
