// 由 scripts/sync_snippets.py 从 SDK lessons 源码生成（connect 已内联，反斜杠已转义）；改代码请改源码后重跑脚本
export const fanControl = {
  title: "fan_control.py",
  code: `import glob
import os
import time
from pathlib import Path


# --- 本例程可调整的参数 ---
FAN_PWM = 128                              # 测试转速，范围0～255；数值越大通常转得越快
TEST_SECONDS = 5                           # 手动测试持续秒数，结束后停止重复写入


# 找到树莓派PWM风扇；没有风扇时返回None
def find_fan():
    """返回pwmfan的hwmon目录，未检测到时返回None。"""
    for hwmon in glob.glob("/sys/class/hwmon/hwmon*"):
        try:
            if (Path(hwmon) / "name").read_text().strip() == "pwmfan":
                return Path(hwmon)
        except OSError:
            continue
    return None


# 读取温度或转速等整数节点，读取失败时返回None
def read_int(path):
    """读取sysfs中的整数；文件不存在或不可读时返回None。"""
    try:
        return int(path.read_text().strip())
    except (OSError, ValueError):
        return None


def main():
    """显示风扇状态；用sudo运行时执行短时PWM测试，不修改开机温控配置。"""
    fan = find_fan()
    if fan is None:
        print("风扇: 未检测到，跳过")
        return

    pwm_path = fan / "pwm1"
    rpm = read_int(fan / "fan1_input")
    pwm = read_int(pwm_path)
    rpm_text = f"{rpm} RPM" if rpm is not None else "转速未知"
    print(f"当前风扇: PWM={pwm}/255，{rpm_text}")
    print("说明: 正常运行时由系统温控自动调速，低温停转不代表损坏。")

    if not hasattr(os, "geteuid") or os.geteuid() != 0:
        print("当前为只读查看；需要手动测试时，请用 sudo 运行本文件。")
        return

    print(f"开始测试: PWM={FAN_PWM}，持续{TEST_SECONDS}秒；按Ctrl+C可提前结束。")
    started = time.monotonic()
    try:
        # 内核温控可能覆盖一次写入，所以测试期间按0.2秒节拍重复写入
        while time.monotonic() - started < TEST_SECONDS:
            pwm_path.write_text(str(FAN_PWM))
            time.sleep(0.2)
    except KeyboardInterrupt:
        print("测试已手动结束")
    except OSError as exc:
        print(f"写入PWM失败: {exc}")
    finally:
        if pwm is None:
            print("测试结束；未修改开机温控配置。")
        else:
            try:
                pwm_path.write_text(str(pwm))             # 恢复测试前的PWM，避免测试后一直手动高速运转
                print(f"已恢复测试前PWM={pwm}，未修改开机温控配置。")
            except OSError as exc:
                print(f"恢复PWM失败: {exc}")


if __name__ == "__main__":
    main()`,
  folds: [
    { label: "def find_fan():", from: 13, to: 21, defaultOpen: false },
    { label: "def read_int(path):", from: 25, to: 30, defaultOpen: false },
  ],
}
