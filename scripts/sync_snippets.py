# -*- coding: utf-8 -*-
"""源码 → 页面代码 snippet 同步工具（长期维护）。

作用：把 lessons 里的例程源码同步成 snippets/code/*.jsx（页面 CodeFold 的数据源）。
数据源：REPO.parent / "lessons"（与网页运行方式中的路径一一对应）。
folds 用 ast 自动算行号，label 用完整签名行，def main 默认展开。

用法：改完源码后  python scripts/sync_snippets.py
新增页面：在 JOBS 里加一行 (源码路径, snippet 文件名, 导出名, 标题)
"""
import ast
import json
import re
from pathlib import Path

REPO = Path(__file__).resolve().parents[1]
SNIP = REPO / "cn/ai-vision-robot/snippets/code"
SDK = REPO.parent / "lessons"

JOBS = [
    ("01_python_basics/01_connect_pymotion.py", "01-01-connect-wifi.jsx", "connectWifi", "hello_robot.py"),
    ("01_python_basics/02_variables_and_conditions.py", "01-02-variables-and-conditions.jsx", "variablesAndConditions", "check_distance.py"),
    ("01_python_basics/03_loops_and_lists.py", "01-03-loops-and-lists.jsx", "loopsAndLists", "read_tracker.py"),
    ("01_python_basics/04_imu_and_dict.py", "01-04-imu-and-dict.jsx", "imuAndDict", "read_imu.py"),
    ("01_python_basics/05_functions_and_parameters.py", "01-05-functions-and-parameters.jsx", "functionsAndParameters", "battery_check.py"),
    ("01_python_basics/06_exceptions_and_cleanup.py", "01-06-exceptions-and-cleanup.jsx", "exceptionsAndCleanup", "watch_status.py"),
    ("01_python_basics/07_class_and_with.py", "01-07-class-and-with.jsx", "classAndWith", "safe_motors.py"),
    ("01_python_basics/08_sleep_and_monotonic.py", "01-08-servo-move.jsx", "servoMove", "servo_move.py"),
    ("02_realtime_motion/09_motor_speed/09_motor_speed.py", "02-01-motor-speed.jsx", "motorSpeed", "motor_speed.py"),
    ("02_realtime_motion/10_servo_position/10_servo_position.py", "02-02-servo-position.jsx", "servoPosition", "servo_position.py"),
    ("02_realtime_motion/11_realtime_data_queue/11_realtime_data_queue.py", "02-03-realtime-data-queue.jsx", "realtimeDataQueue", "realtime_data_queue.py"),
    ("02_realtime_motion/13_keyboard_control/differential_drive.py", "02-04-differential-drive.jsx", "differentialDrive", "differential_drive.py"),
    ("02_realtime_motion/12_differential_drive/12_differential_drive.py", "02-04-differential-drive__drive-action.jsx", "driveAction", "drive_action.py"),
    ("02_realtime_motion/13_keyboard_control/13_keyboard_control.py", "02-05-keyboard-control.jsx", "keyboardControl", "keyboard_control.py"),
    ("02_realtime_motion/13_keyboard_control/differential_drive.py", "02-05-keyboard-control__differential-drive.jsx", "differentialDrive", "differential_drive.py"),
    ("03_ultrasonic_line_following/14_obstacle_stop/14_obstacle_stop.py", "03-01-obstacle-stop.jsx", "obstacleStop", "obstacle_stop.py"),
    ("03_ultrasonic_line_following/14_obstacle_stop/differential_drive.py", "03-01-obstacle-stop__differential-drive.jsx", "differentialDrive", "differential_drive.py"),
    ("03_ultrasonic_line_following/15_safe_stop/15_safe_stop.py", "03-02-safe-stop.jsx", "safeStop", "safe_stop.py"),
    ("03_ultrasonic_line_following/16_line_classification_and_motion/16_line_classification_and_motion.py", "03-03-line-classification-and-motion.jsx", "lineClassificationAndMotion", "line_classification_and_motion.py"),
    ("03_ultrasonic_line_following/17_line_following/17_line_following.py", "03-04-line-following.jsx", "lineFollowing", "line_following.py"),
    ("03_ultrasonic_line_following/17_line_following/differential_drive.py", "03-04-line-following__differential-drive.jsx", "differentialDrive", "differential_drive.py"),
    ("03_ultrasonic_line_following/17_line_following/line_control.py", "03-04-line-following__line-control.jsx", "lineControl", "line_control.py"),
    ("03_ultrasonic_line_following/18_safe_line_following/18_safe_line_following.py", "03-05-safe-line-following.jsx", "safeLineFollowing", "safe_line_following.py"),
    ("03_ultrasonic_line_following/18_safe_line_following/differential_drive.py", "03-05-safe-line-following__differential-drive.jsx", "differentialDrive", "differential_drive.py"),
    ("03_ultrasonic_line_following/18_safe_line_following/line_control.py", "03-05-safe-line-following__line-control.jsx", "lineControl", "line_control.py"),
    ("03_ultrasonic_line_following/18_safe_line_following/obstacle_policy.py", "03-05-safe-line-following__obstacle-policy.jsx", "obstaclePolicy", "obstacle_policy.py"),
    ("04_opencv_and_camera/19_camera_basics/19_camera_basics.py", "04-02-camera-basics.jsx", "cameraBasics", "camera_basics.py"),
    ("04_opencv_and_camera/20_image_pixels_and_drawing/20_image_pixels_and_drawing.py", "04-03-image-pixels-and-drawing.jsx", "imagePixelsAndDrawing", "image_pixels_and_drawing.py"),
    ("04_opencv_and_camera/21_roi_and_gray_mask/21_roi_and_gray_mask.py", "04-04-roi-and-gray-mask.jsx", "roiAndGrayMask", "roi_and_gray_mask.py"),
    ("04_opencv_and_camera/22_gray_and_color_masks/22_gray_and_color_masks.py", "04-05-gray-and-color-masks.jsx", "grayAndColorMasks", "gray_and_color_masks.py"),
    ("04_opencv_and_camera/23_morphology_and_contours/23_morphology_and_contours.py", "04-06-morphology-and-contours.jsx", "morphologyAndContours", "morphology_and_contours.py"),
    ("04_opencv_and_camera/23_morphology_and_contours/target_mask.py", "04-06-morphology-and-contours__target-mask.jsx", "targetMask", "target_mask.py"),
    ("04_opencv_and_camera/24_color_target_observation/24_color_target_observation.py", "04-07-color-target-observation.jsx", "colorTargetObservation", "color_target_observation.py"),
    ("04_opencv_and_camera/24_color_target_observation/target_contours.py", "04-07-color-target-observation__target-contours.jsx", "targetContours", "target_contours.py"),
    ("04_opencv_and_camera/25_live_color_target/25_live_color_target.py", "04-08-live-color-target.jsx", "liveColorTarget", "live_color_target.py"),
    ("04_opencv_and_camera/25_live_color_target/target_observation.py", "04-08-live-color-target__target-observation.jsx", "targetObservation", "target_observation.py"),
    ("04_opencv_and_camera/26_camera_age_and_reconnect/26_camera_age_and_reconnect.py", "04-09-camera-age-and-reconnect.jsx", "cameraAgeAndReconnect", "camera_age_and_reconnect.py"),
    ("04_opencv_and_camera/26_camera_age_and_reconnect/camera.py", "04-09-camera-age-and-reconnect__camera.jsx", "camera", "camera.py"),
    ("04_opencv_and_camera/26_camera_age_and_reconnect/target_observation.py", "04-09-camera-age-and-reconnect__target-observation.jsx", "targetObservation", "target_observation.py"),
    ("04_opencv_and_camera/27_visual_observation/27_visual_observation.py", "04-10-visual-observation.jsx", "visualObservation", "visual_observation.py"),
    ("04_opencv_and_camera/27_visual_observation/camera.py", "04-10-visual-observation__camera.jsx", "camera", "camera.py"),
    ("04_opencv_and_camera/27_visual_observation/target_observation.py", "04-10-visual-observation__target-observation.jsx", "targetObservation", "target_observation.py"),
    ("05_visual_control/28_color_servo_tracking/28_color_servo_tracking.py", "05-01-color-servo-tracking.jsx", "colorServoTracking", "color_servo_tracking.py"),
    ("05_visual_control/28_color_servo_tracking/camera.py", "05-01-color-servo-tracking__camera.jsx", "camera", "camera.py"),
    ("05_visual_control/28_color_servo_tracking/servo_control.py", "05-01-color-servo-tracking__servo-control.jsx", "servoControl", "servo_control.py"),
    ("05_visual_control/28_color_servo_tracking/target_observation.py", "05-01-color-servo-tracking__target-observation.jsx", "targetObservation", "target_observation.py"),
    ("05_visual_control/29_qr_basics/29_qr_basics.py", "05-02-qr-basics.jsx", "qrBasics", "qr_basics.py"),
    ("05_visual_control/30_qr_centering/qr_observation.py", "05-02-qr-basics__qr-observation.jsx", "qrObservation", "qr_observation.py"),
    ("05_visual_control/30_qr_centering/30_qr_centering.py", "05-03-qr-centering.jsx", "qrCentering", "qr_centering.py"),
    ("05_visual_control/30_qr_centering/camera.py", "05-03-qr-centering__camera.jsx", "camera", "camera.py"),
    ("05_visual_control/30_qr_centering/differential_drive.py", "05-03-qr-centering__differential-drive.jsx", "differentialDrive", "differential_drive.py"),
    ("05_visual_control/30_qr_centering/qr_observation.py", "05-03-qr-centering__qr-observation.jsx", "qrObservation", "qr_observation.py"),
    ("05_visual_control/30_qr_centering/servo_control.py", "05-03-qr-centering__servo-control.jsx", "servoControl", "servo_control.py"),
    ("05_visual_control/31_qr_station/31_qr_station.py", "05-04-qr-station.jsx", "qrStation", "qr_station.py"),
    ("05_visual_control/31_qr_station/camera.py", "05-04-qr-station__camera.jsx", "camera", "camera.py"),
    ("05_visual_control/31_qr_station/differential_drive.py", "05-04-qr-station__differential-drive.jsx", "differentialDrive", "differential_drive.py"),
    ("05_visual_control/31_qr_station/line_control.py", "05-04-qr-station__line-control.jsx", "lineControl", "line_control.py"),
    ("05_visual_control/31_qr_station/qr_observation.py", "05-04-qr-station__qr-observation.jsx", "qrObservation", "qr_observation.py"),
    ("06_yolo_and_ai/32_yolo_image_detection/32_yolo_image_detection.py", "06-01-yolo-image-detection.jsx", "yoloImageDetection", "yolo_image_detection.py"),
    ("06_yolo_and_ai/33_yolo_live_detection/yolo_detection.py", "06-01-yolo-image-detection__yolo-detection.jsx", "yoloDetection", "yolo_detection.py"),
    ("06_yolo_and_ai/33_yolo_live_detection/33_yolo_live_detection.py", "06-02-yolo-live-detection.jsx", "yoloLiveDetection", "yolo_live_detection.py"),
    ("06_yolo_and_ai/33_yolo_live_detection/camera.py", "06-02-yolo-live-detection__camera.jsx", "camera", "camera.py"),
    ("06_yolo_and_ai/33_yolo_live_detection/yolo_detection.py", "06-02-yolo-live-detection__yolo-detection.jsx", "yoloDetection", "yolo_detection.py"),
    ("06_yolo_and_ai/34_object_tracking/34_object_tracking.py", "06-03-object-tracking.jsx", "objectTracking", "object_tracking.py"),
    ("06_yolo_and_ai/34_object_tracking/camera.py", "06-03-object-tracking__camera.jsx", "camera", "camera.py"),
    ("06_yolo_and_ai/34_object_tracking/yolo_detection.py", "06-03-object-tracking__yolo-detection.jsx", "yoloDetection", "yolo_detection.py"),
    ("06_yolo_and_ai/35_face_detection/35_face_detection.py", "06-04-face-detection.jsx", "faceDetection", "face_detection.py"),
    ("06_yolo_and_ai/36_face_quality/face_tools.py", "06-04-face-detection__face-tools.jsx", "faceTools", "face_tools.py"),
    ("06_yolo_and_ai/36_face_quality/36_face_quality.py", "06-05-face-quality.jsx", "faceQuality", "face_quality.py"),
    ("06_yolo_and_ai/36_face_quality/face_tools.py", "06-05-face-quality__face-tools.jsx", "faceTools", "face_tools.py"),
    ("06_yolo_and_ai/37_face_feature_comparison/37_face_feature_comparison.py", "06-06-face-feature-comparison.jsx", "faceFeatureComparison", "face_feature_comparison.py"),
    ("06_yolo_and_ai/37_face_feature_comparison/face_tools.py", "06-06-face-feature-comparison__face-tools.jsx", "faceTools", "face_tools.py"),
    ("06_yolo_and_ai/38_face_enrollment_and_recognition/38_face_enrollment_and_recognition.py", "06-07-face-enrollment-and-recognition.jsx", "faceEnrollmentAndRecognition", "face_enrollment_and_recognition.py"),
    ("06_yolo_and_ai/38_face_enrollment_and_recognition/camera.py", "06-07-face-enrollment-and-recognition__camera.jsx", "camera", "camera.py"),
    ("06_yolo_and_ai/38_face_enrollment_and_recognition/face_tools.py", "06-07-face-enrollment-and-recognition__face-tools.jsx", "faceTools", "face_tools.py"),
    ("06_yolo_and_ai/39_face_greeting_project/39_face_greeting_project.py", "06-08-face-greeting-project.jsx", "faceGreetingProject", "face_greeting_project.py"),
    ("06_yolo_and_ai/39_face_greeting_project/camera.py", "06-08-face-greeting-project__camera.jsx", "camera", "camera.py"),
    ("06_yolo_and_ai/39_face_greeting_project/face_tools.py", "06-08-face-greeting-project__face-tools.jsx", "faceTools", "face_tools.py"),
    ("06_yolo_and_ai/39_face_greeting_project/servo_control.py", "06-08-face-greeting-project__servo-control.jsx", "servoControl", "servo_control.py"),
    ("06_yolo_and_ai/40_lead_target_selection/40_lead_target_selection.py", "06-09-lead-target-selection.jsx", "leadTargetSelection", "lead_target_selection.py"),
    ("06_yolo_and_ai/41_yolo_target_centering/target_selection.py", "06-09-lead-target-selection__target-selection.jsx", "targetSelection", "target_selection.py"),
    ("06_yolo_and_ai/40_lead_target_selection/camera.py", "06-09-lead-target-selection__camera.jsx", "camera", "camera.py"),
    ("06_yolo_and_ai/40_lead_target_selection/yolo_detection.py", "06-09-lead-target-selection__yolo-detection.jsx", "yoloDetection", "yolo_detection.py"),
    ("06_yolo_and_ai/41_yolo_target_centering/41_yolo_target_centering.py", "06-10-yolo-target-centering.jsx", "yoloTargetCentering", "yolo_target_centering.py"),
    ("06_yolo_and_ai/41_yolo_target_centering/camera.py", "06-10-yolo-target-centering__camera.jsx", "camera", "camera.py"),
    ("06_yolo_and_ai/41_yolo_target_centering/servo_control.py", "06-10-yolo-target-centering__servo-control.jsx", "servoControl", "servo_control.py"),
    ("06_yolo_and_ai/41_yolo_target_centering/target_selection.py", "06-10-yolo-target-centering__target-selection.jsx", "targetSelection", "target_selection.py"),
    ("06_yolo_and_ai/41_yolo_target_centering/yolo_detection.py", "06-10-yolo-target-centering__yolo-detection.jsx", "yoloDetection", "yolo_detection.py"),
    ("06_yolo_and_ai/42_following_distance_policy/42_following_distance_policy.py", "06-11-following-distance-policy.jsx", "followingDistancePolicy", "following_distance_policy.py"),
    ("06_yolo_and_ai/42_following_distance_policy/camera.py", "06-11-following-distance-policy__camera.jsx", "camera", "camera.py"),
    ("06_yolo_and_ai/42_following_distance_policy/target_selection.py", "06-11-following-distance-policy__target-selection.jsx", "targetSelection", "target_selection.py"),
    ("06_yolo_and_ai/42_following_distance_policy/yolo_detection.py", "06-11-following-distance-policy__yolo-detection.jsx", "yoloDetection", "yolo_detection.py"),
    ("06_yolo_and_ai/43_following_observation/43_following_observation.py", "06-12-following-observation.jsx", "followingObservation", "following_observation.py"),
    ("06_yolo_and_ai/43_following_observation/camera.py", "06-12-following-observation__camera.jsx", "camera", "camera.py"),
    ("06_yolo_and_ai/43_following_observation/differential_drive.py", "06-12-following-observation__differential-drive.jsx", "differentialDrive", "differential_drive.py"),
    ("06_yolo_and_ai/43_following_observation/target_selection.py", "06-12-following-observation__target-selection.jsx", "targetSelection", "target_selection.py"),
    ("06_yolo_and_ai/43_following_observation/yolo_detection.py", "06-12-following-observation__yolo-detection.jsx", "yoloDetection", "yolo_detection.py"),
    ("07_raspberry_pi/44_fan_control/44_fan_control.py", "07-01-fan-control.jsx", "fanControl", "fan_control.py"),
    ("07_raspberry_pi/45_check_pi/45_check_pi.py", "07-02-check-pi.jsx", "checkPi", "check_pi.py"),
]

HEADER = re.compile(r"^# --- 共用配置[^\n]*\nTRANSPORT[^\n]*\nTIMEOUT[^\n]*\n", re.M)


def transform(src: str, transport: str = "wifi") -> str:
    s = HEADER.sub("", src)
    s = s.replace(
        "pm.lite.connect(transport=TRANSPORT, timeout=TIMEOUT)",
        f'pm.lite.connect(transport="{transport}", timeout=15.0)',
    )
    if transport == "usb":
        s = s.replace('transport="wifi"', 'transport="usb"')
    s = re.sub(r"\n{4,}", "\n\n\n", s)
    return s.rstrip("\n")


def folds_of(code: str):
    out = []
    src_lines = code.splitlines()
    for node in ast.walk(ast.parse(code)):
        if isinstance(node, ast.FunctionDef) and node.name != "main":
            sig = src_lines[node.lineno - 1].rstrip()
            out.append((sig, node.lineno, node.end_lineno, node.name == "main"))
    return sorted(out, key=lambda t: t[1])


for rel, fname, export, title in JOBS:
    transport = "usb" if rel.startswith(("01_", "02_", "03_")) else "wifi"
    code = transform((SDK / rel).read_text(encoding="utf-8"), transport)
    assert "`" not in code and "${" not in code, f"{rel} 含反引号或 ${{，模板串不安全"
    code_js = code.replace("\\", "\\\\")
    lines = [
        "// 由 scripts/sync_snippets.py 从 lessons 源码生成（connect 已内联，反斜杠已转义）；改代码请改源码后重跑脚本",
        f"export const {export} = {{",
        f'  title: "{title}",',
        "  code: `" + code_js + "`,",
        "  folds: [",
    ]
    folds = folds_of(code)
    for label, a, b, op in folds:
        lines.append(f"    {{ label: {json.dumps(label, ensure_ascii=False)}, from: {a}, to: {b}, defaultOpen: {'true' if op else 'false'} }},")
    if not folds:
        lines.append("")
    lines += ["  ],", "}"]
    (SNIP / fname).write_text("\n".join(lines) + "\n", encoding="utf-8")
    print(f"OK {fname}: {len(code.splitlines())} 行, {len(folds)} 个 fold")
