document.addEventListener('DOMContentLoaded', function () {
  const authNav = document.getElementById('auth-nav');
  const cartBadge = document.getElementById('cart-badge');
  const ordersLink = document.getElementById('orders-link');

  if (authNav) {
    if (Auth.isLoggedIn()) {
      const user = Auth.getUser();
      let html = '';
      if (Auth.isAdmin()) {
        html += '<a href="/admin/products">後台管理</a>';
      }
      html += '<button type="button" onclick="Auth.logout()" class="site-menu-cta">登出 ' + escapeHtml(user?.name || '') + '</button>';
      authNav.innerHTML = html;
    } else {
      authNav.innerHTML = '<a href="/login" class="site-menu-cta">登入</a>';
    }
  }

  // Close the narrow-layout menu after following one of its links
  const siteMenu = document.getElementById('site-menu');
  if (siteMenu) {
    siteMenu.addEventListener('click', function (e) {
      if (e.target.closest('a') && siteMenu.matches(':popover-open')) siteMenu.hidePopover();
    });
  }

  if (ordersLink) {
    ordersLink.style.display = Auth.isLoggedIn() ? '' : 'none';
  }

  if (cartBadge) {
    apiFetch('/api/cart').then(function (res) {
      if (res && res.data && res.data.items && res.data.items.length > 0) {
        cartBadge.textContent = res.data.items.length;
        cartBadge.style.display = 'flex';
      }
    }).catch(function () {});
  }
});

function escapeHtml(str) {
  return String(str).replace(/[&<>"']/g, function (c) {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
  });
}

// Called by page scripts after a successful add-to-cart
function bumpCartBadge(delta) {
  const badge = document.getElementById('cart-badge');
  if (!badge) return;
  badge.textContent = parseInt(badge.textContent || '0') + delta;
  badge.style.display = 'flex';
  badge.classList.remove('badge-bump');
  void badge.offsetWidth;
  badge.classList.add('badge-bump');
}
