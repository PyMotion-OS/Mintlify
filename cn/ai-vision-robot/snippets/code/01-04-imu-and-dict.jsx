// 由 scripts/sync_snippets.py 从 SDK lessons 源码生成（connect 已内联，反斜杠已转义）；改代码请改源码后重跑脚本
export const imuAndDict = {
  title: "read_imu.py",
  code: `"""读取一次 IMU，并用字典整理三组传感器数据。

本课新增两个知识点：
1. Python 字典：用键名组织一组相关数据；
2. Lite IMU：一次性读取加速度、角速度和姿态。
"""

import pymotion as pm


def main():
    """连接后读取一次 IMU，并把三组数据放进同一个字典。"""
    try:
        with pm.lite.connect() as robot:
            # IMU 是只读传感器，不需要 robot.control()
            imu = robot.imu(max_age=0.5)

            # 字典适合组织“同一来源、不同含义”的数据
            imu_data = {
                "acceleration": imu.acceleration,       # 加速度，单位 mm/s²
                "angular_velocity": imu.angular_velocity,  # 角速度，单位 rad/s
                "orientation": imu.orientation,         # 姿态，包含 roll / pitch
            }

            for name, value in imu_data.items():
                if value is None:
                    print(f"{name}: unavailable")
                else:
                    print(f"{name}: {value}")

    except pm.lite.LiteError as exc:
        print(f"连接失败: {exc}")


if __name__ == "__main__":
    main()`,
  folds: [
  ],
}
