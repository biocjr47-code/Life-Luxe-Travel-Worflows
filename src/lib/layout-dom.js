/**
 * DIAGRAM LAYOUT — for diagrams written as HTML, so a visual editor
 * (Stacki) can edit their words and images in place.
 *
 *   layoutDiagram(canvas) → { width, height, problems }
 *
 * The boxes are real elements with real text, rendered by the Step, Note,
 * Picture, Branch and Journey components. This only MEASURES them, works
 * out where each goes, sets left/top, and draws the arrows in an SVG
 * layer behind them. Change a word and the box changes height; call this
 * again and everything below moves to make room.
 *
 * The placement rules are the same as the ghl-workflow-diagram skill's
 * renderer (template/render-diagram.js), which draws the PNG exports:
 * the FigJam board's 480 px boxes and 112 px gaps, attachments centred
 * on their step and pushed down on collision, the band-based spacing that
 * lets branches share a column when they are not side by side, and the
 * spine that keeps a reminder ladder running straight down. If either
 * changes, change both — they must keep drawing the same diagram.
 */

const K = {
  GAP: 112,            // the board's 208 px pitch: 96 box + 112 gap
  END_GAP: 8,          // connectors stop 8 px short of a box
  SW: 3,
  ARROW: 14,
  DOT: 8,
  BRANCH_GAP: 120,
  BRANCH_DROP: 40,
  ATTACH_GAP: 157,     // board: box right edge → email card
  ATTACH_SPACING: 48,
  SECTION_PAD: 96,
  J_GAP: 160,
  J_TO_SECTION: 220,
  LEGEND_SPACE: 70,
  MARGIN: 120,
};

const C = {
  titleFlow: "#5ad8cc",  // the title → trigger arrow is teal…
  flow: "#ffc943",       // …and every arrow after it amber, as on the board
  branch: "#a07cf2",
  journey: "#f849c1",
};

const NS = "http://www.w3.org/2000/svg";
const svgEl = (tag, attrs, parent) => {
  const e = document.createElementNS(NS, tag);
  for (const k in attrs) e.setAttribute(k, attrs[k]);
  parent.appendChild(e);
  return e;
};

/* ── Read the structure from the HTML ──────────────────────────────
   A lane is a run of siblings: a Step, then the Notes and Pictures that
   belong to it, then the next Step. Branches follow their If / Else.
   Writing it this way — flat, in the order you read it — is what keeps
   each piece a plain element a visual editor can select and edit. */
function parseLane(container, problems, where) {
  const steps = [];
  let afterBranches = false;
  for (const el of container.children) {
    if (el.classList.contains("dg-label")) continue;
    if (el.classList.contains("dg-step")) {
      const text = el.textContent.trim().replace(/\s+/g, " ").slice(0, 40);
      if (afterBranches)
        problems.push(`${where}: "${text}" comes after an If / Else's branches. Put it inside a branch — GoHighLevel branches never rejoin.`);
      steps.push({ el, kind: el.dataset.kind || "action", atts: [], branches: [], text });
    } else if (el.classList.contains("dg-note") || el.classList.contains("dg-pic")) {
      const last = steps[steps.length - 1];
      if (!last) problems.push(`${where}: a Note or Picture comes before any Step — it attaches to the Step above it.`);
      else last.atts.push({ el, side: el.dataset.side || null });
    } else if (el.classList.contains("dg-branch")) {
      const last = steps[steps.length - 1];
      const label = el.querySelector(":scope > .dg-label")?.textContent.trim() || "Branch";
      if (!last || last.kind !== "condition") {
        problems.push(`${where}: branch "${label}" must come straight after an If / Else step.`);
        continue;
      }
      afterBranches = true;
      last.branches.push({
        el,
        label,
        labelEl: el.querySelector(":scope > .dg-label"),
        spine: el.hasAttribute("data-spine"),
        steps: parseLane(el, problems, `${where} › ${label}`),
      });
    }
  }
  for (const s of steps) {
    if (s.kind === "condition" && s.branches.length < 2)
      problems.push(`${where}: the If / Else "${s.text}" needs at least two Branches after it.`);
    if (s.kind === "condition" && s.branches.filter((b) => b.spine).length > 1)
      problems.push(`${where}: only one branch of "${s.text}" can be the spine.`);
  }
  if (container.classList.contains("dg-branch") && !steps.length)
    problems.push(`${where}: this branch has no steps — end it with <Step kind="end">.`);
  return steps;
}

/* ── Measure a lane's profile: horizontal bands it occupies ─────── */
function measure(steps, pos) {
  const bands = [];
  let y = 0;
  for (const s of steps) {
    s.w = s.el.offsetWidth;
    s.h = s.el.offsetHeight;
    const half = s.w / 2;
    bands.push({ t: y, b: y + s.h, L: half, R: half });
    for (const a of s.atts) {
      a.w = a.el.offsetWidth;
      a.h = a.el.offsetHeight;
      // Inside a branch an attachment goes on the OUTER side, the only one
      // with room. On a middle branch there is no free side at all.
      a.placeSide = pos === "left" ? "left" : pos === "right" ? "right" : (a.side || "right");
      const near = half + K.ATTACH_GAP, far = near + a.w;
      const at = y + s.h / 2 - a.h / 2;
      bands.push(a.placeSide === "right"
        ? { t: at, b: at + a.h, L: -near, R: far }
        : { t: at, b: at + a.h, L: far, R: -near });
    }
    if (s.kind === "condition" && s.branches.length) {
      const childTop = y + s.h + K.GAP + K.BRANCH_DROP;
      const spine = s.branches.find((b) => b.spine);
      if (spine) {
        // SPINE: the path that carries on runs straight down; the others step
        // out to the left only as far as what they actually sit beside.
        spine.ext = measure(spine.steps, "right");
        spine.off = 0;
        const placed = [spine];
        const others = s.branches.filter((b) => b !== spine);
        for (let i = others.length - 1; i >= 0; i--) {
          const b = others[i];
          b.ext = measure(b.steps, i === 0 ? "left" : "mid");
          let off = Infinity;
          for (const p of placed) for (const pb of p.ext.bands) for (const bb of b.ext.bands)
            if (bb.t < pb.b + K.GAP / 2 && pb.t < bb.b + K.GAP / 2)
              off = Math.min(off, p.off - pb.L - K.BRANCH_GAP - bb.R);
          b.off = Number.isFinite(off) ? off : -(480 + K.BRANCH_GAP);
          placed.push(b);
        }
      } else {
        const n = s.branches.length;
        s.branches.forEach((b, i) => { b.ext = measure(b.steps, i === 0 ? "left" : i === n - 1 ? "right" : "mid"); });
        const total = s.branches.reduce((a, b) => a + b.ext.L + b.ext.R, 0) + K.BRANCH_GAP * (n - 1);
        let x = -total / 2;
        s.branches.forEach((b) => { b.off = x + b.ext.L; x += b.ext.L + b.ext.R + K.BRANCH_GAP; });
      }
      for (const b of s.branches)
        for (const bd of b.ext.bands)
          bands.push({ t: childTop + bd.t, b: childTop + bd.b, L: bd.L - b.off, R: b.off + bd.R });
      const offs = s.branches.map((b) => b.off);
      bands.push({ t: y + s.h, b: childTop, L: Math.max(half, -Math.min(...offs)), R: Math.max(half, Math.max(...offs)) });
      break;
    }
    y += s.h + K.GAP;
  }
  return { bands, L: Math.max(0, ...bands.map((b) => b.L)), R: Math.max(0, ...bands.map((b) => b.R)) };
}

export function layoutDiagram(canvas) {
  const problems = [];
  const flow = canvas.querySelector(".dg-flow");
  const steps = parseLane(flow, problems, "main path");
  if (!steps.length) return { width: 0, height: 0, problems: ["The diagram has no steps yet."] };

  measure(steps, null);

  /* ── Place ───────────────────────────────────────────────────── */
  const nodes = [], edges = [], atts = [];
  const place = (lane, cx, y, incoming) => {
    let prev = incoming;
    for (const s of lane) {
      const node = { s, x: cx - s.w / 2, y, w: s.w, h: s.h };
      nodes.push(node);
      if (prev) edges.push({ ...prev, toX: cx, toY: y });
      for (const a of s.atts) atts.push({ node, a });
      if (s.kind === "condition" && s.branches.length) {
        const by = y + s.h;
        const childY = by + K.GAP + K.BRANCH_DROP;
        const midY = by + (K.GAP + K.BRANCH_DROP) * 0.38;
        for (const br of s.branches)
          place(br.steps, cx + br.off, childY, { fromX: cx, fromY: by, color: C.branch, br, midY });
        return;
      }
      prev = { fromX: cx, fromY: y + s.h, color: s.kind === "title" ? C.titleFlow : C.flow };
      y += s.h + K.GAP;
    }
  };
  place(steps, 0, 0, null);

  // Attachments centred on their step, pushed down when they would collide.
  const placedAtts = [];
  for (const t of atts) {
    const { node, a } = t;
    t.x = a.placeSide === "right" ? node.x + node.w + K.ATTACH_GAP : node.x - K.ATTACH_GAP - a.w;
    t.y = node.y + node.h / 2 - a.h / 2;
    let moved = true;
    while (moved) {
      moved = false;
      for (const o of placedAtts) {
        if (t.x < o.x + o.a.w && o.x < t.x + a.w &&
            t.y < o.y + o.a.h + K.ATTACH_SPACING && o.y < t.y + a.h + K.ATTACH_SPACING) {
          t.y = o.y + o.a.h + K.ATTACH_SPACING;
          moved = true;
        }
      }
    }
    placedAtts.push(t);
  }

  // The pale pink section around the automation.
  let sx0 = Infinity, sy0 = Infinity, sx1 = -Infinity, sy1 = -Infinity;
  const grow = (x, y, w, h) => { sx0 = Math.min(sx0, x); sy0 = Math.min(sy0, y); sx1 = Math.max(sx1, x + w); sy1 = Math.max(sy1, y + h); };
  nodes.forEach((n) => grow(n.x, n.y, n.w, n.h));
  atts.forEach((t) => grow(t.x, t.y, t.a.w, t.a.h));
  const section = { x: sx0 - K.SECTION_PAD, y: sy0 - K.SECTION_PAD, w: sx1 - sx0 + 2 * K.SECTION_PAD, h: sy1 - sy0 + 2 * K.SECTION_PAD };

  // Journey cards, right to left from the section, frames level with the title.
  const titleNode = nodes[0];
  const cards = [...canvas.querySelectorAll(".dg-journey > .dg-jcard")].map((el) => {
    const frame = el.querySelector(".dg-jframe");
    return { el, frame, w: el.offsetWidth, h: el.offsetHeight, capH: frame ? frame.offsetTop : 0, fh: frame ? frame.offsetHeight : el.offsetHeight };
  });
  let jx = section.x - K.J_TO_SECTION;
  for (let i = cards.length - 1; i >= 0; i--) {
    const c = cards[i];
    c.x = jx - c.w;
    c.y = titleNode.y - c.capH;
    jx = c.x - K.J_GAP;
  }

  // Canvas bounds, with room for the legend above.
  let bx0 = section.x, by0 = section.y, bx1 = section.x + section.w, by1 = section.y + section.h;
  for (const c of cards) { bx0 = Math.min(bx0, c.x); by0 = Math.min(by0, c.y); bx1 = Math.max(bx1, c.x + c.w); by1 = Math.max(by1, c.y + c.h); }
  const legend = canvas.querySelector(".dg-legend");
  const headH = legend ? K.LEGEND_SPACE : 0;
  const ox = K.MARGIN - bx0, oy = K.MARGIN + headH - by0;
  const W = Math.ceil(bx1 - bx0 + 2 * K.MARGIN);
  const H = Math.ceil(by1 - by0 + 2 * K.MARGIN + headH);

  /* ── Apply positions ─────────────────────────────────────────── */
  const put = (el, x, y) => { el.style.left = `${Math.round(x + ox)}px`; el.style.top = `${Math.round(y + oy)}px`; };
  nodes.forEach((n) => put(n.s.el, n.x, n.y));
  atts.forEach((t) => put(t.a.el, t.x, t.y));
  cards.forEach((c) => put(c.el, c.x, c.y));
  const sec = canvas.querySelector(".dg-section");
  put(sec, section.x, section.y);
  sec.style.width = `${Math.round(section.w)}px`;
  sec.style.height = `${Math.round(section.h)}px`;
  if (legend) put(legend, bx0, by0 - headH + 8);
  canvas.style.width = `${W}px`;
  canvas.style.height = `${H}px`;

  /* ── Wires ───────────────────────────────────────────────────── */
  const svg = canvas.querySelector(".dg-wires");
  svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
  svg.setAttribute("width", W);
  svg.setAttribute("height", H);
  svg.replaceChildren();
  const g = svgEl("g", { transform: `translate(${ox} ${oy})` }, svg);
  const arrow = (x, y, angle, color) => {
    const a = K.ARROW, s = Math.PI / 5.2;
    svgEl("polyline", {
      points: `${x - a * Math.cos(angle - s)},${y - a * Math.sin(angle - s)} ${x},${y} ${x - a * Math.cos(angle + s)},${y - a * Math.sin(angle + s)}`,
      fill: "none", stroke: color, "stroke-width": K.SW, "stroke-linecap": "round", "stroke-linejoin": "round",
    }, g);
  };
  const line = (d, color) => svgEl("path", { d, fill: "none", stroke: color, "stroke-width": K.SW, "stroke-linejoin": "round" }, g);

  cards.forEach((c, i) => {
    const fx = c.x + c.w, fy = c.y + c.capH + Math.min(c.fh / 2, 300);
    let tx, ty;
    if (i < cards.length - 1) { const n = cards[i + 1]; tx = n.x - K.END_GAP; ty = n.y + n.capH + Math.min(n.fh / 2, 300); }
    else { tx = titleNode.x - K.END_GAP; ty = titleNode.y + titleNode.h / 2; }
    const dx = Math.max(80, (tx - fx) * 0.5);
    line(`M ${fx} ${fy} C ${fx + dx} ${fy}, ${tx - dx} ${ty}, ${tx} ${ty}`, C.journey);
    arrow(tx, ty, 0, C.journey);
  });

  for (const e of edges) {
    const y0 = e.fromY + K.END_GAP, y1 = e.toY - K.END_GAP;
    let d;
    if (e.midY !== undefined) d = `M ${e.fromX} ${y0} V ${e.midY} H ${e.toX} V ${y1}`;
    else if (e.fromX === e.toX) d = `M ${e.fromX} ${y0} V ${y1}`;
    else d = `M ${e.fromX} ${y0} C ${e.fromX} ${(y0 + y1) / 2}, ${e.toX} ${(y0 + y1) / 2}, ${e.toX} ${y1}`;
    line(d, e.color);
    arrow(e.toX, y1, Math.PI / 2, e.color);
    // The Yes / No pill is a real element (the branch's label), so it can be
    // edited in place like any other text; it is only positioned here.
    if (e.br?.labelEl) {
      const l = e.br.labelEl;
      put(l, e.toX - l.offsetWidth / 2, e.midY + (y1 - e.midY) / 2 - l.offsetHeight / 2);
    }
  }

  for (const t of atts) {
    const { node, a } = t;
    const fromX = a.placeSide === "right" ? node.x + node.w + K.END_GAP : node.x - K.END_GAP;
    const fromY = node.y + node.h / 2;
    const toX = a.placeSide === "right" ? t.x : t.x + a.w;
    const toY = Math.max(t.y + 28, Math.min(fromY, t.y + a.h - 28));
    line(toY === fromY ? `M ${fromX} ${fromY} H ${toX}`
      : `M ${fromX} ${fromY} C ${(fromX + toX) / 2} ${fromY}, ${(fromX + toX) / 2} ${toY}, ${toX} ${toY}`, C.flow);
    svgEl("circle", { cx: toX, cy: toY, r: K.DOT, fill: C.flow }, g);
  }

  // Legend: only the colours this diagram actually uses.
  if (legend) {
    const used = new Set(nodes.map((n) => n.s.kind));
    for (const item of legend.querySelectorAll("[data-legend]")) {
      const kinds = item.dataset.legend.split(" ");
      item.hidden = !kinds.some((k) => used.has(k));
    }
  }

  return { width: W, height: H, problems };
}
