// 由 scripts/sync_snippets.py 从 SDK lessons 源码生成（connect 已内联，反斜杠已转义）；改代码请改源码后重跑脚本
export const safeLineFollowing = {
  title: "safe_line_following.py",
  code: `import pymotion as pm

from differential_drive import PORT_LEFT, PORT_RIGHT, drive  # 复用例程11产出的差速封装
from line_control import PATTERN_NAMES, line_tracker_to_vw  # 引用例程16的循迹控制
from obstacle_policy import OBSTACLE_NAMES, ultrasonic_to_vw  # 引用避障名称和距离策略


# --- 本例程可调整的参数 ---
V = 80                                     # 基础前进速度，毫米/秒
K = 25                                     # 转弯增益，每一格偏差增加 25 度/秒的 W

# 依次进行循迹、避障和差速计算，丢线时发送双轮 0 并结束
def run(data_queue, commands):
    """依次进行循迹、避障和差速计算，丢线时发送双轮 0 并结束。"""
    last_motion = None

    while True:                                             # 条件一直为真，所以持续进行安全循迹
        # 两路分别取最新事件；任何一路在 0.3 秒内没有新事件，本轮都先停车等待
        tracker_event = data_queue.read(timeout=0.3, source="line_tracker", mode="latest")
        ultrasonic_event = data_queue.read(timeout=0.3, source="ultrasonic", mode="latest")

        v, w, pattern_type, obstacle_state = 0, 0, "waiting", "waiting"
        distance_text = "未收到"
        if tracker_event is not None and ultrasonic_event is not None:
            tracker_line_data = tracker_event.data
            ultrasonic_data = ultrasonic_event.data

            # 第一步：调用例程 15 的函数，把五路状态换成 V、W 和图案分类
            v, w, pattern_type = line_tracker_to_vw(tracker_line_data.is_detected, V, K)
            # 第二步：使用例程 13 的规则，根据距离保持、减半或归零 V/W
            v, w, obstacle_state = ultrasonic_to_vw(ultrasonic_data, v, w)
            distance_text = "无回波"
            if ultrasonic_data.distance is not None:        # 有具体距离时显示数值和毫米单位
                distance_text = f"{ultrasonic_data.distance} mm"

        # 第三步：调用例程 11 的差速函数，把最终 V/W 换成左右轮转速并发送
        left_rpm, right_rpm = drive(commands, v, w)

        current_motion = (pattern_type, obstacle_state, left_rpm, right_rpm)
        if current_motion != last_motion:                   # 状态或双轮转速变化时才打印
            print(
                f"分类: {PATTERN_NAMES[pattern_type]}  "
                f"避障: {OBSTACLE_NAMES[obstacle_state]}  距离: {distance_text}\\n"
                f"左轮: {left_rpm} RPM  右轮: {right_rpm} RPM"
            )
            last_motion = current_motion

        if pattern_type == "lost":                          # 前面已经发送双轮 0，结束 run() 后三个 with 会依次退出
            print("丢失循迹线，程序结束")
            return


def main():
    """连接机器人，结合五路循迹和超声波避障控制双轮。"""
    try:
        with pm.lite.connect() as robot:
            with robot.control():
                # 打开实时控制会话
                with robot.realtime.open(data_sources=("line_tracker", "ultrasonic"), command_targets={"motor_speeds": (PORT_LEFT, PORT_RIGHT)}) as session:
                    run(session.data, session.commands)
    except KeyboardInterrupt:
        print("Ctrl+C 主动停机")
    except pm.lite.LiteError as exc:
        print(f"出错: {type(exc).__name__}: {exc}")


if __name__ == "__main__":
    main()`,
  folds: [
    { label: "def run(data_queue, commands):", from: 13, to: 50, defaultOpen: false },
  ],
}
