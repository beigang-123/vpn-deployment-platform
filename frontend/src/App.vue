<template>
  <el-config-provider :locale="locale">
    <div v-if="authStore.isAuthenticated" class="shell">
      <aside class="sidebar">
        <div class="brand">VPN 部署</div>
        <nav class="nav">
          <router-link
            to="/"
            class="nav-item"
            :class="{ active: route.path === '/' || route.path.startsWith('/nodes') }"
          >
            节点
          </router-link>
          <router-link to="/deploy" class="nav-item" :class="{ active: route.path === '/deploy' }">
            新建部署
          </router-link>
          <router-link to="/history" class="nav-item" :class="{ active: route.path === '/history' }">
            历史
          </router-link>
        </nav>
        <div class="sidebar-user">
          <span class="user-email">{{ authStore.currentUser?.email || '用户' }}</span>
          <button type="button" class="logout" @click="handleLogout">退出</button>
        </div>
      </aside>
      <main class="main">
        <router-view :key="route.fullPath" />
      </main>
    </div>
    <router-view v-else />
  </el-config-provider>
</template>

<script setup lang="ts">
import { provide, onMounted } from 'vue';
import { useRoute } from 'vue-router';
import { ElMessageBox } from 'element-plus';
import pinia from './stores';
import { useAuthStore } from './stores/auth';
import zhCn from 'element-plus/dist/locale/zh-cn.mjs';

const locale = zhCn;
const route = useRoute();
const authStore = useAuthStore();

provide('pinia', pinia);

onMounted(() => {
  if (authStore.token && !authStore.user) {
    authStore.loadUserFromStorage();
  }
});

const handleLogout = async () => {
  try {
    await ElMessageBox.confirm('确定要退出登录吗？', '提示', {
      confirmButtonText: '确定',
      cancelButtonText: '取消',
      type: 'warning',
    });

    await authStore.logout();
  } catch (error) {
    // User cancelled
  }
};
</script>

<style>
:root {
  --el-color-primary: #2f6fed;
  --el-color-primary-light-3: #6c97f2;
  --el-color-primary-light-5: #97b7f6;
  --el-color-primary-light-7: #c3d6fa;
  --el-color-primary-light-8: #d6e4fc;
  --el-color-primary-light-9: #eaf1fe;
  --el-color-primary-dark-2: #2659be;
}

* {
  margin: 0;
  padding: 0;
  box-sizing: border-box;
}

body {
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto,
    'Helvetica Neue', Arial, sans-serif;
  -webkit-font-smoothing: antialiased;
  -moz-osx-font-smoothing: grayscale;
  font-size: 15px;
  color: #1d1d1f;
  background: #eef0f3;
}

#app {
  min-height: 100vh;
}

.shell {
  min-height: 100vh;
  display: flex;
  background: #eef0f3;
}

.sidebar {
  width: 232px;
  flex-shrink: 0;
  min-height: 100vh;
  background: #1a1d23;
  color: #c8cdd6;
  display: flex;
  flex-direction: column;
  position: sticky;
  top: 0;
  height: 100vh;
}

.brand {
  padding: 20px 16px 12px;
  font-size: 16px;
  font-weight: 600;
  color: #ffffff;
}

.nav {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 8px;
}

.nav-item {
  display: flex;
  align-items: center;
  padding: 10px 12px;
  border-radius: 8px;
  color: #c8cdd6;
  text-decoration: none;
  font-size: 14px;
  font-weight: 500;
}

.nav-item.active {
  color: #ffffff;
  background: rgba(255, 255, 255, 0.08);
  box-shadow: inset 3px 0 0 #2f6fed;
}

.sidebar-user {
  margin-top: auto;
  padding: 16px;
  display: flex;
  flex-direction: column;
  gap: 8px;
  border-top: 1px solid rgba(255, 255, 255, 0.08);
}

.user-email {
  font-size: 13px;
  color: #c8cdd6;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.logout {
  align-self: flex-start;
  border: 0;
  background: transparent;
  color: #ffffff;
  font-size: 13px;
  cursor: pointer;
  padding: 0;
}

.main {
  flex: 1;
  min-width: 0;
  background: #eef0f3;
}

.el-button--primary {
  background-color: #2f6fed;
  border-color: #2f6fed;
}

.el-button--primary:hover {
  background-color: #2659be;
  border-color: #2659be;
}

@media (max-width: 767px) {
  .shell {
    flex-direction: column;
  }

  .sidebar {
    width: 100%;
    height: auto;
    min-height: 0;
    position: sticky;
    flex-direction: row;
    align-items: center;
    flex-wrap: nowrap;
    gap: 8px;
    padding: 8px;
    overflow-x: auto;
  }

  .brand {
    padding: 0 8px;
    flex-shrink: 0;
    font-size: 14px;
  }

  .nav {
    flex-direction: row;
    flex-shrink: 0;
    padding: 0;
    gap: 4px;
  }

  .nav-item {
    white-space: nowrap;
    padding: 8px;
    font-size: 13px;
  }

  .logout {
    white-space: nowrap;
  }

  .sidebar-user {
    margin-top: 0;
    margin-left: auto;
    flex-direction: row;
    align-items: center;
    border-top: 0;
    padding: 0 8px;
    min-width: 0;
  }
}
</style>
