// 由 scripts/sync_snippets.py 从 lessons 源码生成（connect 已内联，反斜杠已转义）；改代码请改源码后重跑脚本
export const checkPi = {
  title: "check_pi.py",
  code: `import glob
import platform
import shutil
import subprocess
import sys
from pathlib import Path

# 诊断程序即使SDK损坏也应继续检查其他项目
try:
    import pymotion as pm
except Exception as exc:
    pm = None
    SDK_IMPORT_ERROR = str(exc)


# --- 本例程可调整的参数 ---
TEMP_WARN = 75.0                           # 温度达到75℃时显示过热提醒
MIN_FREE_GB = 2.0                          # 存储剩余不足2GB时显示空间不足


# 读取处理器温度，读取不到时返回None
def read_temperature():
    """读取树莓派CPU温度，单位为℃。"""
    try:
        return int(Path("/sys/class/thermal/thermal_zone0/temp").read_text().strip()) / 1000
    except (OSError, ValueError):
        return None


# 读取欠压、降频和温度限制状态位
def read_throttled():
    """返回vcgencmd的原始状态值；非树莓派或命令不可用时返回None。"""
    try:
        result = subprocess.run(["vcgencmd", "get_throttled"], capture_output=True, text=True, timeout=2)
        if result.returncode != 0 or "=" not in result.stdout:
            return None
        return int(result.stdout.strip().split("=", 1)[1], 16)
    except (OSError, ValueError, subprocess.SubprocessError):
        return None


# 把当前和历史状态位翻译成中文
def throttled_text(value):
    """低4位表示当前状态，高4位表示本次开机是否曾经发生。"""
    if value is None:
        return "无法读取"
    names = ("欠压", "Arm降频", "当前节流", "温度限制")

    def bits_text(bits):
        active = [name for bit, name in enumerate(names) if bits & (1 << bit)]
        return "、".join(active) if active else "无"

    return f"当前={bits_text(value & 0xF)}；本次开机曾发生={bits_text((value >> 16) & 0xF)}；原始值=0x{value:x}"


# 读取内存和交换分区概况
def read_memory():
    """从/proc/meminfo读取总内存、可用内存和交换分区剩余，单位MB。"""
    values = {}
    try:
        for line in Path("/proc/meminfo").read_text().splitlines():
            key, number = line.split(":", 1)
            values[key] = int(number.split()[0])
        return values["MemTotal"] // 1024, values["MemAvailable"] // 1024, values["SwapFree"] // 1024
    except (OSError, ValueError, KeyError):
        return None


# 读取开机运行时长
def read_uptime():
    """返回“x小时y分钟”格式的运行时长。"""
    try:
        seconds = float(Path("/proc/uptime").read_text().split()[0])
        return f"{int(seconds // 3600)}小时{int(seconds % 3600 // 60)}分钟"
    except (OSError, ValueError, IndexError):
        return "无法读取"


# 读取本机IP地址，主要用于确认SSH和局域网连接
def read_ip_addresses():
    """使用hostname -I列出本机地址；不可用时返回空列表。"""
    try:
        result = subprocess.run(["hostname", "-I"], capture_output=True, text=True, timeout=2)
        if result.returncode != 0:
            return []
        return result.stdout.split()
    except (OSError, subprocess.SubprocessError):
        return []


def main():
    """一次性查询树莓派、运行环境、连接、供电、内存和存储状态。"""
    # 第一步：确认系统、Python环境和运行时长
    print("===== 系统与运行环境 =====")
    print(f"系统: {platform.system()} {platform.machine()}")
    print(f"Python: {sys.version.split()[0]} ({sys.executable})")
    if pm is None:
        print(f"SDK: 导入失败（{SDK_IMPORT_ERROR}）")
    else:
        print(f"SDK: {pm.lite.__version__}")
    print(f"虚拟环境: {'已加载 ' + sys.prefix if sys.prefix != sys.base_prefix else '未加载'}")
    print(f"运行时长: {read_uptime()}")

    # 第二步：检查机器人串口和网络地址
    print("\\n===== 连接 =====")
    usb_devices = []
    for pattern in ("/dev/ttyACM*", "/dev/ttyUSB*"):
        usb_devices.extend(glob.glob(pattern))
    print(f"Robot USB: {', '.join(sorted(usb_devices)) if usb_devices else '未发现'}")
    addresses = read_ip_addresses()
    print(f"本机IP: {', '.join(addresses) if addresses else '无法读取'}")

    # 第三步：检查温度和供电历史
    print("\\n===== 温度与供电 =====")
    temperature = read_temperature()
    if temperature is None:
        print("处理器温度: 无法读取")
    elif temperature >= TEMP_WARN:
        print(f"处理器温度: {temperature:.1f} ℃，过热")
    else:
        print(f"处理器温度: {temperature:.1f} ℃，正常")

    print(f"电源/降频: {throttled_text(read_throttled())}")

    # 第四步：检查内存、交换分区和磁盘空间
    print("\\n===== 内存与存储 =====")
    memory = read_memory()
    if memory is None:
        print("内存: 无法读取")
    else:
        total, available, swap_free = memory
        print(f"内存: 可用 {available} MB / 总计 {total} MB；交换分区剩余 {swap_free} MB")
    free_gb = shutil.disk_usage(Path(__file__).parent).free / 1024 ** 3
    if free_gb < MIN_FREE_GB:
        print(f"课程盘剩余: {free_gb:.1f} GB，空间不足")
    else:
        print(f"课程盘剩余: {free_gb:.1f} GB")


if __name__ == "__main__":
    main()`,
  folds: [
    { label: "def read_temperature():", from: 22, to: 27, defaultOpen: false },
    { label: "def read_throttled():", from: 31, to: 39, defaultOpen: false },
    { label: "def throttled_text(value):", from: 43, to: 53, defaultOpen: false },
    { label: "    def bits_text(bits):", from: 49, to: 51, defaultOpen: false },
    { label: "def read_memory():", from: 57, to: 66, defaultOpen: false },
    { label: "def read_uptime():", from: 70, to: 76, defaultOpen: false },
    { label: "def read_ip_addresses():", from: 80, to: 88, defaultOpen: false },
  ],
}
