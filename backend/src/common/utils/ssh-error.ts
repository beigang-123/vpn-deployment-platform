export function classifySshError(message: string): string {
  const text = (message || '').toLowerCase();

  if (
    text.includes('authentication') ||
    text.includes('auth fail') ||
    text.includes('all configured authentication methods failed') ||
    text.includes('permission denied')
  ) {
    return 'SSH 认证失败：用户名或密码不正确';
  }

  if (text.includes('econnrefused')) {
    return 'SSH 端口拒绝连接：服务器上 sshd 可能未启动，或 SSH 端口填错';
  }

  if (
    text.includes('enotfound') ||
    text.includes('ehostunreach') ||
    text.includes('enetunreach')
  ) {
    return '服务器地址不可达：请核对 IP，并确认本机网络能访问该机器';
  }

  if (
    text.includes('econnreset') ||
    text.includes('connection lost') ||
    text.includes('connection reset')
  ) {
    return 'SSH 连接被重置：短时间多次连接后，云厂商可能暂时拦截。请等 1–2 分钟再试';
  }

  if (
    text.includes('timed out') ||
    text.includes('timeout') ||
    text.includes('handshake') ||
    text.includes('etimedout')
  ) {
    return 'SSH 握手超时：22 端口响应过慢。请确认阿里云安全组已放行 TCP 22，并稍后再试';
  }

  return `无法通过 SSH 连接到服务器：${message}`;
}
