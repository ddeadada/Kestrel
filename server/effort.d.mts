export type Effort='auto'|'none'|'enabled'|'low'|'medium'|'high'|'xhigh'|'max';
export function effortLevels(id:string):readonly Effort[];
