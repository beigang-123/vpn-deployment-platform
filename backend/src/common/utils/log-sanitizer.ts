export function stripAnsi(text: string): string {
  return text
    .replace(/\x1B\[[0-9;]*[A-Za-z]/g, '')
    .replace(/\\033\[[0-9;]*[A-Za-z]/g, '')
    .replace(/\\e\[[0-9;]*[A-Za-z]/g, '');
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
  if (/%\s+\d+(\.\d+)?[KMG]i?B\/s/i.test(text)) {
    return true;
  }
  if (/^\d+%\s*$/.test(text)) {
    return true;
  }
  if (/eta\s+\d/i.test(text) && text.includes('%')) {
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

  return false;
}

export class LineBuffer {
  private buffer = '';

  constructor(private readonly emit: (line: string) => void) {}

  push(chunk: string): void {
    const text = stripAnsi(chunk).replace(/\r/g, '\n');
    this.buffer += text;
    const parts = this.buffer.split('\n');
    this.buffer = parts.pop() ?? '';

    for (const part of parts) {
      this.emitIfUseful(part);
    }
  }

  flush(): void {
    this.emitIfUseful(this.buffer);
    this.buffer = '';
  }

  private emitIfUseful(part: string): void {
    const line = part.trim();
    if (!line || isNoisyProgressLine(line)) {
      return;
    }
    this.emit(line);
  }
}
