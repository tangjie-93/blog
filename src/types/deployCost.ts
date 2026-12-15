export interface DeployCostInput {
    ram: number
    cpu: number
    hours: number
    disk: number
    egress: number
    droplet: '1gb' | '2gb'
}

export interface DeployCostEstimate {
    id: string
    name: string
    description: string
    lines: { label: string; amount: number }[]
    total: number
    unavailable?: string
}

export interface DeployCostResultsProps {
    estimates: DeployCostEstimate[]
    isExample: boolean
    hasPendingChanges: boolean
}
