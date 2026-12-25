// 由 scripts/sync_snippets.py 从 lessons 源码生成（connect 已内联，反斜杠已转义）；改代码请改源码后重跑脚本
export const faceTools = {
  title: "face_tools.py",
  code: `from pathlib import Path

import cv2
import numpy as np


MIN_FACE_SIZE = 80
MIN_BRIGHTNESS = 45
MAX_BRIGHTNESS = 210
MIN_SHARPNESS = 100.0
MATCH_THRESHOLD = 0.50                     # 沿用例程 38 的匹配阈值，主文件只接收代号和相似度

# 安全区：人脸框中心落进这个中心方框内，说明镜头已大致对准人
SAFE_RATIO_X = 0.15                        # 安全区半宽 = 画面半宽 × 0.15，640 宽时约左右各 48 像素
SAFE_RATIO_Y = 0.20                        # 安全区半高 = 画面半高 × 0.20，480 高时约上下各 48 像素

COMMON_DIR = Path(__file__).parents[1] / "common"
DETECTION_MODEL = COMMON_DIR / "face_detection_yunet_2023mar.onnx"
RECOGNITION_MODEL = COMMON_DIR / "face_recognition_sface_2021dec.onnx"
FEATURE_FILE = COMMON_DIR / "faces.npz"    # 直接使用例程 37 准备的共用登记内容


# 读取本地 YuNet 文件，并返回 OpenCV 人脸检测器
def create_face_detector():
    """读取本地 YuNet 文件，并返回 OpenCV 人脸检测器。"""
    model_bytes = np.fromfile(DETECTION_MODEL, dtype=np.uint8)
    return cv2.FaceDetectorYN.create("onnx", model_bytes, np.empty(0, np.uint8), (320, 320), 0.80)


# 依次检查人脸完整度、尺寸、亮度和清晰度，再返回是否合格和原因
def check_face_quality(image, face):
    """依次检查人脸完整度、尺寸、亮度和清晰度，再返回是否合格和原因。"""
    face_x, face_y, face_width, face_height = face["box"]
    image_height, image_width = image.shape[0], image.shape[1]
    if face_x < 0 or face_y < 0 or face_x + face_width > image_width or face_y + face_height > image_height:
        return False, "人脸不完整"
    if face_width < MIN_FACE_SIZE or face_height < MIN_FACE_SIZE:
        return False, "人脸太小"

    # 第一步：取出人脸框内的像素；图片切片不会改变原图
    face_image = image[face_y:face_y + face_height, face_x:face_x + face_width]
    # 第二步：resize() 返回一张 112×112 的新图片，让不同大小的人脸使用同一组质量阈值
    standard_face = cv2.resize(face_image, (112, 112))
    # 第三步：把 BGR 彩色图片转换成灰度图片，每个像素只保留一个 0～255 的亮度值
    gray_face = cv2.cvtColor(standard_face, cv2.COLOR_BGR2GRAY)
    brightness = float(gray_face.mean())
    # 第四步：Laplacian() 找出相邻像素的亮度变化；CV_64F 保留计算中的小数和负数
    edges = cv2.Laplacian(gray_face, cv2.CV_64F)
    # 第五步：var() 计算边缘数值的变化程度；清晰图片的边缘变化通常更大
    sharpness = float(edges.var())
    reasons = []
    if brightness < MIN_BRIGHTNESS:
        reasons.append("人脸过暗")
    if brightness > MAX_BRIGHTNESS:
        reasons.append("人脸过亮")
    if sharpness < MIN_SHARPNESS:
        reasons.append("人脸模糊")
    if reasons:
        return False, "、".join(reasons)
    return True, "人脸质量合格"


# 返回合格人脸的 YuNet 原始数据；实时画面不合格时返回 None
def get_quality_face(detector, image):
    """返回合格人脸的 YuNet 原始数据；实时画面不合格时返回 None。"""
    image_height, image_width = image.shape[0], image.shape[1]
    detector.setInputSize((image_width, image_height))
    detection_result = detector.detect(image)
    raw_faces = detection_result[1]
    if raw_faces is None or len(raw_faces) != 1:
        return None                                         # 实时画面中无脸或多人时，主循环继续等待

    raw_face = raw_faces[0]                                 # 已确认只有一张人脸，第 0 项就是这张人脸
    # 质量判断只读取 box；五个关键点仍保留在 raw_face 中，供 SFace 对齐使用
    face = {"box": [round(raw_face[0]), round(raw_face[1]), round(raw_face[2]), round(raw_face[3])]}
    is_good, _ = check_face_quality(image, face)
    if not is_good:
        return None                                         # 尺寸、亮度或清晰度不合格，不进入特征提取
    return raw_face


# 读取本地 SFace 文件，并返回 OpenCV 人脸特征模型
def create_face_recognizer():
    """读取本地 SFace 文件，并返回 OpenCV 人脸特征模型。"""
    model_bytes = np.fromfile(RECOGNITION_MODEL, dtype=np.uint8)
    # FaceRecognizerSF 是 OpenCV 自带的 SFace 使用入口；本例程调用成熟模型，不展开网络结构
    return cv2.FaceRecognizerSF.create(
        "onnx",                                             # 告诉 OpenCV 传入的是 ONNX 模型内容
        model_bytes,                                        # 从本地文件读取的 SFace 模型内容
        np.empty(0, np.uint8),                              # SFace 不需要单独的配置文件
    )


# 提取合格人脸的 128 个特征；没有合格人脸时返回 None
def get_face_feature(detector, recognizer, image, raw_face=None):
    """提取合格人脸的 128 个特征；没有合格人脸时返回 None。"""
    # 37可传入已检测并通过质量检查的raw_face；省略时沿用原来的检测、质量判断和特征提取
    if raw_face is None:
        raw_face = get_quality_face(detector, image)        # 吸收例程36，返回SFace需要的YuNet原始数据
    if raw_face is None:
        return None                                         # 36 起实时识别用返回值跳过普通无效画面
    aligned_face = recognizer.alignCrop(image, raw_face)    # alignCrop() 根据五个关键点摆正并裁剪人脸
    feature_row = recognizer.feature(aligned_face)          # feature() 把对齐图片转换成一行 128 个特征数值
    return feature_row.reshape(-1)                          # reshape(-1) 把一行数组整理成一维数组，仍保留 128 个数


# 用 SFace 比较两组人脸特征，返回余弦相似度
def compare_face_features(recognizer, reference_feature, query_feature):
    """用 SFace 比较两组人脸特征，返回余弦相似度。"""
    # match() 是 SFace 自带的特征比较能力；FR_COSINE 指定余弦相似度，越大表示越相似
    score = recognizer.match(reference_feature, query_feature, cv2.FaceRecognizerSF_FR_COSINE)
    return float(score)                                     # 相似度不是概率，0.75 不表示有 75% 的把握


# 沿用例程38的识别结果绘制能力
def draw_faces(image, person_name, score):
    """复制图片，在水印下方显示识别代号和相似度。"""
    marked_image = image.copy()                             # 只在副本上绘制，保留原始图片供后续识别
    text = person_name
    if score is not None:
        text += f"  score={score:.3f}"                      # 没有合格人脸时 score 为 None，只显示人脸状态
    cv2.rectangle(marked_image, (10, 65), (650, 140), (32, 32, 32), -1)
    cv2.putText(marked_image, text, (20, 120), cv2.FONT_HERSHEY_SIMPLEX, 1.1, (0, 176, 255), 3)
    return marked_image


# 复制图片并画出识别结果、安全区四角、人脸框和偏差连线
def draw_face_tracking(image, raw_face, person_name, score):
    """复制图片并画出识别结果、安全区、人脸框和偏差连线。"""
    # 收拢37主文件第四步；raw_face为None时只显示无合格人脸的状态
    marked_image = draw_faces(image, person_name, score)    # 复用36的结果绘制，在副本上显示代号和分数
    image_height, image_width = image.shape[:2]
    center_x, center_y = image_width // 2, image_height // 2  # 画面中心，也是舵机要让人脸到达的位置

    # 第一步：画安全区四角。半宽半高按比例算出，人脸中心落进这个框说明已大致对准
    half_width = round(center_x * SAFE_RATIO_X)
    half_height = round(center_y * SAFE_RATIO_Y)
    arm = max(8, min(half_width, half_height) // 2)         # 每个角的两条短线各画多长
    for corner_x, corner_y, step_x, step_y in (             # step指向框内，四种组合就是四个角
        (center_x - half_width, center_y - half_height, 1, 1),    # 左上角，向右、向下
        (center_x + half_width, center_y - half_height, -1, 1),   # 右上角，向左、向下
        (center_x - half_width, center_y + half_height, 1, -1),   # 左下角，向右、向上
        (center_x + half_width, center_y + half_height, -1, -1),  # 右下角，向左、向上
    ):
        cv2.line(marked_image, (corner_x, corner_y), (corner_x + step_x * arm, corner_y), (220, 220, 220), 1)
        cv2.line(marked_image, (corner_x, corner_y), (corner_x, corner_y + step_y * arm), (220, 220, 220), 1)

    # 第二步：有合格人脸时画人脸框和中心点，再用箭头连出它偏离画面中心的方向和距离
    if raw_face is not None:
        face_x, face_y, face_width, face_height = raw_face[:4]  # 前四项依次是人脸框的x、y、宽、高
        center = (round(face_x + face_width / 2), round(face_y + face_height / 2))
        cv2.arrowedLine(marked_image, (center_x, center_y), center, (0, 176, 255), 2, cv2.LINE_AA, 0, 0.06)
        cv2.rectangle(marked_image, (round(face_x), round(face_y)), (round(face_x + face_width), round(face_y + face_height)), (0, 200, 0), 2)
        cv2.circle(marked_image, center, 5, (0, 176, 255), -1)
    cv2.drawMarker(marked_image, (center_x, center_y), (255, 255, 255), cv2.MARKER_CROSS, 24, 2)
    return marked_image


# 读取本地 NPZ 中的匿名代号和人脸特征；文件不存在时返回空列表
def load_feature_file():
    """读取本地 NPZ 中的匿名代号和人脸特征；文件不存在时返回空列表。"""
    if not FEATURE_FILE.exists():
        return [], []                                       # 没有登记内容时，交给主函数提示准备特征文件
    # NPZ 是装有多个 NumPy 数组的文件；allow_pickle=False 只读取文字和数字数组
    with np.load(FEATURE_FILE, allow_pickle=False) as feature_file:
        names = feature_file["names"].tolist()              # names 第 i 项对应 features 第 i 行
        features = list(feature_file["features"])           # 每一行保存同一人的 128 个特征
    return names, features


# 逐一比较查询特征与已登记特征，返回最高分代号和相似度
def identify_face(recognizer, query_feature, names, features, threshold=MATCH_THRESHOLD):
    """逐一比较查询特征与已登记特征，返回最高分代号和相似度。"""
    if not names:
        return "unknown", 0.0                               # 空库没有可比较特征，等待登记
    best_name, best_score = "unknown", -1.0
    for index in range(len(names)):                         # 1:N 表示一组查询特征与 N 组登记特征分别比较
        score = compare_face_features(recognizer, features[index], query_feature)
        if score > best_score:
            best_name, best_score = names[index], score     # 每次只保留目前最高分及其对应代号
    if best_score < threshold:
        return "unknown", best_score                        # 分数不足时拒绝匹配，仍返回真实分数供观察
    return best_name, best_score`,
  folds: [
    { label: "def create_face_detector():", from: 24, to: 27, defaultOpen: false },
    { label: "def check_face_quality(image, face):", from: 31, to: 60, defaultOpen: false },
    { label: "def get_quality_face(detector, image):", from: 64, to: 79, defaultOpen: false },
    { label: "def create_face_recognizer():", from: 83, to: 91, defaultOpen: false },
    { label: "def get_face_feature(detector, recognizer, image, raw_face=None):", from: 95, to: 104, defaultOpen: false },
    { label: "def compare_face_features(recognizer, reference_feature, query_feature):", from: 108, to: 112, defaultOpen: false },
    { label: "def draw_faces(image, person_name, score):", from: 116, to: 124, defaultOpen: false },
    { label: "def draw_face_tracking(image, raw_face, person_name, score):", from: 128, to: 156, defaultOpen: false },
    { label: "def load_feature_file():", from: 160, to: 168, defaultOpen: false },
    { label: "def identify_face(recognizer, query_feature, names, features, threshold=MATCH_THRESHOLD):", from: 172, to: 183, defaultOpen: false },
  ],
}
