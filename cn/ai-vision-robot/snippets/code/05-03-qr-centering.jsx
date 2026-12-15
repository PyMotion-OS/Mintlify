// 由 scripts/sync_snippets.py 从 SDK lessons 源码生成（connect 已内联，反斜杠已转义）；改代码请改源码后重跑脚本
export const qrCentering = {
  title: "qr_centering.py",
  code: `import time

import cv2
import pymotion as pm

from camera import Camera, log_message     # 引用例程26的摄像头类和统一日志函数
from differential_drive import drive       # 引用例程16的差速下发函数
from qr_observation import draw_qr_marks, find_qr  # 吸收例程28的二维码观测和绘画函数
from servo_control import CENTER_ERROR, PORT_LEFT_RIGHT, PORT_UP_DOWN, error_to_angle, move_servos, reset_servos  # 引用舵机控制函数

# --- 本例程可调整的参数 ---
TARGET_TEXT = "GREETING"  # 只对准文字与这里相同的二维码
LOST_FRAMES = 5           # 连续5张新图未识别到目标，才确认识别中断
W = 80                    # 横向转动强度；左右轮转不动时增大这个值
SERVO_K = 5               # 纵向偏差为1时，上下舵机本轮调整5度


# 连续检查新图中的指定二维码，返回识别状态和连续未识别次数
def check_qr_state(qr_data, target_text, missing_count, lost_frames):
    """只对真正的新图调用；无新帧时不进入本函数。"""
    if target_text is None:
        return "waiting", None  # 没有指定目标时保持等待

    if qr_data["text"] == target_text:
        return "detected", 0  # 当前新图识别成功，连续未识别次数清零

    if missing_count is None:
        return "waiting", None  # 目标从未出现，继续等待第一次识别

    missing_count = min(missing_count + 1, lost_frames)  # 每张新图最多增加一次未识别计数
    if missing_count < lost_frames:
        return "missing", missing_count  # 消失帧数较少，暂时不判定中断
    return "lost", missing_count         # 达到规定帧数，确认识别已经中断


# 横向用双轮对准二维码，纵向用S4对准二维码
def run(camera, commands, up_down_angle, left_right_angle):
    """横向用双轮对准二维码，纵向用S4对准二维码。"""
    missing_count = None                                    # None表示目标从未出现，识别成功后从0开始计数
    qr_state = "waiting"                                    # 保存最近一次新图的识别状态
    last_state = None                                       # 二维码状态变化时才打印新日志

    while True:
        image = camera.latest()                             # 只返回未处理的新图片，否则返回None
        if image is not None:
            qr_data = find_qr(image)                        # 把新图片变成标准二维码观测
            qr_state, missing_count = check_qr_state(qr_data, TARGET_TEXT, missing_count, LOST_FRAMES)

            if qr_state == "detected":
                # 上下偏差只改变S4；S5保持居中，避免与双轮同时控制左右方向
                up_down_angle = error_to_angle(qr_data["error_y"], up_down_angle, SERVO_K)
                up_down_angle, left_right_angle = move_servos(commands, up_down_angle, left_right_angle)

            marked_image = draw_qr_marks(image, qr_data)
            camera.show_image(marked_image, "QR centering - Esc to close", 0.4)

        # 无新帧或目标不是detected时都停车；无新帧不会增加missing_count
        if image is None or qr_state != "detected":
            v, w = 0, 0
        elif abs(qr_data["error_x"]) <= CENTER_ERROR:
            v, w = 0, 0                                    # 横向进入中心范围后停止双轮
        else:
            # 目标在左时W为正，机器人向左原地转动
            v, w = 0, -qr_data["error_x"] * W

        left_rpm, right_rpm = drive(commands, v, w, valid_for=0.3)  # 每轮续发命令，0.3秒后自动失效
        if qr_state != last_state:
            log_message("INFO", "qr", f"状态: {qr_state}  左轮: {left_rpm}  右轮: {right_rpm}")
            last_state = qr_state

        if cv2.waitKey(1) == 27:
            break                                           # Esc结束循环，退出实时控制会话
        time.sleep(0.1)                                     # 每0.1秒处理一次，命令频率约为10Hz


def main():
    """复位双舵机，再用双轮和S4对准指定二维码。"""
    try:
        with Camera() as camera:
            with pm.lite.connect() as robot:
                with robot.control():
                    up_down_angle, left_right_angle = reset_servos(robot)
                    # 打开实时控制会话；M3/M4控制双轮，S4/S5控制上下和左右舵机
                    with robot.realtime.open(command_targets={"motor_speeds": (3, 4), "pwm_position_servos": (PORT_UP_DOWN, PORT_LEFT_RIGHT)}) as session:
                        run(camera, session.commands, up_down_angle, left_right_angle)
    except (ValueError, pm.lite.LiteError) as exc:
        log_message("ERROR", "qr", f"{type(exc).__name__}: {exc}")
    except KeyboardInterrupt:
        log_message("INFO", "qr", "Ctrl+C主动结束")
    finally:
        cv2.destroyAllWindows()


if __name__ == "__main__":
    main()`,
  folds: [
    { label: "def check_qr_state(qr_data, target_text, missing_count, lost_frames):", from: 19, to: 33, defaultOpen: false },
    { label: "def run(camera, commands, up_down_angle, left_right_angle):", from: 37, to: 73, defaultOpen: false },
  ],
}
