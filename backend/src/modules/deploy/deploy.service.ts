import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Deployment, DeploymentStatus, VpnType } from '../../entities/deployment.entity';
import { SshService, SshConfig } from './ssh.service';
import { StartDeployDto, VpnConfig } from './dto';
import { readFileSync } from 'fs';
import { join } from 'path';
import { ConfigGeneratorService } from '../config/config-generator.service';
import { IpLocationService } from '../ip-location/ip-location.service';
import { EncryptionService } from '../encryption/encryption.service';
import { SCRIPT_PATHS } from '../../constants/deployment.constants';
import { ParsedConfig } from '../../interfaces/parsed-config.interface';
import { probeTcpPort } from '../../common/utils/tcp-probe';
import { LineBuffer } from '../../common/utils/log-sanitizer';

@Injectable()
export class DeployService {
  private readonly logger = new Logger(DeployService.name);

  constructor(
    @InjectRepository(Deployment)
    private deploymentRepository: Repository<Deployment>,
    private sshService: SshService,
    private configGenerator: ConfigGeneratorService,
    private ipLocationService: IpLocationService,
    private encryptionService: EncryptionService,
  ) {}

  /**
   * Start deployment process
   */
  async startDeploy(
    dto: StartDeployDto,
    onLog: (log: string) => void,
    onComplete: (config: VpnConfig) => void,
    onError: (error: string) => void,
  ): Promise<Deployment> {
    // Encrypt sensitive data before saving
    const deployment = this.deploymentRepository.create({
      serverIp: dto.serverIp,
      sshPort: dto.sshPort,
      username: dto.username,
      password: this.encryptionService.encrypt(dto.password),
      privateKey: dto.privateKey ? this.encryptionService.encrypt(dto.privateKey) : null,
      vpnType: dto.vpnType,
      status: DeploymentStatus.PENDING,
    });

    await this.deploymentRepository.save(deployment);

    // Start async deployment
    this.deploy(deployment, dto, onLog, onComplete, onError);

    return deployment;
  }

  /**
   * Execute deployment
   */
  private async deploy(
    deployment: Deployment,
    dto: StartDeployDto,
    onLog: (log: string) => void,
    onComplete: (config: VpnConfig) => void,
    onError: (error: string) => void,
  ) {
    try {
      await this.updateStatus(deployment.id, DeploymentStatus.DEPLOYING);
      onLog('开始部署流程...');

      // 自动获取服务器地区
      onLog('正在识别服务器地区...');
      const region = await this.ipLocationService.getServerRegion(dto.serverIp);
      if (region) {
        deployment.region = region;
        await this.deploymentRepository.save(deployment);
        onLog(`服务器地区: ${region}`);
      }

      const sshConfig = this.buildSshConfig(dto);
      const decryptedPassword = dto.password;
      const decryptedPrivateKey = dto.privateKey;

      // Test connection
      onLog(`正在测试 SSH 连接 ${dto.serverIp}:${dto.sshPort || 22}...`);
      const portOpen = await probeTcpPort(sshConfig.host, sshConfig.port || 22, 15000);
      if (!portOpen) {
        throw new Error(
          `无法访问 ${sshConfig.host}:${sshConfig.port || 22}。请在云厂商安全组放行 TCP ${sshConfig.port || 22}（SSH），并确认服务器已开机。`,
        );
      }
      const connected = await this.sshService.testConnection(sshConfig);
      if (!connected.success) {
        throw new Error(connected.error || '无法通过 SSH 连接到服务器');
      }
      onLog('SSH 连接成功！');

      // Load and upload script
      const scriptName = dto.vpnType === VpnType.V2RAY ? 'install-v2ray.sh' : 'install-xray.sh';
      const scriptPath = join(process.cwd(), '..', 'scripts', scriptName);
      let scriptContent = readFileSync(scriptPath, 'utf-8');

      // Remove Windows line endings (CRLF -> LF)
      scriptContent = scriptContent.replace(/\r\n/g, '\n').replace(/\r/g, '\n');

      onLog(`正在上传 ${scriptName}...`);
      await this.sshService.uploadScript(sshConfig, scriptContent, `/tmp/${scriptName}`);

      // 验证脚本上传成功
      const verifyResult = await this.sshService.executeCommand(
        sshConfig,
        `ls -lh /tmp/${scriptName}`
      );
      onLog('脚本上传成功！');
      onLog(`文件信息: ${verifyResult.stdout.trim()}`);

      // Execute script
      onLog(`正在执行 ${dto.vpnType === VpnType.V2RAY ? 'V2Ray' : 'Xray'} 安装...`);
      onLog('这可能需要几分钟时间，请耐心等待...');

      // 确保脚本有执行权限
      await this.sshService.executeCommand(
        sshConfig,
        `chmod +x /tmp/${scriptName}`
      );

      // 准备脚本参数（如果指定了VPN端口）
      const scriptArgs = dto.vpnPort ? `PORT=${dto.vpnPort}` : '';

      // 按行清洗 SSH 输出，避免 wget/curl 的 \r 进度条刷屏
      const logBuffer = new LineBuffer(onLog);
      const result = await this.sshService.executeCommand(
        sshConfig,
        `/bin/bash -c '${scriptArgs} /tmp/${scriptName}'`,
        (output) => {
          logBuffer.push(output);
        },
        600000, // 10分钟超时
      );
      logBuffer.flush();

      // 检查是否成功（即使退出码不是0）
      const success = result.stdout.includes('安装完成') ||
                      result.stdout.includes('Installation completed') ||
                      result.stdout.includes('Xray 安装完成') ||
                      result.stdout.includes('V2Ray 安装完成');

      if (!success) {
        this.logger.error(`安装可能失败，退出码: ${result.exitCode}`);
        this.logger.error(`最后输出: ${result.stdout.substring(result.stdout.length - 500)}`);
        if (result.stderr) {
          this.logger.error(`错误输出: ${result.stderr}`);
        }
        throw new Error(`安装失败，未检测到成功标识`);
      }

      // 从日志中解析配置，再用服务器上的 config.json 覆盖端口（安装脚本使用随机端口）
      let config = this.configGenerator.parseVpnConfig(result.stdout, dto.serverIp, dto.vpnType);

      if (!config || !config.uuid || !config.port) {
        this.logger.error(`无法从输出中解析配置`);
        throw new Error(`配置解析失败`);
      }

      const remotePort = await this.readRemoteListenPort(sshConfig, dto.vpnType);
      if (remotePort) {
        config = this.applyListenPort(config, remotePort, dto.serverIp);
      }

      this.logger.log(`成功解析配置: ${config.address}:${config.port}`);

      // Update deployment with config
      await this.deploymentRepository.update(deployment.id, {
        status: DeploymentStatus.COMPLETED,
        configJson: config as any,
        vpnPort: config.port,
        uuid: config.uuid,
      });

      onLog('部署成功完成！');
      onComplete(config as VpnConfig);
    } catch (error) {
      this.logger.error(`部署失败: ${error.message}`);
      await this.deploymentRepository.update(deployment.id, {
        status: DeploymentStatus.FAILED,
        errorMessage: error.message,
      });
      onError(error.message);
    }
  }

  /**
   * Build SSH config from deployment or DTO
   */
  buildSshConfig(deploymentOrDto: Deployment | StartDeployDto): SshConfig {
    if (deploymentOrDto instanceof Deployment) {
      // It's a Deployment entity
      const deployment = deploymentOrDto;
      return {
        host: deployment.serverIp,
        port: deployment.sshPort,
        username: deployment.username,
        password: deployment.getDecryptedPassword(this.encryptionService),
        privateKey: deployment.getDecryptedPrivateKey(this.encryptionService),
      };
    } else {
      // It's a StartDeployDto
      const dto = deploymentOrDto;
      return {
        host: dto.serverIp,
        port: dto.sshPort,
        username: dto.username,
        password: dto.password,
        privateKey: dto.privateKey,
      };
    }
  }

  /**
   * Get deployment status
   */
  async getStatus(id: string): Promise<Deployment> {
    const deployment = await this.findDeploymentOrThrow(id);
    return deployment;
  }

  /**
   * Get deployment config
   */
  async getConfig(id: string): Promise<any> {
    const deployment = await this.findDeploymentOrThrow(id);

    if (!deployment.configJson) {
      return null;
    }

    const config = deployment.configJson;

    // 如果没有 shareLink，从现有配置生成
    if (!config.shareLink && config.address && config.port && config.uuid && config.protocol) {
      config.shareLink = this.configGenerator.regenerateShareLink(config as ParsedConfig);

      // 更新数据库
      await this.deploymentRepository.update(id, { configJson: config });
      this.logger.log(`Generated shareLink for deployment ${id}`);
    }

    return config;
  }

  /**
   * Get all deployments
   */
  async getAllDeployments(): Promise<Deployment[]> {
    return this.deploymentRepository.find({
      order: {
        createdAt: 'DESC',
      },
    });
  }

  /**
   * Test server connection
   */
  async testServerConnection(id: string): Promise<{ success: boolean; message: string }> {
    const deployment = await this.findDeploymentOrThrow(id);
    const sshConfig = this.buildSshConfig(deployment);

    const connected = await this.sshService.testConnection(sshConfig);
    if (connected.success) {
      return { success: true, message: '连接成功' };
    }
    return { success: false, message: connected.error || '连接失败' };
  }

  /**
   * Delete deployment
   */
  async deleteDeployment(id: string): Promise<{ success: boolean; message: string }> {
    const deployment = await this.findDeploymentOrThrow(id);
    await this.deploymentRepository.remove(deployment);
    return { success: true, message: '删除成功' };
  }

  /**
   * Uninstall VPN files on the remote host and remove the local record.
   */
  async uninstall(id: string): Promise<{
    success: boolean;
    message: string;
    output?: string;
    serverInfo?: {
      serverIp: string;
      sshPort: number;
      username: string;
      vpnType: VpnType;
    };
  }> {
    const deployment = await this.findDeploymentOrThrow(id);
    const sshConfig = this.buildSshConfig(deployment);
    const serverInfo = {
      serverIp: deployment.serverIp,
      sshPort: deployment.sshPort,
      username: deployment.username,
      vpnType: deployment.vpnType,
    };

    try {
      const result = await this.sshService.uninstallVpn(sshConfig);
      const cleaned = (result.stdout || '').includes('UNINSTALL_DONE');

      await this.deploymentRepository.remove(deployment);

      return {
        success: cleaned || result.exitCode === 0,
        message: '已删除服务器上的安装文件，可以重新部署',
        output: result.stdout,
        serverInfo,
      };
    } catch (error) {
      return {
        success: false,
        message: `清理失败: ${error.message}`,
        serverInfo,
      };
    }
  }

  /**
   * Update deployment status
   */
  private async updateStatus(id: string, status: DeploymentStatus): Promise<void> {
    await this.deploymentRepository.update(id, { status });
  }

  /**
   * Perform health check on deployment
   */
  async healthCheck(id: string): Promise<any> {
    const deployment = await this.findDeploymentOrThrow(id);
    const sshConfig = this.buildSshConfig(deployment);

    let config = deployment.configJson;
    let port = config?.port || deployment.vpnPort || 0;

    try {
      const remotePort = await this.readRemoteListenPort(sshConfig, deployment.vpnType);
      if (remotePort && config) {
        if (remotePort !== port) {
          this.logger.warn(
            `Stored port ${port} does not match server listen port ${remotePort}, syncing`,
          );
          config = this.applyListenPort(config, remotePort, deployment.serverIp);
          await this.deploymentRepository.update(id, {
            vpnPort: remotePort,
            configJson: config,
            uuid: config.uuid,
          });
          deployment.configJson = config;
          deployment.vpnPort = remotePort;
        }
        port = remotePort;
      }
    } catch (error) {
      this.logger.warn(`Failed to read remote listen port: ${error.message}`);
    }

    if (!port) {
      port = 443;
    }

    const result = await this.sshService.healthCheck(
      sshConfig,
      port,
      deployment.vpnType
    );

    const publiclyReachable = await probeTcpPort(deployment.serverIp, port, 5000);
    const listeningLocally = result.listeningLocally ?? result.portAccessible;

    (result as any).port = port;
    (result as any).configJson = config;
    (result as any).sshConnected = true;
    (result as any).listeningLocally = listeningLocally;
    (result as any).portAccessible = publiclyReachable;
    (result as any).isHealthy = result.serviceRunning && publiclyReachable;
    if (listeningLocally && !publiclyReachable) {
      (result as any).error =
        `服务已在服务器上监听 ${port}，但外网无法连上。请在云服务商安全组放行 TCP ${port}（阿里云/腾讯云控制台 → 安全组 → 入方向）`;
    }

    await this.deploymentRepository.update(id, {
      lastHealthCheck: new Date(),
      latency: result.latency,
    });

    return result;
  }

  private async readRemoteListenPort(sshConfig: SshConfig, vpnType: VpnType): Promise<number> {
    const configPath =
      vpnType === VpnType.V2RAY
        ? '/usr/local/etc/v2ray/config.json'
        : '/usr/local/etc/xray/config.json';

    const result = await this.sshService.executeCommand(
      sshConfig,
      `cat ${configPath} 2>/dev/null || cat /usr/local/etc/xray/config.json 2>/dev/null || cat /usr/local/etc/v2ray/config.json 2>/dev/null`,
      undefined,
      15000,
    );

    return this.configGenerator.extractListenPort(result.stdout || '');
  }

  private applyListenPort(config: ParsedConfig, port: number, serverIp: string): ParsedConfig {
    if (!port || port === config.port) {
      return config;
    }

    const protocol = (config.protocol || 'vless') as 'vmess' | 'vless';
    return {
      ...config,
      port,
      clientConfig: this.configGenerator.generateClientConfig(
        serverIp,
        port,
        config.uuid,
        protocol,
      ),
      shareLink: this.configGenerator.generateShareLink({
        serverIp,
        port,
        uuid: config.uuid,
        protocol,
      }),
    };
  }

  /**
   * Start VPN service
   */
  async startService(id: string): Promise<{ success: boolean; message: string }> {
    const deployment = await this.findDeploymentOrThrow(id);
    const sshConfig = this.buildSshConfig(deployment);

    await this.updateStatus(id, DeploymentStatus.STARTING);
    const result = await this.sshService.startService(sshConfig, deployment.vpnType);

    if (result.success) {
      await this.updateStatus(id, DeploymentStatus.RUNNING);
    }

    return result;
  }

  /**
   * Stop VPN service
   */
  async stopService(id: string): Promise<{ success: boolean; message: string }> {
    const deployment = await this.findDeploymentOrThrow(id);
    const sshConfig = this.buildSshConfig(deployment);

    const result = await this.sshService.stopService(sshConfig, deployment.vpnType);

    if (result.success) {
      await this.updateStatus(id, DeploymentStatus.STOPPED);
    }

    return result;
  }

  /**
   * Restart VPN service
   */
  async restartService(id: string): Promise<{ success: boolean; message: string }> {
    const deployment = await this.findDeploymentOrThrow(id);
    const sshConfig = this.buildSshConfig(deployment);

    await this.updateStatus(id, DeploymentStatus.RESTARTING);
    const result = await this.sshService.restartService(sshConfig, deployment.vpnType);

    if (result.success) {
      await this.updateStatus(id, DeploymentStatus.RUNNING);
    }

    return result;
  }

  /**
   * Get service logs
   */
  async getServiceLogs(id: string, lines: number = 100): Promise<string> {
    const deployment = await this.findDeploymentOrThrow(id);
    const sshConfig = this.buildSshConfig(deployment);

    return this.sshService.getServiceLogs(sshConfig, deployment.vpnType, lines);
  }

  /**
   * Execute custom command
   */
  async executeCommand(id: string, command: string): Promise<any> {
    const deployment = await this.findDeploymentOrThrow(id);
    const sshConfig = this.buildSshConfig(deployment);

    return this.sshService.executeCustomCommand(sshConfig, command);
  }

  /**
   * Open firewall port for VPN
   */
  async openFirewallPort(id: string): Promise<{ success: boolean; message: string; output?: string }> {
    const deployment = await this.findDeploymentOrThrow(id);
    const sshConfig = this.buildSshConfig(deployment);
    const port = deployment.configJson?.port || deployment.vpnPort;

    if (!port) {
      return { success: false, message: '未找到 VPN 端口，请先完成部署' };
    }

    const openScript = `
PORT=${port}
if command -v python3 >/dev/null 2>&1; then
python3 - <<'PY'
import json, os
for path in ("/usr/local/etc/xray/config.json", "/usr/local/etc/v2ray/config.json"):
    if not os.path.isfile(path):
        continue
    with open(path) as f:
        data = json.load(f)
    inbounds = data.get("inbounds") or []
    if inbounds:
        inbounds[0]["listen"] = "0.0.0.0"
    with open(path, "w") as f:
        json.dump(data, f, indent=2)
    print("LISTEN_PATCHED", path)
PY
fi
systemctl restart xray 2>/dev/null || true
systemctl restart v2ray 2>/dev/null || true
sleep 1
if command -v firewall-cmd >/dev/null 2>&1 && systemctl is-active --quiet firewalld; then
  firewall-cmd --permanent --add-port=$PORT/tcp || true
  firewall-cmd --reload || true
  echo FIREWALLD_OK
fi
if command -v ufw >/dev/null 2>&1; then
  ufw allow $PORT/tcp || true
  echo UFW_OK
fi
if command -v iptables >/dev/null 2>&1; then
  iptables -C INPUT -p tcp --dport $PORT -j ACCEPT 2>/dev/null || iptables -I INPUT -p tcp --dport $PORT -j ACCEPT
  echo IPTABLES_OK
fi
if command -v nft >/dev/null 2>&1; then
  nft add rule inet filter input tcp dport $PORT accept 2>/dev/null || true
  echo NFT_OK
fi
ss -lnt 2>/dev/null | grep -E ":$PORT" || netstat -lnt 2>/dev/null | grep -E ":$PORT" || true
echo OPEN_PORT_DONE
`.trim();

    try {
      const result = await this.sshService.executeCommand(sshConfig, openScript, undefined, 30000);
      const publiclyReachable = await probeTcpPort(deployment.serverIp, port, 6000);

      if (publiclyReachable) {
        return {
          success: true,
          message: `端口 ${port} 已可从外网访问`,
          output: result.stdout,
        };
      }

      return {
        success: false,
        message:
          `系统防火墙已处理，但外网仍无法访问 ${deployment.serverIp}:${port}。` +
          `请在云服务商安全组放行 TCP ${port}（阿里云/腾讯云控制台 → 安全组 → 入方向添加规则）。` +
          `Xray 已改为监听 0.0.0.0:${port}。`,
        output: result.stdout || result.stderr,
      };
    } catch (error) {
      return {
        success: false,
        message: `开放端口失败: ${error.message}`,
      };
    }
  }

  /**
   * Batch restart services
   */
  async batchRestart(ids: string[]): Promise<{ success: string[]; failed: Array<{ id: string; error: string }> }> {
    const success: string[] = [];
    const failed: Array<{ id: string; error: string }> = [];

    for (const id of ids) {
      try {
        const result = await this.restartService(id);
        if (result.success) {
          success.push(id);
        } else {
          failed.push({ id, error: result.message });
        }
      } catch (error) {
        failed.push({ id, error: error.message });
      }
    }

    return { success, failed };
  }

  /**
   * Batch delete deployments
   */
  async batchDelete(ids: string[]): Promise<{ success: string[]; failed: Array<{ id: string; error: string }> }> {
    const success: string[] = [];
    const failed: Array<{ id: string; error: string }> = [];

    for (const id of ids) {
      try {
        const result = await this.deleteDeployment(id);
        if (result.success) {
          success.push(id);
        } else {
          failed.push({ id, error: result.message });
        }
      } catch (error) {
        failed.push({ id, error: error.message });
      }
    }

    return { success, failed };
  }

  /**
   * Batch health check
   */
  async batchHealthCheck(ids: string[]): Promise<Map<string, any>> {
    const results = new Map<string, any>();

    for (const id of ids) {
      try {
        const result = await this.healthCheck(id);
        results.set(id, result);
      } catch (error) {
        results.set(id, { error: error.message });
      }
    }

    return results;
  }

  /**
   * Update deployment metadata
   */
  async updateDeployment(
    id: string,
    updates: {
      region?: string;
      nodeName?: string;
      expiryDate?: Date;
      autoRestart?: boolean;
      tags?: string;
    }
  ): Promise<Deployment> {
    await this.deploymentRepository.update(id, updates);
    return this.findDeploymentOrThrow(id);
  }

  /**
   * Search and filter deployments
   */
  async searchDeployments(filters: {
    status?: DeploymentStatus;
    vpnType?: VpnType;
    region?: string;
    search?: string; // Search in IP, nodeName
  }): Promise<Deployment[]> {
    const queryBuilder = this.deploymentRepository.createQueryBuilder('deployment');

    if (filters.status) {
      queryBuilder.andWhere('deployment.status = :status', { status: filters.status });
    }

    if (filters.vpnType) {
      queryBuilder.andWhere('deployment.vpnType = :vpnType', { vpnType: filters.vpnType });
    }

    if (filters.region) {
      queryBuilder.andWhere('deployment.region = :region', { region: filters.region });
    }

    if (filters.search) {
      queryBuilder.andWhere(
        '(deployment.serverIp LIKE :search OR deployment.nodeName LIKE :search)',
        { search: `%${filters.search}%` }
      );
    }

    return queryBuilder.orderBy('deployment.createdAt', 'DESC').getMany();
  }

  /**
   * Convert VLESS/VMess config to Clash format
   */
  async convertToClash(id: string): Promise<string> {
    const deployment = await this.findDeploymentOrThrow(id);

    if (!deployment.configJson) {
      throw new Error('配置不存在');
    }

    const config = deployment.configJson;

    // 确保 shareLink 存在
    if (!config.shareLink) {
      config.shareLink = this.configGenerator.regenerateShareLink(config as ParsedConfig);
    }

    // 使用 ConfigGeneratorService 进行转换
    return this.configGenerator.convertToClash(config as ParsedConfig);
  }

  /**
   * Find deployment or throw exception
   */
  private async findDeploymentOrThrow(id: string): Promise<Deployment> {
    const deployment = await this.deploymentRepository.findOne({ where: { id } });
    if (!deployment) {
      throw new NotFoundException('部署记录不存在');
    }
    return deployment;
  }
}
