// 由 scripts/sync_snippets.py 从 SDK lessons 源码生成（connect 已内联，反斜杠已转义）；改代码请改源码后重跑脚本
export const exceptionsAndCleanup = {
  title: "watch_status.py",
  code: `import time

import pymotion as pm


# 读一次状态，把整包里八个字段全打出来。数据过期会自己抛错，交给外面的 except 接住
def read_status(robot):
    """读一次状态，把整包里八个字段全打出来。数据过期会自己抛错，交给外面的 except 接住。"""
    status = robot.status()                      # 读一次状态
    print("{")
    print(f'  "device_id": "{status.device_id}",')          # 设备编号
    print(f'  "state": "{status.state}",')                  # 设备状态
    print(f'  "lease_active": {status.lease_active},')      # 是否持有控制权
    print(f'  "estop_latched": {status.estop_latched},')    # 急停是否锁存，按下会一直锁着
    print(f'  "estop_reason": "{status.estop_reason}",')    # 急停原因，没触发是空字符串
    print(f'  "fault_latched": {status.fault_latched},')    # 故障是否锁存
    print(f'  "fault_reason": "{status.fault_reason}",')    # 故障原因，没触发是空字符串
    print(f'  "age": {status.age}')                         # 数据有多旧，单位秒
    print("}")


def main():
    """连上以后每秒读一次；中途 Ctrl-C 或通信中断，都由 finally 收尾。"""
    robot = pm.lite.connect() # 连不上就整个退出，没有资源需要收尾

    try:
        for i in range(20):                                 # 20 轮里可以断开 USB 或按 Ctrl+C 造成异常
            read_status(robot)                              # 持续读状态
            time.sleep(1.0)                                 # 每轮停 1 秒
    except KeyboardInterrupt:
        print("被 Ctrl-C 打断")
    except pm.lite.LiteError as exc:                        # 只接 SDK 冒出来的错
        print(f"出错: {exc}")
    finally:
        robot.close()                                       # 不管上面怎么结束，这里都会执行


if __name__ == "__main__":
    main()`,
  folds: [
    { label: "def read_status(robot):", from: 7, to: 19, defaultOpen: false },
  ],
}
