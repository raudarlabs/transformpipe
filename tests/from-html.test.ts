import { describe, expect, it } from 'vitest';
import { htmlToMarkdown } from '../shared/from-html.js';

/*
 * Preformatted text that is not `<pre><code>`.
 *
 * Found on 12 December 2026 by converting a public Confluence page: all 26 of its code macros came
 * out as running text, generics unescaped and indentation gone. The library fences a `<pre>` only
 * when a lone `<code>` is its single child, and Confluence Server writes
 * `<pre class="syntaxhighlighter-pre">` with the text straight inside.
 */
describe('htmlToMarkdown, preformatted text', () => {
  it('fences a <pre> that has no <code> inside', () => {
    expect(htmlToMarkdown('<p>Before</p><pre>line one\n  line two\n</pre><p>After</p>')).toBe(
      'Before\n\n```\nline one\n  line two\n```\n\nAfter\n'
    );
  });

  it('keeps the characters of the code as they are', () => {
    expect(
      htmlToMarkdown('<pre>public interface Producer&lt;K,V&gt; {\n  /** *bold* _x_ */\n}</pre>')
    ).toBe('```\npublic interface Producer<K,V> {\n  /** *bold* _x_ */\n}\n```\n');
  });

  it('reads the language of a Confluence code macro', () => {
    expect(
      htmlToMarkdown(
        '<div class="code panel"><div class="codeContent">\n' +
          '<pre class="syntaxhighlighter-pre" data-syntaxhighlighter-params="brush: java; gutter: true">int a = 1;\nint b = 2;</pre>\n' +
          '</div></div>'
      )
    ).toBe('```java\nint a = 1;\nint b = 2;\n```\n');
  });

  it('drops the markup a highlighter put inside, and keeps its line breaks', () => {
    expect(
      htmlToMarkdown('<pre><span class="k">let</span> a = <b>1</b>;<br>let b = 2;</pre>')
    ).toBe('```\nlet a = 1;\nlet b = 2;\n```\n');
  });

  it('fences a <pre> whose <code> has white space around it', () => {
    expect(
      htmlToMarkdown('<pre>\n<code class="language-js">const a = 1;\nconst b = 2;</code>\n</pre>')
    ).toBe('```js\nconst a = 1;\nconst b = 2;\n```\n');
  });

  it('leaves <pre><code> as it was', () => {
    expect(htmlToMarkdown('<pre><code class="language-java">int a = 1;\nint b = 2;</code></pre>')).toBe(
      '```java\nint a = 1;\nint b = 2;\n```\n'
    );
  });

  it('uses a longer fence when the text has one of its own', () => {
    expect(htmlToMarkdown('<pre>```\ninner\n```</pre>')).toBe('````\n```\ninner\n```\n````\n');
  });

  it('writes nothing for an empty <pre>', () => {
    expect(htmlToMarkdown('<p>a</p><pre>  \n</pre><p>b</p>')).toBe('a\n\nb\n');
  });

  it('leaves inline code inline', () => {
    expect(htmlToMarkdown('<p>Run <code>npm test</code> first.</p>')).toBe(
      'Run `npm test` first.\n'
    );
  });
});
