// 由 scripts/sync_snippets.py 从 lessons 源码生成（connect 已内联，反斜杠已转义）；改代码请改源码后重跑脚本
export const targetSelection = {
  title: "target_selection.py",
  code: `# 筛选指定类别，返回唯一目标的状态、二维偏差、占比和检测框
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


# 绘画已集中到yolo_detection；保留旧的导入入口，兼容此前从本文件引用draw_target
from yolo_detection import draw_target`,
  folds: [
    { label: "def find_unique_target(detections, image_shape, target_label):", from: 2, to: 28, defaultOpen: false },
  ],
}
