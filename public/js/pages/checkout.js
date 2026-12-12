const { createApp, ref, computed, onMounted, nextTick } = Vue;

createApp({
  setup() {
    if (!Auth.requireAuth()) return {};

    const loading = ref(true);
    const submitting = ref(false);
    const summaryOpen = ref(false);
    const cartItems = ref([]);
    const form = ref({ recipientName: '', recipientEmail: '', recipientAddress: '' });
    const errors = ref({});

    const cartTotal = computed(function () {
      return cartItems.value.reduce(function (sum, item) {
        return sum + item.product.price * item.quantity;
      }, 0);
    });

    const shipping = computed(function () {
      return cartTotal.value >= 500 ? 0 : 150;
    });

    const grandTotal = computed(function () {
      return cartTotal.value + shipping.value;
    });

    function validate() {
      errors.value = {};
      if (!form.value.recipientName.trim()) errors.value.recipientName = '請輸入收件人姓名';
      if (!form.value.recipientEmail.trim()) {
        errors.value.recipientEmail = '請輸入 Email，訂單通知會寄到這裡';
      } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.value.recipientEmail)) {
        errors.value.recipientEmail = 'Email 格式不正確，請檢查 @ 後的網域';
      }
      if (!form.value.recipientAddress.trim()) errors.value.recipientAddress = '請輸入收件地址';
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
      loading.value = false;
    });

    return { loading, submitting, summaryOpen, cartItems, form, errors, cartTotal, shipping, grandTotal, submitOrder };
  }
}).mount('#app');
