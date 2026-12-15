// 由 scripts/sync_snippets.py 从 SDK lessons 源码生成（connect 已内联，反斜杠已转义）；改代码请改源码后重跑脚本
export const qrStation = {
  title: "qr_station.py",
  code: `import time

import cv2
import pymotion as pm

from camera import Camera, log_message     # 引用例程26的摄像头类和统一日志函数
from differential_drive import drive       # 引用例程16的差速下发函数
from line_control import line_tracker_to_vw  # 引用例程15的五路分类和转向函数
from qr_observation import check_qr_state, draw_qr_marks, find_qr  # 引用例程29的连续识别和绘画

# --- 本例程可调整的参数 ---
V = 100           # 默认循迹速度，单位毫米/秒
SLOW_V = 60       # 站台任务中的减速速度，单位毫米/秒
K = 25            # 五路偏差每增加一格，W增加25度/秒
LOST_FRAMES = 10  # 连续10张新图未识别到站台，才确认离开


# 循迹遇到站台时减速，二维码离开后停机8秒，再恢复循迹
def run(camera, data_queue, commands):
    """循迹遇到站台时减速，二维码离开后停机8秒，再恢复循迹。"""
    state = "normal"                                        # normal正常循迹，slow减速
    missing_count = None                                    # 连续未识别站台的新图帧数，None表示尚未看到站台

    while True:
        # 第一步：等待五路新数据，再取得最新图片
        sensor_data = data_queue.read(timeout=0.5, source="line_tracker", mode="latest")  # 只取五路最新事件
        image = camera.latest()                             # 只返回未处理的新图片，否则返回None
        qr_data = None
        if image is not None:
            qr_data = find_qr(image)                        # 调用例程28的二维码识别函数
            marked_image = draw_qr_marks(image, qr_data)
            camera.show_image(marked_image, "QR station - Esc to close", 0.4)

        # 第二步：处理正常和减速两个阶段
        if state == "normal" and qr_data is not None and (qr_data["text"] == "STATION_A" or qr_data["text"] == "STATION_B"):
            station_name = qr_data["text"]
            _, missing_count = check_qr_state(qr_data, station_name, None, LOST_FRAMES)
            state = "slow"                                  # 识别到站台，本轮开始减速
            log_message("INFO", "station", f"站台: {station_name}  状态: slow")
        elif state == "slow" and image is not None:
            # 只对新图计数；暂时没有新帧时，missing_count保持不变
            qr_state, missing_count = check_qr_state(qr_data, station_name, missing_count, LOST_FRAMES)
            if qr_state == "lost":
                log_message("INFO", "station", f"站台: {station_name}  状态: stop")
                time.sleep(8)                               # 停止下发，旧命令0.35秒后自动失效
                state = "normal"
                log_message("INFO", "station", f"站台: {station_name}  状态: normal")
                continue                                    # 重新读取最新图片和五路数据后再恢复循迹

        # 第三步：按当前阶段选择速度，再用五路数据计算双轮转速并下发
        speed = SLOW_V if state == "slow" else V
        if sensor_data is None:
            v, w, line_state = 0, 0, "waiting"              # 五路超时时归零，不使用上一轮的数据
        else:
            v, w, line_state = line_tracker_to_vw(sensor_data.data.is_detected, speed, K)  # 复用例程15的循迹计算
        if image is None:
            v, w = 0, 0                                     # 无图时同时归零V/W，偏离线中心也不转动

        left_rpm, right_rpm = drive(commands, v, w)         # 沿用例程16的差速换算和电机命令下发

        if line_state == "lost":
            log_message("INFO", "line", "路线断开，停止并结束运行")
            return                                          # 已发送零速度，结束run并依次退出外层with
        if cv2.waitKey(1) == 27:
            return                                          # Esc结束run，外层with随后停止实时控制并释放连接


def main():
    """连接摄像头、五路和双轮，运行循迹站台演示。"""
    try:
        with Camera() as camera:
            with pm.lite.connect() as robot:
                with robot.control():
                    # 打开实时控制会话；M3左轮、M4右轮
                    with robot.realtime.open(data_sources=("line_tracker",), command_targets={"motor_speeds": (3, 4)}) as session:
                        run(camera, session.data, session.commands)
    except (ValueError, pm.lite.LiteError) as exc:
        log_message("ERROR", "station", f"{type(exc).__name__}: {exc}")
    except KeyboardInterrupt:
        log_message("INFO", "station", "Ctrl+C主动停机")
    finally:
        cv2.destroyAllWindows()


if __name__ == "__main__":
    main()`,
  folds: [
    { label: "def run(camera, data_queue, commands):", from: 19, to: 65, defaultOpen: false },
  ],
}
