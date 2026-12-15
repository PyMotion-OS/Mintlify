// 由 scripts/sync_snippets.py 从 SDK lessons 源码生成（connect 已内联，反斜杠已转义）；改代码请改源码后重跑脚本
export const loopsAndLists = {
  title: "read_tracker.py",
  code: `import time

import pymotion as pm


def main():
    """连上后先看一次五路读数的结构，再读 10 轮存进列表，最后逐轮打印。"""
    try:
        with pm.lite.connect() as robot:
            tracker_line_data = robot.line_tracker()          # 获取一次五路循迹数据，看返回内容
            print("五路传感器的数据结构：")
            print("{")
            print(f'  "is_detected": {tracker_line_data.is_detected},')  # 五路是否压到黑线
            print(f'  "state": "{tracker_line_data.state}",')            # valid 表示已经得到数据
            print(f'  "valid": {tracker_line_data.valid},')              # 数据能不能使用
            print(f'  "age": {tracker_line_data.age}')                   # 数据有多旧，单位为秒
            print("}")

            rows = []                                       # 空列表，用来存每一轮的五路的探测数据
            for i in range(10):
                tracker_line_data = robot.line_tracker()      # 获取一次五路循迹数据
                if tracker_line_data.valid:                 # 有效才存进列表
                    rows.append(list(tracker_line_data.is_detected))     # 存这一轮五路，True 表示压到黑线
                time.sleep(0.3)                             # 读取间隔 0.3s

            for row in rows:                                # 循环打印列表里的数据
                print(row)

    except pm.lite.LiteError as exc:
        print(f"连接失败: {exc}")


if __name__ == "__main__":
    main()`,
  folds: [

  ],
}
