const { calculateShipping } = require('../../src/utils/shipping');

describe('calculateShipping', () => {
  it('宅配基本運費：小計 1,000 收 120，總額 1,120', () => {
    const result = calculateShipping({ subtotal: 1000, method: 'home', isRemote: false, isUrgent: false });
    expect(result).toEqual({
      subtotal: 1000,
      method: 'home',
      baseFee: 120,
      freeShippingApplied: false,
      baseFeeCharged: 120,
      remoteFee: 0,
      urgentFee: 0,
      shippingFee: 120,
      total: 1120,
    });
  });

  it('超商取貨：小計 1,000 收 60，總額 1,060', () => {
    const result = calculateShipping({ subtotal: 1000, method: 'store', isRemote: false, isUrgent: false });
    expect(result.baseFee).toBe(60);
    expect(result.shippingFee).toBe(60);
    expect(result.total).toBe(1060);
  });

  it('商品小計 1,499：未達滿額免運，照收宅配 120，總額 1,619', () => {
    const result = calculateShipping({ subtotal: 1499, method: 'home', isRemote: false, isUrgent: false });
    expect(result.freeShippingApplied).toBe(false);
    expect(result.shippingFee).toBe(120);
    expect(result.total).toBe(1619);
  });

  it('商品小計 1,500：滿額免運，運費 0，總額 1,500', () => {
    const result = calculateShipping({ subtotal: 1500, method: 'home', isRemote: false, isUrgent: false });
    expect(result.freeShippingApplied).toBe(true);
    expect(result.baseFee).toBe(120);
    expect(result.baseFeeCharged).toBe(0);
    expect(result.shippingFee).toBe(0);
    expect(result.total).toBe(1500);
  });

  it('偏遠地區：宅配 120 加收 200，運費 320，總額 1,320', () => {
    const result = calculateShipping({ subtotal: 1000, method: 'home', isRemote: true, isUrgent: false });
    expect(result.remoteFee).toBe(200);
    expect(result.shippingFee).toBe(320);
    expect(result.total).toBe(1320);
  });

  it('當日急件：宅配 120 加收 250，運費 370，總額 1,370', () => {
    const result = calculateShipping({ subtotal: 1000, method: 'home', isRemote: false, isUrgent: true });
    expect(result.urgentFee).toBe(250);
    expect(result.shippingFee).toBe(370);
    expect(result.total).toBe(1370);
  });

  it('多項附加費同時成立：偏遠 + 急件，運費 120 + 200 + 250 = 570，總額 1,570', () => {
    const result = calculateShipping({ subtotal: 1000, method: 'home', isRemote: true, isUrgent: true });
    expect(result.remoteFee).toBe(200);
    expect(result.urgentFee).toBe(250);
    expect(result.shippingFee).toBe(570);
    expect(result.total).toBe(1570);
  });

  it('滿額免運與附加費同時成立：免基本運費但附加費照收，運費 450，總額 1,950', () => {
    const result = calculateShipping({ subtotal: 1500, method: 'home', isRemote: true, isUrgent: true });
    expect(result.freeShippingApplied).toBe(true);
    expect(result.baseFeeCharged).toBe(0);
    expect(result.shippingFee).toBe(450);
    expect(result.total).toBe(1950);
  });

  it('超商取貨同樣適用滿額免運', () => {
    const result = calculateShipping({ subtotal: 2000, method: 'store', isRemote: false, isUrgent: false });
    expect(result.shippingFee).toBe(0);
    expect(result.total).toBe(2000);
  });

  describe('錯誤輸入', () => {
    it('未知的配送方式丟出錯誤', () => {
      expect(() => calculateShipping({ subtotal: 1000, method: 'drone', isRemote: false, isUrgent: false })).toThrow();
    });

    it('商品小計為負數丟出錯誤', () => {
      expect(() => calculateShipping({ subtotal: -1, method: 'home', isRemote: false, isUrgent: false })).toThrow();
    });

    it('商品小計不是整數丟出錯誤', () => {
      expect(() => calculateShipping({ subtotal: 99.5, method: 'home', isRemote: false, isUrgent: false })).toThrow();
    });
  });
});
