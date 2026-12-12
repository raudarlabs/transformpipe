---
title: "Convert a Confluence Page to Markdown: Every Export, and the HTML Underneath"
description: How to get a Confluence page or space into Markdown — why there is no native export, what the HTML export keeps, and what every macro loses on the way
date: 2026-09-14
tag: Converting
keywords: confluence to markdown, convert confluence page to markdown, confluence export markdown, confluence html to markdown, confluence page export, confluence space export html
---

Confluence has an Export button, several formats behind it, and none of them are Markdown. That is not an oversight: a Confluence page is not stored as Markdown, or as anything close to it. It is stored in Confluence's own storage format — XHTML-based markup with two custom namespaces layered on top for macros and resource references — and every export format Confluence offers is a rendering of that storage format into something else. Getting to Markdown means picking one of those renderings and converting it a second time.

So "convert Confluence to Markdown" is always a two-step job: export in a format that keeps enough structure to be worth converting, then run a real HTML-to-Markdown conversion over what came out. The format to pick is the space's HTML export: the storage format is XHTML-based, so that export keeps headings, lists, tables and links as real markup a converter can read. A PDF has no structure left for the second step to work with, and a Word export recovers worse.

What none of the routes below recover: a macro that ran a live query — a Jira issue macro, an included page — comes back as whatever it happened to show on export day, not a query. Page comments are never included in a PDF export. And in-page anchors change, because Confluence generates heading ids that include the page title, so a link written against the old id format stops resolving the moment a different renderer writes ids its own way.

## Why there is no native Markdown export

A Confluence page's content lives in what Atlassian calls storage format: technically XML rather than strict XHTML, with Confluence's own elements in an `ac:` namespace and resource references — attachments, page links — in an `ri:` namespace. A macro is an `ac:structured-macro` with a name attribute; an image is an `ac:image` wrapping an `ri:attachment`; a link to another page is an `ac:link` wrapping an `ri:page`. None of that has a Markdown equivalent, because Markdown has no concept of a macro at all — a macro is a named, parameterised piece of behaviour, and Markdown's entire feature set is static text formatting.

So Confluence's export menu offers renderings of the storage format instead: Word, PDF, HTML, XML, and CSV for a space. Every one of them is what the storage format looks like once rendered, at whatever fidelity that export format supports, and Markdown is reached by converting one of those renderings a second time.

## The export formats, and what survives each

| Export | Scope | Permission needed | What comes out | Worth converting to Markdown? |
| --- | --- | --- | --- | --- |
| Export to Word | One page | Anyone with page access | A `.docx` many other editors render imperfectly | Only via a Word-to-Markdown conversion; structure survives, faked headings do not |
| Export to PDF | One page | Anyone with page access | A rendered, static page; comments never included | No — a rendered page has no structure left to extract |
| Space export, HTML | Whole space | Space admin | Zip of rendered HTML files, one per page, plus attachments | Yes — this is the route |
| Space export, XML | Whole space | Space admin | Confluence's own storage-format XML, for re-import into Confluence | Not directly — it is built for Confluence, not for a converter |
| Space export, CSV | Whole space | Space admin | Content as CSV rows, attachments and comments included by default | No — flattens structure a Markdown conversion needs |
| A Marketplace app | Page, tree, or space, depending on the app | Whatever the app requires | Markdown directly, in the app's own shape | Sometimes — check the current listing; several free options exist |

Every scope and permission claim in that table is from Atlassian's own documentation: HTML, XML and CSV exist only as space-level exports and need space-admin permission, and "only content that is visible to you will be exported" for a space admin's own export. Atlassian states one exception, and only for CSV and XML: a site admin running either of those gets everything, visibility restrictions included. It states none for the HTML export (checked on support.atlassian.com, 14 September 2026). Blog posts are left out of a space's PDF and HTML export, and comments are never included in a PDF export, both according to the same page.

## Space export to HTML — the route that keeps structure

From the space sidebar, More actions, Space settings, General, Export space, choose HTML. What comes back is a zip: one HTML file per page, an attachments folder, and an index file listing the pages.

What it keeps is real markup: headings, lists, tables and links survive as elements, not as rendered pixels. Attachments are packaged alongside the pages that use them, and once the zip is downloaded nothing depends on Confluence being reachable. The export is part of Confluence itself, so it costs nothing extra.

What it does not give you:

- It requires space-admin permission; a page author without it cannot run this export themselves.
- The files sit flat in the zip under names the export generates, commonly with a numeric page id in them. The page hierarchy is in the index file and in the breadcrumbs each page carries, so folders have to be rebuilt from one of those if you want them.
- Macros render to whatever HTML they produced on export day, not to anything Markdown understands.

This is the route for anybody converting more than a couple of pages, and for anybody who needs the result to be more than a snapshot — HTML is the one export format dense enough that a real conversion can recover tables, links and lists rather than a paragraph of run-together text.

## Converting the HTML: a real parser, not a regex

Once the HTML is out, the second step is an ordinary HTML-to-Markdown conversion — the same job [an HTML to Markdown converter](/html-to-markdown) does on any saved web page — with one Confluence-specific wrinkle: the markup is dense with macro wrapper `div`s. A real HTML parser that builds a tree and walks it, rather than a sequence of string replacements, is what keeps those wrappers out of the output. For a script of your own, [Turndown and the other HTML-to-Markdown libraries](/blog/turndown-and-html-to-markdown-libraries) are compared separately.

| What the macro rendered to | What a converter sees | After conversion |
| --- | --- | --- |
| Info, note, warning, tip panel | A `div` with a class name and an icon image | A plain paragraph — give it a blockquote convention by hand |
| Code block macro | A `pre` element, often with syntax-highlighting spans | A fenced code block, usually with the language attribute lost |
| Table of contents macro | A rendered list of anchor links | A list of links to anchors that may no longer resolve after conversion |
| Page tree or children-display macro | A rendered list of links back to the live Confluence site | Links pointing at Confluence, not at the converted files |
| Excerpt or include macro | The included text, already inlined at export time | Duplicated text, once per page that included it — no way to tell it apart from original content |
| Jira issue or filter macro | A snapshot table, or a plain link, depending on the macro's own rendering | A table frozen on export day, or a dead link if it rendered as a reference |
| Expand macro | The contents, already expanded in the static export | Plain content — the collapse/expand behaviour does not exist in Markdown |
| Attachments macro | A list of links to `/download/attachments/...` | Links that need an active Confluence session to resolve |

The attachments row is the one worth checking before publishing anything. Those links point at Confluence's own download endpoint, which expects you to be signed in — a page that looks complete while you are logged into Confluence has broken image boxes for anyone who is not, and a space export packages the actual files into the zip specifically so the converter can rewrite those links to point at the local copies instead of leaving them pointed at a session-gated URL.

A note panel in the export is not a `<blockquote>`. It is closer to this, with its other attributes trimmed:

```html
<div class="confluence-information-macro confluence-information-macro-note">
  <span class="aui-icon aui-icon-small aui-iconfont-warning"></span>
  <div class="confluence-information-macro-body">
    <p>Deploys are frozen after Thursday.</p>
  </div>
</div>
```

A tag-stripping regex over that produces a paragraph plus a stray empty line where the icon `span` was. A real parser recognises the wrapper `div`'s class, discards the icon element entirely, and keeps only the text — which is the entire argument for a converter that builds a tree rather than one that deletes angle brackets.

### Heading anchors: why an in-page link breaks even when the page does not

Confluence generates a heading's id from the page title and the heading text combined, so two pages with an identically worded heading do not collide, and an in-page link is written against that full id. A converter that generates ids the ordinary way — lower-cased heading text, spaces turned to hyphens, nothing else — produces a different id for the same heading, so any link written as `#PageTitle-SectionName` stops resolving even though the section itself converted perfectly. The fix is mechanical once you know to look for it: after conversion, rewrite in-page links against the new heading's own generated id rather than assuming the old one survived.

## Dropping the export zip on a converter: a folder of pages, or one document

The second step can also be run on the zip as a whole. [TransformPipe's Confluence to Markdown conversion](/confluence-to-markdown) is this site's own tool, and it comes here in the order of the route, not as a ranking: it takes the space's HTML export zip as it comes out of Confluence, up to 250 MB, and converts each page with the same converter that is behind the HTML-to-Markdown page.

Since 15 October 2026 the result is a folder of pages by default: a Markdown document per page and a subfolder per section, with the section's own page first inside it. The folders are read from each page's breadcrumbs. Before that date an export became one merged document, and **One document** is still there as a choice: every page joined into one file under a contents list of titles.

What it does with the things in the macro table above:

- A link to a heading, including each entry a contents macro generated, is rewritten from Confluence's id to the heading's GitHub-style slug.
- In a folder of pages, a link to another page of the space points at that page — its file, in the downloaded .zip. In one document those links keep the export's file names, which lead nowhere outside it.
- A picture under `attachments/` is carried inside the page, within an allowance: nearly 4 MB of pictures for each page in a folder of pages, none over 1 MB encoded, and 2 MB shared across one document.
- An attachment that is not a picture, a PDF for instance, is not carried. In a folder of pages its link becomes its name.
- No macro has a rule of its own, so the losses are those of any other HTML-to-Markdown route: an info panel arrives as its paragraphs. Code is the exception since 12 December 2026: a `<pre>` becomes a fenced block whether or not there is a `<code>` inside it, with the language where the macro names one.
- Pages are ordered by file name, `index.html` first, not by Confluence's page tree, and some of the page frame comes across with the content, such as an author line or a "Document generated by Confluence" line.

It is free and runs in the browser: nothing is uploaded until you sign in and save. A folder of pages downloads as a .zip of Markdown files; one document can also be downloaded as HTML, Word or plain text.

A folder of pages suits a space that is moving somewhere each page keeps an address of its own. One document suits a space being archived or a wiki handed off, where a person reading the result cares about the content in order more than about each page keeping a URL.

## A Marketplace app, if Markdown export fits your workflow better

Several apps on the Atlassian Marketplace export a page, a page tree, or a whole space directly to Markdown from inside Confluence, with no intermediate HTML export. The export-then-convert route above is worth knowing regardless: it depends on nothing but Confluence's own built-in export and a converter, neither of which is a subscription that can change its pricing or get pulled from a marketplace listing.

Whether an app is free is said by the word above the button. A listing headed **Free app** is free; one headed **Try it free** is a trial with a price on the pricing tab. Both were present in this category when checked. Listed as free apps: "Markdown Exporter for Confluence (API, Bulk & Attachments)" from Yamuno Software US, and "Markdown | Source Editor | Markdown Exporter (FREE)" from Agilva Solutions. Listed as Try it free: "Easy Markdown Exporter for Confluence" from AppLiger, "Markdown Exporter for Confluence" from Narva Software, "Export to Markdown for Confluence Cloud" from Atly Apps, and "Instant Markdown Exporter for Confluence" from Philip Lindner, which states a 30-day free trial (all checked on marketplace.atlassian.com, 14 September 2026).

Listings, vendors and pricing in this category change often, so read the current listing rather than the names above, and confirm the scope too: an app that exports one page free is a different product from one that exports a space.

What an app gives you is Markdown directly, with no separate HTML-conversion step. Some preserve the folder hierarchy in the output automatically, and for a one-off single-page export an app can be faster. Against that, it adds a Marketplace app to the site, which an administrator has to install and someone has to maintain, and a paid tier is often needed for a whole space rather than one page.

It fits a team that already installs Marketplace apps freely and wants Markdown in one step, rather than an export-and-convert pipeline they maintain themselves.

## The Confluence Server and Data Center difference

Everything about the export dialog above describes Confluence Cloud. Server and Data Center instances have the same underlying storage format and the same category of HTML space export, but the exact menu path and the exact permission model differ by version, and — since there is no scripted API push equivalent to Jira's Automation on these instances by default — reaching for a Marketplace app (ScriptRunner is a common choice on Server/Data Center specifically) is more often the route to anything beyond the built-in export dialog. If your instance is Server or Data Center, check the export options under your own admin console rather than assuming the Cloud menu path applies unchanged.

## Before converting a whole space

1. **Confirm HTML export is available to you before planning around it.** It needs space-admin permission; if you do not have it, the first step is asking whoever does, not searching for a workaround.
2. **Decide whether the destination is separate files or one document.** Links between pages and the room for pictures differ between the two, as the section on the export zip describes.
3. **Check for macros that were live queries before converting anything.** A Jira issue macro or a page-tree macro renders to a snapshot; if the live version matters, note it separately before the export captures a frozen copy.
4. **Read one converted page fully before trusting the rest.** Attachment links, heading anchors and macro-rendered `div`s are the three things that look fine in a diff and wrong when actually read.

### What to check on a sample before a thousand pages

At ten pages the repairs are made by hand. At a thousand they become a script, and what the script has to handle is found on a sample. Pick six pages, not one, and pick them deliberately: the longest page, the most-linked page, the one with the most images, one table-heavy page, one that leans on macros, and one written by whoever in the team uses Confluence most unusually. Take all six through the whole path and check each against this list:

- **Links.** Internal ones first: they still point at the live Confluence site or at file names that are gone.
- **Images.** Open the converted file from somewhere other than the export folder.
- **Tables.** Merged cells and nested content have no Markdown form; they arrive flattened or missing.
- **Panels.** Pick one replacement, a blockquote with a bold lead-in, and use it everywhere.
- **Code blocks.** Check the language hints came through.
- **Anchors.** Click every in-page link, including the ones a contents macro generated.
- **Encoding.** Non-breaking spaces, soft hyphens and smart quotes travel invisibly and break searches and diffs.
- **Collisions.** If a script renames the files, two pages that became one file name are a silent data loss, and the only symptom is a file with the wrong contents in it.

Whatever fails on the sample is what the script has to handle; whatever the script cannot handle is what somebody fixes by hand, and you now know how many pages that is.
