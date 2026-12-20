const { isValidMethod } = require('./shipping');

/**
 * 解析 request body 的配送參數，供運費試算與建立訂單共用。
 * 成功回傳 { options }，可直接展開傳入 calculateShipping；失敗回傳 { message }。
 */
function parseShippingOptions(body) {
  const { shippingMethod = 'home', isRemote = false, isUrgent = false } = body || {};

  if (!isValidMethod(shippingMethod)) {
    return { message: '配送方式必須為 home（宅配）或 store（超商取貨）' };
  }
  // 不做型別轉換：字串 "false" 轉成 boolean 會變 true，導致多收附加費
  if (typeof isRemote !== 'boolean') return { message: 'isRemote 必須為 boolean' };
  if (typeof isUrgent !== 'boolean') return { message: 'isUrgent 必須為 boolean' };

  return { options: { method: shippingMethod, isRemote, isUrgent } };
}

module.exports = { parseShippingOptions };
