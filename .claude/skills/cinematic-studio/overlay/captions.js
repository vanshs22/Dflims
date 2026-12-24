// Captions: two or three words at a time, on one line, white with a thick dark outline and one yellow key word per sentence.
// Each script line has "caps": "WHEN DOCTORS | TOUCHED | THIS MAN'S *NECK," ("|" = next caption, "*" = the yellow word).
import { ctx } from './lib.js';
import { T, lineWords } from './timing.js';

const NUMBER = /^(\d+|one|two|three|four|five|six|seven|eight|nine|ten|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|hundred|thousand|twentyfive|miles?|an|hour|mph|feet|ft|metres?|meters?|kmh)$/;
export const CAP = { y: 1335, size: 112, maxW: 800 };
let caps = [];
const plain = (w) => String(w).toLowerCase().replace(/[^a-z0-9']+/g, '');

// the one key word is coloured by what it means: red harm, green the fix, blue the unseen force, amber numbers, yellow the rest
const BAD = /^(danger|dead|death|die|dies|kill|kills|killed|broke|breaks|burn|burns|poison|germs?|blood|bleed|pain|hurt|skull|crash|sinks?|fail|fails|wrong|never)/, GOOD = /^(heals?|safe|saves?|saved|fix|fixes|alive|free|floats?|survives?|works?)/, SCIENCE = /^(air$|wind|drag|gravity|pressure|heat|electric|current|signal|force)/;
const tint = (w) => { const p = plain(w); return BAD.test(p) ? '#FF4D4D' : GOOD.test(p) ? '#4ADE80' : SCIENCE.test(p) ? '#38BDF8' : /\d/.test(p) || NUMBER.test(p) ? '#FFD166' : '#FFD52E'; };
/** 2 to 3 words at a time: a lonely word joins the chunk before it, else the one after */
export function pair(parts) {
  const out = parts.map((p) => p.split(/\s+/));
  for (let i = 0; i < out.length && out.length > 1; i++) { if (out[i].length > 1) continue; const j = i && out[i - 1].length < 3 ? i - 1 : i + 1 < out.length && out[i + 1].length < 3 ? i : -1; if (j >= 0) { out.splice(j, 2, [...out[j], ...out[j + 1]]); i = j - 1; } }
  return out.map((w) => w.join(' '));
}
export function buildCaptions(script) {
  caps = [];
  script.lines.forEach((ln, i) => {
    const said = lineWords(i); if (!said.length) return; let from = 0, seen = 0; const parts = (ln.caps || ln.text).split('|').map((s) => s.trim()).filter(Boolean); const parts2 = pair(parts), total = parts2.reduce((n, p) => n + p.split(/\s+/).length, 0);
    parts2.forEach((p, j) => {
      const words = p.split(/\s+/), first = plain(words[0]); let k = j ? said.findIndex((w, q) => q > from && plain(w.w) === first) : 0; if (k < 0 || k - from > 5) k = Math.min(said.length - 1, Math.max(from + 1, Math.round(seen * said.length / total)));
      seen += words.length; from = k; caps.push({ line: i, s: said[k].s - 0.03, words: words.map((w, i) => ({ txt: w.replace('*', '').toUpperCase(), hi: w.startsWith('*') && tint(w), at: said[Math.min(said.length - 1, k + i)].s })) });
    });
  });
  caps.forEach((c, k) => { const n = caps[k + 1], end = T.lines[c.line].end + 0.1; c.e = n ? Math.min(n.s, n.line === c.line ? n.s : end) : end; });   // gone when the sentence is over: a pause stays clean
  return caps;
}
export const captionList = () => caps;

export function drawCaption(t) {
  window.__wipe?.(t);
  if (window.__watermark) { ctx.save(); ctx.font = '700 30px Inter'; ctx.textAlign = 'left'; ctx.textBaseline = 'top'; ctx.fillStyle = 'rgba(255,255,255,0.65)'; ctx.shadowColor = 'rgba(0,0,0,0.6)'; ctx.shadowBlur = 8; ctx.fillText(window.__watermark, 48, 96); ctx.restore(); }
  const found = caps.find((q) => t >= q.s && t < q.e); if (!found) return; const c = window.__badge ? { ...found, words: found.words.filter((w) => !NUMBER.test(plain(w.txt))) } : found; if (!c.words.length) return;   /* a number shown as a badge is not spelled a second time */ const u = t - c.s, pop = u < 0.067 ? 0.85 + 0.2 * (u / 0.067) : u < 0.1 ? 1.05 - 0.05 * ((u - 0.067) / 0.033) : 1;
  ctx.save(); ctx.font = `900 ${CAP.size}px Inter`; ctx.letterSpacing = '-1px'; const gap = CAP.size * 0.38; c.words.forEach((w) => (w.w = ctx.measureText(w.txt).width)); const W = c.words.reduce((a, w) => a + w.w, 0) + gap * (c.words.length - 1), k = Math.min(1, CAP.maxW / W) * pop;   /* size from the whole line, so it never jumps */
  const said = c.words, V = W;   /* the whole chunk at once; the word being said still jumps */
  ctx.translate(540, CAP.y); ctx.scale(k, k); ctx.textBaseline = 'middle'; ctx.textAlign = 'left'; ctx.lineJoin = 'round';
  for (const pass of [0, 1]) { let x = -V / 2; for (const w of said) { const v = (t - w.at) / 0.16, s = v > 0 && v < 1 ? 1 + 0.05 * Math.sin(Math.PI * v) : 1; ctx.save(); ctx.translate(x + w.w / 2, 0); ctx.scale(s, s); ctx.translate(-x - w.w / 2, 0); if (pass) { ctx.fillStyle = w.hi || '#FFFFFF'; ctx.fillText(w.txt, x, 0); } else { ctx.lineWidth = 8;   /* half shows outside the letters: 4 px */ ctx.strokeStyle = '#101218'; ctx.shadowColor = 'rgba(0,0,0,0.45)'; ctx.shadowBlur = 22; ctx.shadowOffsetY = 6; ctx.strokeText(w.txt, x, 0); ctx.shadowColor = 'transparent'; } ctx.restore(); x += w.w + gap; } }
  ctx.letterSpacing = '0px'; ctx.restore();
}
