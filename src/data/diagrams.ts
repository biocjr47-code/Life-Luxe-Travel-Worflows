/**
 * THE LIST OF DIAGRAMS: titles, groups, order and status, for the home
 * page and each diagram page's header. The diagrams themselves (every box,
 * note and image) are pages in src/pages/diagrams/, editable in Stacki.
 *
 * ADDING A DIAGRAM: copy a page in src/pages/diagrams/, give it a new file
 * name (that is its address), change its boxes, then add a line here with
 * the same slug.
 *
 * PARKED (off the site until wanted): Greece 2027 — Form Submitted. Its page
 * is in parked/; to bring it back, move it into src/pages/diagrams/ and add:
 * { slug: "greece-2027-form-submitted", title: "Form Submitted / Joined the Priority List", group: "Greece 2027", order: 1, status: "live" },
 *
 * PARKED: Client Service Agreement 3 — Planning Fee Paid. Merged into 2 once the
 * agreement and fee became one document (signed and paid together). Its page
 * is in parked/; to bring it back, move it into src/pages/diagrams/ and add:
 * { slug: "client-service-agreement-3-fee-paid", title: "3 · Planning Fee Paid", group: "Client Service Agreement", order: 3, status: "draft" },
 *
 * status: draft (not built yet) · approved (signed off, not built) · live
 */
export type Status = "draft" | "approved" | "live";

export interface DiagramEntry {
  slug: string;
  title: string;
  group: string;
  order: number;
  status: Status;
}

export const diagrams: DiagramEntry[] = [
  { slug: "client-service-agreement-1-send-and-remind", title: "1 · Send & Remind", group: "Client Service Agreement", order: 1, status: "draft" },
  { slug: "client-service-agreement-2-agreement-signed", title: "2 · Agreement Signed & Fee Paid", group: "Client Service Agreement", order: 2, status: "draft" },
];

export function diagram(slug: string): DiagramEntry {
  const d = diagrams.find((x) => x.slug === slug);
  if (!d) throw new Error(`No diagram "${slug}" in src/data/diagrams.ts — add a line for it.`);
  return d;
}
