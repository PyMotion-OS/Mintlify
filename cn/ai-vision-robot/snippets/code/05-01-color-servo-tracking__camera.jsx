// 由 scripts/sync_snippets.py 从 lessons 源码生成（connect 已内联，反斜杠已转义）；改代码请改源码后重跑脚本
export const camera = {
  title: "camera.py",
  code: `from datetime import datetime
import threading
import time

import cv2


# 按照时间、级别、来源和说明打印一条规范化日志
def log_message(level, source, message):
    """按照时间、级别、来源和说明打印一条规范化日志。"""
    current_time = datetime.now().strftime("%Y-%m-%d %H:%M:%S.%f")[:-3]
    print(f"{current_time} {level:<7} {source:<8} {message}")


class Camera:
    """在后台持续连接和更新图片，断流后自动重连。"""

    CAMERA_URL = "rtsp://192.168.1.49:554/21"               # Camera保存后续例程共用的默认地址

    def __init__(self, reconnect_seconds=1.0):
        self.camera_url = self.CAMERA_URL                   # connect()使用这个RTSP地址建立视频连接
        self.reconnect_seconds = reconnect_seconds          # 连接失败后等待这些秒，再开始下一次连接
        self.is_running = False                             # True 让后台循环继续，False 让后台循环结束

        # 后台每取得一张新图片，就整体替换这个字典；主函数始终取得同一张图片对应的完整信息
        self.frame_data = {
            "state": "waiting",                             # waiting、connected 或 disconnected
            "image": None,                                  # 最新图片；还未取到图片或断流时为 None
            "frame_number": 0,                              # 每取得一张新图片就加 1，用于跳过重复图片
            "received_at": None,                            # 收到最新图片时的单调时间，用于计算图片年龄
            "session_id": 0,                                # 每成功建立一次连接就加 1，用于区分重连前后
        }
        self.capture = None                                 # 保存当前 VideoCapture，退出时需要释放它
        self.thread = None                                  # 保存后台线程，退出时需要等待它结束
        self.last_frame_number = 0                          # 已经交付的帧号，避免同一帧重复处理

    def __enter__(self):
        """启动后台线程，由线程自动连接、取图和重新连接。"""
        if not self.camera_url:                             # 空地址无法建立视频连接，直接给出明确错误
            raise ValueError("请先填写 CAMERA_URL")

        self.is_running = True                              # 后台线程启动后可以进入连接和取图循环
        self.thread = threading.Thread(target=self.update_image, daemon=True)
        self.thread.start()                                 # 开始执行 update_image()，不会挡住主函数继续运行
        return self                                         # with ... as camera 得到当前 Camera 对象

    def connect(self):
        """尝试连接摄像头，成功时清空旧图片并开始一个新会话。"""
        # 吸收例程 26 主文件的 connect(camera)，由后台线程调用，连接时不挡住主程序处理窗口消息
        # 第一个参数是地址，第二个参数指定 FFmpeg，第三个参数依次设置连接和取图超时
        capture = cv2.VideoCapture(
            self.camera_url,
            cv2.CAP_FFMPEG,                                 # 使用 FFmpeg 打开 RTSP 视频流
            [cv2.CAP_PROP_OPEN_TIMEOUT_MSEC, 3000, cv2.CAP_PROP_READ_TIMEOUT_MSEC, 1000],
        )
        if not capture.isOpened():                          # 3 秒内没有打开视频流，本次连接失败
            capture.release()                               # 释放这次没有打开成功的 VideoCapture
            return False                                    # update_image() 会等待后再次连接

        self.capture = capture                              # 保存已打开的视频流，后台循环将从这里取图
        old_data = self.frame_data                          # 先保留累计帧编号和上一次会话编号
        self.frame_data = {
            "state": "connected",                           # 视频流已经打开，但还在等待本次连接的首张图片
            "image": None,                                  # 清空旧图片，避免重连后误用上一次连接的画面
            "frame_number": old_data["frame_number"],       # 没有取得新图片，所以累计帧编号暂时不变
            "received_at": None,                            # 本次连接还没有图片，也没有图片接收时间
            "session_id": old_data["session_id"] + 1,       # 连接成功一次就加 1，表示进入新的连接会话
        }
        log_message("INFO", "camera", f"状态变为 connected  session={self.frame_data['session_id']}")
        return True                                         # update_image() 可以进入当前连接的取图循环

    def set_disconnected(self):
        """清空旧图片并把连接状态改为 disconnected。"""
        # 吸收例程 26 主文件的 set_disconnected(camera)，沿用清空旧图、保留累计编号的处理
        old_data = self.frame_data
        if old_data["state"] != "disconnected":             # 状态没有重复时才打印，避免重连期间反复刷屏
            log_message("WARNING", "camera", "状态变为 disconnected")
        self.frame_data = {
            "state": "disconnected",                        # 当前没有可用的视频连接
            "image": None,                                  # 清空旧图片，后续视觉处理会暂停
            "frame_number": old_data["frame_number"],       # 没有取得新图片，所以编号保持不变
            "received_at": None,                            # 没有有效图片，latest() 返回 None
            "session_id": old_data["session_id"],           # 只有连接成功才增加会话编号
        }

    def update_image(self):
        """持续更新图片；连续五次失败后释放旧连接并重新连接。"""
        # 外层循环负责连接：连接失败会等待后重试，已经断开的连接也会回到这里重新建立
        while self.is_running:
            if not self.connect():
                self.set_disconnected()                     # 清空旧图片，让主函数知道当前没有可用画面
                time.sleep(self.reconnect_seconds)          # 限制重连频率，避免失败时快速反复连接
                continue                                    # 回到外层循环开头，开始下一次连接

            failures = 0                                    # 只统计连续失败；成功取得图片后重新从 0 计算
            # 内层循环负责当前连接的取图：连续失败五次才判断断流，避免一次波动立刻重连
            while self.is_running and failures < 5:
                try:
                    # read() 最多等待 1 秒，返回是否成功以及取得的图片
                    is_received, image = self.capture.read()
                except cv2.error:                           # 关闭时若 read() 被打断，就按本次取图失败处理
                    is_received, image = False, None
                if not is_received:
                    failures += 1                           # 连续达到五次后，while 条件会结束当前连接
                    continue                                # 没有新图片，不覆盖上一份图片信息

                failures = 0                                # 本次成功，前面的偶发失败不再累计
                old_data = self.frame_data
                self.frame_data = {
                    "state": "connected",                   # 当前连接能够正常提供图片
                    "image": image,                         # 保存刚取得的最新图片
                    # 编号变化表示出现一张新图片，主函数可据此跳过重复画面
                    "frame_number": old_data["frame_number"] + 1,
                    "received_at": time.monotonic(),        # 记录收到时刻，之后可计算图片是否过期
                    "session_id": old_data["session_id"],   # 仍在当前连接中，会话编号保持不变
                }

            self.capture.release()                          # 当前连接结束，释放它占用的视频流资源
            self.capture = None
            if self.is_running:                             # 主程序没有退出，说明这里是断流而不是正常关闭
                self.set_disconnected()                     # 清空旧图片，外层循环随后自动重新连接

    def latest(self, max_age=0.5):
        """返回有效且未处理过的新图片；无图、过期或重复时返回 None。"""
        frame_data = self.frame_data.copy()                 # 复制字典，保证本次读取使用同一份帧数据
        if frame_data["image"] is None or frame_data["received_at"] is None:
            return None                                     # 还没有图片，或断流后已经清空旧图片

        age = time.monotonic() - frame_data["received_at"]
        if age > max_age:
            return None                                     # 图片已经过期，不再交给主程序识别

        frame_number = frame_data["frame_number"]
        if frame_number == self.last_frame_number:
            return None                                     # 同一帧已经交付过，不重复处理
        self.last_frame_number = frame_number               # 记录本次交付的帧号，下次跳过重复帧
        return frame_data["image"]

    def show_image(self, image, window_name, scale):
        """吸收例程 25 的显示流程，只缩放并显示当前图片。"""
        display_image = cv2.resize(image, None, fx=scale, fy=scale)
        cv2.namedWindow(window_name)
        cv2.moveWindow(window_name, 20, 55)
        cv2.imshow(window_name, display_image)

    def __exit__(self, exc_type, exc_value, traceback):
        """停止后台线程并释放当前摄像头连接。"""
        self.is_running = False                             # 让后台的外层循环和内层循环都结束
        self.thread.join(timeout=4.0)                       # 最多等待 4 秒，覆盖一次 3 秒连接超时
        if self.capture is not None:                        # 若线程仍卡在底层调用，由主线程补充释放
            try:
                self.capture.release()                      # 关闭视频流，避免程序退出后仍占用连接
            except cv2.error as exc:                        # 关闭异常改成规范日志，不显示整段报错堆栈
                log_message("WARNING", "camera", f"关闭视频流时出错: {exc}")`,
  folds: [
    { label: "def log_message(level, source, message):", from: 9, to: 12, defaultOpen: false },
    { label: "    def __init__(self, reconnect_seconds=1.0):", from: 20, to: 35, defaultOpen: false },
    { label: "    def __enter__(self):", from: 37, to: 45, defaultOpen: false },
    { label: "    def connect(self):", from: 47, to: 70, defaultOpen: false },
    { label: "    def set_disconnected(self):", from: 72, to: 84, defaultOpen: false },
    { label: "    def update_image(self):", from: 86, to: 121, defaultOpen: false },
    { label: "    def latest(self, max_age=0.5):", from: 123, to: 137, defaultOpen: false },
    { label: "    def show_image(self, image, window_name, scale):", from: 139, to: 144, defaultOpen: false },
    { label: "    def __exit__(self, exc_type, exc_value, traceback):", from: 146, to: 154, defaultOpen: false },
  ],
}
