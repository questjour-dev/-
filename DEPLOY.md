# 天迹云端迁移至腾讯云服务器指南

把本机当前这套程序迁到腾讯云，按下面步骤操作即可。

---

## 一、本机准备（迁移前）

### 1. 不要上传的敏感文件

以下内容**不要**放进公开仓库或直接打包上传，到服务器后单独配置：

- `config/cloud.local.json`（含 admin 密码、relay sharedToken、AI apiKey、京东 Cookie 等）
- `data/` 下的业务 JSON（群组、会话等可按需备份后单独拷）

已在 `.gitignore` 中忽略：`config/local.json`、`config/cloud.local.json`。

### 2. 本机需要带上云服务器的内容

- **代码**：整个项目目录（除 `node_modules`、各 `dist-*` 打包结果可不上传，到服务器再 `npm install`）
- **前端构建结果（二选一）**  
  - 方案 A：不在本机构建，到服务器执行 `npm run cloud:ui:build`（推荐）  
  - 方案 B：本机先执行 `npm run cloud:ui:build`，把生成的 `cloud-public/` 一起上传

### 3. 记录当前配置（便于在服务器还原）

打开 `config/cloud.local.json`，记下或导出（可打码部分敏感字段）：

- `auth.adminEmail` / `auth.adminPassword`
- `relay.sharedToken`（本地 Agent 连接用）
- `relay.publicUrl`（在服务器上要改成 `wss://你的域名/relay/local-bridge` 或 `ws://公网IP:9081/relay/local-bridge`）
- `ai.apiKey`
- `jd.enabled`、`jd.siteNo`、`jd.cookie`（若用京东大件）
- `groupManagement.groupStrategies` 等（可按需复制）

---

## 二、把程序传到云服务器

任选一种方式。

### 方式 1：Git（推荐，便于后续更新）

**本机（若尚未建仓库）：**

```bash
cd f:\天迹
git init
git add .
git commit -m "Initial: 天迹云端"
# 在 GitHub / Gitee / 腾讯云 CODING 建空仓库，然后：
git remote add origin https://你的仓库地址.git
git push -u origin main
```

**云服务器上：**

```bash
# 安装 git（Ubuntu）
sudo apt update && sudo apt install -y git

cd /opt   # 或你希望的目录
sudo git clone https://你的仓库地址.git tianji
sudo chown -R $USER:$USER tianji
cd tianji
```

未推送到远程时，可用 **方式 2** 直接拷到服务器。

### 方式 2：本机打包 + SCP 上传

**本机（PowerShell）：**

```powershell
cd f:\天迹
# 排除 node_modules 和 dist 等
tar --exclude=node_modules --exclude=dist-* --exclude=.git -cvf tianji-src.tar .
# 或用 7-Zip 打成 zip 再上传
scp tianji-src.tar 用户名@你的云服务器IP:/home/用户名/
```

**云服务器上：**

```bash
cd /opt
sudo mkdir -p tianji && sudo chown $USER:$USER tianji
cd tianji
tar -xvf /home/用户名/tianji-src.tar
```

### 方式 3：Rsync（适合已有 SSH）

```bash
# 本机 WSL 或 Git Bash
rsync -avz --exclude=node_modules --exclude='dist-*' --exclude=.git \
  /f/天迹/ 用户名@云服务器IP:/opt/tianji/
```

---

## 三、云服务器环境（Ubuntu 22.04 示例）

### 1. 安装 Node.js 20+

```bash
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt install -y nodejs
node -v   # 应 >= v20
npm -v
```

### 2. 安装项目依赖并构建前端

```bash
cd /opt/tianji
npm install
npm run cloud:ui:build
```

构建完成后，`cloud-public/` 内为静态前端，由云端服务 9080 直接提供。

---

## 四、在服务器上创建云端配置

### 1. 复制示例配置

```bash
cd /opt/tianji
cp config/cloud.example.json config/cloud.local.json
```

### 2. 编辑 config/cloud.local.json

重点改这几项（其余可保持示例或按需改）：

| 项 | 说明 |
|----|------|
| `auth.adminEmail` / `auth.adminPassword` | 控制台登录账号密码（勿用 admin） |
| `relay.sharedToken` | 随机长字符串，本地 Agent 与云端一致才能连上 |
| `relay.publicUrl` | 本地 Agent 要连的 WebSocket 地址。有域名且上了 HTTPS 用 `wss://你的域名/relay/local-bridge`；没有则用 `ws://云服务器公网IP:9081/relay/local-bridge` |
| `ai.apiKey` | DeepSeek API Key |
| `jd.enabled` / `jd.siteNo` / `jd.cookie` | 京东大件（需要再填） |

`http.port` 保持 9080，`relay.port` 保持 9081 即可；若前面会加 Nginx，可不变。

---

## 五、在服务器上运行云端

### 1. 直接前台跑（先验证）

```bash
cd /opt/tianji
node src/cloud-platform/index.js --config config/cloud.local.json
```

浏览器访问：`http://云服务器公网IP:9080`，能登录并打开控制台即表示迁移成功。

### 2. 用 PM2 常驻（推荐）

```bash
sudo npm install -g pm2
cd /opt/tianji
pm2 start src/cloud-platform/index.js --name tianji-cloud -- --config config/cloud.local.json
pm2 save
pm2 startup   # 按提示执行，开机自启
```

查看状态：`pm2 status`，日志：`pm2 logs tianji-cloud`。

---

## 六、本地 Agent 改为连云端

在你**现在这台电脑**上：

1. 打开/编辑本地 Agent 的「云端 / Relay」配置（或对应配置文件）。
2. **Relay 地址** 填：
   - 有域名：`wss://你的域名/relay/local-bridge`（需 Nginx 反代 9081，见下）
   - 无域名：`ws://云服务器公网IP:9081/relay/local-bridge`
3. **Token** 填服务器上 `config/cloud.local.json` 里的 `relay.sharedToken`。
4. 保存后重启本地 Agent，在控制台或 PM2 日志里应能看到该 bridge 已连接。

---

## 七、可选：Nginx + HTTPS + WebSocket 反代

若你有域名并希望用 `https://域名` 和 `wss://域名/relay/local-bridge` 访问：

### 1. 安装 Nginx 与 Certbot

```bash
sudo apt install -y nginx certbot python3-certbot-nginx
```

### 2. 为 9080/9081 做反向代理

新建站点配置（示例域名为 `tianji.example.com`）：

```bash
sudo nano /etc/nginx/sites-available/tianji
```

内容示例：

```nginx
server {
    listen 80;
    server_name tianji.example.com;

    location / {
        proxy_pass http://127.0.0.1:9080;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }

    location /relay/local-bridge {
        proxy_pass http://127.0.0.1:9081;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
    }
}
```

启用并申请证书：

```bash
sudo ln -s /etc/nginx/sites-available/tianji /etc/nginx/sites-enabled/
sudo nginx -t
sudo systemctl reload nginx
sudo certbot --nginx -d tianji.example.com
```

### 3. 修改云端与本地配置

- 在服务器 `config/cloud.local.json` 中把 `relay.publicUrl` 改为：  
  `wss://tianji.example.com/relay/local-bridge`
- 本地 Agent 的 Relay 地址填：`wss://tianji.example.com/relay/local-bridge`
- 重启云端（如 `pm2 restart tianji-cloud`）和本地 Agent。

---

## 八、防火墙

腾讯云需在**安全组**中放行：

- 22（SSH）
- 80（HTTP，若用 Nginx）
- 443（HTTPS，若用 Nginx）
- 若不用 Nginx，临时可开 9080、9081（仅建议测试用，生产建议用 Nginx + 域名）

服务器本机防火墙（若开了 ufw）：

```bash
sudo ufw allow 22
sudo ufw allow 80
sudo ufw allow 443
sudo ufw enable
```

---

## 九、迁移检查清单

- [ ] 代码已上传到云服务器（Git 或 tar/rsync）
- [ ] 已安装 Node 20+，执行过 `npm install` 和 `npm run cloud:ui:build`
- [ ] 已创建并修改 `config/cloud.local.json`（auth、relay.sharedToken、relay.publicUrl、ai.apiKey 等）
- [ ] 云端能正常启动，浏览器能访问控制台（http(s)://...:9080 或域名）
- [ ] 本地 Agent 的 Relay 地址和 Token 已改为云服务器，并能显示“已连接”
- [ ] （可选）Nginx + 域名 + HTTPS + WSS 已配置，本地 Agent 改用 wss 地址

按上述顺序做完，即可把当前电脑这套程序完整迁到腾讯云并继续在云服务器上开发和维护。
