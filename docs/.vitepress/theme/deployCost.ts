import type { DeployCostEstimate, DeployCostInput } from '../../../src/types/deployCost'

export const DEFAULT_DEPLOY_COST: DeployCostInput = {
    ram: 0.5, cpu: 0.25, hours: 720, disk: 5, egress: 25, droplet: '1gb',
}

export const DEPLOY_COST_FIELDS = [
    { key: 'ram', label: '运行时平均内存（GB）', min: 0, max: 1000, step: 0.01 },
    { key: 'cpu', label: '运行时平均 CPU（vCPU）', min: 0, max: 1000, step: 0.01 },
    { key: 'hours', label: '每月运行小时数（小时）', min: 0, max: 744, step: 1 },
    { key: 'disk', label: '数据库持久化空间（GB）', min: 0, max: 10000, step: 0.01 },
    { key: 'egress', label: '每月公网出站（GB）', min: 0, max: 100000, step: 0.01 },
] as const

/**
 * 检查单项用量，包括可输入的精度。
 * @param value 表单原始值，空输入不会视为零。
 * @param field 对应的数值约束。
 * @returns 用量是否可以参与计算。
 */
export function isDeployCostFieldValid(value: unknown, { min, max, step }: typeof DEPLOY_COST_FIELDS[number]): boolean {
    return typeof value === 'number' && Number.isFinite(value) && value >= min && value <= max
        && Math.abs(value / step - Math.round(value / step)) <= 1e-6
}

const GB_PER_GIB = 1.073741824
const REFERENCE_HOURS = 720
const DROPLETS = {
    '1gb': { ramGiB: 1, diskGiB: 25, transferGiB: 1000, base: 6 },
    '2gb': { ramGiB: 2, diskGiB: 50, transferGiB: 2000, base: 12 },
}

/**
 * 用同一组资源假设估算三种方案；超出选定套餐容量时只返回原因，不显示诱导性的低价。
 * @param input 数值表单（磁盘与公网流量以十进制 GB 录入）。
 * @returns 费用明细；空值、非法数字或越界输入返回 null。
 */
export function estimateDeployCost(input: DeployCostInput): DeployCostEstimate[] | null {
    if (DEPLOY_COST_FIELDS.some(field => !isDeployCostFieldValid(input[field.key], field))
        || !Object.hasOwn(DROPLETS, input.droplet)) return null

    const usage = [
        { label: '内存', amount: input.ram * input.hours / REFERENCE_HOURS * 10 },
        { label: 'CPU', amount: input.cpu * input.hours / REFERENCE_HOURS * 20 },
        { label: '数据库持久卷（整月保留）', amount: input.disk * 0.15 },
        { label: '公网出站', amount: input.egress * 0.05 },
    ]
    const usageTotal = usage.reduce((sum, line) => sum + line.amount, 0)
    const droplet = DROPLETS[input.droplet]
    const diskGiB = input.disk / GB_PER_GIB
    const dropletLines = [
        { label: `Basic Droplet（${droplet.ramGiB} GiB，整月保留）`, amount: droplet.base },
        { label: '超额公网出站', amount: Math.max(0, input.egress / GB_PER_GIB - droplet.transferGiB) * 0.01 },
    ]
    const dropletTotal = dropletLines[0].amount + dropletLines[1].amount
    const computeLimit = input.ram / GB_PER_GIB > droplet.ramGiB || input.cpu > 1
        ? '输入的平均计算资源已超过所选主机容量；请改规格或另查更高配。'
        : undefined
    const databaseCost = 15.15 + Math.max(0, Math.ceil(diskGiB / 10) * 10 - 10) * 0.215

    return [
        {
            id: 'railway', name: 'Railway Hobby', description: '容器按量计费，应用与自管数据库的用量合计。此档主要用于个人项目或试点。',
            lines: [...usage, { label: '补足 $5 月最低消费', amount: Math.max(0, 5 - usageTotal) }],
            total: Math.max(5, usageTotal),
            unavailable: input.disk > 5 ? '单个 Hobby 数据卷仅按 5 GB 以内估算；请查更高套餐。'
                : input.ram > 48 || input.cpu > 48 ? '超出此处 Hobby 计算规格的估算范围。' : undefined,
        },
        {
            id: 'digitalocean-self', name: 'DigitalOcean · 同机自管', description: '应用和 PostgreSQL 装在同一台主机，需自己维护系统、补丁、备份与恢复。',
            lines: dropletLines, total: dropletTotal,
            unavailable: computeLimit ?? (diskGiB >= droplet.diskGiB ? '数据库空间已达到整块系统盘容量，无法在本档同机部署。' : undefined),
        },
        {
            id: 'digitalocean-managed', name: 'DigitalOcean · 独立托管数据库', description: '应用主机加单节点 Standard PostgreSQL；不是高可用方案。',
            lines: [...dropletLines, { label: '单节点 PostgreSQL（含所选存储档）', amount: databaseCost }],
            total: dropletTotal + databaseCost,
            unavailable: computeLimit ?? (diskGiB > 30 ? '超出此处入门托管数据库的 30 GiB 存储档范围。' : undefined),
        },
    ]
}

export const USD = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', currencyDisplay: 'narrowSymbol' })