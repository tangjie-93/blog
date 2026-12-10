/** 三维场景与脑图共用的色相、颜色和运动基准，避免各处各自调参。 */
export const SPACE_HUE = {
    root: 188,
    category: 172,
    categoryRange: 14,
    leaf: 192,
    leafRange: 20,
    star: 208,
}

/** WebGL 场景使用的加色系颜色，与脑图色相同属青蓝区间。 */
export const SPACE_COLOR = {
    teal: 0x58e5cb,
    blue: 0x6ea8ff,
    violet: 0x9d8cff,
    haze: 0x7c8cff,
}

/** 浅色主题下改用低明度墨色，普通混合时仍能保持对比。 */
export const SPACE_INK = {
    teal: 0x0f766e,
    blue: 0x2f5fb3,
    violet: 0x5b4bc4,
    star: 0x1f3d4d,
    core: 0x0b3b36,
}

/** 统一角速度，单位：弧度/秒（脑图按毫秒累计，已折算为 0.018）。 */
export const SPACE_MOTION = {
    coreSpin: .16,
    dustDrift: .008,
    orbitSpin: .05,
    autoRotate: .000018,
    orbSpin: .16,
    timelineSpin: .12,
}

/** 浅色主题下的强度，避免加色效果在浅底上过曝。 */
export const SPACE_LIGHT = {
    starOpacity: .85,
    lineOpacity: .58,
    spriteOpacity: .62,
    glowOpacity: .26,
}
