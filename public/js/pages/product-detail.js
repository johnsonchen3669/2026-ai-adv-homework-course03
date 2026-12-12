const { createApp, ref, onMounted } = Vue;

createApp({
  setup() {
    const productId = document.getElementById('app').dataset.productId;
    const product = ref(null);
    const related = ref([]);
    const loading = ref(true);
    const notFound = ref(false);
    const quantity = ref(1);
    const adding = ref(false);

    function decrease() {
      if (quantity.value > 1) quantity.value--;
    }

    function increase() {
      if (product.value && quantity.value < product.value.stock) quantity.value++;
    }

    async function addToCart() {
      if (!product.value || adding.value) return;
      adding.value = true;
      try {
        await apiFetch('/api/cart', {
          method: 'POST',
          body: JSON.stringify({ productId: product.value.id, quantity: quantity.value })
        });
        Notification.show('已加入購物車：' + product.value.name + ' × ' + quantity.value, 'success');
        bumpCartBadge(1);
      } catch (e) {
        Notification.show(e?.data?.message || '無法加入購物車，請稍後再試', 'error');
      } finally {
        adding.value = false;
      }
    }

    async function loadRelated() {
      try {
        const res = await apiFetch('/api/products?page=1&limit=8');
        related.value = res.data.products
          .filter(function (p) { return p.id !== productId && p.stock > 0; })
          .slice(0, 4);
      } catch (e) {
        related.value = [];
      }
    }

    onMounted(async function () {
      try {
        const res = await apiFetch('/api/products/' + productId);
        product.value = res.data;
        document.title = res.data.name + ' - 花漾生活';
      } catch (e) {
        notFound.value = true;
      } finally {
        loading.value = false;
      }
      loadRelated();
    });

    return { product, related, loading, notFound, quantity, adding, decrease, increase, addToCart };
  }
}).mount('#app');
