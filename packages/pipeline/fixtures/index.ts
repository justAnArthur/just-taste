// Recorded (or, where the platform refuses automated fetches, hand-written to its published shape) responses for the resolver tests.
import { readFileSync } from 'node:fs'

export const fixture = (name: string): string => readFileSync(new URL(`./${name}`, import.meta.url), 'utf8')
