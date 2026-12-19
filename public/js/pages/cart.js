const { createApp, ref, computed, onMounted } = Vue;

createApp({
  setup() {
    const items = ref([]);
    const loading = ref(true);
    const confirmDialog = ref(null);
    const pendingDelete = ref(null);

    const total = computed(function () {
      return items.value.reduce(function (sum, item) {
        return sum + item.product.price * item.quantity;
      }, 0);
    });

    // 與後端 Shipping 模組的 FREE_SHIPPING_THRESHOLD 一致；實際運費於結帳頁由 API 試算
    const freeShippingThreshold = 1500;

    async function loadCart() {
      loading.value = true;
      try {
        const res = await apiFetch('/api/cart');
        items.value = res.data.items.map(function (i) {
          i._busy = false;
          return i;
        });
      } catch (e) {
        Notification.show('購物車載入失敗，請重新整理頁面', 'error');
      } finally {
        loading.value = false;
      }
    }

    async function updateQuantity(item, qty) {
      if (qty < 1 || item._busy) return;
      item._busy = true;
      try {
        await apiFetch('/api/cart/' + item.id, {
          method: 'PATCH',
          body: JSON.stringify({ quantity: qty })
        });
        item.quantity = qty;
      } catch (e) {
        Notification.show(e?.data?.message || '數量更新失敗，請稍後再試', 'error');
      } finally {
        item._busy = false;
      }
    }

    function confirmDelete(item) {
      pendingDelete.value = item;
      confirmDialog.value.showModal();
    }

    async function onDialogClose() {
      const dialog = confirmDialog.value;
      const choice = dialog.returnValue;
      dialog.returnValue = '';
      const item = pendingDelete.value;
      if (choice !== 'remove' || !item) return;
      try {
        await apiFetch('/api/cart/' + item.id, { method: 'DELETE' });
        items.value = items.value.filter(function (i) { return i.id !== item.id; });
        Notification.show('已移除：' + item.product.name, 'success');
        const badge = document.getElementById('cart-badge');
        if (badge) {
          badge.textContent = items.value.length;
          badge.style.display = items.value.length ? 'flex' : 'none';
        }
      } catch (e) {
        Notification.show('移除失敗，請稍後再試', 'error');
      }
    }

    function goCheckout() {
      if (!Auth.isLoggedIn()) {
        window.location.href = '/login?redirect=/checkout';
        return;
      }
      window.location.href = '/checkout';
    }

    onMounted(function () {
      loadCart();
    });

    return {
      items, loading, total, freeShippingThreshold, confirmDialog, pendingDelete,
      updateQuantity, confirmDelete, onDialogClose, goCheckout
    };
  }
}).mount('#app');
