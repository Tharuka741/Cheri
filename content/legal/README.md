# Policy documents

The text of the policy pages, one Markdown file each:

| File | Page |
|---|---|
| `terms.md` | `/terms` |
| `privacy.md` | `/privacy` |
| `refund-policy.md` | `/refund-policy` |
| `safety-guidelines.md` | `/safety-guidelines` |

The Support page (`/support`) is still written directly in its page file.

## Editing

- Edit the `.md` file. Changes appear after a rebuild/redeploy, because the
  pages are built ahead of time. They don't go live instantly like
  `content/personas/`.
- **Don't** put the document title or the "Last updated" line in the file.
  The page header shows both from `lib/legal.ts`, so **update
  `lastUpdated` there** whenever you change a policy.
- English only, by design. The pages don't follow the language toggle.

## Supported Markdown

This is a small built-in renderer (`components/legal/legal-markdown.tsx`),
not full Markdown. It supports:

- `## Heading` and `### Subheading`
- paragraphs, separated by a blank line; end a line with two spaces for a
  line break (used in the address blocks)
- `- ` bullet lists
- tables (`| a | b |` rows with a `|---|---|` separator under the header)
- `---` dividers
- `**bold**`, `*italic*`, `[link text](/terms)`, and bare email addresses,
  which become `mailto:` links

Links starting with `/` stay in the visitor's language (for example
`/si/terms`). Anything else, such as numbered `1.` lists, images or HTML,
isn't supported and will show as plain text.
