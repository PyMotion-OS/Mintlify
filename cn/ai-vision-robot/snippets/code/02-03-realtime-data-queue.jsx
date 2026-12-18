// 由 scripts/sync_snippets.py 从 SDK lessons 源码生成（connect 已内联，反斜杠已转义）；改代码请改源码后重跑脚本
export const realtimeDataQueue = {
  title: "realtime_data_queue.py",
  code: `from pprint import pprint                  # 让字典按结构换行显示

import pymotion as pm


def main():
    """分别读取三种传感器的最新事件，并打印事件结构。"""
    with pm.lite.connect() as robot:
        # 打开实时数据会话；队列仍在后台接收数据，read() 按来源取事件
        with robot.realtime.open(
            data_sources=("ultrasonic", "line_tracker", "imu")     # 同时接收超声波、五路循迹和 IMU 数据
        ) as session:
            # source 只取指定来源；latest 跳过该来源积压的旧事件，其他来源不受影响
            ultrasonic_data = session.data.read(timeout=1.0, source="ultrasonic", mode="latest")
            tracker_line_data = session.data.read(timeout=1.0, source="line_tracker", mode="latest")
            imu_data = session.data.read(timeout=1.0, source="imu", mode="latest")

            # 三路分别等待自己的数据；任何一路 1 秒内没有匹配事件都会返回 None
            if ultrasonic_data is None or tracker_line_data is None or imu_data is None:
                raise TimeoutError("没有收齐超声波、五路循迹和 IMU 数据")

    print("session.data.read() 返回的超声波结构:")
    pprint(
        {
            "source": ultrasonic_data.source,
            "data": {
                "valid": ultrasonic_data.data.valid,
                "state": ultrasonic_data.data.state,
                "age": ultrasonic_data.data.age,
                "distance": ultrasonic_data.data.distance,
            },
            "sequence": ultrasonic_data.sequence,
            "received_monotonic": ultrasonic_data.received_monotonic,
            "age": ultrasonic_data.age,
        },
        width=120,                                          # 每行最多 120 个字符，减少不必要的换行
        sort_dicts=False,                                   # 按上面的字段顺序显示
    )
   
    print("session.data.read() 返回的五路循迹结构:")
    pprint(
        {
            "source": tracker_line_data.source,
            "data": {
                "valid": tracker_line_data.data.valid,
                "state": tracker_line_data.data.state,
                "age": tracker_line_data.data.age,
                "is_detected": tracker_line_data.data.is_detected,
            },
            "sequence": tracker_line_data.sequence,
            "received_monotonic": tracker_line_data.received_monotonic,
            "age": tracker_line_data.age,
        },
        width=120,
        sort_dicts=False,
    )

    print("session.data.read() 返回的 IMU 结构:")
    pprint(
        {
            "source": imu_data.source,
            "data": {
                "valid": imu_data.data.valid,
                "state": imu_data.data.state,
                "age": imu_data.data.age,
                "acceleration": imu_data.data.acceleration,
                "angular_velocity": imu_data.data.angular_velocity,
                "orientation": imu_data.data.orientation,
            },
            "sequence": imu_data.sequence,
            "received_monotonic": imu_data.received_monotonic,
            "age": imu_data.age,
        },
        width=120,
        sort_dicts=False,
    )


if __name__ == "__main__":
    main()`,
  folds: [
  ],
}
