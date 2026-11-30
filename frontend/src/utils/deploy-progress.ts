export interface DeployStage {
  test: RegExp;
  percent: number;
  label: string;
}

export const DEPLOY_STAGES: DeployStage[] = [
  { test: /开始部署|Starting deployment/i, percent: 5, label: '准备部署' },
  { test: /识别服务器地区/, percent: 10, label: '识别地区' },
  { test: /测试 SSH/, percent: 15, label: '连接服务器' },
  { test: /SSH 连接成功/, percent: 20, label: '已连接' },
  { test: /正在上传/, percent: 25, label: '上传脚本' },
  { test: /脚本上传成功/, percent: 30, label: '脚本已上传' },
  { test: /正在执行|这可能需要几分钟/, percent: 35, label: '开始安装' },
  { test: /检测到操作系统|检测到包管理器/, percent: 40, label: '检测系统' },
  { test: /正在安装依赖/, percent: 45, label: '安装依赖' },
  { test: /依赖安装完成/, percent: 50, label: '依赖就绪' },
  { test: /正在安装 (Xray|V2Ray)/, percent: 55, label: '安装核心' },
  { test: /正在下载/, percent: 62, label: '下载安装包' },
  { test: /下载完成|正在解压/, percent: 72, label: '解压安装' },
  { test: /Xray 安装完成|V2Ray 安装完成/, percent: 78, label: '核心已安装' },
  { test: /正在配置 (Xray|V2Ray)/, percent: 82, label: '写入配置' },
  { test: /配置已创建/, percent: 86, label: '配置完成' },
  { test: /正在配置防火墙|正在创建系统服务/, percent: 90, label: '配置服务' },
  { test: /正在启动/, percent: 94, label: '启动服务' },
  { test: /服务启动成功|已启动/, percent: 97, label: '服务已启动' },
  { test: /安装完成！|部署成功完成|completed successfully/i, percent: 100, label: '部署完成' },
];

export function getDeployProgress(messages: string[]): { percent: number; label: string } {
  let percent = 0;
  let label = '等待开始';

  for (const message of messages) {
    for (const stage of DEPLOY_STAGES) {
      if (stage.test.test(message) && stage.percent >= percent) {
        percent = stage.percent;
        label = stage.label;
      }
    }
  }

  return { percent, label };
}

export function isNoisyProgressLine(line: string): boolean {
  const text = line.trim();
  if (!text) {
    return true;
  }
  if (/^\d+(\.\d+)?[KMG]?\s+\.{3,}/i.test(text)) {
    return true;
  }
  if (/\[\s*=+>*\s*\]/.test(text)) {
    return true;
  }
  if (/%\s*Total\s*%\s*Received/.test(text)) {
    return true;
  }
  if (/Dload\s+Upload\s+Total/.test(text)) {
    return true;
  }
  if (/--:--:--/.test(text)) {
    return true;
  }
  if (/eta\s+\d/i.test(text) && text.includes('%')) {
    return true;
  }
  return false;
}

export function splitLogMessage(message: string): string[] {
  return message
    .replace(/\u001B\[[0-9;]*[A-Za-z]/g, '')
    .replace(/\r/g, '\n')
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line && !isNoisyProgressLine(line));
}

export function inferLogType(message: string, fallback: 'info' | 'error' | 'success' = 'info') {
  if (fallback !== 'info') {
    return fallback;
  }
  if (/\[错误\]|Error:|失败/.test(message)) {
    return 'error' as const;
  }
  if (/安装完成！|部署成功完成|服务启动成功/.test(message)) {
    return 'success' as const;
  }
  return 'info' as const;
}
