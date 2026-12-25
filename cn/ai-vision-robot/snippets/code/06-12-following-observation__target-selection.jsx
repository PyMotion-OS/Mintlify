// 由 scripts/sync_snippets.py 从 lessons 源码生成（connect 已内联，反斜杠已转义）；改代码请改源码后重跑脚本
export const targetSelection = {
  title: "target_selection.py",
  code: `DEAD_ZONE = 0.15                           # 横向偏差进入中心15%后停止转向


# 筛选指定类别，返回唯一目标的状态、二维偏差、占比和检测框
def find_unique_target(detections, image_shape, target_label):
    """筛选指定类别，返回唯一目标的状态、二维偏差、占比和检测框。"""
    # detections沿用32的检测列表；先按label筛出指定类别，再判断是否只有一个候选
    candidates = []
    for detection in detections:
        if detection["label"] == target_label:
            candidates.append(detection)

    # 无候选时用None表示无效观测，不能写0让后续误以为已经居中
    if len(candidates) == 0:
        return {"state": "lost", "error_x": None, "error_y": None, "area_ratio": None, "box": None}
    # 多候选时不猜测目标，ambiguous表示本帧无法选出唯一人物
    if len(candidates) > 1:
        return {"state": "ambiguous", "error_x": None, "error_y": None, "area_ratio": None, "box": None}

    x1, y1, x2, y2 = candidates[0]["box"]
    image_height, image_width = image_shape[:2]
    error_x = ((x1 + x2) / 2 - image_width / 2) / (image_width / 2)  # 左负右正，供左右居中使用
    error_y = ((y1 + y2) / 2 - image_height / 2) / (image_height / 2)  # 上负下正，供上下居中使用
    area_ratio = (x2 - x1) * (y2 - y1) / (image_width * image_height)  # 框占全图的比例，不是实际距离
    return {
        "state": "target",                                  # 只有一个指定类别目标时才允许后续调整
        "error_x": error_x,
        "error_y": error_y,
        "area_ratio": area_ratio,
        "box": candidates[0]["box"],
    }


# 吸收例程42的远近策略和29的比例对准策略，供主文件直接使用
def choose_follow_motion(error_x, area_ratio, W=80):
    """先按偏差比例原地对准，居中后再按远近决定前进速度。"""
    # error_x左负右正，area_ratio是框占比；W是画面边缘处的最大转向速度
    if error_x is None or area_ratio is None:
        return 0, 0, "lost"                                 # 无有效目标时返回零意图
    if error_x < -DEAD_ZONE:
        return 0, -error_x * W, "left"                      # 越偏左转得越快，接近中心自动变慢
    if error_x > DEAD_ZONE:
        return 0, -error_x * W, "right"                     # 越偏右转得越快，接近中心自动变慢
    v, state = target_area_to_v(area_ratio)                 # 居中后才使用远近分档
    return v, 0, state


# 完整保留例程42的远近分档方法，供上方策略调用
def target_area_to_v(area_ratio):
    """把目标框画面占比分成前进、减速和停止三档。"""
    if area_ratio is None:
        return 0, "lost"                                    # 没有有效目标时停止，不沿用上一次远近
    if area_ratio >= 0.30:
        return 0, "stop"                                    # 框占画面达到30%时停止前进
    if area_ratio >= 0.20:
        return 40, "slow"                                   # 框占画面达到20%时减速，V为40毫米/秒
    return 70, "forward"


# 绘画已集中到yolo_detection；保留旧的导入入口，兼容此前从本文件引用draw_target
from yolo_detection import draw_target`,
  folds: [
    { label: "def find_unique_target(detections, image_shape, target_label):", from: 5, to: 31, defaultOpen: false },
    { label: "def choose_follow_motion(error_x, area_ratio, W=80):", from: 35, to: 45, defaultOpen: false },
    { label: "def target_area_to_v(area_ratio):", from: 49, to: 57, defaultOpen: false },
  ],
}
