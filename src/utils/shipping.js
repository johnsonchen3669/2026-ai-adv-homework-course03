/**
 * 配送運費計算（純函式，不依賴 DB／HTTP）。
 * 用語依 GLOSSARY.md：商品小計、基本運費、附加費、滿額免運、運費、訂單總額。
 */

/** 基本運費：宅配 120、超商取貨 60 */
const BASE_FEES = Object.freeze({ home: 120, store: 60 });

/** 商品小計達此金額（含）免基本運費 */
const FREE_SHIPPING_THRESHOLD = 1500;

/** 附加費 */
const REMOTE_FEE = 200;
const URGENT_FEE = 250;

function isValidMethod(method) {
  return typeof method === 'string' && Object.prototype.hasOwnProperty.call(BASE_FEES, method);
}

/**
 * @param {{ subtotal: number, method: 'home'|'store', isRemote?: boolean, isUrgent?: boolean }} input
 */
function calculateShipping({ subtotal, method, isRemote = false, isUrgent = false }) {
  if (!isValidMethod(method)) {
    throw new Error(`未知的配送方式：${method}`);
  }
  if (!Number.isInteger(subtotal) || subtotal < 0) {
    throw new Error(`商品小計必須為非負整數：${subtotal}`);
  }

  const baseFee = BASE_FEES[method];
  const freeShippingApplied = subtotal >= FREE_SHIPPING_THRESHOLD;
  const baseFeeCharged = freeShippingApplied ? 0 : baseFee;
  const remoteFee = isRemote ? REMOTE_FEE : 0;
  const urgentFee = isUrgent ? URGENT_FEE : 0;
  const shippingFee = baseFeeCharged + remoteFee + urgentFee;

  return {
    subtotal,
    method,
    baseFee,
    freeShippingApplied,
    baseFeeCharged,
    remoteFee,
    urgentFee,
    shippingFee,
    total: subtotal + shippingFee,
  };
}

module.exports = {
  calculateShipping,
  isValidMethod,
  BASE_FEES,
  FREE_SHIPPING_THRESHOLD,
  REMOTE_FEE,
  URGENT_FEE,
};
