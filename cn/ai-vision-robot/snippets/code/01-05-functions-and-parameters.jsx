// 由 scripts/sync_snippets.py 从 SDK lessons 源码生成（connect 已内联，反斜杠已转义）；改代码请改源码后重跑脚本
export const functionsAndParameters = {
  title: "battery_check.py",
  code: `import time

import pymotion as pm

LOW = 10.5                                 # 告警电压，伏特
FULL = 12.5                                # 标称电压，伏特


# 电压分三档：偏低 / 一般 / 充足；读不到单独说
def check_V(V, low, full):
    """电压分三档：偏低 / 一般 / 充足；读不到单独说。"""
    if V is None:                                     # 读不到电压时给的是 None
        print("电压: 读不到（None）")
    elif V < low:                                     # 低于告警电压
        print(f"电压: {V:.2f} V，偏低")
    elif V < full:                                    # 低于标称电压
        print(f"电压: {V:.2f} V，一般")
    else:                                             # 其余都算充足
        print(f"电压: {V:.2f} V，充足")


def main():
    """连上后读三次电压，每读一次立刻判一次。"""
    try:
        with pm.lite.connect() as robot:

            for i in range(3):                              # 读三次
                power_data = robot.power()                  # 读一次电源
                check_V(power_data.voltage, LOW, FULL)      # 调用判断函数
                time.sleep(0.5)

    except pm.lite.LiteError as exc:
        print(f"连接失败: {exc}")


if __name__ == "__main__":
    main()`,
  folds: [
    { label: "def check_V(V, low, full):", from: 10, to: 19, defaultOpen: false },
  ],
}
