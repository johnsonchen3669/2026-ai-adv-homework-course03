const { createApp, ref, computed, onMounted } = Vue;

createApp({
  setup() {
    if (!Auth.requireAuth()) return {};

    const el = document.getElementById('app');
    const orderId = el.dataset.orderId;
    // ECPay's ClientBackURL lands here with ?payment=pending
    const returnedFromPayment = el.dataset.paymentResult === 'pending';

    const order = ref(null);
    const loading = ref(true);
    const paying = ref(false);
    // confirm | detail | checking | success | failed | unknown
    const view = ref('confirm');

    const resultTitle = {
      checking: '確認付款結果中',
      success: '付款完成',
      failed: '付款未完成',
      unknown: '暫時無法確認付款結果'
    };

    const statusMap = {
      pending: { label: '待付款', cls: 'badge-pending' },
      paid: { label: '已付款', cls: 'badge-paid' },
      failed: { label: '付款失敗', cls: 'badge-failed' },
    };

    function formatDate(value) {
      return new Date(value).toLocaleDateString('zh-TW', { year: 'numeric', month: '2-digit', day: '2-digit' });
    }

    function viewFor(status) {
      if (status === 'pending') return 'confirm';
      return 'detail';
    }

    async function checkPayment() {
      if (!order.value || paying.value) return;
      paying.value = true;
      const fromResultScreen = ['checking', 'failed', 'unknown'].includes(view.value);
      try {
        const res = await apiFetch('/api/orders/' + order.value.id + '/check-payment', {
          method: 'POST'
        });
        order.value = { ...order.value, ...res.data };
        if (res.data.status === 'paid') {
          view.value = 'success';
        } else if (fromResultScreen) {
          view.value = 'failed';
        } else {
          Notification.show('綠界尚未收到這筆付款。完成付款後再查詢一次。', 'info');
        }
      } catch (e) {
        // A failed query says nothing about the payment itself
        if (fromResultScreen) view.value = 'unknown';
        Notification.show(e?.data?.message || '暫時無法查詢付款狀態，請稍後再試', 'error');
      } finally {
        paying.value = false;
      }
    }

    onMounted(async function () {
      try {
        const res = await apiFetch('/api/orders/' + orderId);
        order.value = res.data;
      } catch (e) {
        order.value = null;
        loading.value = false;
        return;
      }

      if (returnedFromPayment && order.value.status === 'pending') {
        view.value = 'checking';
        loading.value = false;
        // Drop ?payment=pending so a reload doesn't repeat the automatic check
        history.replaceState(null, '', window.location.pathname);
        await checkPayment();
        return;
      }

      view.value = returnedFromPayment && order.value.status === 'paid' ? 'success' : viewFor(order.value.status);
      loading.value = false;
    });

    const surchargeLabels = computed(function () {
      if (!order.value) return [];
      const labels = [];
      if (order.value.is_remote) labels.push('偏遠地區');
      if (order.value.is_urgent) labels.push('當日急件');
      return labels;
    });

    const shippingSummary = computed(function () {
      if (!order.value) return '';
      const method = order.value.shipping_method === 'store' ? '超商取貨' : '宅配';
      return [method].concat(surchargeLabels.value).join('・');
    });

    return { order, loading, paying, view, resultTitle, statusMap, formatDate, checkPayment, surchargeLabels, shippingSummary };
  }
}).mount('#app');
