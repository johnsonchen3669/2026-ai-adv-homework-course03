const { createApp, ref, watch, onMounted } = Vue;

createApp({
  setup() {
    const products = ref([]);
    const pagination = ref({ total: 0, page: 1, limit: 10, totalPages: 0 });
    const loading = ref(true);

    const productDialog = ref(null);
    const deleteDialog = ref(null);
    const modalVisible = ref(false);
    const editingProduct = ref(null);
    const saving = ref(false);
    const form = ref({ name: '', description: '', price: 0, stock: 0, image_url: '' });
    const pendingDelete = ref(null);

    watch(modalVisible, function (open) {
      const dialog = productDialog.value;
      if (open && !dialog.open) dialog.showModal();
      if (!open && dialog.open) dialog.close();
    });

    async function loadProducts(page) {
      page = page || 1;
      loading.value = true;
      try {
        const res = await apiFetch('/api/admin/products?page=' + page + '&limit=10');
        products.value = res.data.products;
        pagination.value = res.data.pagination;
      } catch (e) {
        Notification.show('商品載入失敗，請重新整理頁面', 'error');
      } finally {
        loading.value = false;
      }
    }

    function openCreate() {
      editingProduct.value = null;
      form.value = { name: '', description: '', price: 0, stock: 0, image_url: '' };
      modalVisible.value = true;
    }

    function openEdit(product) {
      editingProduct.value = product;
      form.value = {
        name: product.name,
        description: product.description,
        price: product.price,
        stock: product.stock,
        image_url: product.image_url,
      };
      modalVisible.value = true;
    }

    async function handleSave() {
      if (!form.value.name.trim() || form.value.price <= 0) {
        Notification.show('請填寫商品名稱，價格需大於 0', 'warning');
        return;
      }
      saving.value = true;
      try {
        if (editingProduct.value) {
          await apiFetch('/api/admin/products/' + editingProduct.value.id, {
            method: 'PUT',
            body: JSON.stringify(form.value)
          });
          Notification.show('已更新：' + form.value.name, 'success');
        } else {
          await apiFetch('/api/admin/products', {
            method: 'POST',
            body: JSON.stringify(form.value)
          });
          Notification.show('已新增：' + form.value.name, 'success');
        }
        modalVisible.value = false;
        await loadProducts(pagination.value.page);
      } catch (e) {
        Notification.show(e?.data?.message || '儲存失敗，請稍後再試', 'error');
      } finally {
        saving.value = false;
      }
    }

    function confirmDeleteFn(product) {
      pendingDelete.value = product;
      deleteDialog.value.showModal();
    }

    async function onDeleteClose() {
      const dialog = deleteDialog.value;
      const choice = dialog.returnValue;
      dialog.returnValue = '';
      const product = pendingDelete.value;
      if (choice !== 'delete' || !product) return;
      try {
        await apiFetch('/api/admin/products/' + product.id, { method: 'DELETE' });
        Notification.show('已刪除：' + product.name, 'success');
        await loadProducts(pagination.value.page);
      } catch (e) {
        Notification.show(e?.data?.message || '刪除失敗，請稍後再試', 'error');
      }
    }

    onMounted(function () {
      loadProducts();
    });

    return {
      products, pagination, loading,
      productDialog, deleteDialog, modalVisible, editingProduct, saving, form, pendingDelete,
      loadProducts, openCreate, openEdit, handleSave,
      confirmDeleteFn, onDeleteClose
    };
  }
}).mount('#app');
