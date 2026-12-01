import katex from 'katex';
import MarkdownIt from 'markdown-it';
import 'katex/dist/katex.min.css';

const markdown = new MarkdownIt({ html: false, linkify: false });
const renderFormula = (content: string, displayMode: boolean) => katex.renderToString(content, { displayMode, throwOnError: false, trust: false });

markdown.inline.ruler.after('escape', 'math_inline', (state, silent) => {
  const start = state.pos;
  const input = state.src;
  if (input[start] !== '$' || /[\s$]/u.test(input[start + 1] ?? '$')) return false;
  let end = start + 1;
  for (; end < state.posMax && input[end] !== '\n'; end += 1) {
    if (input[end] === '\\') { end += 1; continue; }
    if (input[end] === '$' && !/\s/u.test(input[end - 1])) break;
  }
  if (end >= state.posMax || input[end] !== '$' || /\d/u.test(input[end + 1] ?? '')) return false;
  if (!silent) state.push('math_inline', '', 0).content = input.slice(start + 1, end);
  state.pos = end + 1;
  return true;
});

markdown.block.ruler.before('fence', 'math_block', (state, start, end, silent) => {
  const readLine = (line: number) => state.src.slice(state.bMarks[line] + state.tShift[line], state.eMarks[line]).trim();
  if (readLine(start) !== '$$' || state.sCount[start] - state.blkIndent >= 4) return false;
  let stop = start + 1;
  while (stop < end && readLine(stop) !== '$$') stop += 1;
  if (stop === end) return false;
  if (silent) return true;
  const token = state.push('math_block', 'div', 0);
  token.content = state.getLines(start + 1, stop, state.blkIndent, false).trim();
  token.map = [start, stop + 1];
  state.line = stop + 1;
  return true;
}, { alt: ['paragraph', 'reference', 'blockquote', 'list'] });

markdown.renderer.rules.math_inline = (tokens, index) => renderFormula(tokens[index].content, false);
markdown.renderer.rules.math_block = (tokens, index) => `<div class="math-block">${renderFormula(tokens[index].content, true)}</div>\n`;

export const renderMarkdown = (text: string) => markdown.render(text);
export const renderInline = (text: string) => markdown.renderInline(text);
