// robots.txt: the group for our agent (else `*`), longest matching rule wins, Allow wins ties.
import { FetchError, getText } from '../http.ts'

export const ROBOT_NAME = 'just-taste-curator'

interface Rule {
  allow: boolean
  pattern: string
}

/** The rules that apply to `agent`: its own group if the file names it, else the `*` group. */
export function rulesFor(robots: string, agent = ROBOT_NAME): Rule[] {
  const groups: { agents: string[]; rules: Rule[] }[] = []
  let current: { agents: string[]; rules: Rule[] } | null = null
  for (const raw of robots.split(/\r?\n/)) {
    const line = raw.replace(/#.*/, '').trim()
    const match = line.match(/^([a-z-]+)\s*:\s*(.*)$/i)
    if (!match) continue
    const [, field, value] = match as unknown as [string, string, string]
    const key = field.toLowerCase()
    if (key === 'user-agent') {
      if (!current || current.rules.length) groups.push((current = { agents: [], rules: [] }))
      current.agents.push(value.toLowerCase())
    } else if ((key === 'allow' || key === 'disallow') && current) {
      // An empty Disallow allows everything: no rule.
      if (value) current.rules.push({ allow: key === 'allow', pattern: value })
    }
  }
  // An empty `User-agent:` names nobody (else every agent would "include" it).
  const own = groups.filter(group => group.agents.some(name => name && name !== '*' && agent.toLowerCase().includes(name)))
  return (own.length ? own : groups.filter(group => group.agents.includes('*'))).flatMap(group => group.rules)
}

const toRegExp = (pattern: string) =>
  new RegExp(
    `^${pattern
      .replace(/[.+?^${}()|[\]\\]/g, '\\$&')
      .replace(/\*/g, '.*')
      .replace(/\\\$$/, '$')}`,
  )

export function isAllowed(robots: string, url: URL, agent = ROBOT_NAME): boolean {
  const path = `${url.pathname}${url.search}`
  let best: Rule | null = null
  for (const rule of rulesFor(robots, agent)) {
    if (!toRegExp(rule.pattern).test(path)) continue
    if (!best || rule.pattern.length > best.pattern.length || (rule.pattern.length === best.pattern.length && rule.allow)) best = rule
  }
  return best?.allow ?? true
}

/** Whether we may capture `url`. A missing robots.txt (4xx) allows everything; a failing one (5xx) nothing (RFC 9309). */
export async function mayCapture(url: URL): Promise<boolean> {
  try {
    const { text } = await getText(new URL('/robots.txt', url), 'text/plain')
    return isAllowed(text, url)
  } catch (error) {
    if (error instanceof FetchError && error.status) return error.status < 500
    throw error
  }
}
