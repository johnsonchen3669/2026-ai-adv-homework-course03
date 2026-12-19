const express = require('express');
const db = require('../database');
const authMiddleware = require('../middleware/authMiddleware');
const { calculateShipping } = require('../utils/shipping');

const router = express.Router();

router.use(authMiddleware);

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
 *         description: 配送方式不合法
 *       401:
 *         description: 未登入
 * components:
 *   schemas:
 *     ShippingQuote:
 *       type: object
 *       properties:
 *         subtotal:
 *           type: integer
 *           description: 商品小計
 *         method:
 *           type: string
 *           enum: [home, store]
 *         baseFee:
 *           type: integer
 *           description: 免運前的基本運費
 *         freeShippingApplied:
 *           type: boolean
 *           description: 是否達滿額免運
 *         baseFeeCharged:
 *           type: integer
 *           description: 實收基本運費
 *         remoteFee:
 *           type: integer
 *           description: 偏遠地區附加費
 *         urgentFee:
 *           type: integer
 *           description: 當日急件附加費
 *         shippingFee:
 *           type: integer
 *           description: 運費（實收基本運費＋附加費）
 *         total:
 *           type: integer
 *           description: 訂單總額（商品小計＋運費）
 */
router.post('/quote', (req, res) => {
  const { shippingMethod = 'home', isRemote = false, isUrgent = false } = req.body || {};

  if (!['home', 'store'].includes(shippingMethod)) {
    return res.status(400).json({
      data: null,
      error: 'VALIDATION_ERROR',
      message: '配送方式必須為 home（宅配）或 store（超商取貨）'
    });
  }

  const { subtotal } = db.prepare(
    `SELECT COALESCE(SUM(p.price * ci.quantity), 0) AS subtotal
     FROM cart_items ci
     JOIN products p ON ci.product_id = p.id
     WHERE ci.user_id = ?`
  ).get(req.user.userId);

  const quote = calculateShipping({
    subtotal,
    method: shippingMethod,
    isRemote: Boolean(isRemote),
    isUrgent: Boolean(isUrgent),
  });

  res.json({ data: quote, error: null, message: '成功' });
});

module.exports = router;
