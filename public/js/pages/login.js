const { createApp, ref, nextTick } = Vue;

createApp({
  setup() {
    const tabs = [
      { id: 'login', label: '登入' },
      { id: 'register', label: '註冊' }
    ];
    const activeTab = ref('login');
    const submitting = ref(false);
    const loginForm = ref({ email: '', password: '' });
    const registerForm = ref({ name: '', email: '', password: '' });
    const errors = ref({});

    async function switchTab(id, moveFocus) {
      activeTab.value = id;
      errors.value = {};
      if (moveFocus) {
        await nextTick();
        document.getElementById('tab-' + id).focus();
      }
    }

    // Only follow same-site paths, never an absolute or protocol-relative URL
    function redirectTarget() {
      const target = new URLSearchParams(window.location.search).get('redirect') || '/';
      return target.startsWith('/') && !target.startsWith('//') ? target : '/';
    }

    async function focusFirstError(formId) {
      await nextTick();
      const el = document.querySelector('#' + formId + ' [aria-invalid="true"]');
      if (el) el.focus();
    }

    function validateLogin() {
      errors.value = {};
      if (!loginForm.value.email.trim()) errors.value.email = '請輸入 Email';
      if (!loginForm.value.password) errors.value.password = '請輸入密碼';
      return Object.keys(errors.value).length === 0;
    }

    function validateRegister() {
      errors.value = {};
      if (!registerForm.value.name.trim()) errors.value.name = '請輸入姓名';
      if (!registerForm.value.email.trim()) errors.value.email = '請輸入 Email';
      if (!registerForm.value.password) {
        errors.value.password = '請設定密碼';
      } else if (registerForm.value.password.length < 6) {
        errors.value.password = '密碼至少需要 6 個字元';
      }
      return Object.keys(errors.value).length === 0;
    }

    async function handleLogin() {
      if (submitting.value) return;
      if (!validateLogin()) return focusFirstError('panel-login');
      submitting.value = true;
      try {
        const res = await apiFetch('/api/auth/login', {
          method: 'POST',
          body: JSON.stringify(loginForm.value)
        });
        Auth.login(res.data.token, res.data.user);
        window.location.href = redirectTarget();
      } catch (err) {
        Notification.show(err?.data?.message || 'Email 或密碼不正確，請再試一次', 'error');
        submitting.value = false;
      }
    }

    async function handleRegister() {
      if (submitting.value) return;
      if (!validateRegister()) return focusFirstError('panel-register');
      submitting.value = true;
      try {
        const res = await apiFetch('/api/auth/register', {
          method: 'POST',
          body: JSON.stringify(registerForm.value)
        });
        Auth.login(res.data.token, res.data.user);
        window.location.href = redirectTarget();
      } catch (err) {
        Notification.show(err?.data?.message || '帳號建立失敗，請稍後再試', 'error');
        submitting.value = false;
      }
    }

    return {
      tabs, activeTab, submitting, loginForm, registerForm, errors,
      switchTab, handleLogin, handleRegister
    };
  }
}).mount('#app');
