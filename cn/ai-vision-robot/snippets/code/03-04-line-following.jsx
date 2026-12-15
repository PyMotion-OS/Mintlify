// 由 scripts/sync_snippets.py 从 SDK lessons 源码生成（connect 已内联，反斜杠已转义）；改代码请改源码后重跑脚本
export const lineFollowing = {
  title: "line_following.py",
  code: `import pymotion as pm

from differential_drive import PORT_LEFT, PORT_RIGHT, drive  # 复用例程11产出的差速封装
from line_control import PATTERN_NAMES, line_tracker_to_vw  # 引用例程15产出的分类和运动计算


# --- 本例程可调整的参数 ---
V = 80                                     # 基础前进速度，毫米/秒
K = 25                                     # 转弯增益，每一格偏差增加 25 度/秒的 W

# 持续把最新五路数据换成 V/W 和双轮转速，再发送双轮目标
def run(data_queue, commands):
    """持续把最新五路数据换成 V/W 和双轮转速，再发送双轮目标。"""
    last_motion = None

    while True:                                             # 条件一直为真，所以持续进行循迹控制
        # 只取五路最新事件，最多等待 0.3 秒；没有新数据时让双轮归零
        tracker_event = data_queue.read(timeout=0.3, source="line_tracker", mode="latest")
        if tracker_event is None:
            v, w, pattern_type = 0, 0, "waiting"            # V/W 归零，使双轮目标也归零
        else:
            # 调用例程 15 的函数，把五路状态换成 V、W 和图案分类
            v, w, pattern_type = line_tracker_to_vw(tracker_event.data.is_detected, V, K)

        # 调用例程 11 的差速函数，把 V/W 换成左右轮转速并发送双轮目标
        left_rpm, right_rpm = drive(commands, v, w)

        current_motion = (pattern_type, left_rpm, right_rpm)
        if current_motion != last_motion:                   # 状态或双轮转速变化时才打印
            print(
                f"分类: {PATTERN_NAMES[pattern_type]}  "
                f"左轮: {left_rpm} RPM  右轮: {right_rpm} RPM"
            )
            last_motion = current_motion


def main():
    """连接机器人，根据五路循迹数据持续调整双轮转速。"""
    try:
        with pm.lite.connect() as robot:
            with robot.control():
                # 打开实时控制会话
                with robot.realtime.open(data_sources=("line_tracker",), command_targets={"motor_speeds": (PORT_LEFT, PORT_RIGHT)}) as session:
                    run(session.data, session.commands)
    except KeyboardInterrupt:
        print("Ctrl+C 主动停机")
    except pm.lite.LiteError as exc:
        print(f"出错: {type(exc).__name__}: {exc}")


if __name__ == "__main__":
    main()`,
  folds: [
    { label: "def run(data_queue, commands):", from: 12, to: 34, defaultOpen: false },
  ],
}
