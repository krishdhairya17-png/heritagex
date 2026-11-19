/** Writes bell notifications (one row per receiving shop). `conn` is a db or a transaction connection. */
async function notifyShops(conn, slugs, { type, title, body = '', metadata = {} }, exceptSlug = null, createdById = null) {
  const unique = Array.from(new Set(slugs)).filter((s) => s && s !== exceptSlug);
  for (const slug of unique) {
    await conn.query(
      'INSERT INTO notifications (recipient_shop_slug, type, title, body, metadata, created_by_id) VALUES (?, ?, ?, ?, ?, ?)',
      [slug, type, String(title).slice(0, 255), body, JSON.stringify(metadata), createdById]);
  }
  return unique.length;
}
module.exports = { notifyShops };
