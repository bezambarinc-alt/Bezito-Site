import sanitizeHtml from 'sanitize-html'

/**
 * Allowlist sanitizer for richtext block HTML (components/blocks/Richtext.tsx).
 *
 * Keeps visual formatting — paragraphs, headings, bold/italic/underline/strike,
 * lists, links, blockquotes, line breaks, and <span>/block-level style + class —
 * and drops everything else. In particular: <script>, <style>, <iframe>,
 * <object>, <embed>, <form> and friends are removed with their content; every
 * on* handler is stripped (only allowlisted attributes survive); link schemes are
 * limited to http(s)/mailto/tel, so javascript: and data: hrefs are removed.
 *
 * Inline styles are filtered per property against value regexes. Nothing here
 * matches `url(`, `expression(` or a quote-breaking character, so CSS can't be
 * used to load remote/data: resources either.
 */

const COLOR = /^(#[0-9a-f]{3,8}|rgba?\(\s*[\d.\s,%]+\)|hsla?\(\s*[\d.\s,%deg]+\)|[a-z]+)$/i
const LENGTH = /^-?\d+(\.\d+)?(px|em|rem|%|pt)?$/i

const TEXT_STYLES: sanitizeHtml.IOptions['allowedStyles'] = {
  '*': {
    'color': [COLOR],
    'background-color': [COLOR],
    'font-size': [LENGTH, /^(x{0,2}-?small|medium|x{0,2}-?large|smaller|larger)$/i],
    'font-weight': [/^(normal|bold|bolder|lighter|[1-9]00)$/i],
    'font-style': [/^(normal|italic|oblique)$/i],
    'font-family': [/^[\w\s,'"-]+$/],
    'text-align': [/^(left|right|center|justify|start|end)$/i],
    'text-decoration': [/^[a-z\s-]+$/i],
    'text-transform': [/^(none|uppercase|lowercase|capitalize)$/i],
    'line-height': [LENGTH, /^normal$/i],
    'letter-spacing': [LENGTH, /^normal$/i],
  },
}

const STYLED = ['style', 'class']

const OPTIONS: sanitizeHtml.IOptions = {
  allowedTags: [
    'p', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6',
    'strong', 'b', 'em', 'i', 'u', 's', 'strike', 'del',
    'ul', 'ol', 'li', 'a', 'blockquote', 'br', 'hr', 'span',
  ],
  allowedAttributes: {
    a: ['href', 'title', 'target', 'rel'],
    span: STYLED,
    p: STYLED,
    h1: STYLED, h2: STYLED, h3: STYLED, h4: STYLED, h5: STYLED, h6: STYLED,
    li: STYLED,
    blockquote: STYLED,
  },
  allowedStyles: TEXT_STYLES,
  allowedSchemes: ['http', 'https', 'mailto', 'tel'],
  allowedSchemesAppliedToAttributes: ['href'],
  allowProtocolRelative: false,
  // Default is 'discard' (drop the tag, keep its text); these lose their content too.
  nonTextTags: ['script', 'style', 'textarea', 'option', 'noscript', 'iframe', 'object', 'embed', 'template', 'svg', 'math'],
  transformTags: {
    // Any link opening a new tab gets rel=noopener noreferrer (reverse tabnabbing).
    a: (tagName, attribs) => {
      if (attribs.target === '_blank') {
        return { tagName, attribs: { ...attribs, rel: 'noopener noreferrer' } }
      }
      return { tagName, attribs }
    },
  },
}

export function sanitizeRichtext(html: string | null | undefined): string {
  if (!html) return ''
  return sanitizeHtml(html, OPTIONS)
}
