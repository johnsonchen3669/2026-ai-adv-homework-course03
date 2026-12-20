const { BASE_FEES, FREE_SHIPPING_THRESHOLD, REMOTE_FEE, URGENT_FEE } = require('./shipping');

/**
 * 將 Shipping 模組的計算結果轉成 API 回應格式（snake_case）。
 */
function serializeQuote(quote) {
  return {
    subtotal: quote.subtotal,
    method: quote.method,
    base_fee: quote.baseFee,
    free_shipping_applied: quote.freeShippingApplied,
    base_fee_charged: quote.baseFeeCharged,
    remote_fee: quote.remoteFee,
    urgent_fee: quote.urgentFee,
    shipping_fee: quote.shippingFee,
    total: quote.total,
  };
}

/** 費率與免運門檻，供前端顯示，避免在畫面程式寫死金額 */
function serializeRates() {
  return {
    base_fees: { ...BASE_FEES },
    free_shipping_threshold: FREE_SHIPPING_THRESHOLD,
    remote_fee: REMOTE_FEE,
    urgent_fee: URGENT_FEE,
  };
}

module.exports = { serializeQuote, serializeRates };
