// 由 scripts/sync_snippets.py 从 SDK lessons 源码生成（connect 已内联，反斜杠已转义）；改代码请改源码后重跑脚本
export const obstacleStop = {
  title: "obstacle_stop.py",
  code: `import pymotion as pm

from differential_drive import PORT_LEFT, PORT_RIGHT, drive

# --- 本例程可调整的参数 ---
STOP_DISTANCE = 100                        # 停机距离，单位毫米
SLOW_DISTANCE = 250                        # 减速距离，单位毫米
NORMAL_V = 105                             # 正常前进速度，毫米/秒（105 约对应 30 RPM）
SLOW_V = 52                                # 减速前进速度，毫米/秒（52 约对应 15 RPM）


# 根据超声波状态和距离选择正常、减速或停机
def choose_v(ultrasonic_data):
    """根据超声波状态和距离选择前进速度。"""
    if ultrasonic_data is None:                             # 还没有收到这一路数据
        return 0, "等待数据"

    if ultrasonic_data.state == "no_echo":                 # 本例程把无回波作为未测到障碍，保持正常速度
        return NORMAL_V, "未测到障碍"

    if not ultrasonic_data.valid:                           # 其他不可用状态把速度设为 0
        return 0, "数据无效"

    if ultrasonic_data.distance <= STOP_DISTANCE:           # 距离过近时速度设为 0
        return 0, "停机"

    if ultrasonic_data.distance < SLOW_DISTANCE:            # 进入减速区间时降低速度
        return SLOW_V, "减速"

    return NORMAL_V, "正常"                                 # 距离较远时保持正常速度


# 持续获取距离、选择速度、发送双轮目标并打印状态变化
def run(data_queue, commands):
    """持续获取距离、选择速度、发送双轮目标并打印状态变化。"""
    last_state = None

    while True:
        ultrasonic = data_queue.read(timeout=0.3, source="ultrasonic", mode="latest")
        data = ultrasonic.data if ultrasonic is not None else None
        v, state = choose_v(data)
        drive(commands, v, 0)                                # W=0 表示直行

        if state != last_state:                             # 当前状态改变时才打印，并保存为上一次状态
            print(f"状态: {state}  距离(mm): {data.distance if data is not None else None}  目标: {v} mm/s")
            last_state = state

def main():
    """连接机器人，持续根据前方距离调整双轮转速。"""
    try:
        with pm.lite.connect() as robot:
            with robot.control():
                # 打开实时控制会话，加入定时接收传感器功能
                with robot.realtime.open(data_sources=("ultrasonic",), command_targets={"motor_speeds": (PORT_LEFT, PORT_RIGHT)}) as session:
                    run(session.data, session.commands)
    except KeyboardInterrupt:
        print("Ctrl+C 主动停机")


if __name__ == "__main__":
    main()`,
  folds: [
    { label: "def choose_v(ultrasonic_data):", from: 13, to: 30, defaultOpen: false },
    { label: "def run(data_queue, commands):", from: 34, to: 46, defaultOpen: false },
  ],
}
