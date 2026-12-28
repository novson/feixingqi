# 在线飞行棋

2–8 人实时在线飞行棋。房间约局、AI 补位、掉线自动托管。**不设账号密码 —— 填个昵称就能进房间开玩**（昵称存在浏览器本地，刷新/重连自动回座）。

## 已实现

- **棋盘与 UI**：飞行俱乐部主题；四人使用连续 56 格经典十字棋盘，2/3/5–8 人使用均匀环形棋盘。每队独立机库、终点通道、飞机编号；服务器真实走法预览、逐格移动、起飞/跳跃/飞棋动画、撞击与着陆提示。移动端操作台和棋盘同屏，支持键盘、可关闭音效及减少动效。
- **三种模式**：经典航线（6 点起飞）、极速起飞（1/6 点起飞，默认推荐 2 架）、空战狂欢（1/6 点起飞，撞击奖励额外掷骰，单次行动链最多 3 次）。所有队伍起飞均享受同等基础跳格，避免绝对格颜色造成的起飞优势。
- **规则**：掷 6 连掷（最多 3 次），同色跳格，机场飞越 14 格后再跳，撞子送回机库，终点需精确点数。规则始终由服务器裁决。
- **人数**：2–8 人同局，每人 1–6 架独立飞机；起飞点按人数沿外圈等距分布。
- **玩法**：一键极速 AI 练习，休闲/战术两种 AI 强度（战术 AI 枚举对手的合法掷骰结果预测危险格），实时排名进度与战况、房间内快捷表情互动，结算统计、房主可在原房间直接续局（轮换先手）。大厅有 AI 补满仍可由好友替换 AI。
- **房间**：4 位房间码加入、房主开局、大厅增减 AI、观战、局中离房自动交 AI 托管
- **实时**：WebSocket 推送整局快照，断线自动重连；回合超时自动行动（默认 25 秒，离线玩家 5 秒托管）
- **无账号**：昵称 1–16 字即入座，座位身份用 `playerId + reconnectToken` 记在本地，刷新页面自动回座

## 一键启动

```bash
docker compose up -d --build
```

浏览器打开 `http://服务器IP:8080`。停止：`docker compose down`。

## 本地开发

要求 Node.js 20+：

```bash
cd server && npm install && npm run dev     # 后端 :8080，同时托管已构建的 web/dist
cd web && npm install && npm run dev        # 前端 :5173，代理 /api 与 /ws 到 8080
```

只跑前端时后端也要开着（接口和 WebSocket 都在 8080）。

## 测试与构建

```bash
cd server && npm test
cd web && npm test && npm run build
```

## 环境变量

| 变量 | 默认 | 说明 |
|---|---|---|
| `PORT` | 8080 | 服务端口 |
| `FLY_ALLOWED_ORIGINS` | `*` | CORS 允许来源，逗号分隔 |
| `FLY_TURN_SECONDS` | 25 | 玩家回合时限（秒），超时自动行动 |
| `FLY_AWAY_SECONDS` | 5 | 离线玩家托管前的等待（秒） |
| `FLY_AI_THINK_MS` | 900 | AI 出手思考时间（毫秒） |

## 主要接口

| 方法 | 路径 | 说明 |
|---|---|---|
| GET | `/api/rooms` | 房间列表 |
| POST | `/api/rooms` | 创建房间（body 带 `hostNickname`） |
| POST | `/api/rooms/{id}/join` | 加入房间（body 带 `nickname`） |
| GET | `/api/rooms/{id}` | 房间完整状态 |
| POST | `/api/rooms/{id}/ai` | 房主调整 AI 数量 |
| POST | `/api/rooms/{id}/start` | 开局 |
| POST | `/api/rooms/{id}/rematch` | 已结束对局的房主发起下一轮 |
| POST | `/api/rooms/{id}/react` | 快捷表情（白名单、2.5 秒限流） |
| POST | `/api/rooms/{id}/roll` | 掷骰 |
| POST | `/api/rooms/{id}/move` | 走子（body 带 `plane`） |
| POST | `/api/rooms/{id}/leave` | 离房 |
| POST | `/api/rooms/{id}/resume` | 刷新页面后回到座位 |
| WS | `/ws` | 订阅 `{t:'sub', roomId}`，接收 `{t:'state', room}` |

## 服务器部署（139.224.254.109）

与已有的 poker-game 共存：共用 nginx 的 80 端口，用 `/feixingqi/` 路径前缀区分，
poker 仍然占用 `/`、`/api/`、`/ws`。飞行棋只监听 `127.0.0.1:18090`，不开新的公网端口。

| 项目 | 位置 |
|---|---|
| 程序 | `/opt/feixingqi/server`、`/opt/feixingqi/web/dist` |
| 运行用户 | `feixingqi` |
| 监听 | `127.0.0.1:18090` |
| systemd | `/etc/systemd/system/feixingqi.service`（开机自启 + `Restart=always` 故障自动拉起） |
| nginx | `/etc/nginx/default.d/feixingqi.conf`（`/feixingqi/` → 静态，`/feixingqi/api/`、`/feixingqi/ws` → 反代） |

访问地址：**http://139.224.254.109/feixingqi/**

常用命令：

```bash
systemctl status feixingqi      # 看状态
systemctl restart feixingqi     # 重启
journalctl -u feixingqi -f      # 看日志
nginx -t && systemctl reload nginx   # 改完 nginx 配置后优雅重载
```

服务由 systemd 托管，不用 `nohup` / 手动后台进程：`Restart=always`（崩溃、被杀、
异常退出都会自动拉起，间隔 3 秒）、`StartLimitBurst=10 / 5 分钟`（连续失败 10 次才放弃，
避免死循环重启）、`MemoryMax=512M`、`enabled` 开机自启。实测 `kill -9` 后 3 秒内自动恢复。

改完代码后一条命令更新（会跑前端测试、构建、上传、重启）：

```bash
./deploy/deploy.sh
```

手动部署时前端要按子路径构建，否则资源路径会 404：

```bash
cd web && npm run build -- --mode subpath
```

## 项目结构

```text
server/   Node 后端：规则引擎（rules.js）、对局状态机（game.js）、房间编排与 AI（rooms.js/ai.js）
web/      Vue 3 前端：昵称入口、大厅、SVG 棋盘（services/board.js 是几何的唯一来源）
Dockerfile / compose.yml  一键部署
```

## 规则细节

- 位置编码：`-1` 机库，`0–55` 外圈（相对自己起飞点），`56–61` 终点通道，`62` 到家
- 颜色：外圈格子按人数循环着色，跳棋距离 = 人数（4 人即经典 4 格，也可在房间设置里固定 4 格）。起飞点在实际格子颜色上叠加队色标志；起飞时统一享受一次基础跳格。
- 飞机场：每位玩家一段航线中间，飞越 14 格（四分之一圈），落地后再前进一个跳格距离。地图的虚线连接真实入口和落点。
- 连掷：掷出 6 点可以继续掷；空战模式撞击也可能额外奖励一次。每个连续行动链最多掷 3 次，之后交出行动权。
- 结束：默认第一位玩家全部飞机到家即结束，可改为打到只剩一人

### 真实浏览器回归（可选）

在项目根目录构建前端后运行本地测试专用服务（固定骰子序列，不进入生产服务器）：

```bash
(cd web && npm ci && npm run build)
(cd server && npm ci)
node scripts/ui-fixture.mjs
# 另一个终端：
python -m pip install playwright
python -m playwright install chromium
python scripts/ui-smoke.py
```

脚本验证昵称入场、一键 AI 对局、合法走法轨迹、棋盘点击和连续行动、390px 移动端主要按钮可见、8×6 独立机位、好友替换 AI、WebSocket 状态同步及刷新回座。截图默认保存到 `/tmp/flight-preview`。
