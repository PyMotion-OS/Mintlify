// 由 scripts/sync_snippets.py 从 SDK lessons 源码生成（connect 已内联，反斜杠已转义）；改代码请改源码后重跑脚本
export const classAndWith = {
  title: "safe_motors.py",
  code: `import pymotion as pm

PORT_LEFT = 3                              # 左轮，接 M3 口
PORT_RIGHT = 4                             # 右轮，接 M4 口
RPM = 30                                   # 轮子转速，转/分钟，正数向前


class SafeMotors:
    """两路电机的包装：进 with 时停一次，出 with 时再停一次"""

    def __init__(self, robot):
        """创建对象时执行，先把机器人的电机组记下来"""
        self.motors = robot.motors                          # 存下机器人的电机组

    def __enter__(self):
        """进 with 时执行：先停一次，再把电机组交给 as 后面的名字"""
        self.motors.stop()                                  # 进 with 时停止所有电机
        return self.motors                                  # as 后面拿到的就是电机组

    def __exit__(self, exc_type, exc_value, traceback):     # Python 自动传这三个，本例程用不到
        """出 with 时执行：停一次电机"""
        self.motors.stop()                                  # 出 with 时停止所有电机


def main():
    """同一个动作写两遍：一遍自己写 stop，一遍交给 SafeMotors"""

    with pm.lite.connect() as robot:
        with robot.control():                               # 电机执行前需要获取控制权
            # 不用类的写法：停、发、停，三步都得自己写
            robot.motors.stop()                             # 跑前停止所有电机
            robot.motors.set_speeds({PORT_LEFT: RPM, PORT_RIGHT: RPM},duration=2)           # 走两秒  
            robot.motors.stop()                             # 收尾停止所有电机

            # 用类的写法：__init__ 建对象时跑，__enter__ / __exit__ 进出 with 时跑
            with SafeMotors(robot) as motors:               
                motors.set_speeds({PORT_LEFT: RPM, PORT_RIGHT: RPM},duration=2)              


if __name__ == "__main__":
    main()`,
  folds: [
    { label: "    def __init__(self, robot):", from: 11, to: 13, defaultOpen: false },
    { label: "    def __enter__(self):", from: 15, to: 18, defaultOpen: false },
    { label: "    def __exit__(self, exc_type, exc_value, traceback):     # Python 自动传这三个，本例程用不到", from: 20, to: 22, defaultOpen: false },
  ],
}
