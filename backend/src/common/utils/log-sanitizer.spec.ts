import { isNoisyProgressLine, LineBuffer, stripAnsi } from './log-sanitizer';

describe('log sanitizer', () => {
  it('strips ANSI colors', () => {
    expect(stripAnsi('\x1b[0;32m[信息]\x1b[0m 正在下载')).toBe('[信息] 正在下载');
  });

  it('filters wget progress bars', () => {
    expect(isNoisyProgressLine('     0K .......... .......... ..........  12%  120K')).toBe(true);
    expect(isNoisyProgressLine('[==========>          ] 45%')).toBe(true);
    expect(isNoisyProgressLine('正在下载 Xray')).toBe(false);
  });

  it('filters curl progress meters', () => {
    expect(isNoisyProgressLine('% Total    % Received % Xferd  Average Speed')).toBe(true);
    expect(isNoisyProgressLine('100 12.3M  100 12.3M    0     0  1234k      0  0:00:10  0:00:10 --:--:-- 1234k')).toBe(true);
  });

  it('emits complete lines and drops progress junk', () => {
    const lines: string[] = [];
    const buffer = new LineBuffer((line) => lines.push(line));

    buffer.push('\x1b[0;32m[信息]\x1b[0m 正在下载\n');
    buffer.push('     0K .......... 12%\r     50K .......... 40%\n');
    buffer.push('下载完成');
    buffer.flush();

    expect(lines).toEqual(['[信息] 正在下载', '下载完成']);
  });
});
