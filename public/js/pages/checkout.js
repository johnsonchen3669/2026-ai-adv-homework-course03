const { createApp, ref, computed, watch, onMounted, nextTick } = Vue;

createApp({
  setup() {
    if (!Auth.requireAuth()) return {};

    const loading = ref(true);
    const submitting = ref(false);
    const summaryOpen = ref(false);
    const cartItems = ref([]);
    const form = ref({
      recipientName: '',
      recipientEmail: '',
      recipientAddress: '',
      shippingMethod: 'home',
      isRemote: false,
      isUrgent: false
    });
    const quote = ref(null);
    const rates = ref(null);
    const shippingOptions = [
      { value: 'home', label: '宅配', hint: '送到你填寫的地址' },
      { value: 'store', label: '超商取貨', hint: '送到指定門市，到店領取' }
    ];
    const isStore = computed(function () { return form.value.shippingMethod === 'store'; });
    const errors = ref({});

    const cartTotal = computed(function () {
      return cartItems.value.reduce(function (sum, item) {
        return sum + item.product.price * item.quantity;
      }, 0);
    });

    // 金額一律以後端試算為準，前端不實作運費規則
    const grandTotal = computed(function () {
      return quote.value ? quote.value.total : cartTotal.value;
    });

    function formatFee(fee) {
      return fee === 0 ? '免運' : 'NT$ ' + fee.toLocaleString();
    }

    async function loadRates() {
      try {
        const res = await apiFetch('/api/shipping/rates');
        rates.value = res.data;
      } catch (err) {
        // 費率只用於顯示，取得失敗時不影響試算與下單
        rates.value = null;
      }
    }

    let quoteSeq = 0;
    async function refreshQuote() {
      const seq = ++quoteSeq;
      try {
        const res = await apiFetch('/api/shipping/quote', {
          method: 'POST',
          body: JSON.stringify({
            shippingMethod: form.value.shippingMethod,
            isRemote: form.value.isRemote,
            isUrgent: form.value.isUrgent
          })
        });
        if (seq === quoteSeq) quote.value = res.data;
      } catch (err) {
        if (seq === quoteSeq) quote.value = null;
        Notification.show(err?.data?.message || '運費試算失敗，請稍後再試', 'error');
      }
    }

    watch(
      function () { return [form.value.shippingMethod, form.value.isRemote, form.value.isUrgent]; },
      refreshQuote
    );

    function validate() {
      errors.value = {};
      if (!form.value.recipientName.trim()) errors.value.recipientName = '請輸入收件人姓名';
      if (!form.value.recipientEmail.trim()) {
        errors.value.recipientEmail = '請輸入 Email，訂單通知會寄到這裡';
      } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.value.recipientEmail)) {
        errors.value.recipientEmail = 'Email 格式不正確，請檢查 @ 後的網域';
      }
      if (!form.value.recipientAddress.trim()) {
        errors.value.recipientAddress = isStore.value ? '請輸入取貨門市名稱' : '請輸入收件地址';
      }
      return Object.keys(errors.value).length === 0;
    }

    async function submitOrder() {
      if (submitting.value) return;
      if (!validate()) {
        await nextTick();
        const firstInvalid = document.querySelector('#checkout-form [aria-invalid="true"]');
        if (firstInvalid) firstInvalid.focus();
        return;
      }
      submitting.value = true;
      try {
        const res = await apiFetch('/api/orders', {
          method: 'POST',
          body: JSON.stringify(form.value)
        });
        window.location.href = '/orders/' + res.data.id;
      } catch (err) {
        Notification.show(err?.data?.message || '訂單建立失敗，請稍後再試', 'error');
        submitting.value = false;
      }
    }

    onMounted(async function () {
      try {
        const res = await apiFetch('/api/cart');
        cartItems.value = res.data.items;
        if (cartItems.value.length === 0) {
          window.location.href = '/cart';
          return;
        }
      } catch (e) {
        window.location.href = '/cart';
        return;
      }
      const user = Auth.getUser();
      if (user?.name) form.value.recipientName = user.name;
      if (user?.email) form.value.recipientEmail = user.email;
      await Promise.all([loadRates(), refreshQuote()]);
      loading.value = false;
    });

    return {
      loading, submitting, summaryOpen, cartItems, form, errors, cartTotal, grandTotal, submitOrder,
      quote, isStore, shippingOptions, rates, formatFee
    };
  }
}).mount('#app');
