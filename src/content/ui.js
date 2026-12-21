// Tiny helper for building the dragon's bits of page without innerHTML,
// which some sites (YouTube among them) refuse to run.
export const el = (tag, className, ...children) => {
  const node = document.createElement(tag);
  if (className) node.className = className;
  node.append(...children);
  return node;
};
