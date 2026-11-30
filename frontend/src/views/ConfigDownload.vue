<template>
  <div class="config-download">
    <el-container>
      <el-main>
        <div class="config-container">
          <div class="header">
            <h1>VPN 配置</h1>
            <p>下载配置或扫描二维码以连接您的 VPN</p>
          </div>

          <el-alert
            v-if="loading"
            title="加载中..."
            type="info"
            :closable="false"
            show-icon
          />

          <el-alert
            v-else-if="!config"
            title="未找到配置"
            type="warning"
            :closable="false"
            show-icon
          >
            <template #default>
              请先完成部署流程。
              <el-button type="primary" link @click="goToDeploy">前往部署</el-button>
            </template>
          </el-alert>

          <div v-else class="config-content">
            <!-- 分享链接（最重要！） -->
            <div class="share-link-section">
              <div class="share-link-header">
                <el-icon class="header-icon" color="#67c23a"><Share /></el-icon>
                <span class="header-title">V2Ray 订阅链接</span>
                <el-tag type="success" size="small" effect="plain">推荐</el-tag>
              </div>

              <div class="share-link-content">
                <div class="link-input-wrapper">
                  <el-input
                    :model-value="config.shareLink"
                    readonly
                    size="large"
                    class="share-link-input"
                  >
                    <template #append>
                      <el-button type="primary" @click="copyShareLink" size="large">
                        <el-icon style="margin-right: 4px;"><DocumentCopy /></el-icon>
                        复制
                      </el-button>
                    </template>
                  </el-input>
                </div>

                <div class="supported-clients">
                  <span class="clients-label">支持客户端：</span>
                  <div class="clients-list">
                    <el-tag size="small" effect="plain">v2rayN</el-tag>
                    <el-tag size="small" effect="plain">V2RayNG</el-tag>
                    <el-tag size="small" effect="plain">Shadowrocket</el-tag>
                    <el-tag size="small" effect="plain">Qv2ray</el-tag>
                  </div>
                </div>
              </div>
            </div>

            <!-- Clash 订阅链接 -->
            <div class="share-link-section" style="background: linear-gradient(135deg, #fff7e6 0%, #fff1b8 100%); border-color: #ffd591;">
              <div class="share-link-header">
                <el-icon class="header-icon" color="#faad14"><Connection /></el-icon>
                <span class="header-title">Clash 订阅链接</span>
                <el-tag type="warning" size="small" effect="plain">一键导入</el-tag>
              </div>

              <div class="share-link-content">
                <div class="link-input-wrapper">
                  <el-input
                    :model-value="clashSubscribeUrl"
                    readonly
                    size="large"
                    class="share-link-input"
                  >
                    <template #append>
                      <el-button type="warning" @click="copyClashLink" size="large">
                        <el-icon style="margin-right: 4px;"><DocumentCopy /></el-icon>
                        复制
                      </el-button>
                    </template>
                  </el-input>
                </div>

                <div class="supported-clients">
                  <span class="clients-label">支持客户端：</span>
                  <div class="clients-list">
                    <el-tag size="small" effect="plain">Clash</el-tag>
                    <el-tag size="small" effect="plain">Clash Verge</el-tag>
                    <el-tag size="small" effect="plain">ClashX</el-tag>
                    <el-tag size="small" effect="plain">Clash for Android</el-tag>
                  </div>
                </div>

                <el-alert
                  type="info"
                  :closable="false"
                  style="margin-top: 12px;"
                  show-icon
                >
                  <template #default>
                    <div style="font-size: 13px;">
                      Clash 不能扫 VLESS 链接。请扫下方 <strong>Clash 二维码</strong>，或复制此订阅链接后在 Clash 里选择「从 URL 导入」。
                    </div>
                  </template>
                </el-alert>
              </div>
            </div>

            <div class="qr-grid">
              <div class="qr-card">
                <h4>V2Ray / VLESS</h4>
                <canvas ref="shareQrCanvas" class="qr-canvas"></canvas>
                <p>v2rayNG、Shadowrocket 扫这个</p>
              </div>
              <div class="qr-card clash">
                <h4>Clash</h4>
                <canvas ref="clashQrCanvas" class="qr-canvas"></canvas>
                <p>Clash Meta / Clash for Android 扫这个</p>
                <p class="qr-hint">手机需和电脑同一 Wi-Fi</p>
              </div>
            </div>

            <!-- Connection Info Section -->
            <div class="info-section">
              <div class="info-card">
                <h3>连接信息</h3>
                <el-descriptions :column="1" border>
                  <el-descriptions-item label="服务器地址">
                    <el-tag type="danger" size="large">{{ config.address }}</el-tag>
                  </el-descriptions-item>
                  <el-descriptions-item label="端口">
                    <el-tag type="success" size="large">{{ config.port }}</el-tag>
                  </el-descriptions-item>
                  <el-descriptions-item label="UUID">
                    <el-tag type="warning" size="large">{{ config.uuid }}</el-tag>
                  </el-descriptions-item>
                  <el-descriptions-item label="协议">
                    <el-tag type="info" size="large">{{ config.protocol?.toUpperCase() }}</el-tag>
                  </el-descriptions-item>
                </el-descriptions>
              </div>
            </div>

            <!-- Download Section -->
            <div class="download-section">
              <div class="download-card">
                <h3>下载配置文件</h3>
                <div class="download-buttons">
                  <el-button type="primary" size="large" @click="downloadJson">
                    <el-icon><Document /></el-icon>
                    下载 V2Ray 配置
                  </el-button>
                  <el-button type="warning" size="large" @click="downloadClash" :loading="downloadingClash">
                    <el-icon><Connection /></el-icon>
                    下载 Clash 配置
                  </el-button>
                </div>
              </div>
            </div>

            <!-- Actions -->
            <div class="actions">
              <el-button size="large" type="warning" @click="diagnoseConnection" :loading="diagnosing">
                <el-icon><Search /></el-icon>
                诊断连接
              </el-button>
              <el-button size="large" type="success" @click="openFirewallPort" :loading="openingPort">
                <el-icon><Unlock /></el-icon>
                开放端口
              </el-button>
              <el-button size="large" type="danger" @click="uninstallAndRedeploy" :loading="uninstalling">
                <el-icon><Delete /></el-icon>
                清理并重新安装
              </el-button>
              <el-button size="large" @click="goToDeploy">
                返回部署
              </el-button>
            </div>

            <!-- 诊断结果 -->
            <el-dialog v-model="showDiagnosis" title="连接诊断结果" width="600px">
              <!-- 加载状态 -->
              <div v-if="diagnosing" class="diagnosis-loading">
                <el-icon class="is-loading" :size="40">
                  <Loading />
                </el-icon>
                <p>正在诊断连接，请稍候...</p>
              </div>

              <!-- 诊断结果 -->
              <div v-else-if="diagnosisResult" class="diagnosis-result">
                <el-descriptions :column="1" border>
                  <el-descriptions-item label="SSH连接">
                    <el-tag :type="diagnosisResult.sshConnected ? 'success' : 'danger'">
                      {{ diagnosisResult.sshConnected ? '✓ 正常' : '✗ 失败' }}
                    </el-tag>
                  </el-descriptions-item>
                  <el-descriptions-item label="V2Ray服务状态">
                    <el-tag :type="diagnosisResult.serviceRunning ? 'success' : 'danger'">
                      {{ diagnosisResult.serviceRunning ? '✓ 运行中' : '✗ 未运行' }}
                    </el-tag>
                  </el-descriptions-item>
                  <el-descriptions-item label="进程监听">
                    <el-tag :type="diagnosisResult.listeningLocally ? 'success' : 'danger'">
                      {{ diagnosisResult.listeningLocally ? '✓ 已监听' : '✗ 未监听' }}
                    </el-tag>
                  </el-descriptions-item>
                  <el-descriptions-item label="外网可达">
                    <el-tag :type="diagnosisResult.portAccessible ? 'success' : 'danger'">
                      {{ diagnosisResult.portAccessible ? '✓ 可访问' : '✗ 不可访问' }}
                    </el-tag>
                  </el-descriptions-item>
                  <el-descriptions-item label="端口">
                    {{ diagnosisResult.port || config.port || '未知' }}
                  </el-descriptions-item>
                  <el-descriptions-item label="延迟" v-if="diagnosisResult.latency !== undefined">
                    {{ diagnosisResult.latency >= 0 ? diagnosisResult.latency + ' ms' : '超时' }}
                  </el-descriptions-item>
                </el-descriptions>

                <el-alert
                  v-if="diagnosisResult.error"
                  :title="diagnosisResult.error"
                  type="error"
                  :closable="false"
                  style="margin-top: 16px;"
                />

                <div v-if="diagnosisResult && !diagnosisResult.serviceRunning" style="margin-top: 16px;">
                  <el-alert
                    title="V2Ray服务未运行"
                    type="warning"
                    :closable="false"
                    style="margin-bottom: 12px;"
                  >
                    请登录服务器执行以下命令启动服务：
                    <pre style="margin-top: 8px; padding: 8px; background: #f5f5f7; border-radius: 4px;">systemctl start v2ray
systemctl status v2ray</pre>
                  </el-alert>
                </div>

                <div v-if="diagnosisResult && !diagnosisResult.portAccessible" style="margin-top: 16px;">
                  <el-alert
                    title="外网无法访问该端口"
                    type="warning"
                    :closable="false"
                  >
                    <p>进程在服务器上监听不代表外网能连上。请在云服务商安全组放行 TCP {{ diagnosisResult.port || config?.port }}。</p>
                    <ul style="margin: 8px 0; padding-left: 20px;">
                      <li>阿里云：ECS → 安全组 → 入方向 → 添加 TCP {{ diagnosisResult.port || config?.port }}</li>
                      <li>腾讯云：轻量/CVM → 防火墙 → 放行 TCP {{ diagnosisResult.port || config?.port }}</li>
                    </ul>
                    <p>系统防火墙可执行：</p>
                    <pre style="margin-top: 8px; padding: 8px; background: #f5f5f7; border-radius: 4px;">iptables -I INPUT -p tcp --dport {{ diagnosisResult.port || config?.port }} -j ACCEPT
ufw allow {{ diagnosisResult.port || config?.port }}/tcp</pre>
                  </el-alert>
                </div>
              </div>
            </el-dialog>
          </div>
        </div>
      </el-main>
    </el-container>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted, watch, nextTick, computed } from 'vue';
import { useRouter, useRoute } from 'vue-router';
import { ElMessage, ElMessageBox } from 'element-plus';
import { deployApi } from '@/services/api';
import { useDeployStore } from '@/stores/deploy';
import {
  Share,
  DocumentCopy,
  Search,
  Unlock,
  Document,
  Connection,
  Loading,
  Delete,
} from '@element-plus/icons-vue';
import * as QRCode from 'qrcode';

const router = useRouter();
const route = useRoute();
const deployStore = useDeployStore();

const config = ref<any>(null);
const loading = ref(true);
const serverIp = ref('');
const deploymentId = ref('');
const shareQrCanvas = ref<HTMLCanvasElement | null>(null);
const clashQrCanvas = ref<HTMLCanvasElement | null>(null);
const lanIp = ref<string | null>(null);

const clashSubscribeUrl = computed(() => {
  if (!deploymentId.value) return '';

  const raw = import.meta.env.VITE_API_URL || `${window.location.origin}/api`;
  let apiUrl: URL;
  try {
    apiUrl = new URL(raw.startsWith('http') ? raw : `${window.location.origin}${raw}`);
  } catch {
    apiUrl = new URL('http://localhost:3001/api');
  }

  const host = window.location.hostname;
  if ((apiUrl.hostname === 'localhost' || apiUrl.hostname === '127.0.0.1') && lanIp.value) {
    apiUrl.hostname = lanIp.value;
  } else if (host !== 'localhost' && host !== '127.0.0.1') {
    apiUrl.hostname = host;
  }

  return `${apiUrl.origin}/api/deploy/clash/${deploymentId.value}`;
});

onMounted(async () => {
  try {
    lanIp.value = await deployApi.getLanIp();
  } catch {
    lanIp.value = null;
  }
  await resolveAndLoadConfig();
});

watch(
  () => route.params.id,
  async (id, prevId) => {
    if (id && id !== prevId) {
      await resolveAndLoadConfig();
    }
  },
);

const resolveAndLoadConfig = async () => {
  const paramId = route.params.id;
  const id = (typeof paramId === 'string' ? paramId : '') || deployStore.deploymentId || '';

  if (deployStore.config && !config.value) {
    config.value = deployStore.config;
  }

  if (id) {
    deploymentId.value = id;
    await loadConfig(id);
    return;
  }

  loading.value = false;
};

const loadConfig = async (id: string) => {
  loading.value = true;
  try {
    const deployment = await deployApi.getDeployment(id);

    if (deployment?.configJson) {
      config.value = deployment.configJson;
      serverIp.value = deployment.serverIp;
      deployStore.setConfig(deployment.configJson);
      deployStore.setDeploymentId(id);
    } else if (deployStore.config) {
      config.value = deployStore.config;
    } else {
      ElMessage.error('配置不存在');
    }
  } catch (error) {
    console.error('Failed to load config:', error);
    if (deployStore.config) {
      config.value = deployStore.config;
    } else {
      ElMessage.error('加载配置失败');
    }
  } finally {
    loading.value = false;
  }
};

const qrOptions = {
  width: 220,
  margin: 2,
  color: {
    dark: '#000000',
    light: '#FFFFFF',
  },
};

const drawQr = async (canvas: HTMLCanvasElement | null, payload: string) => {
  if (!canvas || !payload) {
    return;
  }
  try {
    await QRCode.toCanvas(canvas, payload, qrOptions);
  } catch (error) {
    console.error('Failed to generate QR code', error);
  }
};

const generateQRCodes = async () => {
  await nextTick();
  await drawQr(shareQrCanvas.value, config.value?.shareLink || '');
  await drawQr(clashQrCanvas.value, clashSubscribeUrl.value);
};

watch([config, shareQrCanvas, clashQrCanvas, clashSubscribeUrl], async () => {
  if (config.value?.shareLink) {
    await generateQRCodes();
  }
});

const copyShareLink = () => {
  if (!config.value) return;

  navigator.clipboard
    .writeText(config.value.shareLink)
    .then(() => {
      ElMessage.success('V2Ray 订阅链接已复制');
    })
    .catch(() => {
      ElMessage.error('复制失败');
    });
};

const copyClashLink = () => {
  if (!clashSubscribeUrl.value) return;

  navigator.clipboard
    .writeText(clashSubscribeUrl.value)
    .then(() => {
      ElMessage.success('Clash 订阅链接已复制');
    })
    .catch(() => {
      ElMessage.error('复制失败');
    });
};

const downloadJson = () => {
  if (!config.value) return;

  const json = JSON.stringify(config.value.clientConfig, null, 2);
  const blob = new Blob([json], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `vpn-config-${config.value.address}.json`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);

  ElMessage.success('配置已下载');
};

// 下载 Clash 配置
const downloadingClash = ref(false);

const downloadClash = async () => {
  if (!deploymentId.value) return;

  downloadingClash.value = true;

  try {
    const clashConfig = await deployApi.downloadClashConfig(deploymentId.value);

    const blob = new Blob([clashConfig], { type: 'text/yaml' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `clash-${config.value.address}.yaml`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    ElMessage.success('Clash 配置已下载');
  } catch (error: any) {
    console.error('Download Clash config error:', error);
    ElMessage.error(`下载 Clash 配置失败: ${error.message || '未知错误'}`);
  } finally {
    downloadingClash.value = false;
  }
};

const goToDeploy = () => {
  router.push('/deploy');
};

const uninstalling = ref(false);

const uninstallAndRedeploy = async () => {
  if (!deploymentId.value) return;

  try {
    await ElMessageBox.confirm(
      '将停止服务并删除服务器上已下载的 Xray/V2Ray 文件，然后回到部署页重新安装。',
      '清理并重新安装',
      {
        confirmButtonText: '清理',
        cancelButtonText: '取消',
        type: 'warning',
      },
    );
  } catch {
    return;
  }

  uninstalling.value = true;
  try {
    const result = await deployApi.uninstall(deploymentId.value);
    if (!result.success) {
      ElMessage.error(result.message || '清理失败');
      return;
    }

    deployStore.reset();
    if (result.serverInfo) {
      deployStore.setServerInfo({
        serverIp: result.serverInfo.serverIp,
        sshPort: result.serverInfo.sshPort,
        username: result.serverInfo.username,
        password: '',
        privateKey: '',
      });
      deployStore.setVpnType(result.serverInfo.vpnType as 'v2ray' | 'xray');
    }

    ElMessage.success(result.message);
    router.push('/deploy');
  } catch (error: any) {
    ElMessage.error(error.response?.data?.message || error.message || '清理失败');
  } finally {
    uninstalling.value = false;
  }
};

// 诊断连接
const diagnosing = ref(false);
const showDiagnosis = ref(false);
const diagnosisResult = ref<any>(null);

// 开放端口
const openingPort = ref(false);

const openFirewallPort = async () => {
  if (!deploymentId.value) return;

  openingPort.value = true;

  try {
    const result = await deployApi.openFirewallPort(deploymentId.value);

    if (result.success) {
      ElMessage.success({
        message: result.message,
        duration: 5000,
      });
    } else {
      ElMessage.warning({
        message: result.message || '开放端口失败',
        duration: 8000,
      });
    }

    setTimeout(() => {
      diagnoseConnection();
    }, 1500);
  } catch (error: any) {
    console.error('Open port error:', error);
    ElMessage.error(`开放端口失败: ${error.message || '未知错误'}`);
  } finally {
    openingPort.value = false;
  }
};

const diagnoseConnection = async () => {
  if (!deploymentId.value) return;

  diagnosing.value = true;
  showDiagnosis.value = true;
  diagnosisResult.value = null;

  try {
    const result = await deployApi.healthCheck(deploymentId.value);
    diagnosisResult.value = result;
    if (result?.configJson) {
      config.value = result.configJson;
      deployStore.setConfig(result.configJson);
    } else if (result?.port && config.value && result.port !== config.value.port) {
      config.value = { ...config.value, port: result.port };
    }
  } catch (error: any) {
    console.error('Diagnosis error:', error);

    if (error.name === 'AbortError') {
      diagnosisResult.value = {
        sshConnected: false,
        serviceRunning: false,
        portAccessible: false,
        error: '诊断超时，服务器响应时间过长',
      };
      ElMessage.warning('诊断超时，请稍后重试');
    } else {
      diagnosisResult.value = {
        sshConnected: false,
        serviceRunning: false,
        portAccessible: false,
        error: error.message || '诊断失败',
      };
    }
  } finally {
    diagnosing.value = false;
  }
};
</script>

<style scoped>
.config-download {
  min-height: 100%;
  background: #eef0f3;
  padding: 24px;
}

.config-container {
  max-width: 1000px;
  margin: 0 auto;
  background: white;
  border: 1px solid #e4e7ec;
  border-radius: 12px;
  padding: 32px;
}

.header {
  text-align: center;
  margin-bottom: 48px;
}

.header h1 {
  font-size: 22px;
  font-weight: 600;
  margin: 0 0 8px 0;
  color: #1d1d1f;
}

.header p {
  font-size: 17px;
  color: #86868b;
  margin: 0;
}

.config-content {
  display: flex;
  flex-direction: column;
  gap: 24px;
}

/* 分享链接区域 */
.share-link-section {
  background: linear-gradient(135deg, #f0f9ff 0%, #e8f5e9 100%);
  border-radius: 16px;
  padding: 24px;
  border: 1px solid #c6f6d5;
  margin-bottom: 24px;
}

.share-link-header {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-bottom: 16px;
}

.header-icon {
  font-size: 24px;
}

.header-title {
  font-size: 18px;
  font-weight: 600;
  color: #1d1d1f;
  flex: 1;
}

.share-link-content {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.link-input-wrapper {
  width: 100%;
}

.share-link-input {
  width: 100%;
}

.share-link-input :deep(.el-input__inner) {
  font-family: 'Courier New', monospace;
  font-size: 13px;
  color: #2c3e50;
}

.supported-clients {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  padding-top: 8px;
}

.clients-label {
  font-size: 13px;
  color: #666;
  margin-right: 4px;
}

.clients-list {
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
}

.clients-list .el-tag {
  background: white;
  border-color: #e5e5e7;
  color: #606266;
}

.qr-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 16px;
}

.qr-card {
  text-align: center;
  background: #f8fafc;
  border: 1px solid #e5e5e7;
  border-radius: 14px;
  padding: 20px 16px;
}

.qr-card.clash {
  background: #fffbe6;
  border-color: #ffd591;
}

.qr-card h4 {
  margin: 0 0 12px 0;
  font-size: 16px;
  color: #1d1d1f;
}

.qr-canvas {
  border: 1px solid #e5e5e7;
  border-radius: 8px;
  padding: 12px;
  background: white;
}

.qr-card p {
  margin: 12px 0 0 0;
  font-size: 13px;
  color: #666;
}

.qr-hint {
  margin-top: 4px !important;
  font-size: 12px !important;
  color: #909399 !important;
}

@media (max-width: 720px) {
  .qr-grid {
    grid-template-columns: 1fr;
  }
}

.info-section,
.download-section {
  width: 100%;
}

.info-card,
.download-card {
  background: #f5f5f7;
  border-radius: 14px;
  padding: 28px;
  border: 1px solid #e5e5e7;
}

.info-card h3,
.download-card h3 {
  font-size: 18px;
  font-weight: 600;
  margin: 0 0 20px 0;
  color: #1d1d1f;
}

.share-link .el-text {
  margin-bottom: 8px;
  font-size: 14px;
  color: #1d1d1f;
  font-weight: 500;
}

.download-buttons {
  display: flex;
  gap: 12px;
  justify-content: center;
}

.actions {
  display: flex;
  justify-content: center;
  gap: 12px;
  padding-top: 32px;
  border-top: 1px solid #e5e5e7;
  margin-top: 32px;
}

.diagnosis-loading {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 40px 20px;
  color: #606266;
}

.diagnosis-loading .el-icon {
  color: #409eff;
  margin-bottom: 16px;
}

.diagnosis-loading p {
  margin: 0;
  font-size: 14px;
  color: #909399;
}

.diagnosis-result pre {
  font-family: 'Courier New', monospace;
  font-size: 13px;
  line-height: 1.5;
}
</style>
