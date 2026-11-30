import { createServer } from 'net';
import { probeTcpPort } from './tcp-probe';

describe('probeTcpPort', () => {
  it('returns true when the port accepts TCP connections', async () => {
    const server = createServer();
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    const address = server.address();
    const port = typeof address === 'object' && address ? address.port : 0;

    const reachable = await probeTcpPort('127.0.0.1', port, 1000);
    server.close();

    expect(reachable).toBe(true);
  });

  it('returns false when nothing is listening', async () => {
    const reachable = await probeTcpPort('127.0.0.1', 1, 400);
    expect(reachable).toBe(false);
  });
});
