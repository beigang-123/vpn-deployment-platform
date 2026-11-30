import { classifySshError } from './ssh-error';

describe('classifySshError', () => {
  it('maps handshake timeout', () => {
    expect(classifySshError('Timed out while waiting for handshake')).toContain('握手超时');
  });

  it('maps reset after too many attempts', () => {
    expect(classifySshError('read ECONNRESET')).toContain('被重置');
  });

  it('maps auth failure', () => {
    expect(classifySshError('All configured authentication methods failed')).toContain('认证失败');
  });

  it('maps refused port', () => {
    expect(classifySshError('connect ECONNREFUSED 1.2.3.4:22')).toContain('拒绝连接');
  });
});
