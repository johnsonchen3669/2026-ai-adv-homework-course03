/**
 * 將 orders 資料列轉成 API 回應格式：is_remote／is_urgent 由 0/1 轉為 boolean。
 */
function serializeOrder(order) {
  if (!order) return order;
  const result = { ...order };
  if ('is_remote' in result) result.is_remote = Boolean(result.is_remote);
  if ('is_urgent' in result) result.is_urgent = Boolean(result.is_urgent);
  return result;
}

module.exports = { serializeOrder };
