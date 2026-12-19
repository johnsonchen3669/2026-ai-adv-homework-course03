const {
  ecpayUrlEncode,
  generateCheckMacValue,
  verifyCheckMacValue,
} = require('../../src/utils/ecpay');

// 綠界官方全方位金流技術文件「檢查碼機制說明」範例值
// HashKey=pwFHCqoQZGmho4w6, HashIV=EkRm7iFT261dpevs, EncryptType=1 (SHA256)
const OFFICIAL_HASH_KEY = 'pwFHCqoQZGmho4w6';
const OFFICIAL_HASH_IV = 'EkRm7iFT261dpevs';
const OFFICIAL_PARAMS = {
  TradeDesc: '促銷方案',
  PaymentType: 'aio',
  MerchantTradeDate: '2023/03/12 15:30:23',
  MerchantTradeNo: 'ecpay20230312153023',
  MerchantID: '3002607',
  ReturnURL: 'https://www.ecpay.com.tw/receive.php',
  ItemName: 'Apple iphone 15',
  TotalAmount: '30000',
  ChoosePayment: 'ALL',
  EncryptType: '1',
};
const OFFICIAL_CHECK_MAC_VALUE =
  '6C51C9E6888DE861FD62FB1DD17029FC742634498FD813DC43D4243B5685B840';

describe('ECPay CheckMacValue', () => {
  describe('generateCheckMacValue', () => {
    it('matches the official ECPay documentation SHA256 example', () => {
      const result = generateCheckMacValue(
        OFFICIAL_PARAMS,
        OFFICIAL_HASH_KEY,
        OFFICIAL_HASH_IV
      );

      expect(result).toBe(OFFICIAL_CHECK_MAC_VALUE);
    });

    it('produces the same value regardless of parameter insertion order', () => {
      const reversedParams = Object.fromEntries(
        Object.entries(OFFICIAL_PARAMS).reverse()
      );

      const result = generateCheckMacValue(
        reversedParams,
        OFFICIAL_HASH_KEY,
        OFFICIAL_HASH_IV
      );

      expect(result).toBe(OFFICIAL_CHECK_MAC_VALUE);
    });

    it('excludes an existing CheckMacValue field from the calculation', () => {
      const paramsWithMac = {
        ...OFFICIAL_PARAMS,
        CheckMacValue: 'SHOULD_BE_IGNORED',
      };

      const result = generateCheckMacValue(
        paramsWithMac,
        OFFICIAL_HASH_KEY,
        OFFICIAL_HASH_IV
      );

      expect(result).toBe(OFFICIAL_CHECK_MAC_VALUE);
    });
  });

  describe('verifyCheckMacValue', () => {
    it('returns true for a valid official CheckMacValue', () => {
      const valid = verifyCheckMacValue(
        { ...OFFICIAL_PARAMS, CheckMacValue: OFFICIAL_CHECK_MAC_VALUE },
        OFFICIAL_HASH_KEY,
        OFFICIAL_HASH_IV
      );

      expect(valid).toBe(true);
    });

    it('returns false when a parameter value is tampered with', () => {
      const valid = verifyCheckMacValue(
        {
          ...OFFICIAL_PARAMS,
          TotalAmount: '1',
          CheckMacValue: OFFICIAL_CHECK_MAC_VALUE,
        },
        OFFICIAL_HASH_KEY,
        OFFICIAL_HASH_IV
      );

      expect(valid).toBe(false);
    });

    it('returns false when CheckMacValue is missing, wrong length, or mismatched', () => {
      expect(
        verifyCheckMacValue(OFFICIAL_PARAMS, OFFICIAL_HASH_KEY, OFFICIAL_HASH_IV)
      ).toBe(false);

      expect(
        verifyCheckMacValue(
          { ...OFFICIAL_PARAMS, CheckMacValue: 'SHORT' },
          OFFICIAL_HASH_KEY,
          OFFICIAL_HASH_IV
        )
      ).toBe(false);

      expect(
        verifyCheckMacValue(
          { ...OFFICIAL_PARAMS, CheckMacValue: '0'.repeat(64) },
          OFFICIAL_HASH_KEY,
          OFFICIAL_HASH_IV
        )
      ).toBe(false);
    });

    it('returns false when HashKey or HashIV does not match', () => {
      const valid = verifyCheckMacValue(
        { ...OFFICIAL_PARAMS, CheckMacValue: OFFICIAL_CHECK_MAC_VALUE },
        'wrongHashKey1234',
        OFFICIAL_HASH_IV
      );

      expect(valid).toBe(false);
    });
  });

  describe('ecpayUrlEncode', () => {
    it('follows ECPay .NET URL encoding rules for spaces and special characters', () => {
      expect(ecpayUrlEncode('Apple iphone 15')).toBe('apple+iphone+15');
      expect(ecpayUrlEncode("-_.!*()'~")).toBe("-_.!*()%27%7e");
      expect(ecpayUrlEncode('促銷方案')).toBe('%e4%bf%83%e9%8a%b7%e6%96%b9%e6%a1%88');
    });
  });
});
