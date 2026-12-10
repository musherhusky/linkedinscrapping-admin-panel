// Normalize the posts.content_type column into a clean string[].
// Robust to: a real JS array (text[]), a Postgres array literal string
// like '{image,link}' or '{"image","video"}', or a comma-separated string.
export function normalizeContentTypes(value) {
  if (Array.isArray(value)) {
    return value.filter((v) => v != null).map((v) => String(v).trim()).filter(Boolean);
  }
  if (typeof value === 'string') {
    const s = value.trim();
    if (!s) return [];
    return s
      .replace(/^\{|\}$/g, '')
      .split(',')
      .map((v) => v.trim().replace(/^"|"$/g, ''))
      .filter(Boolean);
  }
  return [];
}
