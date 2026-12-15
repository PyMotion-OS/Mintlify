// 由 scripts/sync_snippets.py 从 SDK lessons 源码生成（connect 已内联，反斜杠已转义）；改代码请改源码后重跑脚本
export const connectWifi = {
  title: "hello_robot.py",
  code: `import sys
from pathlib import Path

import pymotion as pm

DEVICE_NAME = "AI Vision Robot"            # 设备名称


def main():
    """打印运行环境，连接Robot，读取robot信息后自动断开。"""
    print(f"Python: {sys.version.split()[0]} ({sys.executable})")
    print(f"SDK:    {pm.lite.__version__} ({Path(pm.__file__).resolve()})")
    print()

    try:
        with pm.lite.connect() as robot:
            print(f"设备别名: {DEVICE_NAME}")
            print(f"设备  ID: {robot.connection.device_id}")
            print(f"传输方式: {robot.connection.transport}")
    except pm.lite.LiteError as exc:
        print(f"结果: 连接失败（{exc}）")


if __name__ == "__main__":
    main()`,
  folds: [

  ],
}
