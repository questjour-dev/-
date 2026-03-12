# 天迹 AI 本地 Agent 与个人微信桥接

当前工程的定位已经调整为：

- `本地 Agent`：部署在装有个人微信和千寻的电脑上
- `个人微信桥接`：接收千寻反向 WebSocket，并把消息转发到云服务器
- `本地状态页 / 桌面窗口`：只显示连接状态，不承担统一配置职责

统一配置、企业微信、公众号、AI 参数和业务模块管理，后续放到云服务器的总控制面板里。

## 当前能力

- 本地启动千寻反向 WebSocket 服务端，等待千寻主动连接
- 本地主动连接云服务器 WebSocket，负责消息中转和命令回传
- 自动把群消息、登录事件、群成员变动事件标准化后发给云端
- 群成员名称映射支持缓存昵称和本地别名覆盖
- 提供两种本地访问方式
  - 命令行模式：`npm start`
  - 桌面 Agent 模式：`npm run agent:desktop`

## 目录说明

- [src/index.js](F:/天迹/src/index.js)：命令行启动入口
- [src/app.js](F:/天迹/src/app.js)：可复用的应用启动逻辑
- [src/desktop/main.js](F:/天迹/src/desktop/main.js)：Electron 本地 Agent 入口
- [public/agent.html](F:/天迹/public/agent.html)：本地 Agent 只读状态页
- [public/index.html](F:/天迹/public/index.html)：当前保留的本地诊断页

## 安装

```bash
npm install
```

## 配置文件

命令行模式默认使用：

- [config/local.json](F:/天迹/config/local.json)

桌面 Agent 模式首次启动时，会把内置示例配置复制到当前系统用户目录下的 `config/local.json`，然后从那里读取。

最少要确认这些值：

- `cloudRelay.url`
- `cloudRelay.authToken`
- `qianxun.safekey`
- `bridgeId`

## 启动方式

命令行模式：

```bash
npm start
```

桌面 Agent 模式：

```bash
npm run agent:desktop
```

如果只是校验配置：

```bash
npm run check
```

## 千寻配置

在千寻中把反向 WebSocket 地址指向：

```text
ws://127.0.0.1:8799/qxpro/reverse-ws
```

如果本地 Agent 已经启动，也可以直接看状态页中显示的反向 WebSocket 地址。

## 本地群成员映射

默认文件位置：

- 群成员缓存：[config/data/group-members.json](F:/天迹/config/data/group-members.json)
- 别名覆盖：[config/data/group-aliases.json](F:/天迹/config/data/group-aliases.json)

别名结构示例：

```json
{
  "global": {
    "wxid_xxx": "张三"
  },
  "groups": {
    "123456@chatroom": {
      "wxid_yyy": "李四-销售"
    }
  }
}
```

## 当前云端协议

本地桥会向云端发送：

- `hello`
- `status`
- `event`

云端可回发：

- `wechat.send_text`
- `wechat.refresh_group_members`
- `wechat.refresh_group_list`
- `wechat.lookup_member_name`
- `wechat.qianxun_api`

## 千寻文档依据

- [反向 WebSocket 接入](https://daenmax.github.io/qxpro-doc/doc/devByWebSocket/)
- [收到消息 recvMsg](https://daenmax.github.io/qxpro-doc/doc/wechat/recvMsg/)
- [登录成功 loginSuccess](https://daenmax.github.io/qxpro-doc/doc/wechat/loginSuccess/)
- [群成员变动 groupMemberChanges](https://daenmax.github.io/qxpro-doc/doc/wechat/groupMemberChanges/)
- [获取群成员列表 getMemberList](https://daenmax.github.io/qxpro-doc/doc/wechat/getMemberList/)
- [获取群成员昵称 getMemberNick](https://daenmax.github.io/qxpro-doc/doc/wechat/getMemberNick/)
- [发送文本 sendText](https://daenmax.github.io/qxpro-doc/doc/wechat/sendText/)
- [获取群聊列表 getGroupList](https://daenmax.github.io/qxpro-doc/doc/wechat/getGroupList/)
