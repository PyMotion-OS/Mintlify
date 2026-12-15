// 由 scripts/sync_snippets.py 从 SDK lessons 源码生成（connect 已内联，反斜杠已转义）；改代码请改源码后重跑脚本
export const cameraBasics = {
  title: "camera_basics.py",
  code: `from datetime import datetime              # 取得当前时间，用于统一日志格式
from pathlib import Path                   # 导入用于组合文件夹和文件名的路径工具

import cv2                                 # 使用 OpenCV 连接摄像头和显示图片


# --- 本例程可调整的参数 ---
CAMERA_URL = "rtsp://192.168.1.49:554/21"   # 填写 RTSP 摄像头地址

# --- 共用配置（一般不用动）---
# __file__ 保存当前程序文件的路径文字，Path() 把它转成路径对象，parent 取得所在文件夹
BASE_DIR = Path(__file__).parent
# / 把 output 文件夹和图片文件名接到当前文件夹路径后面
OUTPUT_PATH = BASE_DIR / "output/camera_frame.jpg"


# 按照“时间、级别、来源、说明”的本项目统一格式打印一条日志
def log_message(level, source, message):
    """按照“时间、级别、来源、说明”的本项目统一格式打印一条日志。"""
    # level 表示 INFO 或 ERROR 等级别，source 表示日志来源，message 表示具体说明
    current_time = datetime.now()                           # now() 取得电脑当前的日期和时间

    # strftime() 把时间转成文字；%Y、%m、%d、%H、%M、%S、%f 分别表示年、月、日、时、分、秒和微秒
    time_text = current_time.strftime("%Y-%m-%d %H:%M:%S.%f")
    time_text = time_text[:-3]                              # [:-3] 是切片：从开头取到倒数第 3 位之前，使时间保留到毫秒，即微秒/1000 = 毫秒

    # <7 和 <8 表示左对齐并分别至少占 7 位和 8 位 ; 把排版完成的日志打印
    print(f"{time_text} {level:<7} {source:<8} {message}")


# 把 OpenCV 图片编码后保存到指定路径
def save_image(path, image):
    """把 OpenCV 图片编码后保存到指定路径。"""
    path.parent.mkdir(exist_ok=True)                        # 创建 output 文件夹，已经存在时不报错
    is_encoded, image_bytes = cv2.imencode(path.suffix, image)  # 按 .jpg 后缀把 BGR 图片编码成文件字节
    if not is_encoded:                                      # 编码失败时不继续写入文件
        raise ValueError("摄像头图片编码失败")
    path.write_bytes(image_bytes.tobytes())                 # 把编码后的字节写入 camera_frame.jpg


class Camera:
    """把摄像头的连接、取图和释放操作放在一个类里。

    self 表示当前这个 Camera 对象，可以保存这个摄像头的地址和连接。
    使用 with Camera(...) as camera 时，进入 with 会连接，离开 with 会自动释放。
    """

    def __init__(self, camera_url):
        """创建 Camera 对象时保存地址，此时还没有连接摄像头。"""
        self.camera_url = camera_url                        # 把传入的摄像头地址保存在当前对象中
        self.capture = None                                 # 预留保存摄像头连接的位置

    def __enter__(self):
        """进入 with 时自动执行，连接摄像头并返回当前对象。"""
        if not self.camera_url:
            raise ValueError("请先填写 CAMERA_URL")

        # VideoCapture() 创建视频获取对象，并尝试打开传入的 RTSP 摄像头地址
        # 返回的对象保存在 self.capture，后面才能继续检查、取图和释放
        self.capture = cv2.VideoCapture(self.camera_url)
        if not self.capture.isOpened():                     # 检查连接是否真正打开
            raise ValueError("摄像头连接失败，请检查地址和网络")
        return self                                         # as camera 得到的就是当前 Camera 对象

    def get_image(self):
        """取得一张图片。"""
        # read() 请求一帧画面，同时返回取图结果 is_received 和 BGR 图片 image
        is_received, image = self.capture.read()
        if not is_received:                                 # 没有得到图片时中断本次运行
            raise ValueError("没有取得摄像头图片")
        return image                                        # 把图片交给调用 get_image() 的代码

    def __exit__(self, exc_type, exc_value, traceback):
        """成功进入 with 后，结束或中途出错都会自动执行并释放摄像头。

        exc_type、exc_value 和 traceback 是 Python 自动传入的出错信息，本例程不需要使用。
        """
        self.capture.release()                              # release() 关闭连接并释放摄像头资源


def main():
    """取得、保存并显示一张摄像头图片。"""
    try:
        # 进入 with 会自动调用 __enter__()，离开 with 会自动调用 __exit__()
        with Camera(CAMERA_URL) as camera:
            log_message("INFO", "camera", "摄像头已连接")
            image = camera.get_image()

        # with 结束后摄像头已经释放，但取得的 image 仍然可以保存和显示
        save_image(OUTPUT_PATH, image)
        log_message("INFO", "camera", f"图片已保存: {OUTPUT_PATH}")

        # 先创建并移动窗口，再用 imshow() 显示缩放后的图片
        display_image = cv2.resize(image, None, fx=0.4, fy=0.4)  # fx/fy 是宽、高缩放比例，0.4 表示 40%

        window_name = "Camera image - press any key to close"
        cv2.namedWindow(window_name)                             # 创建指定名称的窗口，后续移动和显示都通过这个名字找到它
        cv2.moveWindow(window_name, 20, 55)                      # 把窗口左上角移动到屏幕坐标 (20, 55)
        cv2.imshow(window_name, display_image)                   # 在指定窗口中显示缩放后的图片
        cv2.waitKey(0)                                           # waitKey(0) 会一直等待，直到使用者按下任意键
        cv2.destroyAllWindows()                                  # 关闭 OpenCV 创建的所有图片窗口
    except ValueError as exc:
        log_message("ERROR", "camera", str(exc))            # str() 把出错对象 exc 转成可以作为日志消息显示的文字


if __name__ == "__main__":
    main()`,
  folds: [
    { label: "def log_message(level, source, message):", from: 18, to: 28, defaultOpen: false },
    { label: "def save_image(path, image):", from: 32, to: 38, defaultOpen: false },
    { label: "    def __init__(self, camera_url):", from: 48, to: 51, defaultOpen: false },
    { label: "    def __enter__(self):", from: 53, to: 63, defaultOpen: false },
    { label: "    def get_image(self):", from: 65, to: 71, defaultOpen: false },
    { label: "    def __exit__(self, exc_type, exc_value, traceback):", from: 73, to: 78, defaultOpen: false },
  ],
}
