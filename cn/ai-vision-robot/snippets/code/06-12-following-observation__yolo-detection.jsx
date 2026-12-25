// 由 scripts/sync_snippets.py 从 lessons 源码生成（connect 已内联，反斜杠已转义）；改代码请改源码后重跑脚本
export const yoloDetection = {
  title: "yolo_detection.py",
  code: `from pathlib import Path
import json
import os
import time

import cv2


# --- 共用配置（一般不用动）---
COMMON_DIR = Path(__file__).parents[1] / "common"
LABELS_PATH = COMMON_DIR / "coco_labels.json"
MODEL_PATH = COMMON_DIR / "yolo11n.pt"
IMAGE_SIZE = 320                           # 输入越小通常检测越快、远处细节越少


# 读取 common 中的类别标签和本地模型，返回标签表与模型对象
def load_yolo_resources():
    """读取 common 中的类别标签和本地模型，返回标签表与模型对象。"""
    os.environ["YOLO_AUTOINSTALL"] = "false"                # 缺少依赖时直接报错，不在运行中自动安装
    os.environ["YOLO_OFFLINE"] = "true"                     # 只使用本地模型，不连接网络下载资源
    # ultralytics 第一次导入时读取上面两个设置，所以必须先设置再导入
    from ultralytics import YOLO

    label_items = json.loads(LABELS_PATH.read_text(encoding="utf-8"))
    labels = {}
    # label_items 是按顺序保存的类别列表；改成以 id 为键后，可以直接用 class_id 查中英文名
    for item in label_items:
        labels[item["id"]] = item                           # 类别编号同时对应稳定的中英文名称
    model = YOLO(str(MODEL_PATH))                           # 读取本地模型并得到后续检测使用的对象
    return labels, model


# 把模型输出整理为稳定检测字段，并返回处理毫秒数
def detect_objects(model, image, confidence):
    """把模型输出整理为稳定检测字段，并返回处理毫秒数。"""
    start_time = time.monotonic()
    yolo_results = model.predict(
        image,                                              # 要检测的 OpenCV BGR 图片
        conf=confidence,                                    # 丢弃低于这个置信度的检测结果
        imgsz=IMAGE_SIZE,                                   # 使用上方固定输入尺寸处理图片
        device="cpu",                                       # 明确使用 CPU，电脑和树莓派都能运行
        verbose=False,                                      # 不打印 Ultralytics 自带的逐张检测日志
    )
    yolo_result = yolo_results[0]                           # 本次只有一张图片，取得它对应的 Results
    detections = []
    for box in yolo_result.boxes:
        class_id = int(box.cls.item())
        detections.append({
            "class_id": class_id,                           # 稳定类别编号，界面语言切换时保持不变
            "label": yolo_result.names[class_id],           # 模型内的英文规范名，供筛选逻辑使用
            "confidence": float(box.conf.item()),           # 0 到 1 的置信度分数
            "box": box.xyxy[0].cpu().tolist(),              # 左上角 x/y 和右下角 x/y
        })
    detection_time = (time.monotonic() - start_time) * 1000  # 秒乘 1000 得到本次检测耗时，单位毫秒
    return detections, detection_time


# 调用模型自带的跟踪能力，在稳定检测字段中增加持续编号
def track_objects(model, image, confidence):
    """调用模型自带的跟踪能力，在稳定检测字段中增加持续编号。"""
    start_time = time.monotonic()                           # 记录开始时刻，用于计算整次跟踪耗时
    # track() 是 Ultralytics 模型对象自带的跟踪入口；本例程调用能力，不自行实现跟踪算法
    # 返回值仍是 Results 列表，但每个已关联目标比普通检测多一个持续使用的 id
    tracking_results = model.track(
        image,                                              # 要跟踪的摄像头图片
        persist=True,                                       # 保留前一张图片的目标关系和编号
        # bytetrack.yaml 随 Ultralytics 安装，保存跟踪器类型和匹配阈值，不是本例程的材料文件
        tracker="bytetrack.yaml",                           # 读取内置配置，使用 ByteTrack 关联前后图片中的目标
        conf=confidence,                                    # 丢弃低于这个置信度的跟踪结果
        imgsz=IMAGE_SIZE,                                   # 沿用例程 33 的固定输入尺寸
        device="cpu",                                       # 明确使用 CPU，电脑和树莓派都能运行
        verbose=False,                                      # 不打印 Ultralytics 自带的逐张日志
    )
    yolo_result = tracking_results[0]                       # 本次只有一张图片，取得它对应的 Results

    # 把 Results 中的张量转换为容易筛选、绘图和传给后续例程的 Python 字段
    tracks = []
    if yolo_result.boxes.id is not None:
        for box in yolo_result.boxes:
            class_id = int(box.cls.item())
            tracks.append({
                "track_id": int(box.id.item()),             # 同一个目标在连续图片中的持续编号
                "class_id": class_id,                       # 沿用例程 33 的稳定类别编号
                "label": yolo_result.names[class_id],       # 沿用模型内部的英文规范名
                "confidence": float(box.conf.item()),       # 0 到 1 的跟踪置信度
                "box": box.xyxy[0].cpu().tolist(),          # 左上角 x/y 和右下角 x/y
            })
    tracking_time = (time.monotonic() - start_time) * 1000  # 秒乘 1000 得到本次跟踪耗时，单位毫秒
    return tracks, tracking_time


# 复制图片，再画出英文类别、置信度、检测框和处理耗时
def draw_detections(image, detections, detection_time):
    """复制图片，再画出英文类别、置信度、检测框和处理耗时。"""
    marked_image = image.copy()
    for detection in detections:
        x1, y1, x2, y2 = detection["box"]
        x1, y1, x2, y2 = round(x1), round(y1), round(x2), round(y2)
        cv2.rectangle(marked_image, (x1, y1), (x2, y2), (0, 140, 255), 3)
        text = f"{detection['label']} {detection['confidence']:.2f}"
        cv2.putText(marked_image, text, (x1, max(34, y1 - 10)), cv2.FONT_HERSHEY_SIMPLEX, 1.0, (0, 140, 255), 3)
    cv2.putText(marked_image, f"objects={len(detections)}  time={detection_time:.0f} ms", (20, 40), cv2.FONT_HERSHEY_SIMPLEX, 1.1, (0, 176, 255), 3)
    return marked_image


# 复制图片，标出参考中心、唯一目标和筛选状态
def draw_target(image, target_data):
    """复制图片，标出参考中心、唯一目标和筛选状态。"""
    marked_image = image.copy()
    image_height, image_width = image.shape[:2]
    cv2.drawMarker(marked_image, (image_width // 2, image_height // 2), (255, 255, 255), cv2.MARKER_CROSS, 60, 2)
    if target_data["box"] is not None:
        x1, y1, x2, y2 = target_data["box"]
        x1, y1, x2, y2 = round(x1), round(y1), round(x2), round(y2)
        cv2.rectangle(marked_image, (x1, y1), (x2, y2), (0, 140, 255), 3)
        text = f"x={target_data['error_x']:.2f} y={target_data['error_y']:.2f} area={target_data['area_ratio']:.3f}"
        cv2.putText(marked_image, text, (20, 80), cv2.FONT_HERSHEY_SIMPLEX, 1.0, (0, 176, 255), 3)
    cv2.putText(marked_image, target_data["state"], (20, 40), cv2.FONT_HERSHEY_SIMPLEX, 1.1, (0, 176, 255), 3)
    return marked_image


# 标记唯一目标、参考中心和两个舵机角度，返回新图片
def draw_servo_tracking(image, target_data, up_down_angle, left_right_angle):
    """标记唯一目标、参考中心和两个舵机角度，返回新图片。"""
    marked_image = draw_target(image, target_data)          # 复用38的观测绘画，不修改原图
    image_height, image_width = image.shape[:2]
    cv2.drawMarker(marked_image, (image_width // 2, image_height // 2), (255, 255, 255), cv2.MARKER_CROSS, 24, 2)
    text = f"S4={up_down_angle:.1f} S5={left_right_angle:.1f}"
    cv2.putText(marked_image, text, (20, 120), cv2.FONT_HERSHEY_SIMPLEX, 1.0, (0, 176, 255), 3)
    return marked_image


# 标记目标观测、运动状态和V/W，返回新图片
def draw_follow_motion(image, target_data, v, w, state):
    """标记目标观测、运动状态和V/W，返回新图片。"""
    marked_image = draw_target(image, target_data)          # 沿用39，框占比与偏差仍保留在画面上
    text = f"{state} V={v} W={w}"
    cv2.putText(marked_image, text, (20, 120), cv2.FONT_HERSHEY_SIMPLEX, 1.0, (0, 176, 255), 3)
    return marked_image


# 标记跟随意图和选中编号，返回新图片
def draw_follow_tracking(image, target_data, selected_id, v, w, state):
    """标记跟随意图和选中编号，返回新图片。"""
    marked_image = draw_follow_motion(image, target_data, v, w, state)  # 复用40的运动意图绘画
    cv2.putText(marked_image, f"ID={selected_id}", (20, 160), cv2.FONT_HERSHEY_SIMPLEX, 1.0, (0, 176, 255), 3)
    return marked_image`,
  folds: [
    { label: "def load_yolo_resources():", from: 17, to: 30, defaultOpen: false },
    { label: "def detect_objects(model, image, confidence):", from: 34, to: 55, defaultOpen: false },
    { label: "def track_objects(model, image, confidence):", from: 59, to: 89, defaultOpen: false },
    { label: "def draw_detections(image, detections, detection_time):", from: 93, to: 103, defaultOpen: false },
    { label: "def draw_target(image, target_data):", from: 107, to: 119, defaultOpen: false },
    { label: "def draw_servo_tracking(image, target_data, up_down_angle, left_right_angle):", from: 123, to: 130, defaultOpen: false },
    { label: "def draw_follow_motion(image, target_data, v, w, state):", from: 134, to: 139, defaultOpen: false },
    { label: "def draw_follow_tracking(image, target_data, selected_id, v, w, state):", from: 143, to: 147, defaultOpen: false },
  ],
}
