const express = require('express');
const db = require('../database');
const authMiddleware = require('../middleware/authMiddleware');
const { calculateShipping } = require('../utils/shipping');
const { parseShippingOptions } = require('../utils/shippingRequest');
const { serializeQuote, serializeRates } = require('../utils/shippingSerializer');

const router = express.Router();

/**
 * @openapi
 * /api/shipping/rates:
 *   get:
 *     summary: 取得運費費率與免運門檻
 *     description: 公開端點，供購物車與結帳頁顯示費率；實際運費以試算 API 為準。
 *     tags: [Shipping]
 *     responses:
 *       200:
 *         description: 成功
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 data:
 *                   $ref: '#/components/schemas/ShippingRates'
 *                 error:
 *                   type: string
 *                   nullable: true
 *                 message:
 *                   type: string
 * components:
 *   schemas:
 *     ShippingRates:
 *       type: object
 *       properties:
 *         base_fees:
 *           type: object
 *           description: 各配送方式的基本運費
 *           properties:
 *             home:
 *               type: integer
 *             store:
 *               type: integer
 *         free_shipping_threshold:
 *           type: integer
 *           description: 商品小計達此金額（含）免基本運費
 *         remote_fee:
 *           type: integer
 *           description: 偏遠地區附加費
 *         urgent_fee:
 *           type: integer
 *           description: 當日急件附加費
 */
router.get('/rates', (req, res) => {
  res.json({ data: serializeRates(), error: null, message: '成功' });
});

/**
 * @openapi
 * /api/shipping/quote:
 *   post:
 *     summary: 以目前購物車試算運費
 *     description: |
 *       以登入會員目前的購物車計算商品小計，依配送方式與附加條件回傳運費明細。
 *       規則：宅配 120、超商取貨 60；商品小計滿 1,500 元免基本運費；偏遠地區加收 200、當日急件加收 250（附加費不因滿額免運而免除）。
 *     tags: [Shipping]
 *     security:
 *       - bearerAuth: []
 *     requestBody:
 *       required: false
 *       content:
 *         application/json:
 *           schema:
 *             type: object
 *             properties:
 *               shippingMethod:
 *                 type: string
 *                 enum: [home, store]
 *                 default: home
 *                 description: home＝宅配、store＝超商取貨
 *               isRemote:
 *                 type: boolean
 *                 default: false
 *                 description: 是否為偏遠地區
 *               isUrgent:
 *                 type: boolean
 *                 default: false
 *                 description: 是否為當日急件
 *     responses:
 *       200:
 *         description: 試算成功
 *         content:
 *           application/json:
 *             schema:
 *               type: object
 *               properties:
 *                 data:
 *                   $ref: '#/components/schemas/ShippingQuote'
 *                 error:
 *                   type: string
 *                   nullable: true
 *                 message:
 *                   type: string
 *       400:
 *         description: 配送方式不合法，或 isRemote／isUrgent 不是 boolean
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 *       401:
 *         description: 未登入
 *         content:
 *           application/json:
 *             schema:
 *               $ref: '#/components/schemas/ErrorResponse'
 * components:
 *   schemas:
 *     ErrorResponse:
 *       type: object
 *       properties:
 *         data:
 *           type: object
 *           nullable: true
 *           example: null
 *         error:
 *           type: string
 *           example: VALIDATION_ERROR
 *         message:
 *           type: string
 *     ShippingQuote:
 *       type: object
 *       properties:
 *         subtotal:
 *           type: integer
 *           description: 商品小計
 *         method:
 *           type: string
 *           enum: [home, store]
 *         base_fee:
 *           type: integer
 *           description: 免運前的基本運費
 *         free_shipping_applied:
 *           type: boolean
 *           description: 是否達滿額免運
 *         base_fee_charged:
 *           type: integer
 *           description: 實收基本運費
 *         remote_fee:
 *           type: integer
 *           description: 偏遠地區附加費
 *         urgent_fee:
 *           type: integer
 *           description: 當日急件附加費
 *         shipping_fee:
 *           type: integer
 *           description: 運費（實收基本運費＋附加費）
 *         total:
 *           type: integer
 *           description: 訂單總額（商品小計＋運費）
 */
router.post('/quote', authMiddleware, (req, res) => {
  const { options, message } = parseShippingOptions(req.body);
  if (!options) {
    return res.status(400).json({ data: null, error: 'VALIDATION_ERROR', message });
  }

  const { subtotal } = db.prepare(
    `SELECT COALESCE(SUM(p.price * ci.quantity), 0) AS subtotal
     FROM cart_items ci
     JOIN products p ON ci.product_id = p.id
     WHERE ci.user_id = ?`
  ).get(req.user.userId);

  const quote = calculateShipping({ subtotal, ...options });

  res.json({ data: serializeQuote(quote), error: null, message: '成功' });
});

module.exports = router;
