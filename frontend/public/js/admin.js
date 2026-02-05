// ========== 管理页面按钮事件处理 ==========

// 退出登录
const adminLogoutBtn = document.getElementById('admin-logout');
if (adminLogoutBtn) {
    adminLogoutBtn.addEventListener('click', function() {
        console.log('退出登录');
        window.location.href = 'login.html';
    });
}

// 菜单开关
const menuToggleBtn = document.getElementById('menu-toggle');
if (menuToggleBtn) {
    menuToggleBtn.addEventListener('click', function() {
        document.querySelector('.sidebar')?.classList.toggle('open');
    });
}

// 刷新数据
const refreshStatsBtn = document.getElementById('refresh-stats');
if (refreshStatsBtn) {
    refreshStatsBtn.addEventListener('click', function() {
        console.log('刷新数据');
        location.reload();
    });
}

// 筛选
const filterOrdersBtn = document.getElementById('filter-orders');
if (filterOrdersBtn) {
    filterOrdersBtn.addEventListener('click', function() {
        console.log('筛选订单');
    });
}

// 重置
const resetFilterBtn = document.getElementById('reset-filter');
if (resetFilterBtn) {
    resetFilterBtn.addEventListener('click', function() {
        console.log('重置筛选');
        location.reload();
    });
}

// 清理过期
const cleanupExpiredBtn = document.getElementById('cleanup-expired');
if (cleanupExpiredBtn) {
    cleanupExpiredBtn.addEventListener('click', function() {
        if (confirm('确定要清理过期订单吗？')) {
            console.log('清理过期订单');
        }
    });
}

// 添加收款码
const addQrCodeBtn = document.getElementById('add-qr-code');
if (addQrCodeBtn) {
    addQrCodeBtn.addEventListener('click', function() {
        console.log('添加收款码');
    });
}

// 搜索用户
const searchUsersBtn = document.getElementById('search-users');
if (searchUsersBtn) {
    searchUsersBtn.addEventListener('click', function() {
        console.log('搜索用户');
    });
}

// 保存设置
const saveSettingsBtn = document.getElementById('save-settings');
if (saveSettingsBtn) {
    saveSettingsBtn.addEventListener('click', function() {
        console.log('保存设置');
        alert('设置已保存');
    });
}

// 重置设置
const resetSettingsBtn = document.getElementById('reset-settings');
if (resetSettingsBtn) {
    resetSettingsBtn.addEventListener('click', function() {
        if (confirm('确定要重置所有设置吗？')) {
            console.log('重置设置');
            location.reload();
        }
    });
}

// 确认订单
const confirmOrderBtn = document.getElementById('confirm-order');
if (confirmOrderBtn) {
    confirmOrderBtn.addEventListener('click', function() {
        console.log('确认订单');
        alert('订单已确认');
    });
}

// 拒绝订单
const rejectOrderBtn = document.getElementById('reject-order');
if (rejectOrderBtn) {
    rejectOrderBtn.addEventListener('click', function() {
        console.log('拒绝订单');
        alert('订单已拒绝');
    });
}

// 关闭订单弹窗
const closeOrderModalBtn = document.getElementById('close-order-modal');
if (closeOrderModalBtn) {
    closeOrderModalBtn.addEventListener('click', function() {
        document.getElementById('order-detail-modal')?.classList.remove('show');
    });
}

// 保存收款码
const saveQrCodeBtn = document.getElementById('save-qr-code');
if (saveQrCodeBtn) {
    saveQrCodeBtn.addEventListener('click', function() {
        console.log('保存收款码');
        alert('收款码已保存');
    });
}

// 取消收款码
const cancelQrCodeBtn = document.getElementById('cancel-qr-code');
if (cancelQrCodeBtn) {
    cancelQrCodeBtn.addEventListener('click', function() {
        document.getElementById('qr-code-modal')?.classList.remove('show');
    });
}

// ========== 管理页面按钮事件处理完成 ==========
