const { createApp, ref, watch, onMounted } = Vue;

createApp({
  setup() {
    const orders = ref([]);
    const pagination = ref({ total: 0, page: 1, limit: 10, totalPages: 0 });
    const loading = ref(true);
    const statusFilter = ref('');

    const detailDialog = ref(null);
    const detailVisible = ref(false);
    const detailOrder = ref(null);
    const detailLoading = ref(false);

    const filters = [
      { value: '', label: '全部' },
      { value: 'pending', label: '待付款' },
      { value: 'paid', label: '已付款' },
      { value: 'failed', label: '付款失敗', short: '失敗' }
    ];

    const statusMap = {
      pending: { label: '待付款', cls: 'badge-pending' },
      paid: { label: '已付款', cls: 'badge-paid' },
      failed: { label: '付款失敗', cls: 'badge-failed' },
    };

    function formatDate(value) {
      return new Date(value).toLocaleDateString('zh-TW', { year: 'numeric', month: '2-digit', day: '2-digit' });
    }

    async function loadOrders(page) {
      page = page || 1;
      loading.value = true;
      try {
        var url = '/api/admin/orders?page=' + page + '&limit=10';
        if (statusFilter.value) url += '&status=' + statusFilter.value;
        const res = await apiFetch(url);
        orders.value = res.data.orders;
        pagination.value = res.data.pagination;
      } catch (e) {
        Notification.show('訂單載入失敗，請重新整理頁面', 'error');
      } finally {
        loading.value = false;
      }
    }

    watch(detailVisible, function (open) {
      const dialog = detailDialog.value;
      if (open && !dialog.open) dialog.showModal();
      if (!open && dialog.open) dialog.close();
    });

    async function viewDetail(id) {
      detailVisible.value = true;
      detailLoading.value = true;
      try {
        const res = await apiFetch('/api/admin/orders/' + id);
        detailOrder.value = res.data;
      } catch (e) {
        Notification.show('訂單詳情載入失敗', 'error');
        detailVisible.value = false;
      } finally {
        detailLoading.value = false;
      }
    }

    watch(statusFilter, function () {
      loadOrders(1);
    });

    onMounted(function () {
      loadOrders();
    });

    function shippingLabel(order) {
      if (!order) return '';
      const parts = [order.shipping_method === 'store' ? '超商取貨' : '宅配'];
      if (order.is_remote) parts.push('偏遠地區');
      if (order.is_urgent) parts.push('當日急件');
      return parts.join('・');
    }

    return {
      orders, pagination, loading, statusFilter, filters,
      detailDialog, detailVisible, detailOrder, detailLoading,
      statusMap, formatDate, loadOrders, viewDetail, shippingLabel };
  }
}).mount('#app');
