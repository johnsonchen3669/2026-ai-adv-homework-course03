const Notification = {
  _timeout: null,

  show(message, type = 'info') {
    const el = document.getElementById('notification-toast');
    if (!el) return;

    const colors = {
      success: 'bg-moss text-surface',
      error: 'bg-danger text-surface',
      warning: 'bg-terracotta text-surface',
      info: 'bg-ink text-surface'
    };

    el.className = 'fixed left-4 right-4 top-20 z-[100] rounded-lg px-5 py-3 text-sm shadow-lg transition-opacity duration-150 sm:left-auto sm:max-w-sm fade-in ' + (colors[type] || colors.info);
    el.textContent = message;
    el.style.display = 'block';
    el.style.opacity = '1';

    if (this._timeout) clearTimeout(this._timeout);
    this._timeout = setTimeout(() => {
      el.style.opacity = '0';
      setTimeout(() => { el.style.display = 'none'; }, 150);
    }, 3000);
  }
};
