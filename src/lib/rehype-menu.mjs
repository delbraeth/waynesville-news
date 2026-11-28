// Menu posts (stories with `menu: true` in their frontmatter) get a printed-menu
// layout: each list item written as
//
//   - **Item name** (optional qualifier) — description. $8.00
//
// becomes a row with the name on the left, a dotted leader and the price on the
// right, and the description on its own line underneath. Authors keep typing
// plain Markdown; this only restructures items it can read with confidence:
//
//   - exactly one price in the text after the dash (ignoring a trailing
//     parenthetical note, which moves to the description): "… glaze. $11.00
//     (add an egg, $2)" → price $11.00, description "… glaze (add an egg, $2)"
//   - or the text starts with a price followed by "," or ";": "$5.74; with
//     mozzarella $6.74" → price $5.74, description "With mozzarella $6.74"
//
// Anything else (several prices, no price, links or other markup inside the
// item) keeps its text as the description with prices bolded and no price
// column, so nothing is ever dropped or guessed. Pages without `menu: true` are
// untouched.

const PRICE = /\$\d+(?:\.\d{2})?|\d+¢/g;
const DASH = " — ";

const el = (tagName, className, children) => ({
  type: "element",
  tagName,
  properties: className ? { className: [className] } : {},
  children,
});
const txt = (value) => ({ type: "text", value });
const textOf = (node) =>
  node.type === "text" ? node.value : (node.children ?? []).map(textOf).join("");
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

// Description text with each price wrapped so it stands out.
function withPrices(s) {
  const out = [];
  let last = 0;
  for (const m of s.matchAll(PRICE)) {
    if (m.index > last) out.push(txt(s.slice(last, m.index)));
    out.push(el("span", "mi-inline-price", [txt(m[0])]));
    last = m.index + m[0].length;
  }
  if (last < s.length) out.push(txt(s.slice(last)));
  return out;
}

// Split the text after the dash into { price, desc }.
export function splitPrice(rest) {
  let body = rest.trim();
  let note = "";
  const paren = body.match(/\s*\(([^()]*)\)$/);
  if (paren) {
    note = paren[1].trim();
    body = body.slice(0, paren.index).trim();
  }
  const prices = body.match(PRICE) ?? [];
  let price = "";
  let desc = body;
  const lead = body.match(/^(\$\d+(?:\.\d{2})?|\d+¢)\s*[,;]\s*(.+)$/);
  if (prices.length === 1 && body.endsWith(prices[0])) {
    price = prices[0];
    desc = body.slice(0, -price.length).trim().replace(/[.,;:—-]\s*$/, "").trim();
  } else if (lead) {
    price = lead[1];
    desc = lead[2].trim();
  } else if (note) {
    // No clean price: keep the whole text, note included, as the description.
    desc = `${body} (${note})`;
    note = "";
  }
  if (note) desc = desc ? `${desc} (${note})` : note;
  return { price, desc: cap(desc) };
}

function menuItem(li) {
  const kids = li.children.filter((c) => !(c.type === "text" && !c.value.trim()));
  const [first, ...after] = kids;
  if (!first || first.type !== "element" || first.tagName !== "strong") return false;
  if (after.some((c) => c.type !== "text")) return false; // links etc.: leave alone
  const tail = after.map((c) => c.value).join("");
  const at = tail.indexOf(DASH);
  const pre = (at >= 0 ? tail.slice(0, at) : tail).trim();
  const rest = at >= 0 ? tail.slice(at + DASH.length) : "";
  if (at < 0 && pre) return false; // no dash: not a menu item

  const name = [txt(textOf(first))];
  let lead = "";
  let qualDesc = ""; // a long "(…)" after the name reads better as the description
  if (pre.startsWith("(") && pre.endsWith(")") && pre.length > 14) qualDesc = pre.slice(1, -1).trim();
  else if (pre.startsWith("(") && pre.endsWith(")")) name.push(el("span", "mi-qual", [txt(" " + pre)]));
  else if (pre.startsWith(",")) name.push(txt(pre));
  else if (pre) lead = pre; // "**Hummus** with pita bread … — $8.50"
  if (lead) name.push(txt(" " + lead));

  const split = splitPrice(rest);
  const price = split.price;
  const desc = qualDesc ? cap([qualDesc, split.desc].filter(Boolean).join(". ")) : split.desc;
  const row = [el("span", "mi-name", name)];
  if (price) {
    row.push(el("span", "mi-dots", []));
    row[1].properties["aria-hidden"] = "true";
    row.push(el("span", "mi-price", [txt(price)]));
  }
  li.properties = { ...(li.properties ?? {}), className: ["mi"] };
  li.children = [el("div", "mi-row", row)];
  if (desc) li.children.push(el("div", "mi-desc", withPrices(desc)));
  return true;
}

function walk(node) {
  if (node.type === "element" && node.tagName === "ul") {
    let any = false;
    for (const li of node.children) {
      if (li.type === "element" && li.tagName === "li" && menuItem(li)) any = true;
    }
    if (any) node.properties = { ...(node.properties ?? {}), className: ["menu-list"] };
  }
  for (const c of node.children ?? []) walk(c);
}

export default function rehypeMenu() {
  return (tree, file) => {
    if (file?.data?.astro?.frontmatter?.menu !== true) return;
    walk(tree);
  };
}
