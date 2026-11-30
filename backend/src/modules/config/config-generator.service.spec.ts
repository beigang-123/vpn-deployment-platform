import { ConfigGeneratorService } from './config-generator.service';
import { VpnType } from '../../entities/deployment.entity';

describe('ConfigGeneratorService.parseVpnConfig', () => {
  let service: ConfigGeneratorService;

  beforeEach(() => {
    service = new ConfigGeneratorService();
  });

  it('strips ANSI colors and reads the random port instead of defaulting to 443', () => {
    const green = '\x1b[0;32m';
    const nc = '\x1b[0m';
    const uuid = '3ee188ca-be0f-4849-b227-aaac940d453a';
    const output = `
${green}[信息]${nc} UUID: ${uuid}
${green}[信息]${nc} 端口: 38421
${green}服务器端口:${nc} 38421
${green}用户ID (UUID):${nc} ${uuid}
vless://${uuid}@47.81.37.105:38421?encryption=none&security=none&type=tcp#47.81.37.105
VPN_PORT=38421
VPN_UUID=${uuid}
`;

    const config = service.parseVpnConfig(output, '47.81.37.105', VpnType.XRAY);

    expect(config.port).toBe(38421);
    expect(config.port).not.toBe(443);
    expect(config.uuid).toBe(uuid);
    expect(config.shareLink).toContain(':38421');
  });

  it('parses literal \\033 color codes from echo without -e', () => {
    const uuid = '3ee188ca-be0f-4849-b227-aaac940d453a';
    const output = `\\033[0;32m服务器端口:\\033[0m 25180\nVPN_UUID=${uuid}\n`;

    const config = service.parseVpnConfig(output, '1.2.3.4', VpnType.XRAY);

    expect(config.port).toBe(25180);
  });
});
