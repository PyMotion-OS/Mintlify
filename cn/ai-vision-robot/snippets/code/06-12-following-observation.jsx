// 由 scripts/sync_snippets.py 从 SDK lessons 源码生成（connect 已内联，反斜杠已转义）；改代码请改源码后重跑脚本
export const followingObservation = {
  title: "following_observation.py",
  code: `import cv2
import numpy as np
import pymotion as pm

from camera import Camera, log_message
from differential_drive import PORT_LEFT, PORT_RIGHT, drive
# find_unique_target：取得目标观测；choose_follow_motion：把方向和远近换成运动意图，吸收41
from target_selection import choose_follow_motion, find_unique_target
# load_yolo_resources：加载模型和标签；track_objects：模型自带编号跟踪；draw_follow_tracking：绘制跟随结果
from yolo_detection import draw_follow_tracking, load_yolo_resources, track_objects


# --- 本例程可调整的参数 ---
CONFIDENCE = 0.25                          # 检测置信度门槛
W = 80                                     # 目标位于画面边缘时的最大转向速度，单位度/秒
SAFE_STOP_MM = 100                         # 超声波安全停机距离，单位毫米


# 判断超声波是否触发安全停机；未收到有效距离时也视为不安全
def is_ultrasonic_stop(ultrasonic_data):
    """返回True表示需要立即停车。"""
    if ultrasonic_data is None:
        return True                                         # 还没有数据时先停车，避免盲走
    if not ultrasonic_data.valid or ultrasonic_data.distance is None:
        return True                                         # 数据无效时不继续运动
    return ultrasonic_data.distance <= SAFE_STOP_MM         # 距离过近时停车


# 在跟随画面上叠加超声波和五路原始状态，只用于硬件监视
def draw_robot_status(image, ultrasonic_data, tracker_line_data):
    """显示最近一次传感器读数，不参与跟随决策。"""
    distance_text = "waiting"
    if ultrasonic_data is not None:
        if ultrasonic_data.valid and ultrasonic_data.distance is not None:
            distance_text = f"{ultrasonic_data.distance:.0f} mm"
        else:
            distance_text = ultrasonic_data.state

    line_text = "waiting"
    if tracker_line_data is not None:
        if tracker_line_data.valid:
            line_text = str(tracker_line_data.is_detected)
        else:
            line_text = tracker_line_data.state

    cv2.putText(image, f"DISTANCE: {distance_text}", (20, 205), cv2.FONT_HERSHEY_SIMPLEX, 0.8, (0, 176, 255), 2)
    cv2.putText(image, f"LINE: {line_text}", (20, 240), cv2.FONT_HERSHEY_SIMPLEX, 0.8, (0, 176, 255), 2)
    return image


# 首次只选择唯一人物；之后只寻找同一个跟踪编号
def choose_target(tracks, selected_id, target_label):
    """首次只选择唯一人物；之后只寻找同一个跟踪编号。"""
    candidates = []
    for track in tracks:
        if track["label"] == target_label:
            candidates.append(track)

    if selected_id is None and len(candidates) == 1:
        selected_id = candidates[0]["track_id"]             # 第一次只接受唯一人物，避免随机选人
    for candidate in candidates:
        if candidate["track_id"] == selected_id:
            return candidate, selected_id                   # 原编号仍在画面中，继续跟随同一个人
    return None, selected_id                                # 编号丢失后停车，按R重新选择


def run(camera, model, session):
    """在控制会话中持续跟随指定人物，按R重新选择，按Esc结束。"""
    selected_id = None
    ultrasonic_data, tracker_line_data = None, None
    last_state = None
    while True:
        key = cv2.waitKey(30)                                # 每轮等待0.03秒并检查按键，降低动作响应延迟
        if key == 27:
            break                                            # 结束跟随，外层with随后释放控制权
        if key == ord("r"):
            selected_id = None                               # R清除编号，下一张新图重新等待唯一人物

        # 第一步：读取两路最新事件；timeout=0只检查当前队列，不阻塞视觉循环
        ultrasonic_event = session.data.read(timeout=0, source="ultrasonic", mode="latest")
        if ultrasonic_event is not None:
            ultrasonic_data = ultrasonic_event.data
        tracker_event = session.data.read(timeout=0, source="line_tracker", mode="latest")
        if tracker_event is not None:
            tracker_line_data = tracker_event.data

        # 第二步：只处理有效的新图片，断流期间保留选择编号
        image = camera.latest()                              # 取得未过期图片，缺失或过期时返回None
        if image is None:
            drive(session.commands, 0, 0, valid_for=0.3)     # 无有效新图时先停车等待
            continue

        # 第三步：沿用33的模型跟踪，再用本文件的演化规则选择人物
        tracks, _ = track_objects(model, image, CONFIDENCE)  # 模型自带跟踪，得到含track_id的结果
        target, selected_id = choose_target(tracks, selected_id, "person")
        if target is None:
            target_data = find_unique_target([], image.shape, "person")  # 空目标转成无效偏差与占比
        else:
            target_data = find_unique_target([target], image.shape, "person")

        # 第四步：调用41的策略并叠加超声波安全判断，再真正下发左右轮转速
        v, w, state = choose_follow_motion(target_data["error_x"], target_data["area_ratio"], W)
        if is_ultrasonic_stop(ultrasonic_data):
            v, w, state = 0, 0, "safety_stop"                # 超声波不安全时优先停车

        drive(session.commands, v, w, valid_for=0.3)         # 每轮续发命令，0.3秒后自动失效
        if state != last_state:
            log_message("INFO", "follow", f"跟随意图: {state}  V: {v} mm/s  W: {w} °/s")
            last_state = state

        marked_image = draw_follow_tracking(image, target_data, selected_id, v, w, state)
        marked_image = draw_robot_status(marked_image, ultrasonic_data, tracker_line_data)
        camera.show_image(marked_image, "Following control - R select, Esc stop", 0.4)


def main():
    """先加载模型并预推理，再连接相机和控制会话，最后调用run持续跟随。"""
    try:
        _, model = load_yolo_resources()                     # 加载YOLO模型和标签，沿用32
        # 先做一次空图推理，避免控制租约建立后的首次YOLO冷启动阻塞心跳
        track_objects(model, np.zeros((320, 320, 3), dtype=np.uint8), CONFIDENCE)

        with Camera() as camera:
            with pm.lite.connect() as robot:
                with robot.control():
                    with robot.realtime.open(
                        data_sources=("ultrasonic", "line_tracker"),
                        command_targets={"motor_speeds": (PORT_LEFT, PORT_RIGHT)},
                    ) as session:
                        run(camera, model, session)
    except KeyboardInterrupt:
        log_message("INFO", "follow", "Ctrl+C 主动结束")
    except (OSError, ValueError, cv2.error, pm.lite.LiteError) as exc:
        log_message("ERROR", "follow", str(exc))
    finally:
        cv2.destroyAllWindows()


if __name__ == "__main__":
    main()`,
  folds: [
    { label: "def is_ultrasonic_stop(ultrasonic_data):", from: 20, to: 26, defaultOpen: false },
    { label: "def draw_robot_status(image, ultrasonic_data, tracker_line_data):", from: 30, to: 48, defaultOpen: false },
    { label: "def choose_target(tracks, selected_id, target_label):", from: 52, to: 64, defaultOpen: false },
    { label: "def run(camera, model, session):", from: 67, to: 113, defaultOpen: false },
  ],
}
