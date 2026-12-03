# Styling-破风者 / Styling Stormbreakers

React、TypeScript 与 Three.js 编写的双语帆船海战游戏。Node.js 同时提供网页和 WebSocket 服务。船模、海水、天空、插图和 Web Audio 音效均由程序生成。

## 本地运行

需要 Node.js 22.12 或以上版本。

```sh
npm ci
npm run dev
```

打开 http://localhost:5173 。同一局域网内的手机可以访问电脑局域网 IP 的同一端口。

```sh
npm test
npm run build
npm start
```

生产实例默认监听 4173 端口，可通过 `PORT` 环境变量设置。健康检查为 `/healthz`，联机端点为同源 `/ws`。

## 操作

W/S 前进和倒航，A/D 左右转向，Q/E 分别发射左右舷炮。空格冲刺，R 修复，Esc 打开菜单。触屏按住自己的船拖动，松手停船，另一根手指可以点炮钮。金色宝箱加 35 分，击沉敌舰加 100 分，绿色补给桶修船并重置冷却。三分钟结束时按积分排名，同分并列。

创建房间后可点小地图下方的六位房间码复制。好友选择「房间码加入」即可参战。每房六个舰位，真人与电脑可以交接。练习支持暂停，联机由服务器持续计时。

## Render 免费实例

控制台部署可选官方 `docker.io/library/node:22-bookworm-slim` 镜像，选择 Free Web Service，以 `/healthz` 检查健康状态。构建后运行以下命令生成部署包。

```sh
node scripts/render-bundle.mjs /tmp/game.b64
```

将文件内容保存到服务的 Secret Files，文件名为 `game.b64`。Docker Command 为

```sh
/bin/sh -c 'set -e; mkdir -p /tmp/stormbreakers; base64 -d /etc/secrets/game.b64 | tar -xz -C /tmp/stormbreakers; cd /tmp/stormbreakers; exec node dist-server/server.mjs'
```

更新本实例时重新构建，替换 `game.b64` 并部署。若后续使用 Git 仓库部署，根目录的 `render.yaml` 提供对应的原生 Node 免费 Web Service 配置。对局保存在内存中，服务重启后房间会关闭。
