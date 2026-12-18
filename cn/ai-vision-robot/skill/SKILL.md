# PyMotion Robot · SKILL

这是一份写给 AI 工具（Claude Code、Cursor 等）看的产品说明书。把本文件交给 AI，AI 就能理解这台 Robot 怎么连、每个例程怎么跑、参数什么含义，进而帮你完成环境配置、修改例程、解释代码。

> 用法：把本 SKILL 全文放进 AI 工具的上下文（或保存为 `.md` 文件交给 AI）。

## 产品定位

AI Vision Robot 是一台面向编程教学的视觉小车，是 PyMotion Lite 控制器的生态产品。车上有两块板：

- **PyMotion Lite 控制器**：管电机、舵机、传感器，电脑通过 **Wi-Fi** 或 USB 连接它
- **树莓派**：运行课程、摄像头视觉与 AI；模块 1～3 通过 SSH 在树莓派上运行，树莓派与控制器出厂已通过 USB 连接

Python 侧通过 `pymotion` SDK 的 `lite` 接口与 Robot 通信。Robot 手册默认读者已经完成环境配置，从 `hello_robot.py` 开始，每页只教一件事。

## 环境配置（引用基础手册，不重复）

**AI 配环境时，不要自己编步骤，去查 PyMotion Lite 使用手册（基础手册）的对应章节**：

| 要做的事 | 看哪个章节 | 要点 |
| --- | --- | --- |
| 装 SDK、装 VS Code、验证环境 | Lite 手册 2.1 安装开发环境 | Windows 用 `install.bat`，Ubuntu 用 `setup-ubuntu.sh`；都是 ZIP 完整解压、本地 wheel 离线安装 |
| 配网（AP 配网 + Token） | Lite 手册 2.1.5 | 连接 `PyMotion-Lite-XXXX` 热点 → `http://192.168.4.1:8787/wifi/setup` 填 Wi-Fi 名/密码/服务地址/Token |
| 查设备、连设备 | Lite 手册 2.2 发现与连接 | `pm.lite.list_devices()` 扫描；`pm.lite.connect()` 连接 |
| 跑通第一个例程 | Lite 手册 2.3 简单例程运行 | 先 `pymotion doctor --offline` 再跑 `01-pymotion-lite.py` |

基础手册章节路径（以部署后的 URL 为准）：

- `.../cn/py-motion-lite/2/01-development-environment`
- `.../cn/py-motion-lite/2/02-discovery-and-connection`
- `.../cn/py-motion-lite/2/03-run-simple-examples`

**Token 的处理**：USB 模式必须设置环境变量 `PYMOTION_AUTH_TOKEN`，缺失会抛 `AuthenticationError`；出厂默认 `123456`。优先用环境变量，或 `connect(auth_token=...)` 传入。Wi-Fi 模式实测不设也能连。

## 连接方式（Robot 手册的关键区别）

Robot 手册模块 1～3 统一使用 USB，SSH 登录树莓派后在 `~/Desktop/robot/.venv` 中运行。模块 4～7 暂保留原有 WiFi 示例，模块 8 使用 USB；不要把模块 1～3 改回 WiFi。

- **WiFi**：电脑与 Robot 接入同一网络，在电脑上直接运行代码，例程里 `transport="wifi"`
- **USB**：树莓派与控制器出厂已连接，SSH 登录树莓派后在 SDK 虚拟环境中运行代码，使用 `transport="usb"`

```python
import pymotion as pm

# 模块 1～3：在树莓派的 SDK 环境中运行，通过 USB 连接控制器
with pm.lite.connect(transport="usb", timeout=15.0) as robot:
    print(f"设备  ID: {robot.connection.device_id}")
    print(f"传输方式: {robot.connection.transport}")
```

- `transport`：模块 1～3 使用 `"usb"`
- `timeout`：连接最长等待时间（秒），局域网 10～20 秒足够
- `robot.connection.device_id`：12 位设备 ID，每台唯一
- `robot.connection.transport`：本次实际使用的连接方式

**写代码时的约定**（Robot 手册规范，AI 照着做）：

- 1.1 使用单行 `TRANSPORT = "usb"`；1.2 至模块 3 直接内联 `connect(transport="usb", timeout=15.0)`，不再保留 WiFi/USB 二选一或切换注释
- 不写 `data_queue.read(timeout=...)` 之外的多余默认参数（如 `max_age`）

## 例程清单（模块一）

模块一是「Robot 与 Python 基础」，8 个例程，每个学一个 Python 概念 + 一个 Robot 能力：

| 例程 | 主题 | 学到的 Python | 学到的 Robot 能力 |
| --- | --- | --- | --- |
| 1.1 | 连接 Robot | `import`、`with`、`print`、`try/except` | `connect()`、读设备 ID 和传输方式 |
| 1.2 | 超声波测距 | 变量、`if/elif/else` 判断 | `robot.ultrasonic()` 读前方距离 |
| 1.3 | 循迹与循环 | `for` 循环、`list`、`time.sleep` | 五路循迹传感器持续采样 |
| 1.4 | IMU 与字典 | `dict` 键值存取、`.items()` 遍历 | `robot.imu()` 读加速度、角速度和姿态 |
| 1.5 | 电压与函数 | `def` 自定义函数 | `robot.battery()` 读电池电压 |
| 1.6 | 状态与异常清理 | `try/except/finally` | 读设备状态包 |
| 1.7 | 电机与类 | `class`、`with` 上下文管理器 | 电机前进、后退，进出自动停机 |
| 1.8 | 双舵机与计时 | `time.monotonic()` 计时 | PWM 舵机转到指定角度 |

**每个例程的完整代码**：AI 需要具体例程代码时，去查 Robot 手册对应页面（`.../cn/ai-vision-robot/01-python-basics/0X-.../index`），以页面里的 `hello_robot.py` / `check_distance.py` 等完整示例为准，不要凭记忆编。

## 安全约定

- AI 动手前应先说明要做什么；动作类命令（连接、控制电机/舵机、修改例程）需用户确认后再执行
- 控制电机/舵机前，确认周围无障碍、机器人不会冲出去伤人损物
- 不要把真实 Token 写进要分享的示例、截图或公开仓库
