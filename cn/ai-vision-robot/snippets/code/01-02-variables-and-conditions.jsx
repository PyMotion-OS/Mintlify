// 由 scripts/sync_snippets.py 从 SDK lessons 源码生成（connect 已内联，反斜杠已转义）；改代码请改源码后重跑脚本
export const variablesAndConditions = {
  title: "check_distance.py",
  code: `import pymotion as pm

STOP = 200                                 # 停机阈值，毫米


def main():
    """连接后读一次距离，判断这次读数属于哪一档。"""
    try:
        with pm.lite.connect() as robot:
            ultrasonic_data = robot.ultrasonic()            # 读一次超声波传感器数据
            print("超声波传感器的数据结构：")
            print("{")
            print(f'  "distance": {ultrasonic_data.distance},')        # 数字不加引号，单位毫米
            print(f'  "state": "{ultrasonic_data.state}",')            # 文字要加双引号
            print(f'  "valid": {ultrasonic_data.valid},')              # 能不能用，JSON 里写 true
            print(f'  "age": {ultrasonic_data.age}')                   # 数据有多旧，单位秒
            print("}")

            if not ultrasonic_data.valid:                              # 无效读数只有状态，没有距离
                print(f"未知: None（{ultrasonic_data.state}）")
            elif ultrasonic_data.distance < STOP:                      # 比阈值小就是过近
                print(f"过近: {ultrasonic_data.distance:.0f} mm")
            else:                                                      # 其余的都算正常
                print(f"正常: {ultrasonic_data.distance:.0f} mm")

    except pm.lite.LiteError as exc:
        print(f"连接失败: {exc}")


if __name__ == "__main__":
    main()`,
  folds: [

  ],
}
