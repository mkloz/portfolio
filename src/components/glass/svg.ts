/** A new node of an SVG, in this parent if there is one. */
export function svgNode(name: string, attributes: Record<string, string | number>, parent?: Element) {
  const node = document.createElementNS('http://www.w3.org/2000/svg', name);
  for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, String(value));
  parent?.append(node);
  return node;
}
