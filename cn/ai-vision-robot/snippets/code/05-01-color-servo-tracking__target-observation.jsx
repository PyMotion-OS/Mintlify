// 由 scripts/sync_snippets.py 从 lessons 源码生成（connect 已内联，反斜杠已转义）；改代码请改源码后重跑脚本
export const targetObservation = {
  title: "target_observation.py",
  code: `import cv2
import numpy as np


# --- 目标观测参数 ---
ROI_LEFT, ROI_RIGHT = 0.15, 0.85           # 只在画面中间 70% 的宽度内寻找目标
ROI_TOP, ROI_BOTTOM = 0.15, 0.85           # 只在画面中间 70% 的高度内寻找目标
GRAY_LIMIT = 130                           # gray 选中灰度不高于 130 的暗色区域
KERNEL_SIZE = 3                            # 形态学核边长，单位像素
MIN_AREA = 1500                            # 小于 1500 平方像素的区域作为干扰忽略
CENTER_X = 0.50                            # 目标对齐位置在画面宽度 50%
CENTER_Y = 0.50                            # 目标对齐位置在画面高度 50%

COLOR_RANGES = {
    "blue": ((95, 80, 60), (135, 255, 255)),
    "green": ((35, 80, 60), (85, 255, 255)),
    "yellow": ((20, 80, 60), (35, 255, 255)),
}

# --- 标记颜色（OpenCV 使用 BGR 顺序）---
CONTOUR_COLOR = (0, 140, 255)              # 橘黄色目标轮廓
CENTER_COLOR = (0, 0, 255)                 # 红色目标中心
REFERENCE_COLOR = (255, 255, 255)          # 白色对齐参考线
ERROR_COLOR = (0, 176, 255)                # 琥珀色偏差箭头和文字
ROI_COLOR = (217, 199, 0)                  # 青蓝色 ROI 四角
TEXT_BACKGROUND_COLOR = (32, 32, 32)      # 深灰色文字背景
CORNER_LENGTH = 70                         # ROI 每个角的短线长度，单位像素
CROSSHAIR_LENGTH = 45                      # 准心从中心向四个方向各延伸 45 像素


# 裁剪 ROI，转成灰度图，再返回按亮暗筛选的黑白掩膜
def make_gray_mask(image, left, top, right, bottom):
    """裁剪 ROI，转成灰度图，再返回按亮暗筛选的黑白掩膜。"""
    roi_image = image[top:bottom, left:right]
    gray_image = cv2.cvtColor(roi_image, cv2.COLOR_BGR2GRAY)
    _, gray_mask = cv2.threshold(gray_image, GRAY_LIMIT, 255, cv2.THRESH_BINARY_INV)
    return gray_mask


# 裁剪 ROI，转成 HSV 图片，再返回按颜色筛选的黑白掩膜
def make_color_mask(image, left, top, right, bottom, target_color):
    """裁剪 ROI，转成 HSV 图片，再返回按颜色筛选的黑白掩膜。"""
    roi_image = image[top:bottom, left:right]
    hsv_image = cv2.cvtColor(roi_image, cv2.COLOR_BGR2HSV)
    color_low, color_high = COLOR_RANGES[target_color]
    return cv2.inRange(hsv_image, color_low, color_high)


# 吸收例程 24：计算目标中心相对画面指定位置的横向和纵向偏差
def center_to_error(center, image_shape):
    """吸收例程 24：计算目标中心相对画面指定位置的横向和纵向偏差。"""
    height, width = image_shape[:2]                         # image.shape 前两项依次是高度和宽度
    reference_x = round(width * CENTER_X)                   # 宽度乘比例，得到横向参考位置
    reference_y = round(height * CENTER_Y)                  # 高度乘比例，得到纵向参考位置
    error_x = (center[0] - reference_x) / (width / 2)       # 目标在左为负，在右为正
    error_y = (center[1] - reference_y) / (height / 2)      # 目标在上为负，在下为正
    return error_x, error_y


# 清理黑白掩膜，选择最大目标，再返回观测数据
def build_target_data(image, target_mask, roi):
    """清理黑白掩膜，选择最大目标，再返回观测数据。"""
    left, top, right, bottom = roi

    # 第一步：沿用例程 23 的开闭运算和有效轮廓过滤
    kernel = np.ones((KERNEL_SIZE, KERNEL_SIZE), np.uint8)
    target_mask = cv2.morphologyEx(target_mask, cv2.MORPH_OPEN, kernel)
    target_mask = cv2.morphologyEx(target_mask, cv2.MORPH_CLOSE, kernel)
    contours, _ = cv2.findContours(target_mask, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    valid_contours = []
    for contour in contours:
        if cv2.contourArea(contour) >= MIN_AREA:
            valid_contours.append(contour)

    # 第二步：没有有效轮廓时返回 lost，并保持数据包字段不变
    if not valid_contours:
        return {
            "state": "lost",
            "center": None,
            "area": 0,
            "error_x": None,
            "error_y": None,
            "mask": target_mask,
            "contour": None,
            "roi": roi,
        }

    # 第三步：选择面积最大的有效轮廓，用轮廓矩计算这片区域的质心
    target_contour = max(valid_contours, key=cv2.contourArea)
    moments = cv2.moments(target_contour)
    center_x = left + round(moments["m10"] / moments["m00"])
    center_y = top + round(moments["m01"] / moments["m00"])
    center = (center_x, center_y)
    # 第四步：把质心交给居中函数，得到约 -1 到 +1 的横向和纵向偏差
    error_x, error_y = center_to_error(center, image.shape)
    return {
        "state": "target",
        "center": center,
        "area": round(moments["m00"]),
        "error_x": error_x,
        "error_y": error_y,
        "mask": target_mask,
        "contour": target_contour,
        "roi": roi,
    }


# 选择灰度或 HSV 目标，返回状态、中心、面积和二维偏差
def find_target(image, target_type="blue"):
    """选择灰度或 HSV 目标，返回状态、中心、面积和二维偏差。"""
    if target_type not in ("gray", "blue", "green", "yellow"):
        raise ValueError("目标类型只能是 gray、blue、green 或 yellow")

    height, width = image.shape[:2]
    left, right = round(width * ROI_LEFT), round(width * ROI_RIGHT)
    top, bottom = round(height * ROI_TOP), round(height * ROI_BOTTOM)

    if target_type == "gray":
        target_mask = make_gray_mask(image, left, top, right, bottom)
    else:
        target_mask = make_color_mask(image, left, top, right, bottom, target_type)
    return build_target_data(image, target_mask, (left, top, right, bottom))


# 复制原图，再绘制 ROI、中心准心、目标轮廓、中心、二维偏差和状态
def draw_target_marks(image, target_data):
    """复制原图，再绘制 ROI、中心准心、目标轮廓、中心、二维偏差和状态。"""
    marked_image = image.copy()
    reference_x = round(image.shape[1] * CENTER_X)
    reference_y = round(image.shape[0] * CENTER_Y)
    left, top, right, bottom = target_data["roi"]
    right, bottom = right - 1, bottom - 1                   # 切片结束坐标减 1 后才落在图片内部

    # 八条青蓝短线画出 ROI 四角
    cv2.line(marked_image, (left, top), (left + CORNER_LENGTH, top), ROI_COLOR, 4)
    cv2.line(marked_image, (left, top), (left, top + CORNER_LENGTH), ROI_COLOR, 4)
    cv2.line(marked_image, (right, top), (right - CORNER_LENGTH, top), ROI_COLOR, 4)
    cv2.line(marked_image, (right, top), (right, top + CORNER_LENGTH), ROI_COLOR, 4)
    cv2.line(marked_image, (left, bottom), (left + CORNER_LENGTH, bottom), ROI_COLOR, 4)
    cv2.line(marked_image, (left, bottom), (left, bottom - CORNER_LENGTH), ROI_COLOR, 4)
    cv2.line(marked_image, (right, bottom), (right - CORNER_LENGTH, bottom), ROI_COLOR, 4)
    cv2.line(marked_image, (right, bottom), (right, bottom - CORNER_LENGTH), ROI_COLOR, 4)
    # 两条白色短线组成准心，交点表示横向和纵向偏差都为 0
    cv2.line(marked_image, (reference_x - CROSSHAIR_LENGTH, reference_y), (reference_x + CROSSHAIR_LENGTH, reference_y), REFERENCE_COLOR, 3)
    cv2.line(marked_image, (reference_x, reference_y - CROSSHAIR_LENGTH), (reference_x, reference_y + CROSSHAIR_LENGTH), REFERENCE_COLOR, 3)

    error_x_text, error_y_text = "None", "None"
    if target_data["state"] == "target":
        cv2.drawContours(marked_image, [target_data["contour"]], -1, CONTOUR_COLOR, 4, offset=(left, top))
        cv2.circle(marked_image, target_data["center"], 10, CENTER_COLOR, -1)
        cv2.arrowedLine(marked_image, (reference_x, reference_y), target_data["center"], ERROR_COLOR, 4)
        error_x_text = f"{target_data['error_x']:+.3f}"
        error_y_text = f"{target_data['error_y']:+.3f}"

    cv2.rectangle(marked_image, (15, 65), (390, 215), TEXT_BACKGROUND_COLOR, -1)
    cv2.putText(marked_image, f"STATE: {target_data['state'].upper()}", (30, 105), cv2.FONT_HERSHEY_SIMPLEX, 0.9, ERROR_COLOR, 2)
    cv2.putText(marked_image, f"X ERROR: {error_x_text}", (30, 150), cv2.FONT_HERSHEY_SIMPLEX, 0.9, ERROR_COLOR, 2)
    cv2.putText(marked_image, f"Y ERROR: {error_y_text}", (30, 195), cv2.FONT_HERSHEY_SIMPLEX, 0.9, ERROR_COLOR, 2)
    return marked_image`,
  folds: [
    { label: "def make_gray_mask(image, left, top, right, bottom):", from: 32, to: 37, defaultOpen: false },
    { label: "def make_color_mask(image, left, top, right, bottom, target_color):", from: 41, to: 46, defaultOpen: false },
    { label: "def center_to_error(center, image_shape):", from: 50, to: 57, defaultOpen: false },
    { label: "def build_target_data(image, target_mask, roi):", from: 61, to: 105, defaultOpen: false },
    { label: "def find_target(image, target_type=\"blue\"):", from: 109, to: 122, defaultOpen: false },
    { label: "def draw_target_marks(image, target_data):", from: 126, to: 159, defaultOpen: false },
  ],
}
