const { buildAioFormHtml } = require('../../src/utils/ecpay');

const config = {
  merchantId: '3002607',
  hashKey: 'pwFHCqoQZGmho4w6',
  hashIV: 'EkRm7iFT261dpevs',
  aioCheckOutUrl: 'https://payment-stage.ecpay.com.tw/Cashier/AioCheckOut/V5',
};

function field(html, name) {
  const m = html.match(new RegExp(`name="${name}" value="([^"]*)"`));
  return m && m[1];
}

describe('buildAioFormHtml', () => {
  const items = [{ product_name: '粉色玫瑰花束', quantity: 1 }];

  it('付款金額為訂單總額，有運費時商品名稱附加「運費」項目', () => {
    const order = { id: 'o1', merchant_trade_no: 'ORD20261219ABCDE', total_amount: 1120, shipping_fee: 320 };
    const html = buildAioFormHtml(order, items, config);
    expect(field(html, 'TotalAmount')).toBe('1120');
    expect(field(html, 'ItemName')).toBe('粉色玫瑰花束 x1#運費 x1');
  });

  it('免運時不附加「運費」項目', () => {
    const order = { id: 'o2', merchant_trade_no: 'ORD20261219FGHIJ', total_amount: 1680, shipping_fee: 0 };
    const html = buildAioFormHtml(order, items, config);
    expect(field(html, 'ItemName')).toBe('粉色玫瑰花束 x1');
  });
});
