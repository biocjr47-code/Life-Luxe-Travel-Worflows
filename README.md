# Life Luxe Travel — workflow diagrams

A static site of the team's GoHighLevel automations, drawn in the same style
as the FigJam board: cyan title, green trigger, amber steps. Built with Astro,
and edited visually in **Stacki**.

## Edit a diagram in Stacki

Open this folder in Stacki, then open a diagram page. Every box, sticky note,
caption and image is real text on the page:

- **Click a box and type** to change its words. Everything below moves to
  make room, and the arrows follow.
- **Click an image** to swap it.
- Inside Stacki the canvas scrolls normally (no drag-to-move), so clicks
  select things. The zoom buttons still work.

Stacki saves your change into the diagram's page in `src/pages/diagrams/`.

## Viewing a diagram

Each diagram page shows a preview card. **View diagram** (or a click anywhere
on the preview) opens it full screen: drag to move, scroll or pinch to zoom,
Esc or the Back button to close. Add `#view` to a diagram's address to link
straight to the open pop-up, e.g. `/diagrams/client-service-agreement-1-send-and-remind/#view`.
Inside Stacki the preview stays clickable for editing; the button sits in its
corner.

## Start it without Stacki

```bash
npm install          # first time only
npm run dev          # http://localhost:4321
```

Only one dev server can run per project, so close this one before opening
the folder in Stacki (Stacki starts its own).

## How a diagram file is written

Each diagram is one page in `src/pages/diagrams/`. The boxes are written
straight into the page, top to bottom in the order the workflow runs, and each
piece is imported from its own file (`components/diagram/Step.astro` and so
on). **Keep it that way:** Stacki can only edit inside a component it can
trace to a file, so a diagram passed in through a variable, or pieces imported
from a shared index file, show as one locked block.

```astro
<Diagram legend>
  <Fragment slot="description"><p>Shown above the diagram.</p></Fragment>

  <Journey slot="journey" src="/images/diagrams/landing-page.png">Landing page</Journey>

  <Step kind="title">Workflow name</Step>
  <Step kind="trigger">Trigger: Invoice Paid</Step>
  <Note side="left"><p>A green sticky beside the step above.</p></Note>
  <Step>Add Tag:<br />fee-paid</Step>
  <Picture side="right" src="/images/diagrams/email.png" shape="email">Caption</Picture>

  <Step kind="condition">If / Else: has tag agreement-signed?</Step>
  <Branch label="No"><Step kind="end">END OF Workflow</Step></Branch>
  <Branch label="Yes" spine>
    <Step>Update Opportunity</Step>
    <Step kind="end">END OF Workflow</Step>
  </Branch>
</Diagram>
```

| Piece | What it is |
| --- | --- |
| `<Step kind="…">` | A box. `title` cyan · `trigger` green · `action`, `wait`, `end` amber · `condition` lilac If / Else · `goal` blue |
| `<Note>` | Green sticky beside the Step above it. `author="…"` adds a name |
| `<Picture>` | Image card beside the Step above it; its words are the caption |
| `<EmailCopy label="…">` | An email's words as text beside the Step above it: `<p slot="subject">` for the subject, then the body |
| `<Branch label="…">` | One path out of an If / Else, holding the Steps on that path |
| `spine` on a Branch | That path runs straight down; the others step aside |
| `<Journey slot="journey">` | A page leading into the workflow, on the left, joined by pink arrows |
| `legend` on Diagram | Shows the colour key. Use it when there's an If / Else or Goal |

**Rules.** An If / Else is followed only by its Branches (two or more), and
nothing comes after them. GoHighLevel branches never rejoin. A broken rule
shows as a red box above the diagram saying what to fix.

## Images, and images still to come

Save images in `public/images/diagrams/` and point `src` at them, e.g.
`/images/diagrams/ellen-covering-email.png`.

**An image that isn't there yet** draws as a dashed *Image to come* card
showing the filename. Save the file under that name and rebuild (or restart
the dev server) and it appears. `shape` (email, document, page, wide, square)
sets the card's proportions until then.

## Titles, groups and status

The home page list lives in `src/data/diagrams.ts`: each diagram's title,
group, order and status (draft, approved, live). To add a diagram, copy a page
in `src/pages/diagrams/` under a new file name (that is its address), then add
a line there with the same slug.

## Publish

```bash
npm run build        # writes the finished site to dist/
npm run preview      # check dist/ before uploading it
```

`dist/` is plain HTML, CSS and images, so any static host takes it.

## Where things live

| Path | Is |
| --- | --- |
| `src/pages/diagrams/*.astro` | The diagrams — edit these |
| `src/data/diagrams.ts` | Titles, groups, order, status |
| `src/components/diagram/` | The pieces: Diagram, Step, Note, Picture, Branch, Journey |
| `src/lib/layout-dom.js` | Places the boxes and draws the arrows in the browser |
| `public/images/diagrams/` | Diagram images |
| `parked/` | Diagrams kept but off the site (Greece 2027) — see its README |

`layout-dom.js` follows the same placement rules as the `ghl-workflow-diagram`
skill's renderer (`.claude/skills/ghl-workflow-diagram/template/render-diagram.js`),
which draws the PNG exports. If one changes, change the other to match.
