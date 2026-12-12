const { createApp, ref, onMounted } = Vue;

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
    // confirm | detail | checking | success | failed
    const view = ref('confirm');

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
      const fromResultScreen = view.value === 'checking' || view.value === 'failed';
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
        if (fromResultScreen) view.value = 'failed';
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

    return { order, loading, paying, view, statusMap, formatDate, checkPayment };
  }
}).mount('#app');
