// Auto Hint Extractor & Yellow-Underline Find-in-Page Engine

export interface DetectedHint {
  label: string;
  phrase: string;
  rawText: string;
}

/**
 * Cleans an extracted quoted phrase:
 * - Collapses multi-line whitespace/newlines into single spaces
 * - Strips leading/trailing ellipsis (... or …)
 */
export function cleanHintPhrase(raw: string): string {
  return raw
    .replace(/\s+/g, ' ')
    .replace(/^[.\u2026\s]+|[.\u2026\s]+$/g, '')
    .trim();
}

/**
 * Extracts all quoted phrases from text supporting:
 * - straight double quotes: " ... "
 * - curly double quotes: “ ... ”
 * - guillemets: « ... »
 * - fallback single quotes: ' ... ' / ‘ ... ’ (only if no double quotes found)
 */
export function extractQuotedPhrases(text: string): string[] {
  const results: string[] = [];
  const doubleQuotePatterns = [
    /"([^"]+)"/g,
    /\u201C([^\u201D]+)\u201D/g,
    /\u201E([^\u201C\u201D]+)\u201C/g,
    /\u00AB([^\u00BB]+)\u00BB/g,
  ];

  for (const regex of doubleQuotePatterns) {
    let match: RegExpExecArray | null;
    while ((match = regex.exec(text)) !== null) {
      const cleaned = cleanHintPhrase(match[1]);
      if (cleaned && !results.includes(cleaned)) {
        results.push(cleaned);
      }
    }
  }

  if (results.length > 0) {
    return results;
  }

  // Fallback to single quotes (avoiding contractions by requiring non-word boundary before opening quote)
  const singleRegex = /(?:^|[\s(])['\u2018]([^'\u2019]{2,})['\u2019]/g;
  let sMatch: RegExpExecArray | null;
  while ((sMatch = singleRegex.exec(text)) !== null) {
    const cleaned = cleanHintPhrase(sMatch[1]);
    if (cleaned && !results.includes(cleaned)) {
      results.push(cleaned);
    }
  }

  return results;
}

/**
 * Scans a DOM subtree for any Hint box matching `Hint X/Y` (e.g. Hint 1/3, Hint 2/5, Hint 1/1)
 * and extracts the quoted phrase inside it.
 */
export function detectHintFromDom(root: ParentNode): DetectedHint | null {
  const hintLabelRegex = /\bHint\s*\d+\s*\/\s*\d+\b/i;

  // Prefer explicitly marked hint boxes first
  const explicitBoxes = root.querySelectorAll('[data-r2y2-hint-box="true"]');
  for (const box of Array.from(explicitBoxes)) {
    const rawText = (box.textContent || '').replace(/\s+/g, ' ').trim();
    const labelMatch = rawText.match(hintLabelRegex);
    const quotes = extractQuotedPhrases(rawText);
    if (quotes.length > 0) {
      return {
        label: labelMatch ? labelMatch[0] : 'Hint',
        phrase: quotes[0],
        rawText,
      };
    }
  }

  // Generic scan: walk up from any element whose text contains "Hint X/Y"
  const candidates = root.querySelectorAll('div, section, aside, article, p, span');
  for (const el of Array.from(candidates)) {
    if (el.closest('[data-r2y2-ignore-find="true"]')) continue;
    const text = (el.textContent || '').replace(/\s+/g, ' ').trim();
    if (!text || text.length > 600) continue;
    const labelMatch = text.match(hintLabelRegex);
    if (!labelMatch) continue;
    const quotes = extractQuotedPhrases(text);
    if (quotes.length > 0) {
      return {
        label: labelMatch[0],
        phrase: quotes[0],
        rawText: text,
      };
    }
  }

  return null;
}

/**
 * Removes all Find-in-Page yellow underline marks from a root element.
 */
export function clearFindHighlights(root: HTMLElement | null): void {
  if (!root) return;
  const marks = root.querySelectorAll('mark[data-r2y2-find="true"]');
  for (const mark of Array.from(marks)) {
    const parent = mark.parentNode;
    if (!parent) continue;
    const textNode = document.createTextNode(mark.textContent || '');
    parent.replaceChild(textNode, mark);
    parent.normalize();
  }
}

/**
 * Highlights all case-insensitive occurrences of `query` inside `root`
 * using `<mark data-r2y2-find="true">` styled with a bright yellow underline.
 */
export function applyFindHighlights(
  root: HTMLElement | null,
  rawQuery: string,
): HTMLElement[] {
  if (!root) return [];
  clearFindHighlights(root);

  const query = rawQuery.trim();
  if (!query) return [];

  const lowerQuery = query.toLowerCase();
  const skipTags = new Set(['SCRIPT', 'STYLE', 'TEXTAREA', 'INPUT', 'SELECT', 'OPTION', 'NOSCRIPT', 'SVG']);
  const textNodes: Text[] = [];

  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
    acceptNode(node) {
      const parent = node.parentElement;
      if (!parent) return NodeFilter.FILTER_REJECT;
      if (skipTags.has(parent.tagName)) return NodeFilter.FILTER_REJECT;
      if (parent.closest('[data-r2y2-ignore-find="true"]')) return NodeFilter.FILTER_REJECT;
      if (parent.closest('[data-r2y2-hint-box="true"]')) return NodeFilter.FILTER_REJECT;
      if (!node.nodeValue || !node.nodeValue.trim()) return NodeFilter.FILTER_REJECT;
      if (!node.nodeValue.toLowerCase().includes(lowerQuery)) return NodeFilter.FILTER_REJECT;
      return NodeFilter.FILTER_ACCEPT;
    },
  });

  let current = walker.nextNode();
  while (current) {
    textNodes.push(current as Text);
    current = walker.nextNode();
  }

  const createdMarks: HTMLElement[] = [];

  for (const textNode of textNodes) {
    const text = textNode.nodeValue || '';
    const lowerText = text.toLowerCase();
    let idx = 0;
    let foundIdx = lowerText.indexOf(lowerQuery, idx);
    if (foundIdx === -1) continue;

    const frag = document.createDocumentFragment();
    while (foundIdx !== -1) {
      if (foundIdx > idx) {
        frag.appendChild(document.createTextNode(text.slice(idx, foundIdx)));
      }
      const mark = document.createElement('mark');
      mark.setAttribute('data-r2y2-find', 'true');
      mark.className = 'r2y2-find-mark';
      mark.textContent = text.slice(foundIdx, foundIdx + query.length);
      frag.appendChild(mark);
      createdMarks.push(mark);

      idx = foundIdx + query.length;
      foundIdx = lowerText.indexOf(lowerQuery, idx);
    }

    if (idx < text.length) {
      frag.appendChild(document.createTextNode(text.slice(idx)));
    }

    textNode.parentNode?.replaceChild(frag, textNode);
  }

  return createdMarks;
}

/**
 * Sets the active match styling and smoothly scrolls the element into view.
 */
export function focusFindMark(marks: HTMLElement[], activeIndex: number): void {
  marks.forEach((mark, i) => {
    if (i === activeIndex) {
      mark.classList.add('r2y2-find-mark-active');
      mark.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'nearest' });
    } else {
      mark.classList.remove('r2y2-find-mark-active');
    }
  });
}

/**
 * Safely copies text to the user's clipboard.
 */
export async function safeCopyText(text: string): Promise<boolean> {
  if (!text) return false;
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fallback below
  }
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.left = '-9999px';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(ta);
    return ok;
  } catch {
    return false;
  }
}

/**
 * Standalone bookmarklet JavaScript that works on ANY external browser website
 * (Chrome, Lemur Browser, Edge, Firefox) to automatically detect `Hint X/Y`,
 * extract text inside "..." or “...”, copy it, and underline every match in yellow!
 */
export function buildExternalBookmarklet(): string {
  const code = `(()=>{const clean=s=>s.replace(/\\s+/g,' ').replace(/^[.\\u2026\\s]+|[.\\u2026\\s]+$/g,'').trim();const getQ=t=>{const r=[/"([^"]+)"/g,/\\u201C([^\\u201D]+)\\u201D/g,/\\u00AB([^\\u00BB]+)\\u00BB/g];for(const re of r){const m=re.exec(t);if(m&&clean(m[1]))return clean(m[1]);}return '';};const run=()=>{const els=document.querySelectorAll('div,section,aside,article,p');let phrase='',label='Hint';for(const el of els){if(el.id==='__r2y2_bar')continue;const tx=(el.innerText||'').replace(/\\s+/g,' ').trim();if(tx.length>500)continue;const lm=tx.match(/\\bHint\\s*\\d+\\s*\\/\\s*\\d+\\b/i);if(lm){const q=getQ(tx);if(q){label=lm[0];phrase=q;break;}}}if(!phrase)return;if(window.__r2y2_last===phrase)return;window.__r2y2_last=phrase;navigator.clipboard&&navigator.clipboard.writeText(phrase).catch(()=>{});document.querySelectorAll('mark[data-r2y2]').forEach(m=>{const p=m.parentNode;p.replaceChild(document.createTextNode(m.textContent),m);p.normalize();});const lq=phrase.toLowerCase();const tw=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);const nodes=[];let n;while(n=tw.nextNode()){const p=n.parentElement;if(!p||['SCRIPT','STYLE','INPUT','TEXTAREA'].includes(p.tagName))continue;if(p.closest('#__r2y2_bar'))continue;const txt=p.innerText||'';if(/\\bHint\\s*\\d+\\s*\\/\\s*\\d+\\b/i.test(txt)&&txt.length<300)continue;if(n.nodeValue.toLowerCase().includes(lq))nodes.push(n);}const marks=[];for(const tn of nodes){const s=tn.nodeValue,ls=s.toLowerCase();let i=0,fi=ls.indexOf(lq);const f=document.createDocumentFragment();while(fi!==-1){if(fi>i)f.appendChild(document.createTextNode(s.slice(i,fi)));const mk=document.createElement('mark');mk.dataset.r2y2='1';mk.style.cssText='background:rgba(250,204,21,.28);color:inherit;text-decoration:underline;text-decoration-color:#facc15;text-decoration-thickness:3px;text-underline-offset:4px;border-radius:3px;padding:0 2px;';mk.textContent=s.slice(fi,fi+phrase.length);f.appendChild(mk);marks.push(mk);i=fi+phrase.length;fi=ls.indexOf(lq,i);}if(i<s.length)f.appendChild(document.createTextNode(s.slice(i)));tn.parentNode.replaceChild(f,tn);}if(marks[0])marks[0].scrollIntoView({behavior:'smooth',block:'center'});let bar=document.getElementById('__r2y2_bar');if(!bar){bar=document.createElement('div');bar.id='__r2y2_bar';bar.style.cssText='position:fixed;top:12px;right:12px;z-index:2147483647;background:#11101b;color:#facc15;border:1px solid #facc15;border-radius:10px;padding:8px 12px;font:600 12px system-ui;box-shadow:0 8px 24px rgba(0,0,0,.45);display:flex;gap:8px;align-items:center;';document.body.appendChild(bar);}bar.textContent=label+': "'+phrase+'" — '+marks.length+' match(es)';};run();if(!window.__r2y2_obs){window.__r2y2_obs=new MutationObserver(()=>setTimeout(run,250));window.__r2y2_obs.observe(document.body,{childList:true,subtree:true,characterData:true});}})();`;
  return `javascript:${code}`;
}
