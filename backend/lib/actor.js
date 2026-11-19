const { loadShopSlug } = require('../middleware/authMiddleware');
const OFFICIALS = ['ADMIN', 'DME', 'AME', 'IC_TDH'];
/** Shop the caller acts as: their own shop; officials may name another with `asked`. */
async function actingShop(user, asked) {
  const own = await loadShopSlug(user);
  if (asked && OFFICIALS.includes(user.role)) return asked;
  return own || 'administration';
}
module.exports = { OFFICIALS, actingShop };
